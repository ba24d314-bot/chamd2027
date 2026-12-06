import { $, esc, modal, feedback, errorSlot, read, write, notify, copyText } from './ui.mjs';
import { plans, money, validDate } from './matrix.mjs';

let profile = { name: '', dob: '', name2: '', dob2: '' };
let pollTimer = null;

export function setProfile(p) {
  profile = { ...profile, ...p };
}

export function storedOrders() {
  const list = read('orders', []);
  return Array.isArray(list) ? list : [];
}

function saveOrder(item) {
  const list = storedOrders().filter(x => x.id !== item.id);
  write('orders', [item, ...list].slice(0, 30));
}

export function pendingId() {
  try {
    return sessionStorage.getItem('chamd2027_pending') || '';
  } catch {
    return '';
  }
}

export function clearCheckoutMemory() {
  clearInterval(pollTimer);
  try { sessionStorage.removeItem('chamd2027_pending'); } catch {}
}

function renderReportView(data) {
  const r = data.report;
  const sectionsHtml = (r.sections || []).map(sec => `
    <article class="note-card">
      <span class="meta">${esc(sec.kicker || '')}</span>
      <h3>${esc(sec.title)}</h3>
      <p>${esc(sec.body)}</p>
      ${sec.quote ? `<blockquote>${esc(sec.quote)}</blockquote>` : ''}
    </article>
  `).join('');

  modal('report', `Баталгаажсан · ${data.orderId}`, r.title, `
    <p class="intro">${esc(r.subtitle)}</p>
    ${sectionsHtml}
    <div class="buttons">
      <button type="button" class="button primary" onclick="window.print()">PDF болгож хадгалах / Хэвлэх</button>
    </div>
  `);
}

export async function restore(orderId, customProfile = null) {
  const p = customProfile || profile;
  const id = String(orderId || '').trim().toUpperCase();
  if (!id) {
    modal('restore', 'Захиалга сэргээх', 'Төлсөн тайлангаа нээх', `
      <form class="form" id="restore-form">
        <label>Захиалгын дугаар<input name="orderId" placeholder="CH27-..." required></label>
        <label>Төрсөн огноо<input type="date" name="dob" value="${esc(p.dob)}" required></label>
        <label>Хосын төрсөн огноо (хосын багц бол)<input type="date" name="dob2" value="${esc(p.dob2)}"></label>
        <button type="submit" class="button primary">Тайлан нээх</button>
        ${errorSlot}
      </form>
    `);
    return;
  }

  if (!validDate(p.dob)) {
    modal('restore', 'Захиалга сэргээх', 'Төрсөн огноогоо оруулна уу', `
      <form class="form" id="restore-form">
        <label>Захиалгын дугаар<input name="orderId" value="${esc(id)}" required></label>
        <label>Төрсөн огноо<input type="date" name="dob" required></label>
        <label>Хосын төрсөн огноо (хосын багц бол)<input type="date" name="dob2"></label>
        <button type="submit" class="button primary">Тайлан нээх</button>
        ${errorSlot}
      </form>
    `);
    return;
  }

  try {
    const res = await fetch('/api/atlas-report', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ orderId: id, dob: p.dob, dob2: p.dob2 || '', name: p.name || '', name2: p.name2 || '' })
    });
    const data = await res.json();
    if (!res.ok || !data.paid) {
      modal('restore', 'Захиалгын төлөв', 'Тайлан нээгдсэнгүй', `
        <p class="intro">${esc(data.error || 'Төлбөр хараахан баталгаажаагүй байна.')}</p>
        <div class="buttons">
          <button type="button" class="button primary" data-restore-id="${esc(id)}">Дахин шалгах</button>
        </div>
      `);
      return;
    }
    try { localStorage.setItem('chamd2027_paid_' + p.dob, id); } catch {}
    saveOrder({ id, plan: data.report?.plan || 'single', status: 'paid' });
    renderReportView(data);
  } catch {
    notify('Холболтын алдаа гарлаа. Дахин оролдоно уу.');
  }
}

async function createInvoice(planKey, formData) {
  const dob = String(formData.get('dob') || '').trim();
  const dob2 = String(formData.get('dob2') || '').trim();
  const name = String(formData.get('name') || '').trim();
  const name2 = String(formData.get('name2') || '').trim();

  if (!validDate(dob)) { feedback('Төрсөн огноогоо зөв оруулна уу.'); return; }
  if (planKey !== 'single' && !validDate(dob2)) { feedback('Хосын төрсөн огноог зөв оруулна уу.'); return; }

  setProfile({ name, dob, name2, dob2 });
  const btn = document.querySelector('#checkout-form button[type="submit"]');
  if (btn) { btn.disabled = true; btn.textContent = 'QPay нэхэмжлэл үүсгэж байна...'; }

  try {
    const res = await fetch('/api/create-invoice', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ plan: planKey, dob, dob2, name, name2 })
    });
    const data = await res.json();
    if (!res.ok) {
      feedback(data.error || `Нэхэмжлэл үүсгэж чадсангүй (HTTP ${res.status})`);
      if (btn) { btn.disabled = false; btn.textContent = 'QPay нэхэмжлэл үүсгэх'; }
      return;
    }

    try { sessionStorage.setItem('chamd2027_pending', data.orderId); } catch {}
    saveOrder({ id: data.orderId, plan: planKey, status: 'pending' });

    const banksHtml = (data.bankUrls || []).map(b =>
      `<a class="bank-link" href="${esc(b.link)}" target="_blank" rel="noopener noreferrer">${esc(b.name)}</a>`
    ).join('');

    modal('qpay', `CHAMD2027 · QPAY · ${money(data.amount)}`, data.label, `
      <div class="qpay-box">
        ${data.qrImage ? `<img src="${esc(data.qrImage)}" alt="QPay QR" class="qpay-qr">` : ''}
        <p class="order-code">Захиалгын дугаар: <strong>${esc(data.orderId)}</strong></p>
        <p class="subtle">Төлбөр төлөгдмөгц тайлан автоматаар нээгдэнэ.</p>
        ${banksHtml ? `<div class="bank-grid">${banksHtml}</div>` : ''}
        <div class="buttons">
          <button type="button" class="button primary" id="check-qpay-now">Төлбөр шалгах</button>
          <button type="button" class="button" data-copy-order="${esc(data.orderId)}">Дугаар хуулах</button>
        </div>
        ${errorSlot}
      </div>
    `);

    const checkNow = async () => {
      const r = await fetch('/api/check-payment?orderId=' + encodeURIComponent(data.orderId));
      const statusData = await r.json().catch(() => ({}));
      if (statusData.paid) {
        clearCheckoutMemory();
        notify('Төлбөр амжилттай баталгаажлаа!');
        await restore(data.orderId, { name, dob, name2, dob2 });
      }
    };

    $('check-qpay-now')?.addEventListener('click', async () => {
      await checkNow();
      feedback('Төлбөр хараахан орж ирээгүй байна. Төлсний дараа дахин шалгана уу.');
    });

    clearInterval(pollTimer);
    pollTimer = setInterval(checkNow, 4000);
  } catch {
    feedback('Сервертэй холбогдож чадсангүй.');
    if (btn) { btn.disabled = false; btn.textContent = 'QPay нэхэмжлэл үүсгэх'; }
  }
}

export function openCheckout(planKey) {
  const p = plans[planKey] || plans.single;
  const needCouple = planKey !== 'single';
  modal('checkout', `CHAMD2027 · ${money(p.amount)}`, p.label, `
    <p class="intro">${esc(p.content)}</p>
    <form class="form" id="checkout-form" data-plan="${esc(planKey)}">
      <label>Таны дуудах нэр<input name="name" value="${esc(profile.name)}" placeholder="Анужин"></label>
      <label>Таны төрсөн огноо<input type="date" name="dob" value="${esc(profile.dob)}" required></label>
      ${needCouple ? `
        <label>Хосын нэр<input name="name2" value="${esc(profile.name2)}" placeholder="Тэмүүлэн"></label>
        <label>Хосын төрсөн огноо<input type="date" name="dob2" value="${esc(profile.dob2)}" required></label>
      ` : ''}
      <button type="submit" class="button primary">QPay нэхэмжлэл үүсгэх · ${money(p.amount)}</button>
      ${errorSlot}
    </form>
  `);
}

export function initCommerce() {
  document.addEventListener('click', e => {
    const buy = e.target.closest('[data-buy]');
    if (buy) { openCheckout(buy.dataset.buy); return; }

    const copyBtn = e.target.closest('[data-copy-order]');
    if (copyBtn) { copyText(copyBtn.dataset.copyOrder); return; }

    const restoreBtn = e.target.closest('[data-restore-id]');
    if (restoreBtn) { restore(restoreBtn.dataset.restoreId); return; }

    const act = e.target.closest('[data-action]');
    if (act?.dataset.action === 'restore') { restore(''); return; }
    if (act?.dataset.action === 'pending') { restore(pendingId()); return; }
  });

  document.addEventListener('submit', e => {
    if (e.target.id === 'checkout-form') {
      e.preventDefault();
      createInvoice(e.target.dataset.plan, new FormData(e.target));
    }
    if (e.target.id === 'restore-form') {
      e.preventDefault();
      const fd = new FormData(e.target);
      restore(fd.get('orderId'), {
        dob: String(fd.get('dob') || '').trim(),
        dob2: String(fd.get('dob2') || '').trim(),
        name: profile.name,
        name2: profile.name2
      });
    }
  });
}
