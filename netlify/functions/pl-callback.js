// Customer lands here after Pine Labs checkout (GET or POST). Nothing here is trusted:
// we just send the customer back to the store, which verifies the order via pl-verify.
exports.handler = async (event) => {
  const q = event.queryStringParameters || {};
  const ref = String(q.ref || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
  const s = q.s === "ok" ? "ok" : "fail";
  return { statusCode: 303, headers: { Location: "/?pl=" + s + "&oid=" + encodeURIComponent(ref), "Cache-Control": "no-store" }, body: "" };
};
