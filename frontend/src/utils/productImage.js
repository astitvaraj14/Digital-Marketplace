export const DEFAULT_PRODUCT_IMAGE = "/products/headphones.jpg";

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
  if (
    title.includes("carafe") ||
    title.includes("coffee") ||
    category.includes("kitchen")
  ) {
    return "/products/carafe.jpg";
  }
  if (
    title.includes("backpack") ||
    title.includes("bag") ||
    category.includes("accessor")
  ) {
    return "/products/backpack.jpg";
  }
  if (title.includes("headphone") || category.includes("electronic")) {
    return "/products/headphones.jpg";
  }
  return DEFAULT_PRODUCT_IMAGE;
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
