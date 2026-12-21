export const services = [
  {
    path: "/services/emergency",
    title: "Emergency",
    source: "emergencyCases",
    summary: (rows) => [
      ["Awaiting assessment", count(rows, "Awaiting assessment")],
      ["Under observation", count(rows, "Observation")],
    ],
  },
  {
    path: "/services/laboratory",
    title: "Laboratory",
    source: "labOrders",
    summary: (rows) => [
      [
        "Pending orders",
        rows.filter((r) => !["Released", "Rejected"].includes(r.status)).length,
      ],
      ["Reports released", count(rows, "Released")],
    ],
  },
  {
    path: "/services/pharmacy-stock",
    title: "Pharmacy stock",
    source: "medicines",
    summary: (rows) => [
      ["Low stock", count(rows, "Low stock")],
      ["Out of stock", count(rows, "Out of stock")],
    ],
  },
];
function count(rows, status) {
  return rows.filter((r) => r.status === status).length;
}
