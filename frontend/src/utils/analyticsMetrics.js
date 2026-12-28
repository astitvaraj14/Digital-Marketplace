function clampPct(value) {
  if (!Number.isFinite(value)) return 0;
  return Math.max(0, Math.min(100, Math.round(value)));
}

export function buildPerformanceMetrics({ products = [], orders = [], tickets = [] }) {
  const totalProducts = products.length;
  const inStockCount = products.filter((p) => Number(p.stock || 0) > 0).length;
  const stockHealthPct = totalProducts > 0 ? clampPct((inStockCount / totalProducts) * 100) : 0;

  const totalOrders = orders.length;
  const fulfilledCount = orders.filter(
    (o) => String(o.status || "").toLowerCase() !== "cancelled"
  ).length;
  const fulfillmentPct = totalOrders > 0 ? clampPct((fulfilledCount / totalOrders) * 100) : 100;

  const ratedProducts = products.filter((p) => Number(p.rating || 0) > 0);
  const avgRating =
    ratedProducts.length > 0
      ? ratedProducts.reduce((sum, p) => sum + Number(p.rating || 0), 0) / ratedProducts.length
      : 0;
  const ratingPct = ratedProducts.length > 0 ? clampPct((avgRating / 5) * 100) : 0;

  const totalTickets = tickets.length;
  const resolvedTickets = tickets.filter((t) =>
    ["resolved", "closed"].includes(String(t.status || "").toLowerCase())
  ).length;
  const supportPct = totalTickets > 0 ? clampPct((resolvedTickets / totalTickets) * 100) : 100;

  const metrics = [
    {
      label: "Stock Health",
      percentage: stockHealthPct,
      detail: `${inStockCount} of ${totalProducts} products in stock`,
    },
    {
      label: "Order Fulfillment",
      percentage: fulfillmentPct,
      detail:
        totalOrders > 0
          ? `${fulfilledCount} of ${totalOrders} orders active/fulfilled`
          : "No orders recorded yet",
    },
    {
      label: "Customer Rating",
      percentage: ratingPct,
      detail:
        ratedProducts.length > 0
          ? `${avgRating.toFixed(1)} / 5.0 avg across ${ratedProducts.length} rated item(s)`
          : "No customer ratings yet",
    },
    {
      label: "Support Resolution",
      percentage: supportPct,
      detail:
        totalTickets > 0
          ? `${resolvedTickets} of ${totalTickets} queries resolved`
          : "0 open support issues",
    },
  ];

  // Category share out of 100%
  const catMap = new Map();
  for (const p of products) {
    const cat = (p.category || "Uncategorized").trim();
    catMap.set(cat, (catMap.get(cat) || 0) + 1);
  }
  const categoryBreakdown = Array.from(catMap.entries()).map(([name, count]) => ({
    name,
    count,
    sharePct: totalProducts > 0 ? clampPct((count / totalProducts) * 100) : 0,
  }));

  return { metrics, categoryBreakdown };
}
