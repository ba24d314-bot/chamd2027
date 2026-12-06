import { esc, notify } from './ui.mjs';
import { ARCANA_NAMES } from './matrix.mjs';

export function chCard(tab) {
  return `<article class="note-card">
    <span class="meta">${esc(tab.kicker)}</span>
    <h3>${esc(tab.title)}</h3>
    <p>${esc(tab.body)}</p>
    <blockquote>${esc(tab.quote)}</blockquote>
  </article>`;
}

export function poster({ center, year, chart }) {
  try {
    const canvas = document.createElement('canvas');
    canvas.width = 1080;
    canvas.height = 1920;
    const ctx = canvas.getContext('2d');
    ctx.fillStyle = '#0C0B0E';
    ctx.fillRect(0, 0, 1080, 1920);

    ctx.strokeStyle = '#D4A853';
    ctx.lineWidth = 4;
    ctx.strokeRect(60, 60, 960, 1800);

    ctx.fillStyle = '#D4A853';
    ctx.font = '600 32px sans-serif';
    ctx.textAlign = 'center';
    ctx.fillText('CHAMD2027 · ХУВИЙН МАТРИЦ', 540, 180);

    ctx.fillStyle = '#F4F1EA';
    ctx.font = '700 180px serif';
    ctx.fillText(String(center), 540, 560);

    ctx.font = '600 42px sans-serif';
    ctx.fillText(ARCANA_NAMES[center] || '', 540, 650);

    ctx.fillStyle = '#A8A29E';
    ctx.font = '400 34px sans-serif';
    ctx.fillText(`Төрсөн огноо: ${chart?.dob || ''}`, 540, 760);
    ctx.fillText(`2027 оны код: ${year} (${ARCANA_NAMES[year] || ''})`, 540, 830);

    ctx.fillStyle = '#D4A853';
    ctx.font = '500 30px sans-serif';
    ctx.fillText('chamd2027.pages.dev', 540, 1760);

    const a = document.createElement('a');
    a.download = `CHAMD2027-Story-${center}.png`;
    a.href = canvas.toDataURL('image/png');
    a.click();
    notify('Story зураг татагдлаа.');
  } catch {
    notify('Зураг үүсгэх боломжгүй байна.');
  }
}
