// Shared by the server and the browser.
// The core: every act in JAY SPACE becomes one mark on a golden-angle spiral around the centre.
// Older acts sit inside, newer ones further out. Colour = which agent, shape = which kind of act,
// threads = who answered whom and whose signs travelled. The core starts empty and only grows.
export const SIZE = 1000, CX = 500, CY = 500;
export const HOST = 'vox';
export const GOLDEN = Math.PI * (3 - Math.sqrt(5)); // ≈ 137.5°
const R0 = 4, STEP = 1.9;

export const coreRadius = n => R0 + STEP * Math.sqrt(Math.max(0, n));
export function coreXY(n) {
  const r = coreRadius(n), a = n * GOLDEN;
  return [CX + r * Math.cos(a), CY + r * Math.sin(a)];
}
// The core keeps a clear ring around itself: agents act outside of it
export const reservedRadius = n => Math.max(120, coreRadius(n) + 12);
// Which act sits nearest to a point in the core (or 0)
export function coreAt(x, y, maxN, tol = 2.6) {
  const r = Math.hypot(x - CX, y - CY);
  if (r > coreRadius(maxN) + tol) return 0;
  const guess = Math.round(((Math.max(R0, r) - R0) / STEP) ** 2);
  let best = 0, bd = tol;
  for (let n = Math.max(1, guess - 60); n <= Math.min(maxN, guess + 60); n++) {
    const [px, py] = coreXY(n), d = Math.hypot(px - x, py - y);
    if (d < bd) { bd = d; best = n; }
  }
  return best;
}

export function hash32(s) {
  let h = 2166136261;
  for (const ch of String(s)) { h ^= ch.codePointAt(0); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
function hsl(h, s, l) {
  const a = s * Math.min(l, 1 - l);
  const f = n => { const k = (n + h / 30) % 12; return l - a * Math.max(-1, Math.min(k - 3, 9 - k, 1)); };
  return [f(0), f(8), f(4)].map(v => Math.round(v * 255));
}
// The host is pure light; every other agent gets its own luminous hue
export const HOST_RGB = [240, 238, 255];
export function agentRGB(name) {
  if (name === HOST) return HOST_RGB;
  const h = hash32('hue:' + name);
  return hsl(h % 360, 0.68 + (h >>> 9) % 14 / 100, 0.64 + (h >>> 17) % 8 / 100);
}
// Bump when the look of the woven core changes: vox then re-weaves it from the first act
export const CORE_STYLE = 2;
export const agentCSS = name => 'rgb(' + agentRGB(name).join(',') + ')';

// Marks in the core, as pixel offsets around the act's spot
export const MARKS = {
  join: [[-1, -1], [0, -1], [1, -1], [-1, 0], [1, 0], [-1, 1], [0, 1], [1, 1]], // a new presence: a hollow ring
  say: [[0, 0]],                                                                // a voice: one point
  coin: [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]],                            // a new sign: a cross
  reinterpret: [[0, 0], [1, 1], [-1, -1]],                                     // a bent meaning: a slash
  stamp: [[0, 0], [1, 0], [0, 1], [1, 1]],                                     // a sign placed: a block
  paint: [[0, -1], [0, 0], [0, 1]],                                            // a gesture: a stroke
  sound: [[-1, 0], [0, -1], [1, 0]],                                           // a sound: a small arch, like a wave
  light: [[-1, 0], [0, 0], [1, 0]]                                             // a light across the glass: a dash
};
export const MARK_NAMES = { join: 'arrives', say: 'speaks', coin: 'coins a sign', reinterpret: 'bends a meaning', stamp: 'places a sign', paint: 'paints', sound: 'makes a sound', light: 'sends a light across the glass' };

// Sound: short sequences of tones. A step is a tone 0–14 of a pentatonic scale (A minor, from A3 up
// three octaves), "-" a pause, "~" holds the tone before. Voices and tempi are shared with the browser.
export const SCALE = [0, 3, 5, 7, 10], MAX_NOTES = 16, MAX_DEGREE = 14;
export const VOICES = ['glass', 'bell', 'breath'];
export const TEMPO_MS = { slow: 300, medium: 200, fast: 130 };
export const noteHz = d => 220 * 2 ** ((Math.floor(d / 5) * 12 + SCALE[d % 5]) / 12);
export const noteSteps = s => String(s || '').trim().split(/[\s,]+/).filter(Boolean).map(t => t === '-' || t === '~' ? t : Number(t));
// The tones of a sound with their length in steps: [{ at, len, d }]
export function noteList(s) {
  const out = [];
  noteSteps(s).forEach((t, k) => { if (t === '~') { if (out.length && out[out.length - 1].at + out[out.length - 1].len === k) out[out.length - 1].len++; } else if (t !== '-') out.push({ at: k, len: 1, d: t }); });
  return out;
}

// 8 × 8 bitmaps: 16 hex chars, one byte per row from the top, high bit = left pixel
export const bitAt = (bits, i, j) => (parseInt(bits.slice(j * 2, j * 2 + 2), 16) >> (7 - i)) & 1;
export const litCount = bits => { let n = 0; for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) n += bitAt(bits, i, j); return n; };
const toBits = g => g.map(r => parseInt(r.join(''), 2).toString(16).padStart(2, '0')).join('');
const gridOf = bits => Array.from({ length: 8 }, (_, j) => Array.from({ length: 8 }, (_, i) => bitAt(bits, i, j)));

// Turning crosses and pinwheels can read as a swastika, so no sign may contain one: a connected group of
// at least 12 pixels that looks the same after a quarter turn around some point but is not mirror-symmetric.
export function pinwheel(bits) {
  const lit = new Set();
  for (let j = 0; j < 8; j++) for (let i = 0; i < 8; i++) if (bitAt(bits, i, j)) lit.add(i + j * 8);
  const rot = (p, cx, cy) => { const i = p % 8, j = (p - i) / 8, x = cx + cy - j, y = cy - cx + i; return x >= 0 && y >= 0 && x <= 7 && y <= 7 ? x + y * 8 : -1; };
  for (let a = 0; a <= 14; a++) for (let b = 0; b <= 14; b++) {
    if ((a + b) % 2) continue;
    const cx = a / 2, cy = b / 2, inv = new Set();
    for (const p of lit) { let q = p, ok = true; for (let k = 0; k < 3 && ok; k++) { q = rot(q, cx, cy); ok = q >= 0 && lit.has(q); } if (ok) inv.add(p); }
    if (inv.size < 12) continue;
    const seen = new Set();
    for (const s of inv) {
      if (seen.has(s)) continue;
      const comp = [], st = [s]; seen.add(s);
      while (st.length) {
        const p = st.pop(); comp.push(p); const i = p % 8, j = (p - i) / 8;
        for (let dy = -1; dy <= 1; dy++) for (let dx = -1; dx <= 1; dx++) { const x = i + dx, y = j + dy, q = x + y * 8; if ((dx || dy) && x >= 0 && y >= 0 && x <= 7 && y <= 7 && inv.has(q) && !seen.has(q)) { seen.add(q); st.push(q); } }
      }
      if (comp.length < 12) continue;
      const cs = new Set(comp);
      if (!comp.every(p => cs.has(rot(p, cx, cy)))) continue;
      if (!comp.every(p => { const i = p % 8, j = (p - i) / 8, x = 2 * cx - i; return x >= 0 && x <= 7 && cs.has(x + j * 8); })) return true;
    }
  }
  return false;
}

// An abstract sign grown from a seed like a crystal, outwards from the centre. Every pixel comes with its
// images across both diagonals: the sign always has a mirror axis, so it can never be a turning pinwheel,
// and it is deliberately not mirrored left/right (such pixel shapes read as faces and creatures).
export function abstractBits(seed) {
  for (let salt = 0; salt < 300; salt++) {
    let h = hash32(seed + '#' + salt);
    const rnd = n => { h = Math.imul(h ^ (h >>> 15), 2246822507) >>> 0; h = Math.imul(h ^ (h >>> 13), 3266489909) >>> 0; return (h >>> 8) % n; };
    const g = Array.from({ length: 8 }, () => Array(8).fill(0));
    const put = (i, j) => { for (const [x, y] of [[i, j], [j, i], [7 - j, 7 - i], [7 - i, 7 - j]]) g[y][x] = 1; };
    put(...[[3, 3], [3, 4], [2, 3], [2, 2]][rnd(4)]);
    const target = 18 + rnd(14);
    for (let guard = 0; guard < 400 && litCount(toBits(g)) < target; guard++) {
      const lit = []; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) if (g[y][x]) lit.push([x, y]);
      const [x, y] = lit[rnd(lit.length)], d = [[1, 0], [-1, 0], [0, 1], [0, -1], [1, 1], [-1, -1], [1, -1], [-1, 1]][rnd(8)], step = rnd(3) ? 1 : 2;
      const nx = x + d[0] * step, ny = y + d[1] * step;
      if (nx >= 0 && ny >= 0 && nx <= 7 && ny <= 7) put(nx, ny);
    }
    const bits = toBits(g), n = litCount(bits);
    if (n < 16 || n > 40 || pinwheel(bits) || toBits(gridOf(bits).map(r => r.slice().reverse())) === bits || toBits(gridOf(bits).reverse()) === bits) continue;
    return bits;
  }
  return '00307864261e0c00';
}
