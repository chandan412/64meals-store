// Creates a Paytm order and returns a txnToken for JS Checkout. Prices are recomputed server-side.
// The merchant key never leaves the server: PAYTM_MID / PAYTM_MERCHANT_KEY / PAYTM_WEBSITE / PAYTM_ENV.
const { HOST, creds, api, prices, j } = require("./lib/paytm");
const SITE = "https://64meals.co";
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return j(405, { error: "method" });
  let b; try { b = JSON.parse(event.body || "{}"); } catch { return j(400, { error: "bad" }); }
  let c; try { c = creds(); } catch (e) { return j(503, { error: "unconfigured" }); }
  let sub = 0;
  for (const it of b.items || []) { const p = prices[it.name]; const q = parseInt(it.qty, 10); if (!p || !(q > 0 && q < 50)) return j(400, { error: "bad item" }); sub += p * q; }
  if (sub < 299) return j(400, { error: "min" });
  const total = sub + (sub >= 999 ? 0 : 60);
  const oid = String(b.receipt || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
  if (!oid) return j(400, { error: "bad ref" });
  const cu = b.customer || {};
  const phone = String(cu.phone || "").replace(/\D/g, "").slice(-10);
  const email = /^\S+@\S+\.\S+$/.test(String(cu.email || "")) ? String(cu.email).slice(0, 80) : "orders@64meals.co";
  const body = {
    body: {
      requestType: "Payment",
      mid: c.mid,
      websiteName: c.website,
      orderId: oid,
      callbackUrl: SITE + "/.netlify/functions/paytm-callback?oid=" + encodeURIComponent(oid),
      txnAmount: { value: total.toFixed(2), currency: "INR" },
      userInfo: { custId: oid, mobile: phone, email }
    }
  };
  try {
    const { http, data } = await api("/theia/api/v1/initiateTransaction?mid=" + encodeURIComponent(c.mid) + "&orderId=" + encodeURIComponent(oid), body, c.key);
    const rb = (data && data.body) || {};
    const ri = rb.resultInfo || {};
    if (!rb.txnToken) return j(502, { error: "no_token", code: ri.resultCode || "", message: ri.resultMsg || "", http });
    return j(200, { orderId: oid, txnToken: rb.txnToken, mid: c.mid, amount: total * 100, script: HOST() + "/merchantpgpui/checkoutjs/merchants/" + c.mid + ".js" });
  } catch (e) { return j(502, { error: "unreachable" }); }
};
