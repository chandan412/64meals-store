// Offline sanity check for the Paytm checksum helpers. No network, no real keys.
// Run: node scripts/paytm-selftest.js
process.env.PAYTM_MID = "DUMMY00000000000000";
process.env.PAYTM_MERCHANT_KEY = "abcdefgh12345678"; // 16 chars, dummy
const assert = require("assert");
const { creds, generateSignature, verifySignature, stringByParams } = require("../netlify/functions/lib/paytm");

const c = creds();
assert.strictEqual(c.mid, "DUMMY00000000000000");
assert.strictEqual(c.website, "WEBSTAGING");

// 1. Object signature round-trips.
const params = { ORDER_ID: "64MABC123", TXN_AMOUNT: "299.00", MID: c.mid, STATUS: "TXN_SUCCESS" };
const sig = generateSignature(params, c.key);
assert.strictEqual(typeof sig, "string");
assert.ok(sig.length > 20);
assert.strictEqual(verifySignature(params, c.key, sig), true, "valid checksum must verify");

// 2. Tampering breaks it.
assert.strictEqual(verifySignature({ ...params, TXN_AMOUNT: "1.00" }, c.key, sig), false, "tampered amount must fail");
assert.strictEqual(verifySignature(params, c.key, "not-a-checksum"), false, "garbage checksum must fail");
assert.strictEqual(verifySignature(params, c.key, undefined), false, "missing checksum must fail");

// 3. JSON body signature (used for initiateTransaction / order status).
const body = JSON.stringify({ body: { mid: c.mid, orderId: "64MABC123", txnAmount: { value: "299.00", currency: "INR" } } });
const jsig = generateSignature(body, c.key);
assert.strictEqual(verifySignature(body, c.key, jsig), true, "json body checksum must verify");
assert.strictEqual(verifySignature(body.replace("299.00", "1.00"), c.key, jsig), false, "tampered body must fail");

// 4. Parameter string: sorted keys, pipe separated, null -> empty.
assert.strictEqual(stringByParams({ b: "2", a: "1", c: null }), "1|2|");

// 5. Key length guard.
process.env.PAYTM_MERCHANT_KEY = "tooshort";
assert.throws(() => creds(), (e) => e.code === "unconfigured");

console.log("paytm selftest: all checks passed");
