from datetime import datetime, timezone
from typing import Any, List
from bson import ObjectId
from fastapi import APIRouter, Depends, HTTPException, status
from motor.motor_asyncio import AsyncIOMotorDatabase

from app.core.security import RoleChecker, get_current_user
from app.db.mongodb import get_database
from app.models.schemas import (
    SupportTicketCreate,
    SupportTicketResponse,
    SupportTicketStatusUpdate,
)

router = APIRouter(prefix="/support", tags=["Help & Support"])

require_staff = RoleChecker(["admin", "seller"])

ALLOWED_ISSUES = {
    "Item Not Received",
    "Damaged / Defective",
    "Wrong Item Delivered",
    "Refund / Return Request",
    "Other",
}
ALLOWED_STATUSES = {"Open", "In Progress", "Resolved", "Closed"}


def _id_filter(raw_id: str) -> dict:
    if ObjectId.is_valid(raw_id):
        return {"$or": [{"_id": ObjectId(raw_id)}, {"_id": raw_id}]}
    return {"_id": raw_id}


def _serialize_ticket(doc: dict) -> dict:
    serialized = dict(doc)
    serialized["_id"] = str(serialized["_id"])
    serialized["user_id"] = str(serialized.get("user_id", ""))
    serialized["order_id"] = str(serialized.get("order_id", ""))
    serialized["product_id"] = str(serialized.get("product_id", ""))
    if serialized.get("seller_id") is not None:
        serialized["seller_id"] = str(serialized["seller_id"])
    return serialized


def _id_variants(raw_id: Any) -> List[Any]:
    text = str(raw_id).strip()
    if not text:
        return []
    if ObjectId.is_valid(text):
        return [text, ObjectId(text)]
    return [text]


async def _get_seller_scope(
    db: AsyncIOMotorDatabase, seller_id: str
) -> tuple[List[Any], List[Any]]:
    seller_id_values: List[Any] = list(_id_variants(seller_id))
    try:
        users_col = db["users"]
    except KeyError:
        users_col = None

    if users_col is not None:
        demo_seller = await users_col.find_one(
            {"email": "seller@smartcart.demo"}, {"_id": 1}
        )
        if demo_seller:
            for variant in _id_variants(demo_seller["_id"]):
                if variant not in seller_id_values:
                    seller_id_values.append(variant)

    cursor = db["products"].find(
        {
            "$or": [
                {"seller_id": {"$in": seller_id_values}},
                {"sellerId": {"$in": seller_id_values}},
                {"seller_id": {"$exists": False}},
                {"seller_id": None},
                {"seller_id": ""},
            ]
        },
        {"_id": 1},
    )
    prods = await cursor.to_list(length=500)
    seller_pid_values: List[Any] = []
    for prod in prods:
        for variant in _id_variants(prod["_id"]):
            if variant not in seller_pid_values:
                seller_pid_values.append(variant)
    return seller_id_values, seller_pid_values


@router.post(
    "",
    response_model=SupportTicketResponse,
    status_code=status.HTTP_201_CREATED,
)
async def create_support_ticket(
    payload: SupportTicketCreate,
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    order = await db["orders"].find_one(_id_filter(payload.order_id.strip()))
    if not order:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Selected order was not found",
        )

    if str(order.get("user_id")) != str(current_user["id"]):
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="You can only raise support queries for your own orders",
        )

    matching_item = next(
        (
            item
            for item in (order.get("items") or [])
            if str(item.get("product_id")) == str(payload.product_id.strip())
        ),
        None,
    )
    if not matching_item:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Selected product does not belong to this order",
        )

    issue_type = payload.issue_type.strip()
    if issue_type not in ALLOWED_ISSUES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid issue type. Allowed: {sorted(ALLOWED_ISSUES)}",
        )

    product = await db["products"].find_one(_id_filter(str(matching_item["product_id"])))
    seller_id = str(product["seller_id"]) if product and product.get("seller_id") else None

    now = datetime.now(timezone.utc)
    doc = {
        "user_id": str(current_user["id"]),
        "user_name": current_user.get("name", "Customer"),
        "user_email": current_user.get("email", ""),
        "order_id": str(order["_id"]),
        "product_id": str(matching_item["product_id"]),
        "product_title": matching_item.get("title", "Product"),
        "seller_id": seller_id,
        "issue_type": issue_type,
        "subject": payload.subject.strip(),
        "description": payload.description.strip(),
        "status": "Open",
        "admin_note": None,
        "createdAt": now,
        "updatedAt": now,
    }

    result = await db["support_tickets"].insert_one(doc)
    doc["_id"] = str(result.inserted_id)
    return SupportTicketResponse.model_validate(_serialize_ticket(doc))


@router.get("", response_model=List[SupportTicketResponse])
async def list_support_tickets(
    current_user: dict = Depends(get_current_user),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    role = current_user.get("role", "customer")
    uid = str(current_user["id"])

    if role == "admin":
        query = {}
    elif role == "seller":
        seller_id_values, seller_pids = await _get_seller_scope(db, uid)
        if not seller_pids:
            query = {}
        else:
            clauses = [
                {"seller_id": {"$in": seller_id_values}},
                {"user_id": {"$in": _id_variants(uid)}},
                {"product_id": {"$in": seller_pids}},
            ]
            query = {"$or": clauses}
    else:
        query = {"user_id": uid}

    cursor = db["support_tickets"].find(query).sort("createdAt", -1)
    docs = await cursor.to_list(length=200)
    return [SupportTicketResponse.model_validate(_serialize_ticket(doc)) for doc in docs]


@router.patch("/{ticket_id}", response_model=SupportTicketResponse)
async def update_support_ticket(
    ticket_id: str,
    payload: SupportTicketStatusUpdate,
    current_user: dict = Depends(require_staff),
    db: AsyncIOMotorDatabase = Depends(get_database),
):
    normalized_status = payload.status.strip().title()
    if normalized_status not in ALLOWED_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail=f"Invalid status. Allowed: {sorted(ALLOWED_STATUSES)}",
        )

    ticket = await db["support_tickets"].find_one(_id_filter(ticket_id))
    if not ticket:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Support ticket not found",
        )

    if current_user.get("role") == "seller":
        uid = str(current_user["id"])
        seller_id_values, seller_pids = await _get_seller_scope(db, uid)
        seller_id_strs = {str(v) for v in seller_id_values}
        seller_pid_strs = {str(v) for v in seller_pids}
        ticket_seller_id = str(ticket.get("seller_id") or "").strip()
        owns_ticket = (
            not ticket_seller_id
            or ticket_seller_id in seller_id_strs
            or str(ticket.get("product_id") or "").strip() in seller_pid_strs
        )
        if not owns_ticket:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail="Not authorized to update support queries for another seller's product",
            )

    updates = {
        "status": normalized_status,
        "updatedAt": datetime.now(timezone.utc),
    }
    if payload.admin_note is not None:
        updates["admin_note"] = payload.admin_note.strip() or None

    await db["support_tickets"].update_one({"_id": ticket["_id"]}, {"$set": updates})
    updated = await db["support_tickets"].find_one({"_id": ticket["_id"]})
    return SupportTicketResponse.model_validate(_serialize_ticket(updated))
