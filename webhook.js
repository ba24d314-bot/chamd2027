const PAID_STATUSES = ['succeeded', 'PAID', 'paid', 'COMPLETED', 'completed'];

function wireBaseUrl(rawUrl) {
  const clean = (rawUrl || 'https://api.wire.mn/v1').replace(/\/+$/, '');
  return clean.endsWith('/v1') ? clean : `${clean}/v1`;
}

async function verifyWireSignature(rawBody, sigHeader, secret) {
  if (!sigHeader || !secret) return false;
  const parts = Object.fromEntries(
    sigHeader.split(',').map((p) => {
      const idx = p.indexOf('=');
      return idx > -1 ? [p.slice(0, idx).trim(), p.slice(idx + 1).trim()] : [p.trim(), ''];
    })
  );

  const t = Number(parts.t);
  if (!parts.v1 || !Number.isFinite(t) || Math.abs(Date.now() / 1000 - t) > 300) {
    return false;
  }

  const enc = new TextEncoder();
  const key = await crypto.subtle.importKey(
    'raw',
    enc.encode(secret),
    { name: 'HMAC', hash: 'SHA-256' },
    false,
    ['sign']
  );
  const sigBuf = await crypto.subtle.sign('HMAC', key, enc.encode(`${parts.t}.${rawBody}`));
  const expected = [...new Uint8Array(sigBuf)].map((b) => b.toString(16).padStart(2, '0')).join('');

  if (expected.length !== parts.v1.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i++) {
    diff |= expected.charCodeAt(i) ^ parts.v1.charCodeAt(i);
  }
  return diff === 0;
}

async function verifyPaymentIntent(paymentIntentId, env) {
  if (!paymentIntentId || !env.WIRE_SECRET_KEY) return false;

  const res = await fetch(
    `${wireBaseUrl(env.WIRE_API_URL)}/payment_intents/${encodeURIComponent(paymentIntentId)}`,
    {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${env.WIRE_SECRET_KEY}`,
      },
    }
  );

  if (!res.ok) return false;
  const info = await res.json();
  const status = info.status || info.data?.status || '';
  return PAID_STATUSES.includes(status);
}

export async function onRequestPost({ request, env }) {
  if (!env.ORDERS_KV) {
    return new Response('ORDERS_KV binding missing', { status: 500 });
  }

  const rawBody = await request.text();

  // Хэрэв Cloudflare дээр WIRE_WEBHOOK_SECRET (whsec_...) тохируулсан бол гарын үсгийг заавал шалгана
  if (env.WIRE_WEBHOOK_SECRET) {
    const sigHeader = request.headers.get('WirePayment-Signature') || '';
    const valid = await verifyWireSignature(rawBody, sigHeader, env.WIRE_WEBHOOK_SECRET);
    if (!valid) {
      return new Response('Invalid signature', { status: 400 });
    }
  }

  let event;
  try {
    event = JSON.parse(rawBody);
  } catch (_) {
    return new Response('Invalid JSON', { status: 400 });
  }

  // Wire dashboard-ын туршилтын ping эсвэл бусад event ирвэл 200 буцаана
  if (event.type && event.type !== 'payment_intent.succeeded') {
    return new Response('OK', { status: 200 });
  }

  const paymentIntentId = event?.data?.id || event?.id || null;
  let orderId =
    event?.data?.metadata?.order_id ||
    new URL(request.url).searchParams.get('orderId') ||
    null;

  if (!orderId && paymentIntentId) {
    orderId = await env.ORDERS_KV.get(`pi:${paymentIntentId}`);
  }
  if (!orderId) {
    return new Response('OK', { status: 200 });
  }

  const raw = await env.ORDERS_KV.get(`order:${orderId}`);
  if (!raw) {
    return new Response('OK', { status: 200 });
  }

  const order = JSON.parse(raw);
  if (order.status === 'PAID') {
    return new Response('OK', { status: 200 });
  }

  const isPaid = await verifyPaymentIntent(order.invoiceId || paymentIntentId, env);
  if (isPaid) {
    order.status = 'PAID';
    order.paidAt = Date.now();
    await env.ORDERS_KV.put(`order:${orderId}`, JSON.stringify(order), {
      expirationTtl: 86400 * 30,
    });
  }

  return new Response('OK', { status: 200 });
}

export async function onRequestGet() {
  return new Response('OK', { status: 200 });
}
