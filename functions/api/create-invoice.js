import { QRCode, QRErrorCorrectLevel } from '../_lib/qr-encoder.mjs';
import { WireError, json, requestWire } from '../_lib/wire.mjs';

const PLANS = {
  single: { amount: 5900, label: 'CHAMD2027 — Хувийн бүрэн матриц' },
  couple: { amount: 7900, label: 'CHAMD2027 — Хосын нийцэл 2027' },
  bundle: { amount: 9900, label: 'CHAMD2027 — Бүтэн багц (Хувийн + Хос)' },
};

function qrImage(qr) {
  const image = qr.image_url || qr.image;
  if (typeof image === 'string' && image) {
    if (/^https:\/\//i.test(image) || /^data:image\/(?:png|jpeg|webp|gif|svg\+xml)[;,]/i.test(image)) return image;
    if (/^[A-Za-z0-9+/]+=*$/.test(image)) return 'data:image/png;base64,' + image;
  }

  if (typeof qr.text !== 'string' || !qr.text) return '';
  const bytes = new TextEncoder().encode(qr.text);
  if (bytes.length > 2953) return '';
  // Encode the payment text locally when Wire sends only the QR payload.
  const encoder = new QRCode(0, bytes.length <= 2331 ? QRErrorCorrectLevel.M : QRErrorCorrectLevel.L);
  encoder.addData(String.fromCharCode(...bytes));
  encoder.make();
  const size = encoder.getModuleCount();
  const cells = [];
  for (let row = 0; row < size; row++) {
    for (let col = 0; col < size; col++) {
      if (encoder.isDark(row, col)) cells.push('M' + (col + 4) + ' ' + (row + 4) + 'h1v1h-1z');
    }
  }
  const dimension = size + 8;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ' + dimension + ' ' + dimension
    + '" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="white"/><path d="'
    + cells.join('') + '"/></svg>';
  return 'data:image/svg+xml;base64,' + btoa(svg);
}

function paymentLink(value, allowBankScheme = false) {
  if (typeof value !== 'string' || /[\s<>"'\x00-\x1f]/.test(value)) return '';
  if (/^https:\/\//i.test(value)) return value;
  if (allowBankScheme && /^[a-z][a-z\d+.-]*:\/\//i.test(value)
      && !/^(?:http|javascript|vbscript|data|file|blob|about|filesystem):/i.test(value)) return value;
  return '';
}

function bankLinks(action) {
  const links = [];
  for (const bank of Array.isArray(action.qr?.deeplinks) ? action.qr.deeplinks : []) {
    if (!bank) continue;
    const link = paymentLink(typeof bank === 'string' ? bank : bank.url || bank.link || bank.deeplink, true);
    if (link) {
      links.push({
        name: bank.name || bank.label || 'Банк',
        description: bank.description || bank.label || '',
        logo: paymentLink(bank.logo_url || bank.logo || bank.icon_url),
        link,
      });
    }
  }
  const redirect = paymentLink(action.redirect_to_url?.url);
  if (!links.length && redirect) links.push({ name: 'Төлбөрийн хуудас нээх', link: redirect });
  return links;
}

export async function onRequestPost({ request, env }) {
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    return json({ error: 'Захиалгын мэдээллийг уншиж чадсангүй.' }, 400);
  }
  const plan = body.plan ?? 'single';
  if (typeof plan !== 'string' || !Object.hasOwn(PLANS, plan)) {
    return json({ error: 'Буруу багц сонгогдсон байна.' }, 400);
  }
  if (!env.WIRE_SECRET_KEY) return json({ error: 'Cloudflare Production тохиргоонд WIRE_SECRET_KEY дутуу байна.' }, 503);
  if (!env.ORDERS_KV) return json({ error: 'Cloudflare Production тохиргоонд ORDERS_KV binding дутуу байна.' }, 503);

  const selected = PLANS[plan];
  const orderId = 'CH27-' + crypto.randomUUID().replaceAll('-', '').toUpperCase();
  const operator = env.WIRE_QPAY_OPERATOR?.trim();
  const intentBody = {
    amount: selected.amount,
    currency: 'MNT',
    description: selected.label + ' (' + orderId + ')',
    metadata: { order_id: orderId, plan },
  };
  // If set, use the exact operator ID shown in this project's Wire dashboard.
  if (operator) intentBody.allowed_operators = [operator];

  try {
    const intent = await requestWire(env, '/payment_intents', intentBody, orderId + '-create');
    if (!intent.id || typeof intent.id !== 'string') throw new WireError('Wire нэхэмжлэлийн дугаар буцаасангүй.');
    const order = {
      orderId, invoiceId: intent.id, plan, amount: selected.amount, status: 'PENDING', createdAt: Date.now(),
      dob: typeof body.dob === 'string' ? body.dob.slice(0, 32) : '',
      dob2: typeof body.dob2 === 'string' ? body.dob2.slice(0, 32) : '',
      name: typeof body.name === 'string' ? body.name.slice(0, 64) : '',
    };
    // Both lookup keys must exist before the operator opens an invoice for payment.
    await Promise.all([
      env.ORDERS_KV.put('order:' + orderId, JSON.stringify(order), { expirationTtl: 86400 }),
      env.ORDERS_KV.put('pi:' + intent.id, orderId, { expirationTtl: 86400 }),
    ]);
    const confirmed = await requestWire(env, '/payment_intents/' + encodeURIComponent(intent.id) + '/confirm',
      operator ? { operator } : {}, orderId + '-confirm');
    const action = confirmed.next_action || {};
    const qr = action.qr || {};
    const image = qrImage(qr);
    const banks = bankLinks(action);
    if (!image && !banks.length && confirmed.status !== 'succeeded') {
      throw new WireError('Wire-ээс QR эсвэл банкны холбоос ирсэнгүй. Wire төсөлд QPay сувгаа шалгана уу.');
    }
    return json({
      orderId, invoiceId: intent.id, plan, label: selected.label, amount: selected.amount,
      qrImage: image, qrText: qr.text || '', bankUrls: banks,
    });
  } catch (error) {
    if (error instanceof WireError) return json({ error: error.message }, 502);
    return json({ error: 'Нэхэмжлэл үүсгэхэд холболтын алдаа гарлаа. Дахин оролдоно уу.' }, 503);
  }
}
