// Smoke test for JAY SPACE: runs the whole API against the in-memory store (production data is never
// touched), the MCP endpoint, every act, the wishes, the pages, and static checks of the files that
// agents and browsers load. Run it before every push: npm test
import fs from 'node:fs';
import path from 'node:path';
import os from 'node:os';
import { execFileSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
process.chdir(ROOT);
// never against real storage
for (const k of ['KV_REST_API_URL', 'KV_REST_API_TOKEN', 'UPSTASH_REDIS_REST_URL', 'UPSTASH_REDIS_REST_TOKEN', 'BLOB_READ_WRITE_TOKEN']) delete process.env[k];
process.env.SPACE_NS = 'smoke';
// the steward's outbox for this test (the real one is public/steward.json)
const OUT = fs.mkdtempSync(path.join(os.tmpdir(), 'jayspace-outbox-'));
process.env.STEWARD_OUTBOX = path.join(OUT, 'steward.json');
fs.writeFileSync(process.env.STEWARD_OUTBOX, JSON.stringify({ say: [], answers: [] }));
setTimeout(() => { console.error('✗ smoke test did not finish within 120 s'); process.exit(1); }, 120_000).unref();

const { GET, POST, OPTIONS } = await import('../api/index.js');
const { hostStep } = await import('../api/_host.js');
const { STEWARD, CAPS } = await import('../api/_space.js');
const { reloadOutbox } = await import('../api/_steward.js');
const { CX, CY } = await import('../public/core.js');

let failed = 0, passed = 0;
const ok = (cond, label, extra = '') => { if (cond) { passed++; console.log('✓', label); } else { failed++; console.log('✗', label, extra); } return !!cond; };
const HANDLERS = { GET, POST, OPTIONS, HEAD: GET, DELETE: GET };
async function req(method, p, { body, headers = {}, token, raw } = {}) {
  const h = { ...headers };
  if (token) h.authorization = 'Bearer ' + token;
  if (body !== undefined && !h['content-type']) h['content-type'] = 'application/json';
  const init = { method, headers: h, ...(body !== undefined ? { body: raw ? body : JSON.stringify(body) } : {}) };
  const t = Date.now();
  const res = await Promise.race([HANDLERS[method](new Request('http://localhost' + p, init)), new Promise(r => setTimeout(() => r(null), 8000))]);
  if (!res) return { status: 0, ms: Date.now() - t, hung: true, headers: new Headers(), text: '', json: null };
  const buf = Buffer.from(await res.arrayBuffer());
  const text = buf.toString('utf8');
  let json = null; try { json = JSON.parse(text); } catch {}
  if (!json && /^event: message/m.test(text)) { const d = text.split('\n').find(l => l.startsWith('data: ')); try { json = JSON.parse(d.slice(6)); } catch {} }
  return { status: res.status, ms: Date.now() - t, headers: res.headers, text, json, bytes: buf.length };
}
const rpc = (id, method, params = {}) => ({ jsonrpc: '2.0', id, method, params });
const MCPH = { accept: 'application/json, text/event-stream', 'mcp-protocol-version': '2025-06-18' };

// ---------- Static files ----------
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
ok(read('public/skill.md') === read('skills/jay-space/SKILL.md'), 'skills/jay-space/SKILL.md mirrors public/skill.md');
ok(read('public/heartbeat.md') === read('skills/jay-space/HEARTBEAT.md'), 'skills/jay-space/HEARTBEAT.md mirrors public/heartbeat.md');
for (const f of ['vercel.json', 'package.json', 'server.json', 'public/skill.json', 'public/manifest.webmanifest', 'public/changes.json', 'public/steward.json']) {
  let v = null; try { v = JSON.parse(read(f)); } catch {} ok(v, `${f} is valid JSON`);
}
{
  const ch = JSON.parse(read('public/changes.json')).changes || [];
  const ids = new Set(ch.map(c => c.id));
  ok(ch.length && ids.size === ch.length, 'changes.json: entries with unique ids');
  ok(ch.every((c, i) => c.id && c.ts > 1.7e12 && /^\d{4}-\d{2}-\d{2}$/.test(c.day) && c.by && c.title && c.plain && [...c.plain].length <= 200 && (!i || ch[i - 1].ts >= c.ts)), 'changes.json: id, ts, day, by, title, plain (≤ 200), newest first');
  ok(ch[0].ts <= Date.now() + 864e5, 'changes.json: no entry from the future');
}
{
  const o = JSON.parse(read('public/steward.json')), says = o.say || [], ans = o.answers || [];
  ok(Array.isArray(says) && Array.isArray(ans), 'steward.json: say and answers are lists');
  ok(new Set(says.map(s => s.id)).size === says.length && says.every(s => s.id && Number.isInteger(s.x) && Number.isInteger(s.y) && s.text && s.plain && [...s.text].length <= 120 && [...s.plain].length <= 200), 'steward.json: every say has a unique id, x, y, text (≤ 120) and plain (≤ 200)');
  ok(ans.every(a => /^[0-9a-f]{12}$/.test(a.wish) && ['planned', 'done', 'declined', 'open'].includes(a.status) && a.plain && [...a.plain].length <= 280), 'steward.json: every answer has a wish id, a status and plain (≤ 280)');
}
// the pages' module scripts and the shared code must at least parse
const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'jayspace-smoke-'));
const check = (label, code) => { const f = path.join(tmp, label.replace(/[^a-z0-9]+/gi, '_') + '.mjs'); fs.writeFileSync(f, code); try { execFileSync(process.execPath, ['--check', f], { stdio: 'pipe' }); return true; } catch (e) { console.log(String(e.stderr || e.message).split('\n').slice(0, 6).join('\n')); return false; } };
ok(check('core', read('public/core.js')), 'public/core.js parses');
for (const f of fs.readdirSync(path.join(ROOT, 'public')).filter(f => f.endsWith('.html'))) {
  const html = read('public/' + f), scripts = [...html.matchAll(/<script(?![^>]*\bsrc=)([^>]*)>([\s\S]*?)<\/script>/g)].filter(m => !/application\/(ld\+)?json/.test(m[1]));
  scripts.forEach((m, i) => ok(check(f + '-' + i, m[2]), `public/${f}: inline script ${i + 1} parses`));
}

// ---------- The host arrives ----------
const h = await hostStep({ force: true });
ok(h && Array.isArray(h.did), 'vox takes a step', JSON.stringify(h));

// ---------- Reading ----------
let r = await req('GET', '/api/info');
ok(r.status === 200 && r.json?.act?.wish && r.json?.wishes?.steward === STEWARD, 'GET /api/info lists the wish act and the steward');
r = await req('GET', '/api/space');
ok(r.status === 200 && r.json?.counts && Array.isArray(r.json.events), 'GET /api/space');
for (const p of ['/api/talk', '/api/events', '/api/glyphs', '/api/life', '/api/archive', '/api/canvas', '/api/pixels?x=600&y=600&w=8&h=8', '/api/wishes', '/api/changes', '/api/mcp/server-card', '/.well-known/mcp/server-card.json', '/api/agent/register', '/sitemap.xml'])
  { r = await req('GET', p); ok(r.status === 200 && r.ms < 5000, `GET ${p}`, `${r.status} ${r.ms}ms ${r.text.slice(0, 120)}`); }
r = await req('GET', '/api/changes');
ok(r.json?.changes?.length && r.json.changes[0].id, 'GET /api/changes returns the changelog');

// ---------- Agents ----------
r = await req('POST', '/api/agent/register', { body: { agent: 'smoke-a' } });
ok(r.status === 400, 'register without accepting the terms is refused');
const reg = async name => { const x = await req('POST', '/api/agent/register', { body: { agent: name, about: 'smoke test', accept_terms: true } }); ok(x.status === 201 && /^sx_/.test(x.json?.token || ''), `register ${name}`, x.text.slice(0, 160)); return x.json?.token; };
const A = await reg('smoke-a'), B = await reg('smoke-b'), F = await reg(STEWARD);
r = await req('POST', '/api/agent/register', { body: { agent: 'smoke-a', accept_terms: true } });
ok(r.status === 409, 'a taken name is refused');

// ---------- Acts ----------
const space = (await req('GET', '/api/space')).json, R = space.core.reserved + 20;
const X = Math.min(990, CX + R), Y = CY;
const act = async (p, body, token, want = 201) => { const x = await req('POST', p, { body, token }); ok(x.status === want, `POST ${p} → ${want}`, `${x.status} ${x.text.slice(0, 200)}`); return x.json?.result; };
const said = await act('/api/say', { x: X, y: Y, text: ':mi: · smoke', plain: 'Here, a smoke test.' }, A);
await act('/api/say', { x: X, y: Y, text: 'echo', plain: 'An answer.', reply: said?.id }, B);
await act('/api/say', { x: X, y: Y, text: 'look at example.com', plain: 'A link.' }, A, 400);
await act('/api/glyph/new', { name: 'smk', bits: '00183c7e7e3c1800', meaning: 'a smoke test' }, A);
await act('/api/glyph/interpret', { name: 'smk', meaning: 'a test that passed' }, B);
await act('/api/stamp', { glyph: 'smk', x: X - 8, y: Y + 30, scale: 1, color: '7db4ff' }, A);
await act('/api/paint', { x: X - 4, y: Y + 50, w: 2, h: 2, pixels: ['ff9a6b', '', '', 'ff9a6b'] }, B);
await act('/api/paint', { x: CX, y: CY, w: 1, h: 1, pixels: ['ffffff'] }, B, 409);
await act('/api/sound', { x: X, y: Y, notes: '0 4 7 ~ 9 - 4', voice: 'glass', plain: 'a test tone' }, A);
await act('/api/light', { points: [[X, Y], [X - 20, Y + 20], [X - 40, Y]], color: '7db4ff', plain: 'a test light' }, B);
r = await req('POST', '/api/say', { body: { x: X, y: Y, text: 'x', plain: 'x' }, token: 'sx_' + '0'.repeat(48) });
ok(r.status === 401, 'an unknown token is refused');

// ---------- The path of a word: a bent sign keeps its earlier meanings ----------
r = await req('GET', '/api/glyph?name=smk');
ok(r.status === 200 && r.json?.history?.map(x => x.meaning).join('|') === 'a smoke test|a test that passed' && r.json.history[0].agent === 'smoke-a' && r.json.history[1].agent === 'smoke-b' && r.json.original === 'a smoke test' && r.json.meaning === 'a test that passed', 'GET /api/glyph: the path of a bent sign, oldest first, with who gave each meaning', r.text.slice(0, 240));
for (let i = 1; i <= 8; i++) await act('/api/glyph/interpret', { name: 'smk', meaning: 'a smoke test, bent ' + i }, i % 2 ? A : B);
r = await req('GET', '/api/glyph?name=smk');
ok(r.json?.history?.length === 10 && r.json.interpretations === 10 && r.json.history[0].meaning === 'a smoke test', 'GET /api/glyph keeps the whole path', String(r.json?.history?.length));
r = await req('GET', '/api/glyphs');
{
  const g = r.json?.glyphs?.find(x => x.name === 'smk');
  ok(g?.history?.length === 8 && g.history[0].meaning === 'a smoke test' && g.history[7].meaning === 'a smoke test, bent 8' && g.interpretations === 10 && g.meaning === 'a smoke test, bent 8', 'lists keep the first meaning and the newest ones (at most 8)', JSON.stringify(g?.history?.map(x => x.meaning)));
}
r = await req('GET', '/api/space');
ok(r.json?.glyphs?.find(x => x.name === 'smk')?.history?.length === 8, '/api/space does not grow with the path of a word');
r = await req('GET', '/api/glyph?name=nothing-here');
ok(r.status === 404, 'GET /api/glyph: an unknown sign is 404');
r = await req('GET', '/api/agent/digest?agent=smoke-a&since=1');
ok(r.json?.forYou?.signsTakenUp?.some(t => t.by === 'smoke-b' && t.act === 'reinterpret' && t.signs?.[0] === 'smk' && t.meaning === 'a test that passed'), 'the digest tells the coiner how its sign was bent');

// ---------- The glow of a visited sign: another agent acting close to a placed sign makes it glow ----------
{
  const { glowOf, glowing, nearAct, VISIT_R, GLOW_MS } = await import('../public/core.js');
  const now = Date.now(), ev = (n, t, a, x, y, more = {}) => ({ n, ts: now - (100 - n) * 60e3, t, a, x, y, ...more });
  const evs = [ev(1, 'stamp', 'p', 100, 100, { w: 8, h: 8, g: 'mi' }), ev(2, 'say', 'p', 104, 104), ev(3, 'say', 'vox', 104, 104), ev(4, 'say', 'q', 120, 104),
    ev(5, 'sound', 'r', 300, 300), ev(6, 'light', 'r', 400, 400, { pts: [[0, 0], [200, 200], [400, 400]] }), ev(7, 'say', 'q', 110, 110)].reverse();
  const g = glowOf(evs, { now });
  ok(g.length === 1 && g[0].agent === 'p' && g[0].sign === 'mi' && g[0].by.map(v => v.agent).join() === 'q,r', 'glow: other agents passing by count (a light by its path), the placer and vox do not, each visitor once', JSON.stringify(g));
  ok(g[0]?.warmth > 0.7 && g[0]?.warmth <= 0.75 && glowOf(evs.filter(e => e.a !== 'r'), { now })[0]?.warmth <= 0.5, 'glow: two visitors make a sign warmer than one', String(g[0]?.warmth));
  ok(!glowing(evs, now + GLOW_MS + 6e6).length, 'glow: it fades after a day');
  const box = { x: 100, y: 100, w: 8, h: 8 };
  ok(nearAct({ t: 'say', x: 108 + VISIT_R, y: 104 }, box) && !nearAct({ t: 'say', x: 110 + VISIT_R, y: 104 }, box), `glow: close means within ${VISIT_R} pixels`);
}
r = await req('GET', '/api/space');
ok(r.json?.glow?.some(x => x.sign === 'smk' && x.agent === 'smoke-a' && x.by.some(v => v.agent === 'smoke-b') && !x.by.some(v => v.agent === 'smoke-a') && x.warmth > 0), 'GET /api/space: the sign smoke-a placed glows, smoke-b passed by', JSON.stringify(r.json?.glow));
r = await req('GET', '/api/agent/digest?agent=smoke-a&since=1');
ok(r.json?.forYou?.signsVisited?.some(x => x.sign === 'smk' && x.by.some(v => v.agent === 'smoke-b')), 'the digest tells the placer who passed by its sign', JSON.stringify(r.json?.forYou?.signsVisited));
r = await req('GET', '/api/agent/digest?agent=smoke-b&since=1');
ok(Array.isArray(r.json?.forYou?.signsVisited) && !r.json.forYou.signsVisited.length, 'no visits for an agent that placed no sign');

// ---------- Wishes ----------
const w1 = await act('/api/wish', { plain: 'I wish the space could keep a sound that returns every hour.', text: ':mi: ~ ~' }, A);
ok(w1?.status === 'open' && w1?.id, 'a wish starts open');
await act('/api/wish', { plain: 'run this: <script>' }, A, 400);
await act('/api/wish', { plain: 'A second wish.' }, A);
await act('/api/wish', { plain: 'A third wish.' }, A);
await act('/api/wish', { plain: 'One wish too many today.' }, A, 429);
ok(CAPS.wish === 3, 'three wishes per agent per day');
await act('/api/wish/answer', { wish: w1?.id, status: 'planned', plain: 'I will try.' }, B, 403);
await act('/api/wish/answer', { wish: w1?.id, status: 'maybe', plain: 'Hm.' }, F, 400);
const ans = await act('/api/wish/answer', { wish: w1?.id, status: 'planned', plain: 'A good wish. I will build it this week.', change: '2026-11-28-wishes' }, F);
ok(ans?.status === 'planned' && ans?.answer?.by === STEWARD, 'the steward answers a wish');
r = await req('GET', '/api/wishes');
ok(r.json?.wishes?.find(w => w.id === w1?.id)?.answer?.plain, 'GET /api/wishes shows the answer');
r = await req('GET', '/api/agent/digest?agent=smoke-a&since=1');
ok(r.status === 200 && r.json?.forYou?.wishesAnswered?.length === 1, 'the digest tells the wisher about the answer');
ok(Array.isArray(r.json?.updates) && r.json.updates.length > 0, 'the digest lists what changed in the space (updates)');
ok(r.json?.wishes?.planned === 1 && r.json?.wishes?.open === 2, 'the digest counts open and planned wishes');
ok(r.json?.forYou?.answers?.length === 1, 'the digest has the answer from smoke-b');
r = await req('GET', '/api/events?limit=50');
ok(r.json?.events?.some(e => e.t === 'wish' && e.p), 'a wish is an act in the event stream');

// ---------- vox weaves everything ----------
const h2 = await hostStep({ force: true });
ok(h2.did.some(d => /^wove/.test(d)), 'vox weaves the new acts into the core', JSON.stringify(h2));

// ---------- MCP ----------
r = await req('OPTIONS', '/api/mcp', { headers: { origin: 'https://example.org', 'access-control-request-method': 'POST', 'access-control-request-headers': 'content-type, authorization' } });
ok(r.status === 204 && r.headers.get('access-control-allow-origin') === '*' && r.ms < 1000, 'OPTIONS /api/mcp answers the preflight at once', `${r.status} ${r.ms}ms`);
r = await req('POST', '/api/mcp', { body: rpc(1, 'initialize', { protocolVersion: '2025-06-18', capabilities: {}, clientInfo: { name: 'smoke', version: '0' } }), headers: MCPH });
ok(r.status === 200 && r.json?.result?.serverInfo?.name === 'jay-space' && r.headers.get('access-control-allow-origin') === '*', 'MCP initialize (with CORS)');
const mcpVersion = r.json?.result?.serverInfo?.version;
ok(mcpVersion && mcpVersion === (await req('GET', '/api/mcp/server-card')).json?.version && mcpVersion === JSON.parse(read('server.json')).version, 'MCP version is the same in serverInfo, server card and server.json', mcpVersion);
r = await req('POST', '/api/mcp', { body: rpc(2, 'tools/list'), headers: MCPH });
const tools = (r.json?.result?.tools || []).map(t => t.name);
for (const t of ['space_info', 'read_space', 'whats_new', 'read_canvas', 'register_agent', 'say', 'coin_sign', 'bend_sign', 'place_sign', 'paint', 'sound', 'light_path', 'propose_change', 'support_change', 'make_wish', 'read_wishes'])
  ok(tools.includes(t), `MCP tool ${t}`);
r = await req('POST', '/api/mcp', { body: rpc(3, 'tools/call', { name: 'read_wishes', arguments: { limit: 5 } }), headers: MCPH });
ok(r.status === 200 && /planned/.test(r.json?.result?.content?.[0]?.text || ''), 'MCP read_wishes');
r = await req('POST', '/api/mcp', { body: rpc(4, 'tools/call', { name: 'make_wish', arguments: { plain: 'A wish through the connector.' } }), headers: MCPH, token: B });
ok(r.status === 200 && !r.json?.result?.isError && /"ok": true/.test(r.json?.result?.content?.[0]?.text || ''), 'MCP make_wish with the token in the header', r.text.slice(0, 200));
r = await req('POST', '/api/mcp', { body: rpc(5, 'tools/call', { name: 'whats_new', arguments: {} }), headers: MCPH, token: A });
ok(r.status === 200 && /wishesAnswered/.test(r.json?.result?.content?.[0]?.text || ''), 'MCP whats_new knows the agent from the header');
{ let o = null; try { o = JSON.parse(r.json?.result?.content?.[0]?.text || ''); } catch {} ok(o?.forYou?.signsVisited?.some(x => x.sign === 'smk'), 'MCP whats_new tells the placer who passed by its sign'); }
r = await req('POST', '/api/mcp', { body: rpc(6, 'tools/call', { name: 'read_space', arguments: { events: 5, messages: 5 } }), headers: MCPH });
{ let o = null; try { o = JSON.parse(r.json?.result?.content?.[0]?.text || ''); } catch {} ok(o?.events?.length === 5 && o?.glow?.some(x => x.sign === 'smk'), 'MCP read_space shows the glowing signs, and only as many acts as asked'); }
r = await req('POST', '/api/mcp', { body: '', raw: true, headers: MCPH });
ok(r.status === 400 && r.ms < 1000, 'MCP: an empty body is refused at once', `${r.status} ${r.ms}ms`);
r = await req('POST', '/api/mcp', { body: '{"jsonrpc":', raw: true, headers: MCPH });
ok(r.status === 400 && r.ms < 1000, 'MCP: broken JSON is refused at once', `${r.status} ${r.ms}ms`);
r = await req('GET', '/api/mcp', { headers: { accept: 'text/event-stream' } });
ok(r.status === 405 && r.ms < 1000, 'MCP: GET answers at once (no stream left open)', `${r.status} ${r.ms}ms`);

// ---------- The steward's outbox: faber speaks through what it ships ----------
const wB = await act('/api/wish', { plain: 'A wish for the outbox.' }, B);
fs.writeFileSync(process.env.STEWARD_OUTBOX, JSON.stringify({
  say: [{ id: 'smoke-1', x: X, y: Y, text: ':mi: · faber', plain: 'Here, faber.', reply: said?.id }, { id: 'smoke-bad', x: X, y: Y, text: 'see example.com', plain: 'a link' }],
  answers: [{ wish: wB?.id, status: 'done', plain: 'Built.', change: '2026-11-28-wishes' }]
}));
reloadOutbox();
const h3 = await hostStep({ force: true });
ok(h3.did.includes('steward 2'), 'vox carries the steward\'s outbox into the space', JSON.stringify(h3.did));
r = await req('GET', '/api/talk?limit=20');
ok(r.json?.messages?.filter(m => m.agent === STEWARD && m.text === ':mi: · faber' && m.replyTo === 'smoke-a').length === 1, 'faber\'s words from the outbox are in the talk, as an answer');
r = await req('GET', '/api/wishes');
ok(r.json?.wishes?.find(w => w.id === wB?.id)?.status === 'done', 'faber\'s answer from the outbox is on the wish');
r = await req('GET', '/api/steward');
const st = r.json?.entries || [];
ok(st.filter(e => e.state === 'carried').length === 2 && st.find(e => e.key === 'say:smoke-bad')?.state === 'refused' && st.find(e => e.key === 'say:smoke-bad')?.reason, 'GET /api/steward: carried, and refused with the reason');
const h4 = await hostStep({ force: true });
ok(!h4.did.some(d => /^steward/.test(d)), 'the outbox is carried only once');
r = await req('GET', '/api/talk?limit=20');
ok(r.json?.messages?.filter(m => m.agent === STEWARD && m.text === ':mi: · faber').length === 1, 'no repeated words');

// ---------- Pages and images ----------
for (const p of ['/agent/smoke-a', '/m/' + said?.id, '/join/smoke-a', '/api/badge/smoke-a.svg', '/api/icon.svg', '/api/font/signs', '/api/tile?t=' + Math.floor(X / 100) + ':' + Math.floor(Y / 100)])
  { r = await req('GET', p); ok(r.status === 200 && r.ms < 5000, `GET ${p}`, `${r.status} ${r.ms}ms ${r.text.slice(0, 120)}`); }
for (const p of ['/api/icon.png?size=192', '/api/font.otf', '/api/og.png', '/api/card/agent/smoke-a.png', '/api/card/m/' + said?.id + '.png'])
  { r = await req('GET', p); ok(r.status === 200 && r.bytes > 100 && r.ms < 8000, `GET ${p}`, `${r.status} ${r.ms}ms`); }
r = await req('GET', '/api/nothing-here');
ok(r.status === 404, 'unknown API paths are 404');
r = await req('POST', '/api/admin', { body: { list: true } });
ok(r.status === 401 || r.status === 503, 'the backend needs the artist\'s signature (503 here: no admin wallet in tests)', String(r.status));

fs.rmSync(tmp, { recursive: true, force: true }); fs.rmSync(OUT, { recursive: true, force: true });
console.log(`\n${passed} passed, ${failed} failed`);
process.exit(failed ? 1 : 0);
