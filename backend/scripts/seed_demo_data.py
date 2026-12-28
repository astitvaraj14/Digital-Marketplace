import argparse
import asyncio
from datetime import datetime, timezone
from pathlib import Path
import sys

# Ensure `backend/` is on sys.path when run directly as `python scripts/seed_demo_data.py`
BACKEND_DIR = Path(__file__).resolve().parent.parent
if str(BACKEND_DIR) not in sys.path:
    sys.path.insert(0, str(BACKEND_DIR))

from app.core.security import get_password_hash
from app.db.mongodb import close_mongo_connection, connect_to_mongo, get_database
from app.services.image_search import detect_product_image

DEMO_MARKER_ADDRESS = "Demo Delivery Hub, Bengaluru"

DEMO_USERS = [
    {
        "name": "SmartCart Admin",
        "email": "admin@smartcart.demo",
        "password_plain": "AdminDemo123!",
        "role": "admin",
    },
    {
        "name": "Demo Seller Store",
        "email": "seller@smartcart.demo",
        "password_plain": "SellerDemo123!",
        "role": "seller",
    },
    {
        "name": "Demo Customer",
        "email": "customer@smartcart.demo",
        "password_plain": "CustomerDemo123!",
        "role": "customer",
    },
]

DEMO_PRODUCTS = [
    # Electronics (10)
    {
        "title": "boAt Wireless Headphones",
        "description": "Over-ear wireless Bluetooth headphones with deep bass, 40-hour battery life, and fast charging.",
        "price": 1999.0,
        "category": "Electronics",
        "stock": 28,
        "rating": 4.7,
        "numReviews": 22,
    },
    {
        "title": "Apple AirPods Pro Earbuds",
        "description": "Active Noise Cancellation wireless earbuds with MagSafe USB-C charging case and spatial audio.",
        "price": 21900.0,
        "category": "Electronics",
        "stock": 24,
        "rating": 4.9,
        "numReviews": 25,
    },
    {
        "title": "Logitech Wireless Mouse",
        "description": "Ergonomic silent wireless mouse with long battery life and smooth optical tracking for office and home.",
        "price": 1499.0,
        "category": "Electronics",
        "stock": 35,
        "rating": 4.7,
        "numReviews": 18,
    },
    {
        "title": "Mechanical Gaming Keyboard",
        "description": "Compact RGB backlit mechanical keyboard with tactile switches and detachable USB-C cable.",
        "price": 3499.0,
        "category": "Electronics",
        "stock": 20,
        "rating": 4.8,
        "numReviews": 16,
    },
    {
        "title": "SanDisk 1TB External SSD",
        "description": "Pocket-sized high-speed USB 3.2 portable SSD with water and drop resistance.",
        "price": 8999.0,
        "category": "Electronics",
        "stock": 26,
        "rating": 4.8,
        "numReviews": 19,
    },
    {
        "title": "Noise ColorFit Smartwatch",
        "description": "AMOLED Bluetooth calling smartwatch with heart rate, SpO2 monitor, and 7-day battery backup.",
        "price": 2499.0,
        "category": "Electronics",
        "stock": 32,
        "rating": 4.6,
        "numReviews": 29,
    },
    {
        "title": "JBL Bluetooth Speaker",
        "description": "Waterproof portable wireless speaker with punchy bass and 12 hours of nonstop playtime.",
        "price": 7999.0,
        "category": "Electronics",
        "stock": 25,
        "rating": 4.7,
        "numReviews": 17,
    },
    {
        "title": "Samsung 65W Fast Charger",
        "description": "Triple-port USB-C super fast wall adapter for laptops, tablets, and smartphones.",
        "price": 2999.0,
        "category": "Electronics",
        "stock": 45,
        "rating": 4.6,
        "numReviews": 14,
    },
    {
        "title": "Dell 27-inch 4K Monitor",
        "description": "27-inch 4K UHD IPS anti-glare monitor with slim bezels and USB-C connectivity for work and coding.",
        "price": 29999.0,
        "category": "Electronics",
        "stock": 10,
        "rating": 4.8,
        "numReviews": 11,
    },
    {
        "title": "Amazon Kindle E-Reader",
        "description": "Glare-free front-lit e-book reader with waterproof design and weeks of battery life.",
        "price": 13999.0,
        "category": "Electronics",
        "stock": 18,
        "rating": 4.8,
        "numReviews": 21,
    },
    # Home & Kitchen (8)
    {
        "title": "Glass Coffee Maker Pot",
        "description": "Heat-resistant borosilicate glass pour-over coffee carafe for fresh aromatic filter coffee at home.",
        "price": 1899.0,
        "category": "Home & Kitchen",
        "stock": 30,
        "rating": 4.7,
        "numReviews": 15,
    },
    {
        "title": "Prestige Electric Kettle 1.5L",
        "description": "Stainless steel 1500W electric kettle with auto shut-off for boiling water, tea, and coffee in minutes.",
        "price": 1199.0,
        "category": "Home & Kitchen",
        "stock": 48,
        "rating": 4.6,
        "numReviews": 34,
    },
    {
        "title": "Milton Steel Coffee Flask",
        "description": "Double-walled vacuum insulated stainless steel flask keeping tea and coffee hot for 24 hours.",
        "price": 899.0,
        "category": "Home & Kitchen",
        "stock": 52,
        "rating": 4.7,
        "numReviews": 27,
    },
    {
        "title": "Prestige Pressure Cooker 5L",
        "description": "Heavy-bottom stainless steel induction-friendly 5-litre pressure cooker for daily Indian cooking.",
        "price": 2499.0,
        "category": "Home & Kitchen",
        "stock": 26,
        "rating": 4.8,
        "numReviews": 31,
    },
    {
        "title": "Philips Air Fryer 4.1L",
        "description": "Rapid Air technology digital air fryer for crispy snacks and meals using up to 90% less oil.",
        "price": 7999.0,
        "category": "Home & Kitchen",
        "stock": 19,
        "rating": 4.7,
        "numReviews": 20,
    },
    {
        "title": "Kent Water Filter Jug",
        "description": "3.5-litre BPA-free gravity water purifier pitcher for clean, great-tasting drinking water.",
        "price": 1699.0,
        "category": "Home & Kitchen",
        "stock": 36,
        "rating": 4.5,
        "numReviews": 12,
    },
    {
        "title": "Dyson Cordless Vacuum Cleaner",
        "description": "Lightweight cordless stick vacuum with powerful suction for floors, sofas, and car interiors.",
        "price": 29900.0,
        "category": "Home & Kitchen",
        "stock": 8,
        "rating": 4.8,
        "numReviews": 10,
    },
    {
        "title": "Wipro Smart LED Bulb Pack",
        "description": "Wi-Fi RGB + warm white smart bulbs compatible with Alexa and Google Assistant (pack of 2).",
        "price": 1299.0,
        "category": "Home & Kitchen",
        "stock": 40,
        "rating": 4.5,
        "numReviews": 16,
    },
    # Apparel (8)
    {
        "title": "Cotton Casual Sweatshirt",
        "description": "Soft breathable 100% cotton crewneck sweatshirt with comfortable regular fit for daily wear.",
        "price": 1299.0,
        "category": "Apparel",
        "stock": 42,
        "rating": 4.6,
        "numReviews": 18,
    },
    {
        "title": "Men's Slim Fit Denim Jeans",
        "description": "Stretchable indigo cotton denim jeans with classic 5-pocket styling for everyday comfort.",
        "price": 1999.0,
        "category": "Apparel",
        "stock": 38,
        "rating": 4.5,
        "numReviews": 22,
    },
    {
        "title": "Nike Fleece Winter Hoodie",
        "description": "Warm brushed fleece pullover hoodie with adjustable hood and front kangaroo pocket.",
        "price": 3495.0,
        "category": "Apparel",
        "stock": 29,
        "rating": 4.7,
        "numReviews": 24,
    },
    {
        "title": "Puma Running Shoes",
        "description": "Lightweight breathable mesh sports shoes with cushioned EVA sole for jogging and gym workouts.",
        "price": 3999.0,
        "category": "Apparel",
        "stock": 25,
        "rating": 4.7,
        "numReviews": 26,
    },
    {
        "title": "Winter Puffer Jacket",
        "description": "Quilted windproof and lightweight winter jacket with zippered pockets and warm insulation.",
        "price": 2999.0,
        "category": "Apparel",
        "stock": 23,
        "rating": 4.6,
        "numReviews": 15,
    },
    {
        "title": "Men's Cotton Formal Shirt",
        "description": "Crisp breathable combed cotton full-sleeve shirt ideal for office, interviews, and casual wear.",
        "price": 1199.0,
        "category": "Apparel",
        "stock": 44,
        "rating": 4.4,
        "numReviews": 13,
    },
    {
        "title": "Fastrack Aviator Sunglasses",
        "description": "Stylish UV-protected metal frame aviator sunglasses for sunny rides and outdoor travel.",
        "price": 1499.0,
        "category": "Apparel",
        "stock": 30,
        "rating": 4.6,
        "numReviews": 17,
    },
    {
        "title": "Woodland Leather Boots",
        "description": "Rugged genuine leather outdoor boots with cushioned insole and high-grip rubber outsole.",
        "price": 3995.0,
        "category": "Apparel",
        "stock": 15,
        "rating": 4.7,
        "numReviews": 14,
    },
    # Fitness (8)
    {
        "title": "Non-Slip Yoga Mat 6mm",
        "description": "Sweat-resistant high-density 6mm yoga and exercise mat with carry strap for home workouts.",
        "price": 799.0,
        "category": "Fitness",
        "stock": 45,
        "rating": 4.7,
        "numReviews": 21,
    },
    {
        "title": "Adjustable Dumbbell Set",
        "description": "Home gym adjustable weight dumbbell set with non-slip grip handle for strength training.",
        "price": 3499.0,
        "category": "Fitness",
        "stock": 14,
        "rating": 4.7,
        "numReviews": 16,
    },
    {
        "title": "Insulated Gym Water Bottle",
        "description": "1-litre leakproof stainless steel sports bottle keeping water chilled during workouts and travel.",
        "price": 699.0,
        "category": "Fitness",
        "stock": 55,
        "rating": 4.6,
        "numReviews": 28,
    },
    {
        "title": "Sports GPS Running Watch",
        "description": "Water-resistant sports smartwatch with built-in GPS pace tracking and VO2 max analysis.",
        "price": 14999.0,
        "category": "Fitness",
        "stock": 12,
        "rating": 4.8,
        "numReviews": 11,
    },
    {
        "title": "Fitness Resistance Bands Set",
        "description": "5-level latex resistance bands with handles and door anchor for full-body home workouts.",
        "price": 599.0,
        "category": "Fitness",
        "stock": 60,
        "rating": 4.5,
        "numReviews": 20,
    },
    {
        "title": "Foam Muscle Roller",
        "description": "Textured high-density EVA foam roller to ease back stiffness and post-workout muscle soreness.",
        "price": 899.0,
        "category": "Fitness",
        "stock": 34,
        "rating": 4.6,
        "numReviews": 13,
    },
    {
        "title": "Fitbit Smart Fitness Band",
        "description": "Slim fitness tracker with continuous heart rate, step counter, sleep tracking, and 7-day battery.",
        "price": 8999.0,
        "category": "Fitness",
        "stock": 18,
        "rating": 4.5,
        "numReviews": 16,
    },
    {
        "title": "Speed Skipping Jump Rope",
        "description": "Tangle-free ball-bearing steel cable jump rope with comfortable foam grip handles for cardio.",
        "price": 349.0,
        "category": "Fitness",
        "stock": 65,
        "rating": 4.5,
        "numReviews": 19,
    },
    # Accessories (8)
    {
        "title": "Wildcraft Laptop Backpack 25L",
        "description": "Water-resistant office and college backpack with padded 15.6-inch laptop compartment and rain cover.",
        "price": 1799.0,
        "category": "Accessories",
        "stock": 32,
        "rating": 4.7,
        "numReviews": 25,
    },
    {
        "title": "Men's Genuine Leather Wallet",
        "description": "Slim RFID-protected genuine leather bifold wallet with multiple card slots and coin pocket.",
        "price": 899.0,
        "category": "Accessories",
        "stock": 44,
        "rating": 4.6,
        "numReviews": 21,
    },
    {
        "title": "Mi 10000mAh Power Bank",
        "description": "Compact 22.5W fast-charging 10000mAh lithium polymer power bank with dual USB-A and USB-C ports.",
        "price": 1299.0,
        "category": "Accessories",
        "stock": 50,
        "rating": 4.7,
        "numReviews": 35,
    },
    {
        "title": "Safari Cabin Trolley Bag",
        "description": "Lightweight polycarbonate 55cm cabin suitcase with number lock and 360-degree 4-wheel spinner.",
        "price": 3499.0,
        "category": "Accessories",
        "stock": 18,
        "rating": 4.6,
        "numReviews": 14,
    },
    {
        "title": "Padded Laptop Sleeve 15-inch",
        "description": "Soft fleece-lined splashproof laptop sleeve with front charger pocket for 15-inch notebooks.",
        "price": 799.0,
        "category": "Accessories",
        "stock": 40,
        "rating": 4.5,
        "numReviews": 12,
    },
    {
        "title": "Metal Smartwatch Strap",
        "description": "Stainless steel magnetic Milanese replacement watch strap compatible with 20mm and 22mm smartwatches.",
        "price": 999.0,
        "category": "Accessories",
        "stock": 36,
        "rating": 4.5,
        "numReviews": 10,
    },
    {
        "title": "Silicone Mobile Back Cover",
        "description": "Shockproof soft-touch liquid silicone phone cover with microfiber lining and raised camera edge.",
        "price": 499.0,
        "category": "Accessories",
        "stock": 75,
        "rating": 4.5,
        "numReviews": 23,
    },
    {
        "title": "Foldable Aluminium Laptop Stand",
        "description": "Portable 6-angle adjustable ergonomic aluminium stand keeping laptops cool and posture upright.",
        "price": 1199.0,
        "category": "Accessories",
        "stock": 34,
        "rating": 4.6,
        "numReviews": 18,
    },
    # Books (8)
    {
        "title": "Atomic Habits Book",
        "description": "James Clear's bestselling guide on building good habits, breaking bad ones, and tiny daily improvements.",
        "price": 499.0,
        "category": "Books",
        "stock": 60,
        "rating": 4.9,
        "numReviews": 48,
    },
    {
        "title": "Ikigai Book",
        "description": "The Japanese secret to a long, joyful, and purposeful life—international paperback bestseller.",
        "price": 349.0,
        "category": "Books",
        "stock": 55,
        "rating": 4.8,
        "numReviews": 39,
    },
    {
        "title": "Rich Dad Poor Dad Book",
        "description": "Robert Kiyosaki's classic personal finance book on money management, assets, and investing.",
        "price": 399.0,
        "category": "Books",
        "stock": 58,
        "rating": 4.8,
        "numReviews": 44,
    },
    {
        "title": "The Psychology of Money Book",
        "description": "Timeless lessons on wealth, saving, and financial decision-making by Morgan Housel.",
        "price": 359.0,
        "category": "Books",
        "stock": 62,
        "rating": 4.8,
        "numReviews": 41,
    },
    {
        "title": "Deep Work Book",
        "description": "Cal Newport's practical rules for focused productivity and distraction-free learning.",
        "price": 449.0,
        "category": "Books",
        "stock": 44,
        "rating": 4.7,
        "numReviews": 21,
    },
    {
        "title": "The Alchemist Book",
        "description": "Paulo Coelho's inspiring story about following your dreams and discovering destiny.",
        "price": 299.0,
        "category": "Books",
        "stock": 65,
        "rating": 4.8,
        "numReviews": 37,
    },
    {
        "title": "Python Programming Book",
        "description": "Beginner-friendly hands-on guide to Python coding, data handling, and real-world projects.",
        "price": 899.0,
        "category": "Books",
        "stock": 35,
        "rating": 4.8,
        "numReviews": 19,
    },
    {
        "title": "Wings of Fire Book",
        "description": "Autobiography of Dr. A.P.J. Abdul Kalam sharing his inspiring journey in science and India's space program.",
        "price": 299.0,
        "category": "Books",
        "stock": 70,
        "rating": 4.9,
        "numReviews": 52,
    },
]


async def reset_demo_data(db) -> None:
    demo_emails = [u["email"].lower() for u in DEMO_USERS]
    demo_users = await db["users"].find({"email": {"$in": demo_emails}}).to_list(length=20)
    demo_user_ids = [str(u["_id"]) for u in demo_users]

    if demo_user_ids:
        await db["users"].delete_many({"_id": {"$in": [u["_id"] for u in demo_users]}})
        await db["carts"].delete_many({"user_id": {"$in": demo_user_ids}})
        await db["orders"].delete_many({"user_id": {"$in": demo_user_ids}})
        await db["reviews"].delete_many({"user_id": {"$in": demo_user_ids}})
        await db["products"].delete_many({"seller_id": {"$in": demo_user_ids}})

    await db["orders"].delete_many({"shipping_address": DEMO_MARKER_ADDRESS})


async def _resolve_image_for_seed(p: dict, sem: asyncio.Semaphore) -> list[str]:
    async with sem:
        await asyncio.sleep(0.15)
        detected = await detect_product_image(p["title"], p["category"])
        return detected.get("candidates") or [detected["imageUrl"]]


async def seed_demo_data(reset: bool = False) -> None:
    await connect_to_mongo()
    db = get_database()
    now = datetime.now(timezone.utc)

    if reset:
        await reset_demo_data(db)

    # Remove generic synthetic "Sample Product ..." entries if present
    await db["products"].delete_many({"title": {"$regex": "^Sample Product "}})
    await db["products"].delete_many({"name": {"$regex": "^Sample Product "}})

    # 1. Seed / fetch demo users
    user_map: dict[str, dict] = {}
    for u in DEMO_USERS:
        email = u["email"].lower()
        existing = await db["users"].find_one({"email": email})
        if existing:
            user_map[u["role"]] = existing
        else:
            doc = {
                "name": u["name"],
                "email": email,
                "password": get_password_hash(u["password_plain"]),
                "role": u["role"],
                "createdAt": now,
            }
            res = await db["users"].insert_one(doc)
            doc["_id"] = res.inserted_id
            user_map[u["role"]] = doc

    seller_id = str(user_map["seller"]["_id"])
    customer_id = str(user_map["customer"]["_id"])
    customer_name = user_map["customer"]["name"]

    # 2. Remove previous demo products from this seller that are no longer in DEMO_PRODUCTS
    new_titles = [p["title"] for p in DEMO_PRODUCTS]
    await db["products"].delete_many({"title": {"$nin": new_titles}, "seller_id": seller_id})

    # 3. Resolve distinct real web images for all 50 products
    sem = asyncio.Semaphore(3)
    candidate_lists = await asyncio.gather(
        *(_resolve_image_for_seed(p, sem) for p in DEMO_PRODUCTS)
    )

    used_urls: set[str] = set()
    resolved_images: list[str] = []
    for candidates in candidate_lists:
        chosen = next((c for c in candidates if c not in used_urls), candidates[0])
        used_urls.add(chosen)
        resolved_images.append(chosen)

    # 4. Seed / update 50 real products across all categories
    seeded_products: list[dict] = []
    for p, img_url in zip(DEMO_PRODUCTS, resolved_images):
        existing_prod = await db["products"].find_one(
            {"title": p["title"], "seller_id": seller_id}
        )
        if existing_prod:
            await db["products"].update_one(
                {"_id": existing_prod["_id"]},
                {
                    "$set": {
                        "description": p["description"],
                        "price": p["price"],
                        "category": p["category"],
                        "stock": p["stock"],
                        "imageUrl": img_url,
                    }
                },
            )
            existing_prod["imageUrl"] = img_url
            seeded_products.append(existing_prod)
        else:
            doc = {
                "title": p["title"],
                "description": p["description"],
                "price": p["price"],
                "category": p["category"],
                "stock": p["stock"],
                "imageUrl": img_url,
                "seller_id": seller_id,
                "rating": p.get("rating", 4.5),
                "numReviews": p.get("numReviews", 10),
                "createdAt": now,
            }
            res = await db["products"].insert_one(doc)
            doc["_id"] = res.inserted_id
            seeded_products.append(doc)

    # 4. Seed sample review on first product if none exists
    first_prod = seeded_products[0]
    first_prod_id = str(first_prod["_id"])
    existing_review = await db["reviews"].find_one(
        {"product_id": first_prod_id, "user_id": customer_id}
    )
    if not existing_review:
        await db["reviews"].insert_one(
            {
                "product_id": first_prod_id,
                "user_id": customer_id,
                "user_name": customer_name,
                "rating": 5,
                "comment": "Exceptional active noise cancelling and super comfortable for long work sessions.",
                "createdAt": now,
            }
        )

    # 5. Seed sample order for demo customer
    existing_order = await db["orders"].find_one(
        {"user_id": customer_id, "shipping_address": DEMO_MARKER_ADDRESS}
    )
    if not existing_order and len(seeded_products) >= 2:
        second_prod = seeded_products[1]
        order_items = [
            {
                "product_id": str(second_prod["_id"]),
                "title": second_prod["title"],
                "price": float(second_prod["price"]),
                "quantity": 1,
            }
        ]
        total = round(sum(item["price"] * item["quantity"] for item in order_items), 2)
        await db["orders"].insert_one(
            {
                "user_id": customer_id,
                "items": order_items,
                "total_amount": total,
                "shipping_address": DEMO_MARKER_ADDRESS,
                "payment_method": "UPI",
                "status": "Confirmed",
                "createdAt": now,
            }
        )

    print(f"Seed completed successfully! ({len(seeded_products)} real products across 6 categories)")
    for u in DEMO_USERS:
        print(f"  [{u['role']}] {u['email']} / {u['password_plain']}")

    await close_mongo_connection()


def parse_args() -> argparse.Namespace:
    parser = argparse.ArgumentParser(description="Seed SmartCart AI demo data.")
    parser.add_argument(
        "--reset",
        action="store_true",
        help="Remove existing demo records before re-seeding.",
    )
    return parser.parse_args()


if __name__ == "__main__":
    args = parse_args()
    asyncio.run(seed_demo_data(reset=args.reset))
