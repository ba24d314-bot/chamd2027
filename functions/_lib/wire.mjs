export function json(data, status = 200) {
  return Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } });
}

const WIRE_HINTS = {
  connector_required: 'Wire төсөлдөө QPay сувгаа идэвхжүүлнэ үү.',
  operator_not_allowed: 'Wire төслийн QPay холболт, сувгийн тохиргоог шалгана уу.',
  settlement_account_required: 'Wire төсөлдөө орлого хүлээн авах дансаа холбоно уу.',
};

export class WireError extends Error {}

// The secret stays in the Pages Function. Return only the status and provider code on errors.
export async function requestWire(env, path, body, idempotencyKey) {
  const root = (env.WIRE_API_URL || 'https://api.wire.mn/v1').trim().replace(/\/+$/, '');
  const base = root.endsWith('/v1') ? root : root + '/v1';
  const headers = { Accept: 'application/json', Authorization: 'Bearer ' + env.WIRE_SECRET_KEY };
  const options = { method: 'GET', headers };
  if (body !== undefined) {
    options.method = 'POST';
    headers['Content-Type'] = 'application/json';
    headers['Idempotency-Key'] = idempotencyKey;
    options.body = JSON.stringify(body);
  }

  const response = await fetch(base + path, options);
  const data = await response.json().catch(() => null);
  if (!response.ok) {
    const rawCode = data?.error?.code || data?.code;
    const code = typeof rawCode === 'string' && /^[a-z0-9_]{1,64}$/i.test(rawCode) ? rawCode : '';
    const hint = response.status === 401
      ? 'Wire төслийн нууц API түлхүүрийг шалгана уу.'
      : (Object.hasOwn(WIRE_HINTS, code) ? WIRE_HINTS[code] : 'Төлбөрийн хүсэлт амжилтгүй боллоо.');
    throw new WireError('Wire HTTP ' + response.status + (code ? ' · ' + code : '') + '. ' + hint);
  }
  if (!data || typeof data !== 'object') {
    throw new WireError('Wire-ээс төлбөрийн мэдээлэл уншиж чадсангүй.');
  }
  return data;
}

export async function verifyOrder(env, order) {
  if (order.status === 'PAID') return;
  const result = await requestWire(env, '/payment_intents/' + encodeURIComponent(order.invoiceId));
  const intent = result.data || result;
  if (intent.id !== order.invoiceId || intent.currency !== 'MNT' || intent.amount !== order.amount) {
    throw new WireError('Wire нэхэмжлэлийн мэдээлэл захиалгатай тохирсонгүй.');
  }
  if (intent.status !== 'succeeded') return;
  order.status = 'PAID';
  order.paidAt = Date.now();
  await env.ORDERS_KV.put('order:' + order.orderId, JSON.stringify(order), { expirationTtl: 30 * 86400 });
}
