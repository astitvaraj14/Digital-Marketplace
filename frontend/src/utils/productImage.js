export const DEFAULT_PRODUCT_IMAGE = "/products/smartwatch.jpg";

const CATEGORY_POOLS = {
  electronics: [
    "/products/smartwatch.jpg",
    "/products/keyboard.jpg",
    "/products/headphones.jpg",
  ],
  fitness: [
    "/products/backpack.jpg",
    "/products/smartwatch.jpg",
    "/products/apparel.jpg",
  ],
  kitchen: ["/products/carafe.jpg"],
  home: ["/products/carafe.jpg"],
  apparel: ["/products/apparel.jpg", "/products/backpack.jpg"],
  books: ["/products/books.jpg"],
  accessories: ["/products/backpack.jpg", "/products/smartwatch.jpg"],
};

const ALL_IMAGES = [
  "/products/headphones.jpg",
  "/products/keyboard.jpg",
  "/products/carafe.jpg",
  "/products/backpack.jpg",
  "/products/smartwatch.jpg",
  "/products/apparel.jpg",
  "/products/books.jpg",
];

function hashPick(seedStr, pool) {
  let hash = 0;
  for (let i = 0; i < seedStr.length; i += 1) {
    hash = (hash * 31 + seedStr.charCodeAt(i)) >>> 0;
  }
  return pool[hash % pool.length];
}

export function resolveFallbackImage(product) {
  const title = (
    product?.title ||
    product?.name ||
    product?.productId?.title ||
    product?.productId?.name ||
    ""
  ).toLowerCase();
  const category = (
    typeof product?.categoryId === "object"
      ? product.categoryId?.name
      : product?.category || ""
  ).toLowerCase();

  if (title.includes("keyboard")) return "/products/keyboard.jpg";
  if (title.includes("carafe") || title.includes("coffee")) return "/products/carafe.jpg";
  if (title.includes("backpack") || title.includes("bag")) return "/products/backpack.jpg";
  if (title.includes("headphone")) return "/products/headphones.jpg";
  if (title.includes("watch")) return "/products/smartwatch.jpg";
  if (title.includes("book")) return "/products/books.jpg";

  const seed = `${product?.product_id || product?._id || product?.id || ""}-${title}`;
  for (const [key, pool] of Object.entries(CATEGORY_POOLS)) {
    if (category.includes(key)) {
      return hashPick(seed || key, pool);
    }
  }

  return hashPick(seed || "default", ALL_IMAGES);
}

export function resolveProductImage(product) {
  const raw = (
    product?.imageUrl ||
    product?.image ||
    product?.productId?.imageUrl ||
    product?.productId?.image ||
    ""
  ).trim();

  if (raw && !raw.includes("via.placeholder.com")) {
    return raw;
  }
  return resolveFallbackImage(product);
}
