import { verifyOrder } from '../_lib/wire.mjs';

async function validSignature(body, header, secret) {
  const parts = new Map((header || '').split(',').map(part => part.trim().split('=')));
  const time = parts.get('t') || '';
  const hex = parts.get('v1') || '';
  if (!/^\d+$/.test(time) || Math.abs(Date.now() / 1000 - Number(time)) > 300 || !/^[\da-f]{64}$/i.test(hex)) return false;
  const encoder = new TextEncoder();
  const key = await crypto.subtle.importKey('raw', encoder.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  const mac = Uint8Array.from(hex.match(/../g), byte => parseInt(byte, 16));
  return crypto.subtle.verify('HMAC', key, mac, encoder.encode(time + '.' + body));
}

export async function onRequestPost({ request, env }) {
  if (!env.WIRE_WEBHOOK_SECRET) return new Response('Webhook is not configured', { status: 503 });
  const rawBody = await request.text();
  if (!await validSignature(rawBody, request.headers.get('WirePayment-Signature'), env.WIRE_WEBHOOK_SECRET)) {
    return new Response('Invalid signature', { status: 400 });
  }
  let event;
  try {
    event = JSON.parse(rawBody);
  } catch {
    return new Response('Invalid JSON', { status: 400 });
  }
  // Wire uses a signed endpoint.verification event for its dashboard verification.
  if (event?.type !== 'payment_intent.succeeded') return new Response('OK');
  const intentId = event.data?.id;
  if (typeof intentId !== 'string' || !intentId) return new Response('Missing PaymentIntent ID', { status: 400 });
  if (!env.ORDERS_KV || !env.WIRE_SECRET_KEY) return new Response('Payment settings missing', { status: 503 });

  try {
    const orderId = await env.ORDERS_KV.get('pi:' + intentId) || event.data?.metadata?.order_id;
    if (!orderId) return new Response('Order mapping not yet available', { status: 503 });
    const raw = await env.ORDERS_KV.get('order:' + orderId);
    if (!raw) return new Response('Order not yet available', { status: 503 });
    const order = JSON.parse(raw);
    if (order.invoiceId !== intentId) return new Response('Invoice mismatch', { status: 400 });
    await verifyOrder(env, order);
    if (order.status !== 'PAID') return new Response('Payment not yet confirmed', { status: 503 });
    return new Response('OK');
  } catch {
    return new Response('Payment check temporarily unavailable', { status: 503 });
  }
}

export function onRequestGet() {
  return new Response('OK', { headers: { 'Cache-Control': 'no-store' } });
}
