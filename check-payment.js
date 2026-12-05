const PAID_STATUSES = ['succeeded', 'PAID', 'paid', 'COMPLETED', 'completed'];

function wireBaseUrl(rawUrl) {
  const clean = (rawUrl || 'https://api.wire.mn/v1').replace(/\/+$/, '');
  return clean.endsWith('/v1') ? clean : `${clean}/v1`;
}

export async function onRequestGet({ request, env }) {
  const url = new URL(request.url);
  const orderId = url.searchParams.get('orderId');

  if (!orderId) {
    return Response.json({ paid: false, error: 'Missing orderId' }, { status: 400 });
  }
  if (!env.ORDERS_KV) {
    return Response.json({ paid: false, error: 'ORDERS_KV missing' }, { status: 500 });
  }

  const raw = await env.ORDERS_KV.get(`order:${orderId}`);
  if (!raw) {
    return Response.json({ paid: false, error: 'Order not found' }, { status: 404 });
  }

  const order = JSON.parse(raw);

  // Wire API-аас PaymentIntent-ийн төлөвийг шууд шалгах
  if (order.status !== 'PAID' && order.invoiceId && env.WIRE_SECRET_KEY) {
    try {
      const res = await fetch(
        `${wireBaseUrl(env.WIRE_API_URL)}/payment_intents/${encodeURIComponent(order.invoiceId)}`,
        {
          method: 'GET',
          headers: {
            'Authorization': `Bearer ${env.WIRE_SECRET_KEY}`,
          },
        }
      );

      if (res.ok) {
        const info = await res.json();
        const status = info.status || info.data?.status || '';
        if (PAID_STATUSES.includes(status)) {
          order.status = 'PAID';
          order.paidAt = Date.now();
          await env.ORDERS_KV.put(`order:${orderId}`, JSON.stringify(order), {
            expirationTtl: 86400 * 30,
          });
        }
      }
    } catch (_) {
      // Дараагийн polling дээр дахин шалгана
    }
  }

  return Response.json({
    paid: order.status === 'PAID',
    plan: order.plan,
    orderId: order.orderId,
    paidAt: order.paidAt || null,
  });
}
