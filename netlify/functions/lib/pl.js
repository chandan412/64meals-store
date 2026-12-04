// Pine Labs Online helpers. Credentials come from Netlify env vars only.
const crypto = require("crypto");
const BASE = () => (process.env.PINELABS_BASE_URL || "https://pluraluat.v2.pinepg.in").replace(/\/+$/, "");
const hdrs = (extra) => Object.assign({ "Content-Type": "application/json", Accept: "application/json", "Request-ID": crypto.randomUUID(), "Request-Timestamp": new Date().toISOString() }, extra || {});
let cache = { token: null, exp: 0 };
async function getToken() {
  const id = process.env.PINELABS_CLIENT_ID, sec = process.env.PINELABS_CLIENT_SECRET;
  if (!id || !sec) throw Object.assign(new Error("unconfigured"), { code: "unconfigured" });
  if (cache.token && Date.now() < cache.exp - 60000) return cache.token;
  const r = await fetch(BASE() + "/api/auth/v1/token", { method: "POST", headers: hdrs(), body: JSON.stringify({ client_id: id, client_secret: sec, grant_type: "client_credentials" }) });
  const d = await r.json().catch(() => ({}));
  if (!r.ok || !d.access_token) throw Object.assign(new Error("token"), { code: "token", status: r.status });
  cache = { token: d.access_token, exp: d.expires_at ? Date.parse(d.expires_at) || Date.now() + 600000 : Date.now() + 600000 };
  return cache.token;
}
async function api(method, path, body) {
  const tok = await getToken();
  const r = await fetch(BASE() + path, { method, headers: hdrs({ Authorization: "Bearer " + tok }), body: body ? JSON.stringify(body) : undefined });
  const d = await r.json().catch(() => ({}));
  return { status: r.status, data: d };
}
const prices = {"Bikaneri Bhujia":199,"Agra Petha":249,"Banana Chips":179,"Kashmiri Kesar":449,"Rasgulla Tin":299,"Khakhra Mix":229,"Kolhapuri Masala":189,"Kumbakonam Filter Coffee":349,"Mysore Pak":329,"Chhena Poda Mix":259,"Assam Tea":299,"Khaja Mini Pack":49,"Indori Mini Namkeen":50,"Rewari Gajak Pack":49,"Guntur Chilli Peanuts":50};
const j = (c, b, h) => ({ statusCode: c, headers: Object.assign({ "Content-Type": "application/json" }, h || {}), body: JSON.stringify(b) });
module.exports = { getToken, api, prices, j, crypto };
