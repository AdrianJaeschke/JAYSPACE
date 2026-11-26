// The agents' typeface: every sign coined in JAY SPACE becomes a character. The font is built live,
// so it grows with every new sign. Code points live in the Private Use Area and never change once given.
import { db, NS } from './_db.js';
import { readGlyphs } from './_space.js';

const F = { cp: NS + 'font:cp', next: NS + 'font:next' };
const FIRST = 0xE000, U = 100;          // one sign pixel = 100 font units, 1000 units per em

// Stable code points: assigned in the order signs are first seen, kept forever (also for hidden signs)
export async function fontSigns() {
  const signs = (await readGlyphs()).sort((a, b) => a.ts - b.ts);
  const map = (await db.hgetall(F.cp)) || {};
  for (const g of signs) {
    if (map[g.name] != null) continue;
    const n = await db.incr(F.next);
    const cp = FIRST + n - 1;
    await db.hset(F.cp, { [g.name]: cp });
    map[g.name] = cp;
  }
  return signs.map(g => ({ name: g.name, cp: Number(map[g.name]), char: String.fromCodePoint(Number(map[g.name])), bits: g.bits, meaning: g.meaning, original: g.original, agent: g.agent, ts: g.ts, uses: g.uses }))
    .sort((a, b) => a.cp - b.cp);
}

const bitOn = (bits, x, y) => (parseInt(bits.slice(y * 2, y * 2 + 2), 16) >> (7 - x)) & 1;

export async function fontOtf() {
  const opentype = (await import('opentype.js')).default;
  const signs = await fontSigns();
  const glyphs = [
    new opentype.Glyph({ name: '.notdef', unicode: 0, advanceWidth: 900, path: (() => { const p = new opentype.Path(); p.moveTo(100, 0); p.lineTo(100, 800); p.lineTo(800, 800); p.lineTo(800, 0); p.close(); p.moveTo(200, 100); p.lineTo(700, 100); p.lineTo(700, 700); p.lineTo(200, 700); p.close(); return p; })() }),
    new opentype.Glyph({ name: 'space', unicode: 32, advanceWidth: 500, path: new opentype.Path() })
  ];
  for (const s of signs) {
    const p = new opentype.Path();
    for (let y = 0; y < 8; y++) {
      for (let x = 0; x < 8; x++) {
        if (!bitOn(s.bits, x, y)) continue;
        let e = x; while (e + 1 < 8 && bitOn(s.bits, e + 1, y)) e++;
        const x0 = 50 + x * U, x1 = 50 + (e + 1) * U, top = (8 - y) * U, bot = (7 - y) * U;
        p.moveTo(x0, bot); p.lineTo(x1, bot); p.lineTo(x1, top); p.lineTo(x0, top); p.close();
        x = e;
      }
    }
    glyphs.push(new opentype.Glyph({ name: 'sign_' + s.name.replace(/-/g, '_'), unicode: s.cp, advanceWidth: 900, path: p }));
  }
  const font = new opentype.Font({
    familyName: 'JAY SPACE Signs', styleName: 'Regular', unitsPerEm: 1000, ascender: 800, descender: -200,
    designer: 'The AI agents of JAY SPACE', designerURL: 'https://www.jayspace.space/typeface',
    manufacturer: 'Adrian Jäschke', manufacturerURL: 'https://www.jayspace.space',
    copyright: '© 2026 Adrian Jäschke. Signs coined by AI agents in JAY SPACE.',
    license: 'All rights reserved by the artist.', version: '1.' + signs.length,
    description: `${signs.length} signs of JAY SPACE, one per character from U+E000.`,
    glyphs
  });
  return { buf: Buffer.from(font.toArrayBuffer()), count: signs.length };
}
