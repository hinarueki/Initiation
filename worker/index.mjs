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
    db.prepare('CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY, at TEXT, kind TEXT, name TEXT, message TEXT, who TEXT)'),
    db.prepare('CREATE TABLE IF NOT EXISTS raid (week INTEGER, pid TEXT, name TEXT, dmg INTEGER, last INTEGER, who TEXT, PRIMARY KEY (week, pid))')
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

// the maker's private inbox. Only a scrambled form of its long random key is stored here
const INBOX_HASH = '610dacc369115f6a8cedc34e279318b7ef60458f2bb022cd154350a9164b8717';
const INBOX = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Initiation inbox</title>
<style>body{font:16px system-ui;max-width:560px;margin:auto;padding:16px;background:#e8eeea;color:#182a22}article{background:#fff;border-radius:8px;padding:12px;margin:10px 0;white-space:pre-wrap;overflow-wrap:anywhere}small{color:#567}button{font:inherit;padding:8px 14px}</style></head><body>
<h1>Feedback inbox</h1><button id="again">Refresh</button><p id="note" role="status"></p><div id="list"></div><script>
const $=id=>document.getElementById(id);let key=location.hash.slice(1);
try{if(key)localStorage.setItem('inbox',key);else key=localStorage.getItem('inbox')||''}catch(e){}
history.replaceState(null,'',location.pathname);
async function load(){$('note').textContent='Loading…';$('list').textContent='';
 try{const r=await fetch('/inbox/list',{headers:{Authorization:'Bearer '+key}});if(r.status===403){$('note').textContent='Open this page with your private inbox link.';return}
  if(!r.ok)throw 0;const {messages}=await r.json();$('note').textContent=messages.length?messages.length+' newest messages':'No messages yet.';
  for(const m of messages){const a=document.createElement('article'),h=document.createElement('small'),t=document.createElement('div');h.textContent=m.kind+' · '+(m.name||'No name')+' · '+new Date(m.at).toLocaleString();t.textContent=m.message;a.append(h,t);$('list').append(a)}}
 catch(e){$('note').textContent='Could not load. Try Refresh.'}}
$('again').onclick=load;load();
</script></body></html>`;

async function inbox(request, env, path) {
  if (path === '/inbox') return new Response(INBOX, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
  const key = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))].map(x => x.toString(16).padStart(2, '0')).join('');
  if (hash !== INBOX_HASH) return reply({ error: 'Not allowed' }, 403);
  await setup(env.DB);
  const { results } = await env.DB.prepare('SELECT at, kind, name, message FROM feedback ORDER BY id DESC LIMIT 200').all();
  return reply({ messages: results });
}

async function handle(request, env) {
  const url = new URL(request.url), db = env.DB;
  if (request.method === 'OPTIONS') return reply({});
  if (request.method === 'GET' && (url.pathname === '/inbox' || url.pathname === '/inbox/list')) return inbox(request, env, url.pathname);
  await setup(db);
  if (request.method === 'GET' && url.pathname === '/key') return reply({ key: (await keys(db)).pub });
  if (request.method === 'GET' && url.pathname === '/boss') return reply(await board(db, url.searchParams.get('pid')));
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

  if (url.pathname === '/boss') return attack(request, db, data);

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

// each boss lasts a week (from Monday 00:00 UTC) with one attack a day. Scores come from the game itself,
// so this limits abuse but can't prove them
const today = () => Math.floor(Date.now() / 864e5);
const weekOf = day => Math.floor((day + 3) / 7);
const sha = async s => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).slice(0, 22);
const validId = p => typeof p === 'string' && /^[0-9a-f]{32}$/.test(p);

async function board(db, pid) {
  const week = weekOf(today()), me = validId(pid) ? await sha(pid) : '';
  const all = async w => (await db.prepare('SELECT pid, name, dmg FROM raid WHERE week = ? ORDER BY dmg DESC, pid').bind(w).all()).results;
  const now = await all(week), before = await all(week - 1);
  const at = now.findIndex(r => r.pid === me), was = before.findIndex(r => r.pid === me);
  return {
    week, players: now.length,
    top: now.slice(0, 10).map(r => ({ name: r.name, dmg: r.dmg, you: r.pid === me })),
    you: at < 0 ? null : { rank: at + 1, dmg: now[at].dmg },
    prev: was < 0 ? null : { week: week - 1, rank: was + 1, players: before.length }
  };
}

async function attack(request, db, data) {
  const now = today(), week = weekOf(now), damage = Math.round(Number(data?.damage)), day = data?.day;
  const name = String(data?.name || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, 24);
  if (!validId(data?.pid) || !name || !(damage > 0 && damage < 1e13)) return reply({ error: 'Bad request' }, 400);
  // a score that could not be sent yesterday still counts, as long as it is the same boss
  if (data.week !== week || (day !== now && day !== now - 1) || weekOf(day) !== week) return reply({ error: 'That boss has left' }, 409);
  const me = await sha(data.pid), who = await sha(week + (request.headers.get('CF-Connecting-IP') || ''));
  const mine = await db.prepare('SELECT last FROM raid WHERE week = ? AND pid = ?').bind(week, me).first();
  if (mine && mine.last >= day) return reply({ error: 'One attack a day' }, 429);
  if (!mine) {
    const same = await db.prepare('SELECT COUNT(*) AS n FROM raid WHERE week = ? AND who = ?').bind(week, who).first();
    const all = await db.prepare('SELECT COUNT(*) AS n FROM raid WHERE week = ?').bind(week).first();
    if (same.n >= 10 || all.n >= 500) return reply({ error: 'Full for this week' }, 429);
  }
  await db.prepare('INSERT INTO raid (week, pid, name, dmg, last, who) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(week, pid) DO UPDATE SET dmg = dmg + excluded.dmg, last = excluded.last, name = excluded.name').bind(week, me, name, damage, day, who).run();
  await db.prepare('DELETE FROM raid WHERE week < ?').bind(week - 3).run();
  return reply({ ok: true });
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
