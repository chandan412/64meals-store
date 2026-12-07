// Builds a signed PayU hosted-checkout request. Prices are recomputed server-side.
const { PAY_URL, sha, creds, prices, j } = require("./lib/payu");
const SITE = "https://64meals.co";
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return j(405, { error: "method" });
  let b; try { b = JSON.parse(event.body || "{}"); } catch { return j(400, { error: "bad" }); }
  let c; try { c = creds(); } catch (e) { return j(503, { error: "unconfigured" }); }
  let sub = 0;
  for (const it of b.items || []) { const p = prices[it.name]; const q = parseInt(it.qty, 10); if (!p || !(q > 0 && q < 50)) return j(400, { error: "bad item" }); sub += p * q; }
  if (sub < 299) return j(400, { error: "min" });
  const total = sub + (sub >= 999 ? 0 : 60);
  const txnid = String(b.receipt || "").replace(/[^A-Za-z0-9]/g, "").slice(0, 40);
  if (!txnid) return j(400, { error: "bad ref" });
  const cu = b.customer || {};
  const amount = total.toFixed(2);
  const productinfo = "64meals order";
  const firstname = String(cu.name || "Customer").replace(/[^A-Za-z0-9 ]/g, "").trim().slice(0, 40) || "Customer";
  const email = /^\S+@\S+\.\S+$/.test(String(cu.email || "")) ? String(cu.email).slice(0, 80) : "orders@64meals.co";
  const phone = String(cu.phone || "").replace(/\D/g, "").slice(-10);
  const hash = sha([c.key, txnid, amount, productinfo, firstname, email, "", "", "", "", "", "", "", "", "", "", c.salt].join("|"));
  const fields = { key: c.key, txnid, amount, productinfo, firstname, email, phone, surl: SITE + "/.netlify/functions/payu-return?s=ok", furl: SITE + "/.netlify/functions/payu-return?s=fail", hash };
  return j(200, { action: PAY_URL(), fields, txnid, amount: total * 100 }, { "Cache-Control": "no-store" });
};
