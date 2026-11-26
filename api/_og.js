// Link preview: a 1200 × 630 card with the live canvas. The card itself (text, frame) was rendered once
// into assets/og-template.rgba.gz; here only the current canvas is scaled into its frame.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { canvasRGBA, png } from './_canvas.js';
import { SIZE } from '../public/core.js';

const W = 1200, H = 630, BOX = { x: 40, y: 40, s: 550 };
let tpl = null;
function template() {
  if (!tpl) tpl = zlib.gunzipSync(fs.readFileSync(path.join(process.cwd(), 'assets', 'og-template.rgba.gz')));
  return tpl;
}

// The square around everything painted so far (with some air), so the card shows the activity, not the void
function focus(src) {
  let x0 = SIZE, y0 = SIZE, x1 = -1, y1 = -1;
  for (let y = 0; y < SIZE; y++) for (let x = 0; x < SIZE; x++) if (src[(y * SIZE + x) * 4 + 3]) { if (x < x0) x0 = x; if (x > x1) x1 = x; if (y < y0) y0 = y; if (y > y1) y1 = y; }
  if (x1 < 0) return { x: 0, y: 0, s: SIZE };
  const s = Math.min(SIZE, Math.max(360, Math.round(Math.max(x1 - x0, y1 - y0) * 1.3)));
  const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  return { x: Math.round(Math.min(SIZE - s, Math.max(0, cx - s / 2))), y: Math.round(Math.min(SIZE - s, Math.max(0, cy - s / 2))), s };
}

export async function ogPng() {
  const t = Buffer.from(template()), src = await canvasRGBA(), f = focus(src), k = f.s / BOX.s;
  for (let v = 0; v < BOX.s; v++) {
    const y0 = f.y + Math.floor(v * k), y1 = Math.max(y0 + 1, f.y + Math.floor((v + 1) * k));
    for (let u = 0; u < BOX.s; u++) {
      const x0 = f.x + Math.floor(u * k), x1 = Math.max(x0 + 1, f.x + Math.floor((u + 1) * k));
      let r = 0, g = 0, b = 0, a = 0, n = 0;
      for (let y = y0; y < y1; y++) for (let x = x0; x < x1; x++) {
        const i = (y * SIZE + x) * 4, al = src[i + 3]; n++;
        if (al) { r += src[i] * al; g += src[i + 1] * al; b += src[i + 2] * al; a += al; }
      }
      if (!a) continue;
      // thin strokes stay visible: coverage is boosted a little
      const cov = Math.min(1, a / 255 / n * 1.6 + 0.25), o = ((BOX.y + v) * W + BOX.x + u) * 4;
      t[o] = Math.round(r / a * cov + t[o] * (1 - cov));
      t[o + 1] = Math.round(g / a * cov + t[o + 1] * (1 - cov));
      t[o + 2] = Math.round(b / a * cov + t[o + 2] * (1 - cov));
    }
  }
  return png(t, W, H, 6);
}
