export const $ = id => document.getElementById(id);

export function esc(s) {
  return String(s ?? '')
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;')
    .replaceAll("'", '&#39;');
}

export const errorSlot = '<p class="error-slot" id="modal-error" role="alert" aria-live="polite"></p>';

export function feedback(msg, kind = 'warn') {
  const el = $('modal-error');
  if (!el) return;
  el.className = 'error-slot ' + kind;
  el.textContent = msg || '';
}

export function actionButton(label, action, variant = '') {
  return `<button type="button" class="button ${variant}" data-action="${esc(action)}">${esc(label)}</button>`;
}

export function icon(name) {
  const map = {
    bookmark: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M19 21l-7-5-7 5V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2z"/></svg>',
    sparkles: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v3m0 12v3M3 12h3m12 0h3M5.6 5.6l2.1 2.1m8.6 8.6l2.1 2.1M18.4 5.6l-2.1 2.1M7.7 16.3l-2.1 2.1"/></svg>',
    book: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
    shield: '<svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>'
  };
  return map[name] || map.sparkles;
}

export function plate(name) {
  return icon(name || 'sparkles');
}

export function nodeText(m, key) {
  const labels = {
    E: `Төв аркан (${m.E}): Таны үндсэн мөн чанар ба амьдралын гол тэнхлэг.`,
    A: `Төрсөн өдрийн код (${m.A}): Бусдад харагдах анхны сэтгэгдэл ба хувийн авьяас.`,
    B: `Төрсөн сарын код (${m.B}): Зөн совин, дээд ивээл ба бүтээлч урсгал.`,
    C: `Төрсөн оны код (${m.C}): Санхүүгийн чадамж ба бодит үр дүн.`,
    D: `Кармын зангилаа (${m.D}): Даван туулах гол сургамж ба дотоод хүч.`,
    moneyNode: `Мөнгөний суваг (${m.moneyNode}): Орлого олох, хуримтлуулах гол түлхүүр.`,
    loveNode: `Хайрын суваг (${m.loveNode}): Хосын харилцаа ба сэтгэл зүйн зохицол.`
  };
  return labels[key] || labels.E;
}

export function chart(m, interactive = false) {
  const nodes = [
    { key: 'B', x: 150, y: 36, val: m.B, tag: 'Сар' },
    { key: 'A', x: 36, y: 150, val: m.A, tag: 'Өдөр' },
    { key: 'E', x: 150, y: 150, val: m.E, tag: 'Төв', main: true },
    { key: 'C', x: 264, y: 150, val: m.C, tag: 'Он' },
    { key: 'D', x: 150, y: 264, val: m.D, tag: 'Суурь' },
    { key: 'moneyNode', x: 210, y: 150, val: m.moneyNode, tag: '₮', small: true },
    { key: 'loveNode', x: 150, y: 210, val: m.loveNode, tag: '♥', small: true }
  ];
  const circles = nodes.map(n => {
    const r = n.main ? 26 : (n.small ? 16 : 21);
    const attrs = interactive ? `data-node="${n.key}" tabindex="0" role="button" aria-label="Аркан ${n.val}"` : '';
    const cls = n.main ? 'node-main picked' : (n.small ? 'node-sub' : 'node-outer');
    return `<g class="m-node ${cls}" ${attrs}>
      <circle cx="${n.x}" cy="${n.y}" r="${r}" fill="${n.main ? '#D4A853' : '#16141C'}" stroke="#D4A853" stroke-width="${n.main ? 2 : 1.3}"/>
      <text x="${n.x}" y="${n.y + 5}" text-anchor="middle" fill="${n.main ? '#0C0B0E' : '#F4F1EA'}" font-size="${n.small ? 11 : 14}" font-weight="700">${n.val}</text>
    </g>`;
  }).join('');

  return `<svg class="matrix-svg" viewBox="0 0 300 300" role="img" aria-label="Хувийн матрицын диаграмм">
    <rect x="65" y="65" width="170" height="170" fill="none" stroke="rgba(212,168,83,0.28)" stroke-width="1"/>
    <polygon points="150,36 264,150 150,264 36,150" fill="none" stroke="rgba(212,168,83,0.45)" stroke-width="1.2"/>
    <line x1="36" y1="150" x2="264" y2="150" stroke="rgba(212,168,83,0.3)" stroke-width="1"/>
    <line x1="150" y1="36" x2="150" y2="264" stroke="rgba(212,168,83,0.3)" stroke-width="1"/>
    ${circles}
  </svg>`;
}

let state = { screen: '' };
export const current = () => state;

export function modal(screen, kicker, title, html) {
  state = { screen };
  let dlg = $('panel');
  if (!dlg) {
    dlg = document.createElement('dialog');
    dlg.id = 'panel';
    dlg.className = 'atlas-modal';
    document.body.appendChild(dlg);
  }
  dlg.innerHTML = `<div class="modal-box">
    <div class="modal-head">
      <div><p class="kicker">${esc(kicker)}</p><h2 id="modal-title">${esc(title)}</h2></div>
      <button type="button" class="close-btn" data-close-modal aria-label="Хаах">✕</button>
    </div>
    <div class="modal-body">${html}</div>
  </div>`;
  if (!dlg.open) dlg.showModal();
}

export function closeModal() {
  const dlg = $('panel');
  if (dlg && dlg.open) dlg.close();
}

export function initModal() {
  document.addEventListener('click', e => {
    if (e.target.closest('[data-close-modal]') || e.target === $('panel')) closeModal();
  });
}

export function read(key, fallback) {
  try {
    const raw = localStorage.getItem('chamd2027_' + key);
    return raw ? JSON.parse(raw) : fallback;
  } catch {
    return fallback;
  }
}

export function write(key, val) {
  try {
    localStorage.setItem('chamd2027_' + key, JSON.stringify(val));
  } catch {}
}

export function remove(key, scope = 'local') {
  try {
    (scope === 'tab' ? sessionStorage : localStorage).removeItem('chamd2027_' + key);
  } catch {}
}

export function notify(msg) {
  let toast = $('atlas-toast');
  if (!toast) {
    toast = document.createElement('div');
    toast.id = 'atlas-toast';
    toast.className = 'atlas-toast';
    document.body.appendChild(toast);
  }
  toast.textContent = msg;
  toast.classList.add('show');
  clearTimeout(toast._t);
  toast._t = setTimeout(() => toast.classList.remove('show'), 2800);
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    notify('Хуулагдлаа.');
  } catch {
    notify('Хуулж чадсангүй.');
  }
}
