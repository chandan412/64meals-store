# Paytm Payment Gateway (staging) — integration branch

Branch `paytm-staging`. Nothing here is live: the store keeps its current order (PayU → Pine Labs → Razorpay) unless `PAYTM_ENABLED=1` is set in the site's environment. Do not merge with that variable set until a staging payment has been run end to end.

## What it adds

| File | Job |
| --- | --- |
| `netlify/functions/lib/paytm.js` | Checksum (SHA256 + AES-128-CBC, Paytm's algorithm), env credentials, signed API calls, price table |
| `netlify/functions/paytm-order.js` | Recomputes the total server-side, calls `initiateTransaction`, returns a `txnToken` for JS Checkout |
| `netlify/functions/paytm-status.js` | Authoritative status through the v3 order status API. The only source of truth for "paid" |
| `netlify/functions/paytm-callback.js` | Where Paytm redirects the customer. Verifies `CHECKSUMHASH`, then sends them back to `/?paytm=ok|fail&oid=...` |
| `netlify/functions/paytm-webhook.js` | Server-to-server notification. Verifies the signature and returns 200; credits nothing yet (see below) |
| `netlify/functions/paytm-flag.js` | `{enabled:true}` only when `PAYTM_ENABLED=1` |
| `index.html` | Flag-gated checkout call, JS Checkout init/invoke, and a `paytmReturn()` handler for the redirect flow |
| `scripts/paytm-selftest.js` | Offline checksum checks (round trip, tamper, JSON body, key length) |
| `scripts/paytm-function-test.js` | Offline function tests with a stubbed Paytm (order, status, callback, webhook, flag, unconfigured) |

## Environment (Netlify site settings -> environment variables)

| Variable | Value |
| --- | --- |
| `PAYTM_MID` | merchant ID - test MID from the dashboard's API Keys page |
| `PAYTM_MERCHANT_KEY` | merchant key - test key, 16 characters |
| `PAYTM_WEBSITE` | `WEBSTAGING` for staging; the live website name once production keys are issued |
| `PAYTM_ENV` | `staging` (default) or `production` - picks `securestage.paytmpayments.com` vs `secure.paytmpayments.com` |
| `PAYTM_ENABLED` | `1` to offer Paytm at checkout, anything else to keep it off |

The key lives in the site environment only. It is never in `index.html`, never in this repo, and never returned by any function.

## Flow

1. Customer picks Pay online, the page posts the cart and a receipt id to `/.netlify/functions/paytm-order`.
2. That function prices the cart from its own table (the browser's prices are ignored), requires the Rs 299 minimum and adds Rs 60 shipping under Rs 999, then calls `initiateTransaction` and returns `{orderId, txnToken, mid, amount, script}`.
3. The page loads Paytm's checkout script for that MID and calls `Paytm.CheckoutJS.init(...).then(invoke)`.
4. On completion the page calls `/.netlify/functions/paytm-status?orderId=...`. Only `TXN_SUCCESS` with a matching amount marks the order paid, and only then is the order posted to Formspree - the same pattern as the PayU and Pine Labs legs.
5. `paytm-callback.js` covers payment methods that redirect: it verifies the checksum and returns the customer to the store, where the same status check decides the outcome.

## Test plan before this goes near customers

1. `node scripts/paytm-selftest.js && node scripts/paytm-function-test.js` - both must print "all checks passed".
2. Set the four `PAYTM_*` variables in a deploy preview, not production, with `PAYTM_ENABLED=1`.
3. Place a real test order and pay with Paytm's staging test instrument. Confirm the order ends on "Order placed", that `paytm-status` returned `TXN_SUCCESS`, and that Formspree received the order.
4. Deliberately abandon a payment and confirm the page says the payment did not go through and the order is not posted.
5. Check the Paytm dashboard shows the transaction against the same order id.

## Known gaps - read before go-live

- `initiateTransaction` is answered by Paytm staging with `resultCode 239 / "System Error"` for this MID (22 Dec 2026, test MID + `WEBSTAGING`, several payload shapes tried). The same credentials, host and signature envelope work on `/v3/order/status` (a fake order returns `334 Invalid Order Id` with a valid signed response), so the checksum, key, MID and host are correct; the refusal is on the payment-initiation side of the merchant account. Needs Paytm to confirm the test MID is enabled for payments before an end-to-end staging payment can be run.
- Live-verified contract (22 Dec 2026): host `https://securestage.paytmpayments.com`, envelope `{"body": {...}, "head": {"signature": <checksum of the body JSON string>}}`. The older `securegw-stage.paytm.in` host and the bare `signature` header are rejected by the current gateway.
- No order is stored server-side, so the webhook verifies the signature and returns 200 without crediting anything. Today the order exists in the customer's browser and in Formspree. When the store gets a server-side order record, the credit belongs in `paytm-webhook.js`.
- The webhook URL is not registered in the Paytm dashboard. Registering it is a dashboard change and needs the owner's approval; the endpoint is safe to register because it verifies signatures.
- Refunds are not implemented for any gateway in this repo; Paytm refunds would be a new function.
