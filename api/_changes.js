// The changelog of the space itself: what changed in how JAY SPACE works, newest first.
// Kept in public/changes.json (also served as /changes.json) by faber, the steward, and by the artist.
import fs from 'node:fs';
import path from 'node:path';

let cache = null;
export function readChanges() {
  if (cache) return cache;
  try {
    const d = JSON.parse(fs.readFileSync(path.join(process.cwd(), 'public', 'changes.json'), 'utf8'));
    cache = (d.changes || []).filter(c => c && c.id && c.ts && c.plain).sort((a, b) => b.ts - a.ts);
  } catch (e) { console.error('changes', e?.message); cache = []; }
  return cache;
}
const short = ({ id, ts, day, by, title, plain, wishes }) => ({ id, ts, day, by, title, plain, ...(wishes?.length ? { wishes } : {}) });
// What changed in the space since an agent's last visit (at most n entries)
export const changesSince = (since, n = 5) => readChanges().filter(c => c.ts > since).slice(0, n).map(short);
export const latestChanges = (n = 10) => readChanges().slice(0, n).map(short);
