// Offline harness for the Paytm functions: stubs fetch, no network, dummy keys.
// Run: node scripts/paytm-function-test.js
process.env.PAYTM_MID = "DUMMY00000000000000";
process.env.PAYTM_MERCHANT_KEY = "abcdefgh12345678";
process.env.PAYTM_WEBSITE = "WEBSTAGING";
process.env.PAYTM_ENV = "staging";
process.env.PAYTM_ENABLED = "1";

const assert = require("assert");
const { generateSignature } = require("../netlify/functions/lib/paytm");
const order = require("../netlify/functions/paytm-order");
const status = require("../netlify/functions/paytm-status");
const callback = require("../netlify/functions/paytm-callback");
const webhook = require("../netlify/functions/paytm-webhook");
const flag = require("../netlify/functions/paytm-flag");

let calls = [];
let reply = {};
global.fetch = async (url, opts) => {
  calls.push({ url: String(url), opts });
  return { status: 200, json: async () => reply };
};

const ev = (o) => Object.assign({ httpMethod: "POST", body: null, queryStringParameters: null, headers: {} }, o);
const items = [{ name: "Bikaneri Bhujia", qty: 2 }]; // 199*2 = 398 -> +60 shipping = 458

(async () => {
  reply = { head: {}, body: { resultInfo: { resultCode: "0000", resultStatus: "S" }, txnToken: "TKN123", orderId: "64MTEST1" } };
  let r = await order.handler(ev({ body: JSON.stringify({ items, receipt: "64MTEST1", customer: { name: "A B", phone: "9876543210", email: "a@b.co" } }) }));
  let b = JSON.parse(r.body);
  assert.strictEqual(r.statusCode, 200);
  assert.strictEqual(b.txnToken, "TKN123");
  assert.strictEqual(b.amount, 45800, "amount must be recomputed server-side in paise");
  assert.ok(b.script.startsWith("https://securestage.paytmpayments.com/merchantpgpui/checkoutjs/merchants/"));
  const call = calls.pop();
  assert.ok(call.url.includes("/theia/api/v1/initiateTransaction?mid=DUMMY00000000000000&orderId=64MTEST1"), call.url);
  const sentPayload = JSON.parse(call.opts.body);
  assert.ok(sentPayload.head && sentPayload.head.signature, "request body must carry the signature in head");
  const sentBody = sentPayload.body;
  assert.strictEqual(sentBody.txnAmount.value, "458.00");
  assert.strictEqual(sentBody.websiteName, "WEBSTAGING");

  r = await order.handler(ev({ body: JSON.stringify({ items: [{ name: "Khaja Mini Pack", qty: 1 }], receipt: "64MX" }) }));
  assert.strictEqual(r.statusCode, 400);
  r = await order.handler(ev({ body: JSON.stringify({ items: [{ name: "Nope", qty: 1 }], receipt: "64MX" }) }));
  assert.strictEqual(r.statusCode, 400);

  reply = { body: { resultInfo: { resultCode: "501", resultMsg: "Invalid" } } };
  r = await order.handler(ev({ body: JSON.stringify({ items, receipt: "64MTEST2" }) }));
  assert.strictEqual(r.statusCode, 502);
  assert.strictEqual(JSON.parse(r.body).error, "no_token");
  calls.pop();

  reply = { body: { resultInfo: { resultStatus: "TXN_SUCCESS", resultCode: "01", resultMsg: "Txn Success" }, orderId: "64MTEST1", txnId: "2026122212345", txnAmount: "458.00", paymentMode: "UPI" } };
  r = await status.handler(ev({ httpMethod: "GET", queryStringParameters: { orderId: "64MTEST1" } }));
  b = JSON.parse(r.body);
  assert.strictEqual(b.status, "TXN_SUCCESS");
  assert.strictEqual(b.amount, 45800);
  assert.strictEqual(b.txnId, "2026122212345");
  assert.ok(calls.pop().url.endsWith("/v3/order/status"));

  reply = { body: {} };
  r = await status.handler(ev({ httpMethod: "GET", queryStringParameters: { orderId: "64MNOPE" } }));
  assert.strictEqual(r.statusCode, 502);

  r = await callback.handler(ev({ body: "ORDERID=64MTEST1&STATUS=TXN_SUCCESS" }));
  assert.ok(r.headers.Location.includes("paytm=fail"), r.headers.Location);

  const params = { ORDERID: "64MTEST1", STATUS: "TXN_SUCCESS", TXNAMOUNT: "458.00", MID: process.env.PAYTM_MID };
  const signed = Object.assign({}, params, { CHECKSUMHASH: generateSignature(params, process.env.PAYTM_MERCHANT_KEY) });
  r = await callback.handler(ev({ body: new URLSearchParams(signed).toString() }));
  assert.ok(r.headers.Location.includes("paytm=ok"), r.headers.Location);
  assert.ok(r.headers.Location.includes("oid=64MTEST1"), r.headers.Location);

  const p2 = { ORDERID: "64MTEST1", STATUS: "TXN_FAILURE", MID: process.env.PAYTM_MID };
  const s2 = Object.assign({}, p2, { CHECKSUMHASH: generateSignature(p2, process.env.PAYTM_MERCHANT_KEY) });
  r = await callback.handler(ev({ body: new URLSearchParams(s2).toString() }));
  assert.ok(r.headers.Location.includes("paytm=fail"));

  r = await webhook.handler(ev({ body: "ORDERID=64MTEST1&STATUS=TXN_SUCCESS" }));
  assert.strictEqual(r.statusCode, 401);
  r = await webhook.handler(ev({ body: new URLSearchParams(signed).toString() }));
  assert.strictEqual(r.statusCode, 200);

  r = await flag.handler({});
  assert.strictEqual(JSON.parse(r.body).enabled, true);
  process.env.PAYTM_ENABLED = "0";
  r = await flag.handler({});
  assert.strictEqual(JSON.parse(r.body).enabled, false);

  delete process.env.PAYTM_MERCHANT_KEY;
  r = await order.handler(ev({ body: JSON.stringify({ items, receipt: "64MTEST3" }) }));
  assert.strictEqual(r.statusCode, 503);

  console.log("paytm function tests: all checks passed");
})().catch((e) => { console.error(e); process.exit(1); });
