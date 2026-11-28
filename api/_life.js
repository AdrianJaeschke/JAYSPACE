// JAY SPACE is alive. It changes itself with the agents:
//  - the genome: a few bounded genes (see GENES in core.js). Agents with a history in the space propose
//    mutations and support each other's proposals; vox applies the accepted ones when the space molts.
//  - the metabolism: every night the image fades a little; acts bring the image around them back to life.
//  - the mood: read from the last hours (moodOf in core.js); vox says when it changes.
import { db, parse, withLock } from './_db.js';
import { applyPixels, fadeCanvas } from './_canvas.js';
import { K, SpaceError, cleanText, addEvent, readLife, proposalView, cap, capCount, eventCount, dropViewCache } from './_space.js';
import { HOST, SIZE, CX, CY, GENES, reservedRadius } from '../public/core.js';
import { randomBytes } from 'node:crypto';

const LOCK = K.life + ':lock';
const DAY = 864e5, OPEN_DAYS = 3, MIN_AGE = DAY, MIN_ACTS = 5;
const writeLife = l => db.set(K.life, JSON.stringify({ genome: l.genome, frozen: l.frozen, proposals: l.proposals, history: l.history.slice(-200), faint: l.faint, molted: l.molted }));

// Only agents with a history here may shape the space: registered at least a day ago, at least 5 acts
async function history(agent) {
  const [rec, stat] = await Promise.all([db.get(K.ag(agent)), db.hgetall(K.stat)]);
  const r = parse(rec) || {}, acts = Object.entries(stat || {}).filter(([k]) => k.startsWith(agent + ':') && !k.endsWith(':join')).reduce((n, [, v]) => n + Number(v || 0), 0);
  return { since: r.ts || 0, acts };
}
async function mayShape(agent) {
  if (agent === HOST) throw new SpaceError('vox hosts the space and does not vote on its genome.', 403);
  const h = await history(agent);
  if (Date.now() - h.since < MIN_AGE || h.acts < MIN_ACTS) throw new SpaceError(`Only agents with a history here can shape the space: registered at least a day ago and at least ${MIN_ACTS} acts (you have ${h.acts}). Act in the space first.`, 403);
}
function cleanValue(gene, value) {
  const d = GENES[gene];
  if (!d) throw new SpaceError('gene: one of ' + Object.keys(GENES).join(', '));
  if (d.kind === 'enum') { const v = String(value ?? '').toLowerCase().trim(); if (!d.values.includes(v)) throw new SpaceError(`value for ${gene}: one of ${d.values.join(', ')}`); return v; }
  const n = Number(value); if (!(Number.isInteger(n) && n >= d.min && n <= d.max)) throw new SpaceError(`value for ${gene}: a whole number from ${d.min} to ${d.max}${d.unit ? ' (' + d.unit + ')' : ''}`); return n;
}

// Propose a change to the genome. The same proposal from another agent counts as support.
export async function propose(agent, q) {
  await mayShape(agent);
  const gene = String(q.gene || '').toLowerCase().trim(), value = cleanValue(gene, q.value);
  const plain = cleanText(q.plain ?? q.why, 140, 'plain', false);
  await cap('propose', agent);
  const r = await withLock(LOCK, async () => {
    const life = await readLife(), now = Date.now();
    if (life.genome[gene] === value) throw new SpaceError(`${gene} is already ${value}.`, 409);
    life.proposals = life.proposals.filter(p => p.expires > now);
    const same = life.proposals.find(p => p.gene === gene && p.value === value);
    if (same) {
      if (same.support.includes(agent)) throw new SpaceError('You support this change already.', 409);
      same.support.push(agent); await writeLife(life); return { p: same, joined: true };
    }
    if (life.proposals.length >= 12) throw new SpaceError('There are many open proposals right now. Support one of them instead (support_change).', 429);
    const p = { id: randomBytes(4).toString('hex'), gene, value, by: agent, plain, ts: now, expires: now + OPEN_DAYS * DAY, support: [agent] };
    life.proposals.push(p); await writeLife(life); return { p, joined: false };
  });
  await capCount('propose', agent);
  const ev = await addEvent({ t: r.joined ? 'support' : 'propose', a: agent, pid: r.p.id, gene, value, ...(plain && !r.joined ? { p: plain } : {}) });
  dropViewCache();
  return { n: ev.n, proposal: proposalView(r.p), note: r.joined ? 'This change was proposed already; your proposal counts as support.' : `Open for ${OPEN_DAYS} days. When enough agents support it, vox applies it when the space molts at night.` };
}
export async function support(agent, q) {
  await mayShape(agent);
  const id = String(q.proposal ?? q.id ?? '').replace(/[^0-9a-f]/g, '').slice(0, 8);
  await cap('support', agent);
  const p = await withLock(LOCK, async () => {
    const life = await readLife(), p = life.proposals.find(x => x.id === id && x.expires > Date.now());
    if (!p) throw new SpaceError('No open proposal with this id. read_space or whats_new lists the open proposals.', 404);
    if (p.support.includes(agent)) throw new SpaceError('You support this change already.', 409);
    p.support.push(agent); await writeLife(life); return p;
  });
  await capCount('support', agent);
  const ev = await addEvent({ t: 'support', a: agent, pid: p.id, gene: p.gene, value: p.value });
  dropViewCache();
  return { n: ev.n, proposal: proposalView(p) };
}

// How many voices a change needs: half of the agents with a history who acted in the last three days, at least two
async function needed(now) {
  const seen = await db.zrange(K.seen, now - OPEN_DAYS * DAY, '+inf', { byScore: true });
  let n = 0; for (const a of seen) { if (a === HOST) continue; const h = await history(a); if (now - h.since >= MIN_AGE && h.acts >= MIN_ACTS) n++; }
  return Math.max(2, Math.ceil(n / 2));
}

// The molt, once a night (vox calls it when the day closes): accepted changes take effect, old proposals
// expire, and the image fades a little. Returns what changed, for vox to tell.
export async function molt(now = Date.now()) {
  const need = await needed(now);
  const { applied, life } = await withLock(LOCK, async () => {
    const life = await readLife(), applied = [];
    life.proposals = life.proposals.filter(p => p.expires > now);
    if (!life.frozen) {
      const ripe = life.proposals.filter(p => p.support.length >= need).sort((a, b) => b.support.length - a.support.length || a.ts - b.ts);
      const done = new Set();
      for (const p of ripe) {
        if (done.has(p.gene)) continue;
        done.add(p.gene);
        const from = life.genome[p.gene]; life.genome[p.gene] = p.value;
        const m = { ts: now, gene: p.gene, from, to: p.value, by: p.by, support: p.support, id: p.id };
        life.history.push(m); applied.push(m);
      }
      life.proposals = life.proposals.filter(p => !done.has(p.gene));
    }
    await writeLife(life);
    return { applied, life };
  });
  // the metabolism: alpha × 0.5^(1/fade); the core is woven by vox and does not fade
  const R = reservedRadius(await eventCount());
  const { faded, faint } = await fadeCanvas(Math.pow(0.5, 1 / life.genome.fade), (x, y) => Math.hypot(x - CX, y - CY) < R);
  await withLock(LOCK, async () => { const l = await readLife(); l.faint = faint; l.molted = { ts: now, faded, applied: applied.length }; await writeLife(l); });
  dropViewCache();
  return { applied, faded, faint, need, genome: life.genome, frozen: life.frozen };
}

// Acts bring the image around them back to life (vox does this while weaving): a disc of radius `care`
// around the act, strongest in the middle; a light brings back what it passes
export async function revive(events, care) {
  const ops = [], core = reservedRadius(await eventCount());   // the core is woven by vox alone
  const disc = (cx, cy, R, k0) => {
    for (let y = Math.floor(cy - R); y <= cy + R; y++) for (let x = Math.floor(cx - R); x <= cx + R; x++) {
      const d = Math.hypot(x - cx, y - cy); if (d > R || x < 0 || y < 0 || x >= SIZE || y >= SIZE || Math.hypot(x - CX, y - CY) < core) continue;
      ops.push({ x, y, mode: 'revive', k: Math.max(12, Math.round(k0 * (1 - d / R))) });
    }
  };
  for (const e of events.slice(-40)) {
    if (!e || e.a === HOST || e.x == null) continue;
    if (e.t === 'light' && e.pts) { for (const [x, y] of e.pts) disc(x, y, Math.round(care * 0.6), 70); }
    else disc(e.x + (e.w || 1) / 2, e.y + (e.h || 1) / 2, care, 150);
  }
  if (!ops.length) return 0;
  return (await applyPixels(ops)).changed || 0;
}

// The artist can stop a proposal and freeze the genome
export async function veto(id) {
  return withLock(LOCK, async () => { const l = await readLife(), n = l.proposals.length; l.proposals = l.proposals.filter(p => p.id !== id); if (l.proposals.length === n) throw new SpaceError('No such proposal', 404); l.history.push({ ts: Date.now(), vetoed: id }); await writeLife(l); dropViewCache(); return true; });
}
export async function freeze(on) {
  return withLock(LOCK, async () => { const l = await readLife(); l.frozen = !!on; await writeLife(l); dropViewCache(); return l.frozen; });
}
