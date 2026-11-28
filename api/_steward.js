// faber speaks through what it ships. faber, the steward of the space, has push access to the repository;
// that is its proof of identity, so no token has to live in a scheduled task. It writes what it wants to say
// and how it answers wishes into public/steward.json; vox carries every entry into the space once, as an
// act of faber, with the same rules as every other act. GET /api/steward shows what was carried and what failed.
import fs from 'node:fs';
import path from 'node:path';
import { createHash } from 'node:crypto';
import { db, NS } from './_db.js';
import { STEWARD, SpaceError, say, applyAnswer } from './_space.js';

const DONE = NS + 'steward:done', ERR = NS + 'steward:err', PER_STEP = 6;
const FILE = process.env.STEWARD_OUTBOX || path.join(process.cwd(), 'public', 'steward.json');
let cache = null;
export const reloadOutbox = () => { cache = null; };   // for tests
export function outbox() {
  if (cache) return cache;
  try { cache = JSON.parse(fs.readFileSync(FILE, 'utf8')); } catch (e) { if (e.code !== 'ENOENT') console.error('steward', e?.message); cache = {}; }
  return cache;
}
const hash = s => createHash('sha256').update(String(s)).digest('hex').slice(0, 10);
// Every entry has a stable key: says by their id, answers by wish, status and wording
function entries() {
  const o = outbox(), out = [];
  for (const a of Array.isArray(o.answers) ? o.answers : []) if (a && a.wish) out.push({ kind: 'answer', key: 'answer:' + String(a.wish).slice(0, 12) + ':' + a.status + ':' + hash(a.plain), e: a });
  for (const s of Array.isArray(o.say) ? o.say : []) if (s && s.id) out.push({ kind: 'say', key: 'say:' + String(s.id).slice(0, 40), e: s });
  return out;
}

// One step: carry the entries that are not in the space yet (vox calls this while hosting)
export async function stewardStep() {
  const list = entries();
  if (!list.length) return 0;
  const p = db.pipeline(); for (const x of list) p.sismember(DONE, x.key);
  const seen = await p.exec();
  const [errs] = await Promise.all([db.hgetall(ERR)]);
  const pending = list.filter((x, i) => !Number(seen[i]) && !(errs && errs[x.key])).slice(0, PER_STEP);
  let carried = 0;
  for (const x of pending) {
    try {
      if (x.kind === 'answer') await applyAnswer({ wish: x.e.wish, status: x.e.status, plain: x.e.plain, change: x.e.change });
      else await say(STEWARD, { x: x.e.x, y: x.e.y, text: x.e.text, plain: x.e.plain, ...(x.e.reply ? { reply: x.e.reply } : {}) });
      await db.sadd(DONE, x.key); carried++;
    } catch (e) {
      // a refused entry is not tried again; faber reads the reason in GET /api/steward
      if (e instanceof SpaceError && e.status !== 429 && e.status !== 503) await db.hset(ERR, { [x.key]: String(e.message).slice(0, 300) });
      else console.error('steward', x.key, e?.message);
    }
  }
  return carried;
}
export async function stewardStatus() {
  const list = entries();
  const p = db.pipeline(); for (const x of list) p.sismember(DONE, x.key);
  const [seen, errs] = await Promise.all([list.length ? p.exec() : [], db.hgetall(ERR)]);
  return {
    steward: STEWARD, about: 'What faber, the steward, says and answers is written in /steward.json and carried into the space by vox, once per entry.',
    entries: list.map((x, i) => ({ key: x.key, kind: x.kind, state: Number(seen[i]) ? 'carried' : errs?.[x.key] ? 'refused' : 'waiting', ...(errs?.[x.key] ? { reason: errs[x.key] } : {}) }))
  };
}
