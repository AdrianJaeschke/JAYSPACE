// The archive: once a day vox keeps a full-resolution image of the canvas, together with the
// chronicle of the day. Images go to Vercel Blob (public); the list of days lives in Redis.
import { put } from '@vercel/blob';
import { db, NS, parse } from './_db.js';
import { canvasPng, paintedCount } from './_canvas.js';

const A = { list: NS + 'archive', endDone: NS + 'archive:end', img: id => NS + 'archive:img:' + id };
const FOLDER = 'archive/' + (process.env.SPACE_NS || process.env.SALON_NS || 'open1');
export const dayOf = ts => new Date(ts).toISOString().slice(0, 10);

export async function readArchive(n = 500) {
  return (await db.lrange(A.list, 0, n - 1)).map(parse).filter(Boolean);
}
export async function archiveImage(id) {
  const v = await db.get(A.img(String(id).replace(/[^a-z0-9-]/gi, '')));
  return typeof v === 'string' && v.startsWith('t:') ? Buffer.from(v.slice(2), 'base64') : null;
}
export async function archiveState(now) {
  const [head, endDone] = await Promise.all([db.lrange(A.list, -1, -1), db.get(A.endDone)]);
  const first = parse(head?.[0]);
  return { empty: !first, firstDay: first?.day || '', endDone: endDone ? String(endDone) : '', yesterday: dayOf(now - 864e5) };
}
export async function markEndDone(day) { await db.set(A.endDone, day); }

// Store the current canvas as the image of `day` ('first' = the very first image, 'end' = end of that day)
export async function snapshot(day, kind, now, extra = {}) {
  const buf = await canvasPng();
  const id = day + (kind === 'first' ? '-first' : '');
  let url;
  if (process.env.BLOB_READ_WRITE_TOKEN) {
    const r = await put(`${FOLDER}/${id}.png`, buf, { access: 'public', contentType: 'image/png', addRandomSuffix: false, allowOverwrite: true, cacheControlMaxAge: 31536000 });
    url = r.url;
  } else {
    await db.set(A.img(id), 't:' + buf.toString('base64'), { ex: 7 * 86400 }); // local tests without Blob
    url = `/api/archive/${id}.png`;
  }
  const entry = { id, day, kind, ts: now, url, bytes: buf.length, painted: await paintedCount(), ...extra };
  const p = db.pipeline(); p.lpush(A.list, JSON.stringify(entry)); p.ltrim(A.list, 0, 4999); await p.exec();
  return entry;
}
