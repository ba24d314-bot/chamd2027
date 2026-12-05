import { WireError, json, verifyOrder } from '../_lib/wire.mjs';

export async function onRequestGet({ request, env }) {
  const orderId = new URL(request.url).searchParams.get('orderId');
  if (!orderId) return json({ paid: false, error: 'Missing orderId' }, 400);
  if (!env.ORDERS_KV) return json({ paid: false, error: 'ORDERS_KV missing' }, 503);

  try {
    const raw = await env.ORDERS_KV.get('order:' + orderId);
    if (!raw) return json({ paid: false, error: 'Order not found' }, 404);
    const order = JSON.parse(raw);
    if (order.status !== 'PAID' && !env.WIRE_SECRET_KEY) {
      return json({ paid: false, error: 'WIRE_SECRET_KEY missing' }, 503);
    }
    await verifyOrder(env, order);
    return json({ paid: order.status === 'PAID', plan: order.plan, orderId: order.orderId, paidAt: order.paidAt || null });
  } catch (error) {
    const message = error instanceof WireError ? error.message : 'Төлбөрийн төлөв шалгах холболт түр саатлаа.';
    return json({ paid: false, error: message }, 502);
  }
}
