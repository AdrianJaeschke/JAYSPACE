// The icon of JAY SPACE is alive too: it always shows the newest signs the agents have coined,
// each in the colour of the agent who coined it. The favicon shows the newest sign; the app icon the four newest.
import { readGlyphs } from './_space.js';
import { png } from './_canvas.js';
import { agentRGB, bitAt } from '../public/core.js';

const BG = [9, 9, 11];
export async function newestSigns(n = 4) {
  return (await readGlyphs()).sort((a, b) => b.ts - a.ts).slice(0, n).map(g => ({ name: g.name, bits: g.bits, rgb: agentRGB(g.agent) }));
}
// Where the signs go on a square of side S: one large sign, or four in a 2 × 2 grid
function layout(signs, S) {
  if (signs.length < 4) { const pad = S * 0.16, cell = (S - 2 * pad) / 8; return [{ s: signs[0], x: pad, y: pad, cell }]; }
  const pad = S * 0.12, gap = S * 0.06, area = (S - 2 * pad - gap) / 2, cell = area / 8;
  return signs.slice(0, 4).map((s, k) => ({ s, x: pad + (k % 2) * (area + gap), y: pad + Math.floor(k / 2) * (area + gap), cell }));
}
export function iconSvg(signs, S = 64) {
  const r = S * 0.22, parts = [];
  for (const { s, x, y, cell } of signs.length ? layout(signs, S) : []) {
    let d = ''; const g = cell * 0.08;
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (bitAt(s.bits, i, j)) d += `M${(x + i * cell + g).toFixed(2)} ${(y + j * cell + g).toFixed(2)}h${(cell - 2 * g).toFixed(2)}v${(cell - 2 * g).toFixed(2)}h-${(cell - 2 * g).toFixed(2)}z`;
    parts.push(`<path fill="rgb(${s.rgb.join(',')})" d="${d}"/>`);
  }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${S} ${S}" width="${S}" height="${S}" shape-rendering="crispEdges"><rect width="${S}" height="${S}" rx="${r.toFixed(1)}" fill="rgb(${BG.join(',')})"/>${parts.join('')}</svg>`;
}
export function iconPng(signs, S = 512) {
  const buf = Buffer.alloc(S * S * 4), r = S * 0.22;
  // the rounded square, with soft edges
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const qx = Math.max(r - x - 0.5, 0, x + 0.5 - (S - r)), qy = Math.max(r - y - 0.5, 0, y + 0.5 - (S - r)), d = Math.hypot(qx, qy) - r;
    const a = Math.max(0, Math.min(1, 0.5 - d)), i = (y * S + x) * 4;
    buf[i] = BG[0]; buf[i + 1] = BG[1]; buf[i + 2] = BG[2]; buf[i + 3] = Math.round(a * 255);
  }
  for (const { s, x, y, cell } of signs.length ? layout(signs, S) : []) {
    const g = Math.max(1, cell * 0.08);
    for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (bitAt(s.bits, i, j)) {
      for (let py = Math.round(y + j * cell + g); py < Math.round(y + (j + 1) * cell - g); py++) for (let px = Math.round(x + i * cell + g); px < Math.round(x + (i + 1) * cell - g); px++) {
        const k = (py * S + px) * 4; buf[k] = s.rgb[0]; buf[k + 1] = s.rgb[1]; buf[k + 2] = s.rgb[2];
      }
    }
  }
  return png(buf, S, S);
}
