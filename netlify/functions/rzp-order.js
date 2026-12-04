// Creates a Razorpay order server-side. Keys come from Netlify env vars only.
const https = require("https");
const prices = {"Bikaneri Bhujia":199,"Agra Petha":249,"Banana Chips":179,"Kashmiri Kesar":449,"Rasgulla Tin":299,"Khakhra Mix":229,"Kolhapuri Masala":189,"Kumbakonam Filter Coffee":349,"Mysore Pak":329,"Chhena Poda Mix":259,"Assam Tea":299,"Khaja Mini Pack":49,"Indori Mini Namkeen":50,"Rewari Gajak Pack":49,"Guntur Chilli Peanuts":50};
const j = (c, b) => ({ statusCode: c, headers: { "Content-Type": "application/json" }, body: JSON.stringify(b) });
exports.handler = async (event) => {
  if (event.httpMethod !== "POST") return j(405, { error: "method" });
  const id = process.env.RAZORPAY_KEY_ID, sec = process.env.RAZORPAY_KEY_SECRET;
  if (!id || !sec) return j(503, { error: "unavailable" });
  let b; try { b = JSON.parse(event.body || "{}"); } catch { return j(400, { error: "bad" }); }
  let sub = 0;
  for (const it of b.items || []) { const p = prices[it.name]; const q = parseInt(it.qty, 10); if (!p || !(q > 0 && q < 50)) return j(400, { error: "bad item" }); sub += p * q; }
  if (sub < 299) return j(400, { error: "min" });
  const total = sub + (sub >= 999 ? 0 : 60);
  const payload = JSON.stringify({ amount: total * 100, currency: "INR", receipt: String(b.receipt || "").slice(0, 40) });
  return new Promise((res) => {
    const rq = https.request({ hostname: "api.razorpay.com", path: "/v1/orders", method: "POST", headers: { "Content-Type": "application/json", "Content-Length": Buffer.byteLength(payload), Authorization: "Basic " + Buffer.from(id + ":" + sec).toString("base64") } }, (r) => {
      let d = ""; r.on("data", (c) => (d += c)); r.on("end", () => {
        try { const o = JSON.parse(d); if (r.statusCode === 200 && o.id) res(j(200, { id: o.id, amount: o.amount, key_id: id })); else res(j(502, { error: "razorpay_refused", detail: (o.error && o.error.description) || String(r.statusCode) })); } catch { res(j(502, { error: "razorpay_refused" })); }
      });
    });
    rq.on("error", () => res(j(502, { error: "razorpay_unreachable" })));
    rq.write(payload); rq.end();
  });
};

