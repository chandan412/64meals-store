// Creates a Pine Labs hosted-checkout order. Prices are recomputed server-side.
const { api, prices, j } = require("./lib/pl");
const SITE = "https://64meals.co";
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return j(405, { error: "method" });
  let b; try { b = JSON.parse(event.body || "{}"); } catch { return j(400, { error: "bad" }); }
  let sub = 0;
  for (const it of b.items || []) { const p = prices[it.name]; const q = parseInt(it.qty, 10); if (!p || !(q > 0 && q < 50)) return j(400, { error: "bad item" }); sub += p * q; }
  if (sub < 299) return j(400, { error: "min" });
  const total = sub + (sub >= 999 ? 0 : 60);
  const ref = String(b.receipt || "").replace(/[^A-Za-z0-9_-]/g, "").slice(0, 40);
  if (!ref) return j(400, { error: "bad ref" });
  const c = b.customer || {};
  const nm = String(c.name || "Customer").trim().split(/\s+/);
  const first = nm[0].slice(0, 40), last = (nm.slice(1).join(" ") || "-").slice(0, 40);
  const addr = { address1: String(c.address || "").slice(0, 100), pincode: String(c.pincode || ""), city: String(c.state || ""), state: String(c.state || ""), country: "India", full_name: String(c.name || "").slice(0, 80) };
  const customer = { first_name: first, last_name: last, mobile_number: String(c.phone || ""), country_code: "91", billing_address: Object.assign({ address_category: "billing" }, addr), shipping_address: Object.assign({ address_category: "shipping" }, addr) };
  if (c.email) customer.email_id = String(c.email);
  const body = {
    merchant_order_reference: ref,
    order_amount: { value: total * 100, currency: "INR" },
    integration_mode: "REDIRECT",
    pre_auth: false,
    allowed_payment_methods: ["CARD", "UPI", "NETBANKING", "WALLET"],
    notes: ("64meals " + (b.items || []).map((i) => i.qty + "x" + i.name).join(", ")).slice(0, 180),
    callback_url: SITE + "/.netlify/functions/pl-callback?ref=" + encodeURIComponent(ref) + "&s=ok",
    failure_callback_url: SITE + "/.netlify/functions/pl-callback?ref=" + encodeURIComponent(ref) + "&s=fail",
    purchase_details: { customer }
  };
  try {
    const r = await api("POST", "/api/checkout/v1/orders", body);
    if (r.status === 200 && r.data && r.data.redirect_url) return j(200, { order_id: r.data.order_id, redirect_url: r.data.redirect_url, amount: total * 100 });
    console.log("pl-order refused", r.status, JSON.stringify(r.data).slice(0, 300));
    return j(502, { error: "pine_refused" });
  } catch (e) {
    console.log("pl-order error", e.code || e.message);
    return j(e.code === "unconfigured" ? 503 : 502, { error: e.code || "pine_unreachable" });
  }
};
