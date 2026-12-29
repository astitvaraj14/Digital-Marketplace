from datetime import datetime, timezone
from typing import Any, List
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase
from pydantic import BaseModel

from app.core.security import RoleChecker, get_current_user
from app.db.mongodb import get_database
from app.models.schemas import OrderCreateSchema, OrderResponse, UpdateCartSchema

router = APIRouter(tags=["Cart & Orders"])
require_seller_or_admin = RoleChecker(["seller", "admin"])


class SellerOrderStatusUpdate(BaseModel):
    status: str


def _id_filter(raw_id: str) -> dict:
    if ObjectId.is_valid(raw_id):
        return {"$or": [{"_id": ObjectId(raw_id)}, {"_id": raw_id}]}
    return {"_id": raw_id}


def _serialize_order(doc: dict) -> dict:
    serialized = dict(doc)
    serialized["_id"] = str(serialized["_id"])
    serialized["user_id"] = str(
        serialized.get("user_id") or serialized.get("customer") or ""
    )
    raw_total = serialized.get("total_amount")
    if raw_total is None:
        raw_total = serialized.get("totalAmount", 0.0)
    serialized["total_amount"] = float(raw_total or 0.0)
    serialized["shipping_address"] = (
        serialized.get("shipping_address")
        or serialized.get("shippingAddress")
        or "N/A"
    )
    serialized["payment_method"] = serialized.get("payment_method") or "Online"
    serialized["status"] = str(serialized.get("status") or "Confirmed").title()

    normalized_items = []
    for item in serialized.get("items") or []:
        normalized_items.append(
            {
                "product_id": str(item.get("product_id") or item.get("product") or ""),
                "title": item.get("title") or item.get("name") or "Product",
                "price": float(item.get("price") or 0.0),
                "quantity": int(item.get("quantity") or 1),
            }
        )
    serialized["items"] = normalized_items
    return serialized


async def _hydrate_cart_items(db: AsyncIOMotorDatabase, raw_items: List[dict]) -> List[dict]:
    hydrated: List[dict] = []
    for item in raw_items:
        pid = str(item.get("product_id", ""))
        qty = int(item.get("quantity", 0))
        if not pid or qty <= 0:
            continue
        product = await db["products"].find_one(_id_filter(pid))
        if not product:
            continue
        hydrated.append(
            {
                "product_id": str(product["_id"]),
                "title": product.get("title", "Untitled Product"),
                "price": float(product.get("price", 0.0)),
                "stock": int(product.get("stock", 0)),
                "imageUrl": product.get("imageUrl"),
                "quantity": qty,
                "subtotal": round(float(product.get("price", 0.0)) * qty, 2),
            }
        )
    return hydrated


@router.get("/cart")
async def get_cart(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    cart = await db["carts"].find_one({"user_id": user_id})
    raw_items = cart.get("items", []) if cart else []
    items = await _hydrate_cart_items(db, raw_items)
    total_amount = round(sum(entry["subtotal"] for entry in items), 2)
    return {
        "user_id": user_id,
        "items": items,
        "total_amount": total_amount,
    }


@router.put("/cart")
async def update_cart(
    payload: UpdateCartSchema,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    cleaned_items: List[dict[str, Any]] = []

    for item in payload.items:
        product = await db["products"].find_one(_id_filter(item.product_id))
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product not found: {item.product_id}",
            )
        available_stock = int(product.get("stock", 0))
        if item.quantity > available_stock:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for '{product.get('title')}'. Available: {available_stock}",
            )
        cleaned_items.append(
            {
                "product_id": str(product["_id"]),
                "quantity": item.quantity,
            }
        )

    now = datetime.now(timezone.utc)
    await db["carts"].update_one(
        {"user_id": user_id},
        {
            "$set": {"items": cleaned_items, "updatedAt": now},
            "$setOnInsert": {"user_id": user_id, "createdAt": now},
        },
        upsert=True,
    )

    items = await _hydrate_cart_items(db, cleaned_items)
    total_amount = round(sum(entry["subtotal"] for entry in items), 2)
    return {
        "user_id": user_id,
        "items": items,
        "total_amount": total_amount,
    }


@router.post(
    "/orders",
    response_model=OrderResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_order(
    payload: OrderCreateSchema,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    user_id = str(current_user["id"])
    cart = await db["carts"].find_one({"user_id": user_id})
    cart_items = cart.get("items", []) if cart else []

    if not cart_items:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Cannot place an order with an empty cart",
        )

    order_items: List[dict[str, Any]] = []
    seller_ids: List[str] = []
    total_amount = 0.0

    for item in cart_items:
        pid = str(item["product_id"])
        qty = int(item["quantity"])
        product = await db["products"].find_one(_id_filter(pid))
        if not product:
            raise HTTPException(
                status_code=status.HTTP_404_NOT_FOUND,
                detail=f"Product no longer exists: {pid}",
            )
        stock = int(product.get("stock", 0))
        if qty > stock:
            raise HTTPException(
                status_code=status.HTTP_400_BAD_REQUEST,
                detail=f"Insufficient stock for '{product.get('title')}'. Available: {stock}",
            )

        price = float(product.get("price", 0.0))
        total_amount += price * qty
        sid = str(product.get("seller_id") or "").strip()
        if sid and sid not in seller_ids:
            seller_ids.append(sid)
        order_items.append(
            {
                "product_id": str(product["_id"]),
                "title": product.get("title", "Untitled Product"),
                "price": price,
                "quantity": qty,
            }
        )

    for entry in order_items:
        await db["products"].update_one(
            _id_filter(entry["product_id"]),
            {"$inc": {"stock": -entry["quantity"]}},
        )

    order_doc = {
        "user_id": user_id,
        "seller_ids": seller_ids,
        "items": order_items,
        "total_amount": round(total_amount, 2),
        "shipping_address": payload.shipping_address.strip(),
        "payment_method": payload.payment_method.strip(),
        "status": "Confirmed",
        "createdAt": datetime.now(timezone.utc),
    }

    result = await db["orders"].insert_one(order_doc)
    order_doc["_id"] = str(result.inserted_id)

    await db["carts"].update_one(
        {"user_id": user_id},
        {"$set": {"items": [], "updatedAt": datetime.now(timezone.utc)}},
    )

    return OrderResponse.model_validate(_serialize_order(order_doc))


def _id_variants(raw_id: Any) -> List[Any]:
    text = str(raw_id).strip()
    if not text:
        return []
    if ObjectId.is_valid(text):
        return [text, ObjectId(text)]
    return [text]


async def _get_own_seller_product_ids(db: AsyncIOMotorDatabase, uid: str) -> List[Any]:
    uid_variants = _id_variants(uid)
    if not uid_variants:
        return []
    seller_prods = await db["products"].find(
        {
            "$or": [
                {"seller_id": {"$in": uid_variants}},
                {"sellerId": {"$in": uid_variants}},
            ]
        },
        {"_id": 1},
    ).to_list(length=500)
    seller_pid_values: List[Any] = []
    for prod in seller_prods:
        for variant in _id_variants(prod["_id"]):
            if variant not in seller_pid_values:
                seller_pid_values.append(variant)
    return seller_pid_values


async def _seller_order_query(
    db: AsyncIOMotorDatabase, uid: str, seller_pid_values: List[Any] | None = None
) -> dict:
    uid_variants = _id_variants(uid)
    if seller_pid_values is None:
        seller_pid_values = await _get_own_seller_product_ids(db, uid)

    clauses: List[dict[str, Any]] = [
        {"seller_ids": {"$in": uid_variants}},
    ]
    if seller_pid_values:
        clauses.append({"items.product_id": {"$in": seller_pid_values}})
        clauses.append({"items.product": {"$in": seller_pid_values}})
    return {"$or": clauses}


@router.get("/orders", response_model=List[OrderResponse])
async def list_orders(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    role = current_user.get("role")
    seller_pid_strs: set[str] = set()
    if role == "admin":
        query = {}
    elif role == "seller":
        seller_pids = await _get_own_seller_product_ids(db, str(current_user["id"]))
        seller_pid_strs = {str(pid) for pid in seller_pids}
        query = await _seller_order_query(db, str(current_user["id"]), seller_pids)
    else:
        query = {"user_id": str(current_user["id"])}

    cursor = db["orders"].find(query).sort("createdAt", -1)
    docs = await cursor.to_list(length=200)

    results: List[OrderResponse] = []
    for doc in docs:
        serialized = _serialize_order(doc)
        if role == "seller" and seller_pid_strs:
            own_items = [
                item for item in serialized["items"] if item["product_id"] in seller_pid_strs
            ]
            if not own_items:
                continue
            serialized["items"] = own_items
            serialized["total_amount"] = round(
                sum(item["price"] * item["quantity"] for item in own_items), 2
            )
        results.append(OrderResponse.model_validate(serialized))
    return results


@router.patch("/orders/{order_id}/status", response_model=OrderResponse)
async def update_seller_order_status(
    order_id: str,
    payload: SellerOrderStatusUpdate,
    current_user: dict = Depends(require_seller_or_admin),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    allowed_statuses = {"Pending", "Confirmed", "Shipped", "Delivered", "Cancelled"}
    normalized_status = payload.status.strip().title()
    if normalized_status not in allowed_statuses:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status. Allowed: {sorted(allowed_statuses)}",
        )

    order = await db["orders"].find_one(_id_filter(order_id))
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Order not found",
        )

    if current_user.get("role") == "seller":
        seller_filter = await _seller_order_query(db, str(current_user["id"]))
        match = await db["orders"].find_one({"$and": [_id_filter(order_id), seller_filter]})
        if not match:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to update this order",
            )

    await db["orders"].update_one(
        {"_id": order["_id"]},
        {
            "$set": {
                "status": normalized_status,
                "updatedAt": datetime.now(timezone.utc),
            }
        },
    )
    updated = await db["orders"].find_one({"_id": order["_id"]})
    return OrderResponse.model_validate(_serialize_order(updated))