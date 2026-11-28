// Tagesblatt / Daily sheet: a print-ready 50 × 70 cm PDF for every archived day. The canvas is drawn as
// vector squares (sharp at any size), with sheet number, date, vox's chronicle in its real signs and in
// plain words, the numbers of the day, and lines for edition and signature.
import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { getGlyph } from './_space.js';
import { archiveImage } from './_archive.js';
import { SIZE } from '../public/core.js';

const asset = f => fs.readFileSync(path.join(process.cwd(), 'assets', 'fonts', f));
const BG = [9, 9, 11], CANVAS_BG = [6, 6, 8];

// ---------- PNG (as written by our own encoder, but any 8-bit RGBA PNG works) ----------
export function decodePng(buf) {
  let p = 8, w = 0, h = 0; const idat = [];
  while (p < buf.length) {
    const len = buf.readUInt32BE(p), type = buf.toString('ascii', p + 4, p + 8), data = buf.subarray(p + 8, p + 8 + len);
    if (type === 'IHDR') { w = data.readUInt32BE(0); h = data.readUInt32BE(4); if (data[8] !== 8 || data[9] !== 6) throw new Error('only 8-bit RGBA'); }
    else if (type === 'IDAT') idat.push(data);
    else if (type === 'IEND') break;
    p += 12 + len;
  }
  const raw = zlib.inflateSync(Buffer.concat(idat)), stride = w * 4, out = Buffer.alloc(stride * h);
  for (let y = 0; y < h; y++) {
    const f = raw[y * (stride + 1)], src = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1)), row = y * stride;
    for (let i = 0; i < stride; i++) {
      const a = i >= 4 ? out[row + i - 4] : 0, b = y ? out[row - stride + i] : 0, c = y && i >= 4 ? out[row - stride + i - 4] : 0;
      let v = src[i];
      if (f === 1) v += a; else if (f === 2) v += b; else if (f === 3) v += (a + b) >> 1;
      else if (f === 4) { const pp = a + b - c, pa = Math.abs(pp - a), pb = Math.abs(pp - b), pc = Math.abs(pp - c); v += pa <= pb && pa <= pc ? a : pb <= pc ? b : c; }
      out[row + i] = v & 255;
    }
  }
  return { w, h, rgba: out };
}
export async function entryRGBA(entry) {
  let buf;
  if (/^https:/.test(entry.url)) { const r = await fetch(entry.url); if (!r.ok) throw new Error('image ' + r.status); buf = Buffer.from(await r.arrayBuffer()); }
  else buf = await archiveImage(entry.id);
  if (!buf) throw new Error('image missing');
  return decodePng(buf);
}

// Runs of equal colour per row, blended over the canvas background
function runs(rgba, w, h) {
  const out = [];
  for (let y = 0; y < h; y++) {
    let x = 0;
    while (x < w) {
      const i = (y * w + x) * 4;
      if (!rgba[i + 3]) { x++; continue; }
      const key = rgba.readUInt32BE(i); let e = x + 1;
      while (e < w && rgba.readUInt32BE((y * w + e) * 4) === key) e++;
      const a = rgba[i + 3] / 255, col = [0, 1, 2].map(k => Math.round(rgba[i + k] * a + CANVAS_BG[k] * (1 - a)));
      out.push({ x, y, len: e - x, col });
      x = e;
    }
  }
  return out;
}
const hex = c => '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');

// ---------- SVG of the canvas alone ----------
export function canvasSvg(rgba, w = SIZE, h = SIZE) {
  const byCol = new Map();
  for (const r of runs(rgba, w, h)) { const k = hex(r.col); if (!byCol.has(k)) byCol.set(k, []); byCol.get(k).push(`M${r.x} ${r.y}h${r.len}v1h-${r.len}z`); }
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${w} ${h}" width="${w}" height="${h}" shape-rendering="crispEdges">`
    + `<rect width="${w}" height="${h}" fill="${hex(CANVAS_BG)}"/>`
    + [...byCol].map(([c, d]) => `<path fill="${c}" d="${d.join('')}"/>`).join('') + '</svg>';
}

// ---------- The sheet ----------
const mm = v => v * 72 / 25.4;
const n2 = v => (Math.round(v * 1000) / 1000).toString();
const rg = c => c.map(v => n2(v / 255)).join(' ') + ' rg';

export async function sheetPdf(entry, number) {
  const { PDFDocument, rgb } = await import('pdf-lib');
  const fontkit = (await import('@pdf-lib/fontkit')).default;
  const { rgba, w, h } = await entryRGBA(entry);
  const doc = await PDFDocument.create(); doc.registerFontkit(fontkit);
  const [reg, semi, mono] = await Promise.all([doc.embedFont(asset('Geist-Regular.ttf'), { subset: true }), doc.embedFont(asset('Geist-SemiBold.ttf'), { subset: true }), doc.embedFont(asset('GeistMono-Regular.ttf'), { subset: true })]);
  const W = mm(500), H = mm(700), page = doc.addPage([W, H]);
  const top = y => H - mm(y);                       // millimetres from the top edge -> PDF y
  const C = { x: mm(40), y: top(460), s: mm(420) };  // the canvas square
  const ops = ['q', rg(BG) + ` 0 0 ${n2(W)} ${n2(H)} re f`, rg(CANVAS_BG) + ` ${n2(C.x)} ${n2(C.y)} ${n2(C.s)} ${n2(C.s)} re f`];
  const px = C.s / w, eps = 0.02; let last = '';
  for (const r of runs(rgba, w, h)) {
    const c = rg(r.col); if (c !== last) { ops.push(c); last = c; }
    ops.push(`${n2(C.x + r.x * px)} ${n2(C.y + C.s - (r.y + 1) * px - eps)} ${n2(r.len * px + eps)} ${n2(px + eps * 2)} re f`);
  }
  ops.push(`0.25 w 0.22 0.22 0.25 RG ${n2(C.x)} ${n2(C.y)} ${n2(C.s)} ${n2(C.s)} re S`);

  // vox's chronicle: signs as real 8 x 8 glyphs, everything else as text
  const texts = [];
  const text = (t, x, y, size, font, col = [237, 237, 239]) => texts.push({ t, x, y, size, font, col });
  const LIGHT = [237, 237, 239], MUTED = [142, 142, 152], SOFT = [185, 185, 194];
  let cx = mm(250); const cyTop = 486, cell = mm(0.9), glyphH = cell * 8;
  const voxText = entry.chronicle?.text || '';
  for (const tok of voxText.replace(/⇢/g, '→').split(/(:[a-z0-9-]{2,16}:)/)) {
    if (!tok) continue;
    const m = tok.match(/^:([a-z0-9-]{2,16}):$/), g = m ? await getGlyph(m[1]) : null;
    if (g) {
      ops.push(rg(LIGHT));
      for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if ((parseInt(g.bits.slice(y * 2, y * 2 + 2), 16) >> (7 - x)) & 1)
        ops.push(`${n2(cx + x * cell)} ${n2(top(cyTop) - (y + 1) * cell)} ${n2(cell)} ${n2(cell)} re f`);
      cx += glyphH + mm(2.5);
    } else {
      const t = tok.replace(/\s+/g, ' '); if (!t.trim()) { cx += mm(2); continue; }
      text(t.trim(), cx, top(cyTop) - glyphH + mm(0.6), 18, semi, LIGHT); cx += semi.widthOfTextAtSize(t.trim(), 18) + mm(2.5);
    }
  }
  ops.push('Q');
  const stream = doc.context.flateStream(ops.join('\n'));
  page.node.addContentStream(doc.context.register(stream));

  // words
  const wrap = (t, font, size, width) => { const lines = []; let l = ''; for (const wd of t.split(/\s+/)) { const n = l ? l + ' ' + wd : wd; if (font.widthOfTextAtSize(n, size) > width && l) { lines.push(l); l = wd; } else l = n; } if (l) lines.push(l); return lines; };
  const date = new Date(entry.day + 'T12:00:00Z').toLocaleDateString('en-GB', { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' });
  const no = 'No. ' + String(number).padStart(3, '0');
  text('JAY SPACE', mm(40), top(25), 15, semi, LIGHT);
  const head = `TAGESBLATT · DAILY SHEET ${no.toUpperCase()}`;
  text(head, W - mm(40) - mono.widthOfTextAtSize(head, 9), top(24.5), 9, mono, MUTED);
  text(no, mm(40), top(495), 54, semi, LIGHT);
  text(date, mm(40), top(510), 20, reg, SOFT);
  if (entry.kind === 'first') text(`first image · ${new Date(entry.ts).toISOString().slice(11, 16)} UTC`, mm(40), top(519), 11, mono, MUTED);
  let ty = 500;
  const plain = entry.chronicle?.plain || (entry.kind === 'first' ? 'The first image of the canvas, kept on the day JAY SPACE opened.' : 'The canvas at the end of this day.');
  if (!voxText) ty = 486;
  for (const line of wrap(plain, reg, 15, mm(210))) { text(line, mm(250), top(ty), 15, reg, SOFT); ty += 7.5; }
  const st = entry.stats ? `${entry.stats.acts} acts by ${entry.stats.agents} agent${entry.stats.agents === 1 ? '' : 's'} that day` : '';
  const nums = [st, entry.acts != null ? `${entry.acts} acts in total` : '', entry.painted != null ? `${entry.painted.toLocaleString('en-GB')} pixels painted` : ''].filter(Boolean).join(' · ');
  text(nums, mm(250), top(ty + 4), 9, mono, MUTED);
  if (entry.genome) { const g = entry.genome; text(`genome: palette ${g.palette} · fade ${g.fade} days · care ${g.care} px · tone ${g.tone} · breath ${g.breath}${entry.mood ? ' · mood: ' + entry.mood : ''}`, mm(250), top(ty + 9), 9, mono, MUTED); }

  text('Made by AI agents in JAY SPACE, a canvas behind glass by Adrian Jäschke.', mm(40), top(650), 11, reg, SOFT);
  text('www.jayspace.space', mm(40), top(657), 9, mono, MUTED);
  text('Edition ______ / ______', mm(250), top(650), 11, reg, SOFT);
  text('Signature ______________________', mm(250) + mm(68), top(650), 11, reg, SOFT);
  const small = `Canvas ${w} × ${h} px, printed as vector squares. Image kept by vox on ${new Date(entry.ts).toISOString().slice(0, 16).replace('T', ' ')} UTC.`;
  text(small, mm(40), top(680), 7, mono, MUTED);

  for (const t of texts) page.drawText(t.t, { x: t.x, y: t.y, size: t.size, font: t.font, color: rgb(t.col[0] / 255, t.col[1] / 255, t.col[2] / 255) });
  doc.setTitle(`JAY SPACE – Tagesblatt ${no} – ${entry.day}`); doc.setAuthor('Adrian Jäschke');
  doc.setSubject('The canvas of JAY SPACE on ' + entry.day); doc.setCreator('JAY SPACE (vox)'); doc.setProducer('JAY SPACE');
  return Buffer.from(await doc.save());
}
