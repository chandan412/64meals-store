// Paytm Payment Gateway helpers (staging + production).
// Credentials come from Netlify env vars only: PAYTM_MID, PAYTM_MERCHANT_KEY,
// PAYTM_WEBSITE (WEBSTAGING in staging), PAYTM_ENV ("staging" | "production").
// Checksum algorithm mirrors Paytm's own paytmchecksum utility: AES-128-CBC of
// sha256(params + "|" + salt) + salt, IV "@@@@&&&&####$$$$", key = merchant key.
const crypto = require("crypto");

const IV = "@@@@&&&&####$$$$";
const isProd = () => (process.env.PAYTM_ENV || "staging") === "production";
const HOST = () => (isProd() ? "https://secure.paytmpayments.com" : "https://securestage.paytmpayments.com");

const creds = () => {
  const mid = process.env.PAYTM_MID;
  const key = process.env.PAYTM_MERCHANT_KEY;
  const website = process.env.PAYTM_WEBSITE || "WEBSTAGING";
  if (!mid || !key) throw Object.assign(new Error("unconfigured"), { code: "unconfigured" });
  if (Buffer.byteLength(key, "utf8") !== 16) throw Object.assign(new Error("bad key length"), { code: "unconfigured" });
  return { mid, key, website };
};

const sha256 = (s) => crypto.createHash("sha256").update(s).digest("hex");
const encrypt = (input, key) => {
  const c = crypto.createCipheriv("AES-128-CBC", Buffer.from(key, "utf8"), Buffer.from(IV, "utf8"));
  return c.update(input, "binary", "base64") + c.final("base64");
};
const decrypt = (enc, key) => {
  const d = crypto.createDecipheriv("AES-128-CBC", Buffer.from(key, "utf8"), Buffer.from(IV, "utf8"));
  return d.update(enc, "base64", "binary") + d.final("binary");
};

// Paytm sorts parameter names and joins the values with "|".
const stringByParams = (params) =>
  Object.keys(params).sort().map((k) => {
    const v = params[k];
    if (v === null || v === undefined) return "";
    const s = String(v);
    return s.toLowerCase() === "null" ? "" : s;
  }).join("|");

const salt4 = () => crypto.randomBytes(3).toString("base64"); // 4 characters
const calculateHash = (params, salt) => sha256(params + "|" + salt) + salt;

const generateSignature = (params, key) => {
  const str = typeof params === "string" ? params : stringByParams(params);
  const salt = salt4();
  return encrypt(calculateHash(str, salt), key);
};

const verifySignature = (params, key, checksum) => {
  if (!checksum) return false;
  let str;
  if (typeof params === "string") {
    str = params;
  } else {
    const p = Object.assign({}, params);
    delete p.CHECKSUMHASH;
    delete p.signature;
    str = stringByParams(p);
  }
  let plain;
  try { plain = decrypt(checksum, key); } catch (_) { return false; }
  if (!plain || plain.length < 5) return false;
  const salt = plain.slice(-4);
  const want = calculateHash(str, salt);
  const a = Buffer.from(want), b = Buffer.from(plain);
  return a.length === b.length && crypto.timingSafeEqual(a, b);
};

// Signed POST to a Paytm JSON API. Paytm's current contract is the envelope
// {"body": {...}, "head": {"signature": <checksum of the body JSON string>}};
// the signature must cover the exact bytes of the body, so sign then embed.
const api = async (path, bodyObj, key) => {
  const bodyStr = JSON.stringify(bodyObj);
  const payload = JSON.stringify({ body: bodyObj, head: { signature: generateSignature(bodyStr, key) } });
  const r = await fetch(HOST() + path, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: payload
  });
  const d = await r.json().catch(() => ({}));
  return { http: r.status, data: d };
};

const prices = {"Bikaneri Bhujia":199,"Agra Petha":249,"Banana Chips":179,"Kashmiri Kesar":449,"Rasgulla Tin":299,"Khakhra Mix":229,"Kolhapuri Masala":189,"Kumbakonam Filter Coffee":349,"Mysore Pak":329,"Chhena Poda Mix":259,"Assam Tea":299,"Khaja Mini Pack":49,"Indori Mini Namkeen":50,"Rewari Gajak Pack":49,"Guntur Chilli Peanuts":50};
const j = (c, b, h) => ({ statusCode: c, headers: Object.assign({ "Content-Type": "application/json", "Cache-Control": "no-store" }, h || {}), body: JSON.stringify(b) });

module.exports = { HOST, isProd, creds, sha256, generateSignature, verifySignature, stringByParams, api, prices, j };
