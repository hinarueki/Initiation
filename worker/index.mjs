// Small service beside the game: update notifications and player feedback.
// No passwords or keys are stored in this repository; the notification key is made on first use.
const SITE = 'https://hinarueki.github.io';
const GAME = SITE + '/Initiation/';
const KINDS = ['Request', 'Suggestion', 'Complaint', 'Bug'];
// only real browser push services may be called
const PUSH_HOSTS = /(^|\.)(fcm\.googleapis\.com|push\.apple\.com|push\.services\.mozilla\.com|notify\.windows\.com)$/;

const b64 = bytes => btoa(String.fromCharCode(...new Uint8Array(bytes))).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
const text = s => b64(new TextEncoder().encode(s));

async function setup(db) {
  await db.batch([
    db.prepare('CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v TEXT)'),
    db.prepare('CREATE TABLE IF NOT EXISTS subs (endpoint TEXT PRIMARY KEY, sent INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY, at TEXT, kind TEXT, name TEXT, message TEXT, who TEXT)')
  ]);
}
const get = async (db, k) => (await db.prepare('SELECT v FROM meta WHERE k = ?').bind(k).first())?.v;
const set = (db, k, v) => db.prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v).run();

async function keys(db) {
  let saved = await get(db, 'vapid');
  if (!saved) {
    const pair = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign']);
    const made = JSON.stringify({
      pub: b64(await crypto.subtle.exportKey('raw', pair.publicKey)),
      jwk: await crypto.subtle.exportKey('jwk', pair.privateKey)
    });
    await db.prepare('INSERT OR IGNORE INTO meta (k, v) VALUES (?, ?)').bind('vapid', made).run();
    saved = await get(db, 'vapid');
  }
  return JSON.parse(saved);
}

export async function push(endpoint, key) {
  const head = text(JSON.stringify({ typ: 'JWT', alg: 'ES256' }));
  const body = text(JSON.stringify({ aud: new URL(endpoint).origin, exp: Math.floor(Date.now() / 1000) + 3600, sub: GAME }));
  const signer = await crypto.subtle.importKey('jwk', key.jwk, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['sign']);
  const sig = await crypto.subtle.sign({ name: 'ECDSA', hash: 'SHA-256' }, signer, new TextEncoder().encode(head + '.' + body));
  // no payload: the game's service worker shows its own message
  return fetch(endpoint, { method: 'POST', headers: { Authorization: `vapid t=${head}.${body}.${b64(sig)}, k=${key.pub}`, TTL: '86400' } });
}

const reply = (data, status = 200) => new Response(JSON.stringify(data), {
  status, headers: { 'Content-Type': 'application/json', 'Access-Control-Allow-Origin': SITE, 'Access-Control-Allow-Headers': 'Content-Type', 'Cache-Control': 'no-store' }
});

const validEndpoint = e => {
  try { const u = new URL(e); return e.length < 1000 && u.protocol === 'https:' && PUSH_HOSTS.test(u.hostname); } catch { return false; }
};

// the newest entry number in the live game's update list
export const newest = html => Number(/const NEWS=\[[^\[]*\[(\d+),/.exec(html)?.[1] || 0);

async function handle(request, env) {
  const url = new URL(request.url), db = env.DB;
  if (request.method === 'OPTIONS') return reply({});
  await setup(db);
  if (request.method === 'GET' && url.pathname === '/key') return reply({ key: (await keys(db)).pub });
  if (request.method !== 'POST') return reply({ error: 'Not found' }, 404);
  if (request.headers.get('Origin') !== SITE) return reply({ error: 'Not allowed' }, 403);
  const raw = await request.text();
  if (raw.length > 4000) return reply({ error: 'Too long' }, 413);
  let data;
  try { data = JSON.parse(raw); } catch { return reply({ error: 'Bad request' }, 400); }

  if (url.pathname === '/subscribe' || url.pathname === '/unsubscribe') {
    if (typeof data?.endpoint !== 'string' || !validEndpoint(data.endpoint)) return reply({ error: 'Bad request' }, 400);
    if (url.pathname === '/unsubscribe') await db.prepare('DELETE FROM subs WHERE endpoint = ?').bind(data.endpoint).run();
    else {
      const { n } = await db.prepare('SELECT COUNT(*) AS n FROM subs').first();
      if (n >= 500) return reply({ error: 'Full' }, 429);
      await db.prepare('INSERT OR IGNORE INTO subs (endpoint, sent) VALUES (?, ?)').bind(data.endpoint, Number(await get(db, 'news') || 0)).run();
    }
    return reply({ ok: true });
  }

  if (url.pathname === '/feedback') {
    const message = String(data?.message || '').trim(), name = String(data?.name || '').trim().slice(0, 30);
    if (!KINDS.includes(data?.kind) || message.length < 3 || message.length > 1000) return reply({ error: 'Write between 3 and 1000 characters' }, 400);
    // a scrambled form of the network address, only to stop flooding
    const day = new Date().toISOString().slice(0, 10);
    const who = b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(day + (request.headers.get('CF-Connecting-IP') || '')))).slice(0, 16);
    const mine = await db.prepare('SELECT COUNT(*) AS n FROM feedback WHERE who = ?').bind(who).first();
    const today = await db.prepare('SELECT COUNT(*) AS n FROM feedback WHERE at >= ?').bind(day).first();
    if (mine.n >= 10 || today.n >= 200) return reply({ error: 'Too many messages today' }, 429);
    await db.prepare('INSERT INTO feedback (at, kind, name, message, who) VALUES (?, ?, ?, ?, ?)').bind(new Date().toISOString(), data.kind, name, message, who).run();
    return reply({ ok: true });
  }
  return reply({ error: 'Not found' }, 404);
}

// every few minutes: has the live game gained a new update? If so, tell subscribers
export async function check(env) {
  const db = env.DB;
  await setup(db);
  const page = await fetch(GAME + '?check=' + Date.now(), { cache: 'no-store' });
  if (!page.ok) return;
  const latest = newest(await page.text());
  if (!latest) return;
  if (latest > Number(await get(db, 'news') || 0)) await set(db, 'news', String(latest));
  // the free plan limits outgoing calls, so send in batches; the rest follow next run
  const { results } = await db.prepare('SELECT endpoint FROM subs WHERE sent < ? LIMIT 40').bind(latest).all();
  if (!results.length) return;
  const key = await keys(db);
  for (const { endpoint } of results) {
    let status = 0;
    try { status = (await push(endpoint, key)).status; } catch { /* try again next run */ }
    if (status === 404 || status === 410) await db.prepare('DELETE FROM subs WHERE endpoint = ?').bind(endpoint).run();
    else if (status >= 200 && status < 300) await db.prepare('UPDATE subs SET sent = ? WHERE endpoint = ?').bind(latest, endpoint).run();
  }
}

export default {
  fetch: (request, env) => handle(request, env).catch(() => reply({ error: 'Something went wrong' }, 500)),
  scheduled: (event, env, ctx) => ctx.waitUntil(check(env))
};
