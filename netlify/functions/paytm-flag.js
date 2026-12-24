// Tells the store whether to offer Paytm at checkout. Off unless PAYTM_ENABLED=1 in the site env.
exports.handler = async () => ({
  statusCode: 200,
  headers: { "Content-Type": "application/json", "Cache-Control": "no-store" },
  body: JSON.stringify({ enabled: process.env.PAYTM_ENABLED === "1" })
});
