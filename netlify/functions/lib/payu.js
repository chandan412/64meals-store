// PayU helpers. Key and salt come from Netlify env vars only (PAYU_KEY, PAYU_SALT).
const crypto = require("crypto");
const prod = () => (process.env.PAYU_ENV || "production") === "production";
const PAY_URL = () => (prod() ? "https://secure.payu.in/_payment" : "https://test.payu.in/_payment");
const INFO_URL = () => (prod() ? "https://info.payu.in/merchant/postservice.php?form=2" : "https://test.payu.in/merchant/postservice.php?form=2");
const sha = (s) => crypto.createHash("sha512").update(s).digest("hex");
const creds = () => {
  const key = process.env.PAYU_KEY, salt = process.env.PAYU_SALT;
  if (!key || !salt) throw Object.assign(new Error("unconfigured"), { code: "unconfigured" });
  return { key, salt };
};
const prices = {"Bikaneri Bhujia":199,"Agra Petha":249,"Banana Chips":179,"Kashmiri Kesar":449,"Rasgulla Tin":299,"Khakhra Mix":229,"Kolhapuri Masala":189,"Kumbakonam Filter Coffee":349,"Mysore Pak":329,"Chhena Poda Mix":259,"Assam Tea":299,"Khaja Mini Pack":49,"Indori Mini Namkeen":50,"Rewari Gajak Pack":49,"Guntur Chilli Peanuts":50};
const j = (c, b, h) => ({ statusCode: c, headers: Object.assign({ "Content-Type": "application/json" }, h || {}), body: JSON.stringify(b) });
module.exports = { PAY_URL, INFO_URL, sha, creds, prices, j };
