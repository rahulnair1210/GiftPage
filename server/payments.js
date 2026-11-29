import { hmacHex, safeEqual, fail } from './util.js'; // eslint-disable-line no-unused-vars  (used by the Razorpay blocks below)

/* ============================================================================================
 * PAYMENTS ARE SWITCHED OFF. Every gift publishes for free, and Razorpay is never contacted.
 *
 * To start charging with Razorpay again:
 *   1. Set PAYMENTS_ENABLED to true (just below).
 *   2. Uncomment every block marked "RAZORPAY" in this file, in server/router.js (the webhook)
 *      and in public/assets/builder.js (the checkout window).
 *   3. Add RAZORPAY_KEY_ID, RAZORPAY_KEY_SECRET and RAZORPAY_WEBHOOK_SECRET in Netlify and redeploy.
 * ============================================================================================ */
export const PAYMENTS_ENABLED = false;

export function paymentMode(cfg) {
  if (!PAYMENTS_ENABLED || cfg.freePublishing) return 'free';
  if (cfg.razorpay.keyId && cfg.razorpay.keySecret) return 'razorpay';
  if (cfg.testPayments) return 'test';
  return 'off';
}

/** Creates a Razorpay order (amount in paise). https://razorpay.com/docs/api/orders/create/ */
export async function createOrder(cfg, { amountPaise, receipt, notes }) { // eslint-disable-line no-unused-vars
  const mode = paymentMode(cfg);
  if (mode === 'test') return { id: 'order_test_' + Math.random().toString(36).slice(2, 12), amount: amountPaise, currency: 'INR' };
  if (mode !== 'razorpay') fail(503, 'Payments are switched off on this site.');

  /* RAZORPAY: create an order
  const res = await fetch(`${cfg.razorpay.apiBase}/v1/orders`, {
    method: 'POST',
    headers: {
      'content-type': 'application/json',
      authorization: 'Basic ' + Buffer.from(`${cfg.razorpay.keyId}:${cfg.razorpay.keySecret}`).toString('base64'),
    },
    body: JSON.stringify({ amount: amountPaise, currency: 'INR', receipt, notes }),
  });
  const data = await res.json().catch(() => ({}));
  if (!res.ok || !data.id) {
    console.error('Razorpay order failed', res.status, data);
    fail(502, 'The payment provider did not accept the order. Please try again in a minute.');
  }
  return data;
  RAZORPAY */

  fail(503, 'Payments are switched off on this site.');
}

/** Checkout success: signature = HMAC_SHA256(order_id + "|" + payment_id, key_secret). */
export function verifyCheckout(cfg, { orderId, paymentId, signature }) { // eslint-disable-line no-unused-vars
  if (paymentMode(cfg) === 'test') return String(orderId).startsWith('order_test_');

  /* RAZORPAY: check the checkout signature
  if (!orderId || !paymentId || !signature) return false;
  return safeEqual(hmacHex(cfg.razorpay.keySecret, `${orderId}|${paymentId}`), signature);
  RAZORPAY */

  return false;
}

/** Webhook: signature = HMAC_SHA256(raw request body, webhook secret). */
export function verifyWebhook(cfg, rawBody, signature) { // eslint-disable-line no-unused-vars
  /* RAZORPAY: check the webhook signature
  if (!cfg.razorpay.webhookSecret || !signature) return false;
  return safeEqual(hmacHex(cfg.razorpay.webhookSecret, rawBody), signature);
  RAZORPAY */

  return false;
}
