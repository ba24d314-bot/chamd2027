const PLANS = {
  single: { amount: 5900, label: 'CHAMD2027 — Хувийн бүрэн матриц' },
  couple: { amount: 7900, label: 'CHAMD2027 — Хосын нийцэл 2027' },
  bundle: { amount: 9900, label: 'CHAMD2027 — Бүтэн багц (Хувийн + Хос)' },
};

function wireBaseUrl(rawUrl) {
  const clean = (rawUrl || 'https://api.wire.mn/v1').replace(/\/+$/, '');
  return clean.endsWith('/v1') ? clean : `${clean}/v1`;
}

async function parseWireError(res) {
  const text = await res.text();
  try {
    const json = JSON.parse(text);
    const code = json?.error?.code || json?.code || '';
    const msg = json?.error?.message || json?.message || text;
    return { summary: code ? `${code}: ${msg}` : msg, raw: text };
  } catch (_) {
    return { summary: text || `HTTP ${res.status}`, raw: text };
  }
}

export async function onRequestPost({ request, env }) {
  try {
    const body = await request.json();
    const plan = body.plan || 'single';
    const dob = (body.dob || '').slice(0, 32);
    const dob2 = (body.dob2 || '').slice(0, 32);
    const name = (body.name || '').slice(0, 64);

    const selected = PLANS[plan];
    if (!selected) {
      return Response.json({ error: 'Буруу багц сонгогдсон байна.' }, { status: 400 });
    }

    if (!env.WIRE_SECRET_KEY) {
      return Response.json(
        { error: 'Cloudflare Variables хэсэгт WIRE_SECRET_KEY тохируулагдаагүй байна.' },
        { status: 500 }
      );
    }

    const base = wireBaseUrl(env.WIRE_API_URL);
    const orderId = 'CH27-' + crypto.randomUUID().slice(0, 8).toUpperCase();

    // 1. Wire PaymentIntent үүсгэх (дүн нь бүхэл төгрөгөөр)
    const piRes = await fetch(`${base}/payment_intents`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.WIRE_SECRET_KEY}`,
        'Idempotency-Key': `${orderId}-create`,
      },
      body: JSON.stringify({
        amount: selected.amount,
        currency: 'MNT',
        description: `${selected.label} (${orderId})`,
        metadata: {
          order_id: orderId,
          plan,
        },
      }),
    });

    if (!piRes.ok) {
      const err = await parseWireError(piRes);
      return Response.json(
        { error: `Wire нэхэмжлэл үүсгэж чадсангүй (${piRes.status}): ${err.summary}`, detail: err.raw },
        { status: 502 }
      );
    }

    const pi = await piRes.json();

    // 2. PaymentIntent-ийг confirm хийж QR болон банкны апп холбоос авах
    const confirmRes = await fetch(`${base}/payment_intents/${encodeURIComponent(pi.id)}/confirm`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${env.WIRE_SECRET_KEY}`,
        'Idempotency-Key': `${orderId}-confirm`,
      },
      body: JSON.stringify({}),
    });

    if (!confirmRes.ok) {
      const err = await parseWireError(confirmRes);
      return Response.json(
        { error: `Wire QR үүсгэж чадсангүй (${confirmRes.status}): ${err.summary}`, detail: err.raw },
        { status: 502 }
      );
    }

    const confirmed = await confirmRes.json();
    const nextAction = confirmed.next_action || {};
    const qrObj = nextAction.qr || {};
    const qrText = qrObj.text || '';
    const qrImage =
      qrObj.image ||
      (qrText
        ? `https://api.qrserver.com/v1/create-qr-code/?size=280x280&margin=8&data=${encodeURIComponent(qrText)}`
        : '');

    let bankUrls = Array.isArray(qrObj.deeplinks) ? qrObj.deeplinks : [];
    const redirectUrl = nextAction.redirect_to_url?.url || '';
    if (!bankUrls.length && redirectUrl) {
      bankUrls = [{ name: 'Төлбөрийн хуудас нээх', link: redirectUrl }];
    }

    if (env.ORDERS_KV) {
      await env.ORDERS_KV.put(
        `order:${orderId}`,
        JSON.stringify({
          orderId,
          invoiceId: pi.id,
          plan,
          amount: selected.amount,
          dob,
          dob2,
          name,
          status: 'PENDING',
          createdAt: Date.now(),
        }),
        { expirationTtl: 86400 }
      );
      await env.ORDERS_KV.put(`pi:${pi.id}`, orderId, { expirationTtl: 86400 });
    }

    return Response.json({
      orderId,
      invoiceId: pi.id,
      plan,
      label: selected.label,
      amount: selected.amount,
      qrImage,
      qrText,
      bankUrls,
    });
  } catch (err) {
    return Response.json({ error: 'Серверийн дотоод алдаа: ' + err.message }, { status: 500 });
  }
}
