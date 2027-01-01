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
    db.prepare('CREATE TABLE IF NOT EXISTS owner (endpoint TEXT PRIMARY KEY)'),
    db.prepare('CREATE TABLE IF NOT EXISTS subs (endpoint TEXT PRIMARY KEY, sent INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS feedback (id INTEGER PRIMARY KEY, at TEXT, kind TEXT, name TEXT, message TEXT, who TEXT)'),
    db.prepare('CREATE TABLE IF NOT EXISTS players (pid TEXT PRIMARY KEY, name TEXT, grade INTEGER, race INTEGER, combat INTEGER, kills INTEGER, bosses INTEGER, pets INTEGER, seen INTEGER, who TEXT)'),
    db.prepare('CREATE TABLE IF NOT EXISTS raid (week INTEGER, pid TEXT, name TEXT, dmg INTEGER, last INTEGER, who TEXT, PRIMARY KEY (week, pid))'),
    // the hunter others meet and duel, the duel ladder, what each hunter has done today, messages between hunters, and the shared weekly goal
    db.prepare('CREATE TABLE IF NOT EXISTS heroes (pid TEXT PRIMARY KEY, data TEXT, at INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS ladder (week INTEGER, pid TEXT, name TEXT, pts INTEGER, wins INTEGER, losses INTEGER, PRIMARY KEY (week, pid))'),
    db.prepare('CREATE TABLE IF NOT EXISTS daily (pid TEXT, day INTEGER, what TEXT, n INTEGER, PRIMARY KEY (pid, day, what))'),
    db.prepare('CREATE TABLE IF NOT EXISTS bouts (pid TEXT PRIMARY KEY, foe TEXT, seed INTEGER, mine TEXT, theirs TEXT, sa TEXT, sb TEXT, again INTEGER, at INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS mail (id INTEGER PRIMARY KEY, dest TEXT, src TEXT, name TEXT, kind TEXT, x TEXT, at INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS tally (week INTEGER, pid TEXT, n INTEGER, at INTEGER, PRIMARY KEY (week, pid))'),
    db.prepare('CREATE TABLE IF NOT EXISTS goals (week INTEGER PRIMARY KEY, kind INTEGER, target INTEGER, people INTEGER, scale REAL)'),
    // the best climb of each hunter this week, and saves kept for players. A save arrives locked, and only the player's own code opens it
    // how far each hunter had come when they were last timed, see `timed`
    db.prepare('CREATE TABLE IF NOT EXISTS pace (pid TEXT PRIMARY KEY, v INTEGER, u REAL, a REAL, cu REAL, ca REAL, at INTEGER, open INTEGER)'),
    // who was caught with more than a hunt could give, how often, and who is banned
    db.prepare('CREATE TABLE IF NOT EXISTS watch (pid TEXT PRIMARY KEY, name TEXT, n INTEGER, out INTEGER, banned INTEGER, why TEXT, at INTEGER, race INTEGER, seen INTEGER)'),
    // who checks in but is not on the list, and why: hidden by choice, a clock that ran ahead, or an old page. Only the maker sees it
    db.prepare('CREATE TABLE IF NOT EXISTS absent (pid TEXT PRIMARY KEY, name TEXT, why TEXT, more INTEGER, at INTEGER, seen INTEGER)'),
    db.prepare('CREATE TABLE IF NOT EXISTS tower (week INTEGER, pid TEXT, name TEXT, floor INTEGER, score INTEGER, PRIMARY KEY (week, pid))'),
    db.prepare('CREATE TABLE IF NOT EXISTS saves (id TEXT PRIMARY KEY, data TEXT, n INTEGER, at INTEGER, who TEXT)')
  ]);
}
const get = async (db, k) => (await db.prepare('SELECT v FROM meta WHERE k = ?').bind(k).first())?.v;
const set = (db, k, v) => db.prepare('INSERT INTO meta (k, v) VALUES (?, ?) ON CONFLICT(k) DO UPDATE SET v = excluded.v').bind(k, v).run();

const latest = db => get(db, 'news').then(n => Number(n) || 0, () => 0);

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
const INBOX = `<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Initiation inbox</title><link rel="manifest" href="/inbox.webmanifest"><link rel="apple-touch-icon" href="${GAME}icon-192.png"><meta name="apple-mobile-web-app-capable" content="yes"><meta name="apple-mobile-web-app-title" content="Inbox">
<style>body{font:16px system-ui;max-width:560px;margin:auto;padding:16px;background:#e8eeea;color:#182a22}article{background:#fff;border-radius:8px;padding:12px;margin:10px 0;white-space:pre-wrap;overflow-wrap:anywhere}small{color:#567}button{font:inherit;padding:8px 14px}</style></head><body>
<h1>Feedback inbox</h1><form id="keyform" hidden><p>Paste your private inbox link here once.</p><input id="keyin" aria-label="Private inbox link" autocomplete="off" style="font:inherit;width:100%;box-sizing:border-box;padding:8px;margin-bottom:8px"><button>Open inbox</button></form><p><button id="again">Refresh</button> <button id="notify" hidden>Notify me on this phone</button></p><p id="pushnote" role="status"></p><details id="who" hidden><summary>Players and bans</summary><p id="whonote" role="status"></p><div id="people"></div></details><p id="note" role="status"></p><div id="list"></div><script>
const $=id=>document.getElementById(id);let key=location.hash.slice(1);
try{if(key)localStorage.setItem('inbox',key);else key=localStorage.getItem('inbox')||''}catch(e){}
history.replaceState(null,'',location.pathname);
async function load(){$('note').textContent='Loading…';$('list').textContent='';
 try{const r=await fetch('/inbox/list',{headers:{Authorization:'Bearer '+key}});if(r.status===403){$('note').textContent='Open this page with your private inbox link.';$('keyform').hidden=false;return}$('keyform').hidden=true;$('notify').hidden=$('who').hidden=false;if($('who').open)hunters();
  if(!r.ok)throw 0;const {messages}=await r.json();$('note').textContent=messages.length?messages.length+' newest messages':'No messages yet.';
  for(const m of messages){const a=document.createElement('article'),h=document.createElement('small'),t=document.createElement('div');h.textContent=m.kind+' · '+(m.name||'No name')+' · '+new Date(m.at).toLocaleString();t.textContent=m.message;a.append(h,t);$('list').append(a)}}
 catch(e){$('note').textContent='Could not load. Try Refresh.'}}
const GR='GFEDCBAS'.split('').concat('God'),ago=ms=>{const m=Math.round(ms/6e4);return m<60?m+' min ago':m<2880?Math.round(m/60)+' hours ago':Math.round(m/1440)+' days ago'};
async function hunters(ban){const N=$('whonote'),B=$('people');N.textContent='Loading…';
 try{const r=await fetch(ban?'/inbox/ban':'/inbox/players',{method:ban?'POST':'GET',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:ban?JSON.stringify(ban):undefined});if(!r.ok)throw 0;const {now,hunters:L}=await r.json();B.textContent='';N.textContent=L.length?'A ban takes someone off the player list, duels and every board at once. Their own game goes on. Whoever plays but is not on the player list is here too, with the reason.':'Nobody yet.';
  for(const p of L){const why={hide:'Hidden by their own choice, in Menu, Players',time:'The clock of their game is ahead by '+(p.more>90?Math.round(p.more/60)+' hours':p.more+' minutes')+'. This clears by itself a few minutes after they open the game',old:'Plays an old version. Closing the game and opening it again helps',name:'Has no name others could see',room:'More than ten players share their internet connection'}[p.away],a=document.createElement('article'),h=document.createElement('b'),t=document.createElement('div'),s=document.createElement('small'),b=document.createElement('button');h.textContent=p.name||'No name';t.textContent=p.seen?GR[p.grade]+'-grade, level '+p.race+'. Seen '+ago(now-p.seen):'Not on the list now. '+(p.timed?'Level '+p.level+' when last checked, '+ago(now-p.timed):'Has not opened the new version');
   s.textContent=p.banned?(p.why==='twice'?'BANNED, caught cheating twice. '+ago(now-p.banned):'BANNED by you '+ago(now-p.banned)):[!p.seen&&why&&why+'. Last played '+ago(now-p.last),p.seen&&(p.timed?'Checked':'Not checked yet, has not opened the new version'),p.n&&'caught '+p.n+(p.n>1?' times':' time'),p.open>now&&'waits '+Math.ceil((p.open-now)/36e5)+' hours for the boards',!p.seen&&p.why==='back'&&'let back by you, shows up when they next play'].filter(Boolean).join(', ');
   b.textContent=p.banned?'Lift the ban':'Ban';b.style.marginTop='8px';b.onclick=()=>{if(!b.dataset.sure){b.dataset.sure=1;b.textContent=p.banned?'Tap again to let them back':'Tap again to ban '+(p.name||'them');return}b.disabled=true;hunters({id:p.id,on:!p.banned})};a.append(h,t,s,document.createElement('br'),b);
   if(!p.banned&&p.open>now){const c=document.createElement('button');c.textContent='Let them in now';c.style.cssText='margin:8px 0 0 8px';c.onclick=()=>{c.disabled=true;hunters({id:p.id,on:false})};a.append(c)}B.append(a)}}
 catch(e){N.textContent='That did not work. Try again.'}}
$('who').ontoggle=()=>{if($('who').open)hunters()};
$('again').onclick=load;load();
$('keyform').onsubmit=e=>{e.preventDefault();key=$('keyin').value.trim().split('#').pop();try{localStorage.setItem('inbox',key)}catch(x){}load()};
$('notify').onclick=async()=>{const say=t=>$('pushnote').textContent=t;
 if(!('serviceWorker' in navigator)||!('PushManager' in window))return say('On iPhone, add this page to your Home Screen first: tap Share, then Add to Home Screen. Open it from there and tap this again.');
 try{if(await Notification.requestPermission()!=='granted')return say('Notifications are blocked. Allow them in your phone settings, then try again.');
  say('Setting up…');await navigator.serviceWorker.register('/inbox-sw.js');const reg=await navigator.serviceWorker.ready;
  const k=(await(await fetch('/key')).json()).key,bytes=Uint8Array.from(atob(k.replace(/-/g,'+').replace(/_/g,'/')),c=>c.charCodeAt(0));
  const sub=await reg.pushManager.getSubscription()||await reg.pushManager.subscribe({userVisibleOnly:true,applicationServerKey:bytes});
  const r=await fetch('/inbox/subscribe',{method:'POST',headers:{Authorization:'Bearer '+key,'Content-Type':'application/json'},body:JSON.stringify({endpoint:sub.endpoint})});
  if(!r.ok)throw 0;say('Done. A test alert should arrive in a few seconds.')}
 catch(e){say('That did not work. Please try again.')}};
</script></body></html>`;

const INBOX_SW = `self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('push', e => e.waitUntil(self.registration.showNotification('New feedback', { body: 'Tap to open your inbox.', tag: 'feedback', renotify: true })));
self.addEventListener('notificationclick', e => { e.notification.close(); e.waitUntil(self.clients.openWindow('/inbox')); });`;
const MANIFEST = JSON.stringify({ name: 'Initiation inbox', short_name: 'Inbox', start_url: '/inbox', display: 'standalone', icons: [{ src: GAME + 'icon-192.png', sizes: '192x192', type: 'image/png' }] });

// tell the maker's own devices, and nobody else
async function tellOwner(db) {
  const { results } = await db.prepare('SELECT endpoint FROM owner').all();
  if (!results.length) return;
  const key = await keys(db);
  for (const { endpoint } of results) {
    let status = 0;
    try { status = (await push(endpoint, key)).status; } catch { /* the message is still in the inbox */ }
    if (status === 404 || status === 410) await db.prepare('DELETE FROM owner WHERE endpoint = ?').bind(endpoint).run();
  }
}

async function isOwner(request) {
  const key = (request.headers.get('Authorization') || '').replace(/^Bearer /, '');
  const hash = [...new Uint8Array(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(key)))].map(x => x.toString(16).padStart(2, '0')).join('');
  return hash === INBOX_HASH;
}

async function inbox(request, env, path) {
  if (path === '/inbox') return new Response(INBOX, { headers: { 'Content-Type': 'text/html; charset=utf-8', 'Cache-Control': 'no-store', 'Referrer-Policy': 'no-referrer' } });
  if (!await isOwner(request)) return reply({ error: 'Not allowed' }, 403);
  await setup(env.DB);
  const { results } = await env.DB.prepare('SELECT at, kind, name, message FROM feedback ORDER BY id DESC LIMIT 200').all();
  return reply({ messages: results });
}

// ---------- bans ----------
const BANNED = 'You are banned from the boards, duels and the player list. If that is wrong, send a message with the Feedback button';
const watched = (db, me) => db.prepare('SELECT * FROM watch WHERE pid = ?').bind(me).first();
const note = (db, me, name, n, out, banned, why, at) => db.prepare('INSERT INTO watch (pid, name, n, out, banned, why, at) VALUES (?, ?, ?, ?, ?, ?, ?) ON CONFLICT(pid) DO UPDATE SET name = excluded.name, n = excluded.n, out = excluded.out, banned = excluded.banned, why = excluded.why, at = excluded.at').bind(me, name, n, out, banned, why, at).run();
// takes a hunter out of everything others can see
const offAll = (db, me, tables = ['players', 'heroes', 'ladder', 'tower', 'raid']) => db.batch(tables.map(t => db.prepare('DELETE FROM ' + t + ' WHERE pid = ?').bind(me)));
// Someone caught once may come back when their hunt is right again. Caught a second time, they are banned until the maker lifts it.
// out is 1 from being caught until the hunt fits again, so one and the same cheat is never counted twice. before: caught already, before any of this was kept
async function judge(db, me, name, cheated, fits, before, waits, now) {
  let m = await watched(db, me);
  if (!m && before) m = { name, n: 1, out: 0, banned: 0, why: '', at: now, fresh: true };
  if (cheated && !m?.out) { const n = (m?.n || 0) + 1; m = { name: name || m?.name || '', n, out: 1, banned: m?.banned || (n > 1 ? now : 0), why: m?.banned ? m.why : n > 1 ? 'twice' : '', at: now, fresh: true }; }
  else if (!cheated && fits && m?.out) m = { ...m, out: 0, fresh: true };
  if (!m && waits) m = { name, n: 0, out: 0, banned: 0, why: '', at: now, fresh: true };
  if (m?.fresh) await note(db, me, m.name, m.n, m.out, m.banned, m.why, m.at);
  return m;
}
// the maker's list of hunters, with a button to ban each one or let them back. Only the private inbox key opens it
async function people(request, db, path) {
  if (!await isOwner(request)) return reply({ error: 'Not allowed' }, 403);
  if (path === '/inbox/ban') {
    if (request.method !== 'POST') return reply({ error: 'Not found' }, 404);
    let b;
    try { b = await request.json(); } catch { return reply({ error: 'Bad request' }, 400); }
    if (typeof b?.id !== 'string' || !/^[\w-]{22}$/.test(b.id)) return reply({ error: 'Bad request' }, 400);
    const now = Date.now(), m = await watched(db, b.id), p = await db.prepare('SELECT name, race, seen FROM players WHERE pid = ?').bind(b.id).first();
    if (!m && !p) return reply({ error: 'That hunter has gone' }, 404);
    const name = p?.name || m?.name || '';
    if (b.on === true) { await note(db, b.id, name, m?.n || 0, m?.out || 0, now, 'maker', now);
      // how far they were, and when, is kept: a ban must not wipe out what shows that a save needs putting right
      if (p) await db.prepare('UPDATE watch SET race = ?, seen = ? WHERE pid = ?').bind(p.race, p.seen, b.id).run();
      await offAll(db, b.id);
    }
    else {
      // whoever the maker lets back is let back now: no waiting, whether they have opened the game since or not
      await note(db, b.id, name, 0, 0, 0, 'back', now);
      await db.prepare('UPDATE pace SET open = 0 WHERE pid = ?').bind(b.id).run();
    }
  }
  const { results } = await db.prepare('SELECT p.pid AS id, p.name, p.grade, p.race, p.seen, t.at AS timed, t.open, w.n, w.banned, w.why FROM players p LEFT JOIN pace t ON t.pid = p.pid LEFT JOIN watch w ON w.pid = p.pid ORDER BY p.race DESC LIMIT 200').all();
  // those who are not on the list: banned, caught, waiting, or let back and not seen since. Their level is worked out from when they were last timed
  const gone = (await db.prepare('SELECT w.pid AS id, w.name, w.n, w.banned, w.why, t.at AS timed, t.open, t.u, a.why AS away, a.more, a.seen AS last FROM watch w LEFT JOIN pace t ON t.pid = w.pid LEFT JOIN absent a ON a.pid = w.pid WHERE w.pid NOT IN (SELECT pid FROM players) ORDER BY w.at DESC LIMIT 100').all()).results.concat((await db.prepare('SELECT a.pid AS id, a.name, t.at AS timed, t.open, t.u, a.why AS away, a.more, a.seen AS last FROM absent a LEFT JOIN pace t ON t.pid = a.pid WHERE a.pid NOT IN (SELECT pid FROM players) AND a.pid NOT IN (SELECT pid FROM watch) ORDER BY a.seen DESC LIMIT 100').all()).results).map(({ u, ...h }) => ({ ...h, level: u === null ? null : levelAt(u) }));
  return reply({ now: Date.now(), hunters: [...gone, ...results] });
}

async function handle(request, env, ctx) {
  const url = new URL(request.url), db = env.DB;
  if (request.method === 'OPTIONS') return reply({});
  if (request.method === 'GET' && (url.pathname === '/inbox' || url.pathname === '/inbox/list')) return inbox(request, env, url.pathname);
  if (request.method === 'GET' && url.pathname === '/inbox-sw.js') return new Response(INBOX_SW, { headers: { 'Content-Type': 'text/javascript', 'Cache-Control': 'no-cache' } });
  if (request.method === 'GET' && url.pathname === '/inbox.webmanifest') return new Response(MANIFEST, { headers: { 'Content-Type': 'application/manifest+json' } });
  // the time, which the hunt goes by instead of the phone's own clock, and the number of the newest update, so an open game knows when to reload
  if (request.method === 'GET' && url.pathname === '/time') return reply({ now: Date.now(), new: await latest(db) });
  await setup(db);
  if (url.pathname === '/inbox/players' || url.pathname === '/inbox/ban') return people(request, db, url.pathname);
  if (request.method === 'POST' && url.pathname === '/inbox/subscribe') {
    if (!await isOwner(request)) return reply({ error: 'Not allowed' }, 403);
    let body;
    try { body = await request.json(); } catch { return reply({ error: 'Bad request' }, 400); }
    if (typeof body?.endpoint !== 'string' || !validEndpoint(body.endpoint)) return reply({ error: 'Bad request' }, 400);
    await db.prepare('INSERT OR IGNORE INTO owner (endpoint) VALUES (?)').bind(body.endpoint).run();
    await db.prepare('DELETE FROM owner WHERE rowid NOT IN (SELECT rowid FROM owner ORDER BY rowid DESC LIMIT 5)').run();
    await tellOwner(db);
    return reply({ ok: true });
  }
  if (request.method === 'GET' && url.pathname === '/key') return reply({ key: (await keys(db)).pub });
  if (request.method === 'GET' && url.pathname === '/boss') return reply(await board(db, url.searchParams.get('pid')));
  if (request.method !== 'POST') return reply({ error: 'Not found' }, 404);
  if (request.headers.get('Origin') !== SITE) return reply({ error: 'Not allowed' }, 403);
  const raw = await request.text();
  if (raw.length > (url.pathname === '/backup' ? 70000 : 4000)) return reply({ error: 'Too long' }, 413);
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
  if (url.pathname === '/players') return players(request, db, data);
  if (url.pathname === '/social') return social(db, data);
  if (url.pathname === '/backup') return backup(request, db, data);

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
    const told = tellOwner(db).catch(() => {});
    if (ctx) ctx.waitUntil(told); else await told;
    return reply({ ok: true });
  }
  return reply({ error: 'Not found' }, 404);
}

// each boss lasts three days (from 00:00 UTC) with one attack a day. Scores come from the game itself,
// so this limits abuse but can't prove them. In the raid table, week is the number of the boss
const today = () => Math.floor(Date.now() / 864e5);
const weekOf = day => Math.floor((day + 3) / 7);
const sha = async s => b64(await crypto.subtle.digest('SHA-256', new TextEncoder().encode(s))).slice(0, 22);
const validId = p => typeof p === 'string' && /^[0-9a-f]{32}$/.test(p);

async function board(db, pid) {
  const boss = bossOf(today()), me = validId(pid) ? await sha(pid) : '', KEPT = 5;
  const rows = (await db.prepare('SELECT week, pid, name, dmg FROM raid WHERE week >= ? AND week <= ? ORDER BY dmg DESC, pid').bind(boss - KEPT, boss).all()).results;
  const of = w => rows.filter(r => r.week === w), now = of(boss), at = now.findIndex(r => r.pid === me), past = [];
  // how you did against the bosses before this one, so a prize can still be claimed two weeks later
  for (let w = boss - KEPT; w < boss; w++) { const all = of(w), was = all.findIndex(r => r.pid === me); if (was >= 0) past.push({ week: w, rank: was + 1, players: all.length }); }
  return {
    week: boss, players: now.length,
    top: now.slice(0, 10).map(r => ({ name: r.name, dmg: r.dmg, you: r.pid === me })),
    you: at < 0 ? null : { rank: at + 1, dmg: now[at].dmg },
    past, prev: past.find(p => p.week === boss - 1) || null
  };
}

async function attack(request, db, data) {
  const now = today(), week = bossOf(now), damage = Math.round(Number(data?.damage)), day = data?.day;
  const name = String(data?.name || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, 24);
  if (!validId(data?.pid) || !name || !(damage > 0 && damage < 1e13)) return reply({ error: 'Bad request' }, 400);
  // a score that could not be sent yesterday still counts, as long as it is the same boss. Pages from before update 38 still count in weeks
  if ((day !== now && day !== now - 1) || bossOf(day) !== week || (data.week !== week && data.week !== weekOf(day))) return reply({ error: 'That boss has left' }, 409);
  const me = await sha(data.pid), who = await sha(week + (request.headers.get('CF-Connecting-IP') || ''));
  if ((await watched(db, me))?.banned) return reply({ error: BANNED }, 403);
  const mine = await db.prepare('SELECT last FROM raid WHERE week = ? AND pid = ?').bind(week, me).first();
  if (mine && mine.last >= day) return reply({ error: 'One attack a day' }, 429);
  if (!mine) {
    const same = await db.prepare('SELECT COUNT(*) AS n FROM raid WHERE week = ? AND who = ?').bind(week, who).first();
    const all = await db.prepare('SELECT COUNT(*) AS n FROM raid WHERE week = ?').bind(week).first();
    if (same.n >= 10 || all.n >= 500) return reply({ error: 'Full for this boss' }, 429);
  }
  await db.prepare('INSERT INTO raid (week, pid, name, dmg, last, who) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(week, pid) DO UPDATE SET dmg = dmg + excluded.dmg, last = excluded.last, name = excluded.name').bind(week, me, name, damage, day, who).run();
  await db.prepare('DELETE FROM raid WHERE week < ?').bind(week - 6).run();
  return reply({ ok: true });
}

// who is playing. The game checks in while it is open; anyone who hides is removed
const ONLINE = 5 * 60e3, KEEP_DAYS = 60;
const num = (x, max) => Math.min(max, Math.max(0, Math.floor(Number(x) || 0)));
// only these words can ever appear beside a name
const CHOICES = { style: ['Melee', 'Archer', 'Mage'], tier: ['Low', 'Mid', 'High'], path: ['Slayer', 'Seeker', 'Artisan'], prof: ['Alchemist', 'Smith', 'Beast Tamer', 'Enchanter'], spec: ['Brewmaster', 'Transmuter', 'Armourer', 'Reforger', 'Packmaster', 'Whisperer', 'Runecaster', 'Timeweaver'] };
const pick = data => Object.fromEntries(Object.entries(CHOICES).filter(([k, ok]) => ok.includes(data[k])).map(([k]) => [k, data[k]]));
// ---------- nobody grows faster than time goes by ----------
// A phone's clock can be set forward and a save can be edited, but the clock here cannot. Each check-in says how many seconds the hunt has run (a) and the level (c),
// and both are held against the time that really passed. u is the level in usual hours: how long a hunter who never stops takes to get there.
// Honest hunters never earned more than three usual hours an hour for long, and were at most eleven ahead of that. Every purse starts full and fills again with time.
const HOURS = [[0, 0], [50, 22], [200, 52], [300, 101], [400, 175], [500, 245], [600, 322]], FAST = 3, AHEAD = 24, EARLY = 3600, WAIT = 48 * 36e5, LIVE35 = Date.UTC(2026, 11, 30, 22, 36);
const usual = l => { const i = Math.max(1, HOURS.findIndex(h => l <= h[0])), x = Math.min(600, l), [a, b] = l >= 600 ? HOURS.slice(-2) : [HOURS[i - 1], HOURS[i]]; return a[1] + (b[1] - a[1]) * (x - a[0]) / (b[0] - a[0]); };
const levelAt = u => { let l = 0; while (l < 600 && usual(l + 1) <= u + 1e-6) l++; return l; };
const isTimed = x => !!x && typeof x === 'object' && ['a', 'c', 'v', 'k'].every(k => Number.isFinite(x[k]) && x[k] >= 0);
// where a hunter stands now, from where they stood. why is empty when it fits, 'time' when the hunt ran for longer than really passed, 'grow' when the level did not come from hunting
function measure(row, x, now) {
  const h = Math.max(0, now - row.at) / 36e5, again = x.v !== row.v, from = again ? 0 : row.u, u = Math.max(from, usual(x.c)), a = Math.max(row.a, x.a);
  const cu = Math.min(AHEAD, (again ? AHEAD : row.cu) + FAST * h - (u - from)), ca = Math.min(EARLY, row.ca + h * 3600 - (a - row.a));
  return { v: x.v, u, a, cu, ca, at: now, open: row.open, why: ca < 0 ? 'time' : cu < 0 ? 'grow' : '' };
}
async function timed(request, db, me, x, was, now) {
  const row = await db.prepare('SELECT * FROM pace WHERE pid = ?').bind(me).first(), keep = r => db.prepare('INSERT INTO pace (pid, v, u, a, cu, ca, at, open) VALUES (?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(pid) DO UPDATE SET v = excluded.v, u = excluded.u, a = excluded.a, cu = excluded.cu, ca = excluded.ca, at = excluded.at').bind(me, r.v, r.u, r.a, r.cu, r.ca, r.at, r.open).run();
  if (row) {
    let r = measure(row, x, now);
    // A game goes back by itself when its hunt ran ahead of time. One that still has not after a minute has nothing to go back to, because it was moved to another browser
    // or phone with a code. As long as its level fits the time that passed, it is timed from here on, or that hunter would be left out for good. Twice a day at most
    if (r.why === 'time' && r.cu >= 0) {
      const a = await db.prepare("SELECT at FROM absent WHERE pid = ? AND why = 'time'").bind(me).first();
      if (a && now - a.at > 45e3 && await count(db, me, 'clock', 2)) { r = { ...r, ca: EARLY / 2, why: '' }; await keep(r); return r; }
    }
    // written every ten minutes at most, because the free database allows only so many writes a day
    if (!r.why && (now - row.at > 6e5 || r.v !== row.v)) await keep(r);
    return r;
  }
  // the first time. A save that was put right before this was counted is timed from that day
  if (was && typeof was === 'object' && Number.isFinite(was.l) && Number.isFinite(was.k)) {
    // what the list last said about them counts as well: it shows how far they were, and when. Nobody simulated who never slept did better than this for long
    const at = Math.min(now, Math.max(LIVE35, Number(was.at) || 0)), h = (now - at) / 36e5, before = await db.prepare('SELECT race, seen FROM players WHERE pid = ?').bind(me).first() || await db.prepare('SELECT race, seen FROM watch WHERE pid = ? AND race > 0').bind(me).first();
    const far = (l, until) => usual(l) - usual(was.l) > 16 + 2.4 * Math.max(0, until - at) / 36e5;
    if (far(x.c, now) || (before && before.seen > at && far(before.race, before.seen)) || x.k - was.k > 5000 + 2.5 * 3600 * h) return { why: 'grow', open: 0 };
  }
  // someone far along whom nobody here has met waits two days for the boards, or a new name would be a way round all this
  const known = x.c <= 50 || await db.prepare('SELECT pid FROM players WHERE pid = ?').bind(me).first() || await db.prepare("SELECT pid FROM watch WHERE pid = ? AND why = 'back'").bind(me).first(), r = { v: x.v, u: usual(x.c), a: x.a, cu: AHEAD, ca: EARLY, at: now, open: known ? 0 : now + WAIT, why: '' };
  // no more than thirty new hunters a day from one address, so nobody can fill the table
  if (!await count(db, await sha('pace' + (request.headers.get('CF-Connecting-IP') || '')), 'pace', 30)) return { ...r, open: now + WAIT };
  await keep(r);
  await db.prepare('DELETE FROM pace WHERE at < ?').bind(now - 400 * 864e5).run();
  return r;
}

async function players(request, db, data) {
  // added after the list first went live, so older tables need the column
  try { await db.prepare('ALTER TABLE players ADD COLUMN info TEXT').run(); } catch { /* already there */ }
  if (!validId(data?.pid)) return reply({ error: 'Bad request' }, 400);
  const me = await sha(data.pid), now = Date.now();
  const name = String(data.name || '').replace(/[\u0000-\u001f\u007f-\u009f\u200b-\u200f\u2028-\u202e]/g, '').trim().slice(0, 24);
  await db.prepare('DELETE FROM players WHERE seen < ?').bind(now - KEEP_DAYS * 864e5).run();
  await db.prepare('DELETE FROM heroes WHERE at < ?').bind(now - KEEP_DAYS * 864e5).run();
  await db.prepare('DELETE FROM bouts WHERE at < ?').bind(now - 864e5).run();
  if (data.hide === true) {
    // hiding takes the hunter out of everything others can see
    await db.batch([db.prepare('DELETE FROM players WHERE pid = ?').bind(me), db.prepare('DELETE FROM heroes WHERE pid = ?').bind(me), db.prepare('DELETE FROM ladder WHERE pid = ?').bind(me), db.prepare('DELETE FROM tower WHERE pid = ?').bind(me)]);
  }
  // a save that was put right, one that does not add up, or one that grew faster than time allows takes its places on the boards with it
  const sum = isTimed(data.sum) ? data.sum : null, pace = sum && !tooMuch(sum) ? await timed(request, db, me, sum, data.was, now) : null, cheated = data.fix === true || !!tooMuch(data.sum) || pace?.why === 'grow';
  const mark = await judge(db, me, name, cheated, !!pace && !pace.why, !!data.was && data.fix !== true, pace?.open > now && !!name, now), banned = !!mark?.banned, bad = banned || !!tooMuch(data.sum) || !!pace?.why, hidden = bad || pace?.open > now;
  // a clock that ran ahead is no cheating: they keep the place they had and nothing new counts until the hunt is back in real time
  if (bad && (banned || pace?.why !== 'time') || data.fix === true) await offAll(db, me, ['ladder', 'tower', 'heroes']);
  if (bad && (banned || pace?.why !== 'time')) await offAll(db, me, banned ? ['players', 'raid'] : ['players']);
  let room = true;
  // a page from before update 36 cannot be timed, so it gets its answer but changes nothing in the list
  if (data.hide !== true && name && sum && !hidden) {
    // a scrambled network address, only to stop one person filling the list
    const who = await sha('players' + (request.headers.get('CF-Connecting-IP') || ''));
    const known = await db.prepare('SELECT pid FROM players WHERE pid = ?').bind(me).first();
    if (!known) {
      const same = await db.prepare('SELECT COUNT(*) AS n FROM players WHERE who = ?').bind(who).first();
      const all = await db.prepare('SELECT COUNT(*) AS n FROM players').first();
      room = same.n < 10 && all.n < 500;
    }
    if (room) await db.prepare('INSERT INTO players (pid, name, grade, race, combat, kills, bosses, pets, seen, who) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?) ON CONFLICT(pid) DO UPDATE SET name = excluded.name, grade = excluded.grade, race = excluded.race, combat = excluded.combat, kills = excluded.kills, bosses = excluded.bosses, pets = excluded.pets, seen = excluded.seen')
      .bind(me, name, num(data.grade, 8), num(data.race, 600), 0, 0, 0, 0, now, who).run();
    if (room) await db.prepare('UPDATE players SET info = ? WHERE pid = ?').bind(JSON.stringify({ ...pick(data), ...(isTitle(data.title) ? { title: data.title } : {}) }), me).run();
    // written at most every five minutes, because the free database allows only so many writes a day
    const hero = room && cleanHero(data.hero, name);
    if (hero) await db.prepare('INSERT INTO heroes (pid, data, at) VALUES (?, ?, ?) ON CONFLICT(pid) DO UPDATE SET data = excluded.data, at = excluded.at WHERE heroes.at < excluded.at - 300000').bind(me, JSON.stringify(hero), now).run();
  }
  // why somebody who plays is not on the list, for the maker's own page
  const away = data.hide === true ? 'hide' : !sum ? 'old' : bad ? pace?.why === 'time' && !banned ? 'time' : '' : pace?.open > now ? '' : !name ? 'name' : room ? '' : 'room';
  const was = await db.prepare('SELECT why, seen FROM absent WHERE pid = ?').bind(me).first();
  if (!away) { if (was) await db.prepare('DELETE FROM absent WHERE pid = ?').bind(me).run(); }
  else if (was ? was.why !== away || now - was.seen > 6e5 : await count(db, await sha('absent' + (request.headers.get('CF-Connecting-IP') || '')), 'absent', 30)) {
    await db.prepare('INSERT INTO absent (pid, name, why, more, at, seen) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(pid) DO UPDATE SET name = excluded.name, more = excluded.more, seen = excluded.seen, at = CASE WHEN why = excluded.why THEN at ELSE excluded.at END, why = excluded.why').bind(me, name, away, away === 'time' ? Math.ceil(-pace.ca / 60) : 0, now, now).run();
    await db.prepare('DELETE FROM absent WHERE seen < ?').bind(now - KEEP_DAYS * 864e5).run();
  }
  const timing = pace ? { now, ...(pace.why ? { odd: pace.why } : { good: true }), ...(pace.open > now ? { wait: Math.ceil((pace.open - now) / 36e5) } : {}) } : {}, newer = data.v >= 37 ? { new: await latest(db) } : {};
  if (banned) return reply({ players: [], banned: true, ...timing, ...newer });
  const { results } = await db.prepare('SELECT players.pid, name, grade, info, seen, heroes.at AS hero FROM players LEFT JOIN heroes ON heroes.pid = players.pid ORDER BY seen DESC LIMIT 100').all();
  const champ = (await db.prepare('SELECT pid FROM ladder WHERE week = ? AND pts > 0 ORDER BY pts DESC, wins DESC, pid LIMIT 1').bind(weekOf(today()) - 1).first())?.pid;
  const out = { players: results.map(({ pid, seen, info, hero, ...r }) => ({ ...r, ...JSON.parse(info || '{}'), id: pid, ready: !!hero, champ: pid === champ, online: now - seen < ONLINE, ago: Math.floor((now - seen) / 60e3), you: pid === me })), ...timing, ...newer };
  // only newer versions of the game ask for these
  if (data.v >= 32) { out.goal = await weekly(db, me, bad ? null : data.tally); out.mail = await post(db, me, data.got); }
  return reply(out);
}

// <arena> these lines stand in both index.html and worker/index.mjs, and tests/arena.cjs checks that they match
// a duel is five rounds. What the other hunter is about to do is always shown, and always true: this round's move and the one after it, and how hard each will land.
// You answer with a move of your own. One that beats theirs lands a free blow, and one that loses to theirs takes it. The same move twice running never wins, for either side.
// a move beats one other: [name, the one it beats, what it does to it]
const STANCE = { bold: ['Strike', 'patient', 'cuts through'], patient: ['Trick', 'guarded', 'slips past'], guarded: ['Guard', 'bold', 'turns back'] };
// the shared goal of the week, in turn: [what counts, what it is called, how much each hunter is good for in a week]
const WEEKLY = [['kill', 'Slay beasts', 90000], ['rare', 'Slay Uncommon or better beasts', 25000], ['gather', 'Gather supplies at camp', 20000]], STEPS_AT = [.25, .6, 1];
const ROUNDS = 5, BLOWS = 4, FORCE = [0, 5, 11, 22], beats = k => Object.keys(STANCE).find(s => STANCE[s][1] === k);
// what hunter h will do in a duel, settled before it starts: [move, how hard, from 1 to 3] for each round. They favour the move they like themselves, and often stay with one
const plan = (h, seed) => {
  const K = Object.keys(STANCE), L = [], n = i => (Math.imul((seed ^ Math.imul(i + 1, 0x9E3779B1)) >>> 0, 0x85EBCA6B) >>> 9) % 1000;
  for (let i = 0; i < ROUNDS; i++) { const a = n(i), was = i && L[i - 1][0]; L.push([i && a < 200 ? was : a % 2 && K.includes(h.sn) ? h.sn : K[Math.floor(a / 7) % 3], [1, 1, 2, 2, 3][n(i + 20) % 5]]); }
  // at least one of them is heavy
  if (!L.some(x => x[1] === 3)) L[1 + n(40) % 4][1] = 3;
  return L;
};
// who wins a round: 0 is you, 1 is them, -1 is nobody. x and y are the moves, wasX and wasY the ones before
const clash = (x, y, wasX, wasY) => STANCE[x][1] === y ? x === wasX ? -1 : 0 : STANCE[y][1] === x ? y === wasY ? -1 : 1 : -1;
// the skill behind a move: the finest one you carry of its kind. It makes a free blow up to a third harder
const BACKS = { bold: 's', patient: 'wbh', guarded: 'g' }, behind = (h, k) => h.sk.filter(s => BACKS[k].includes(s[1])).sort((a, b) => b[2] - a[2])[0] || null;
// two hunters strike in turn until one falls. Power is measured against each hunter's own level, so any two can meet.
// a, b: the hunters. sa, sb: their move in each round. With fewer than five of them the fight stops where the next has to be chosen.
// Each line of the log is [who, kind, id, rarity, harm, lucky, healed, life of a, life of b, what happened, the skill behind a free blow]. at: where each round starts in it. edge: who won each choice, or -1
function spar(a, b, sa, sb, seed) {
  let n = seed >>> 0;
  const rnd = () => { n = (n + 0x6D2B79F5) >>> 0; let t = Math.imul(n ^ (n >>> 15), 1 | n); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
  const side = (h, foe) => {
    const all = [...h.mk, ...h.ta], has = k => all.includes(k);
    const life = Math.round(180 + 12 * Math.max(0, foe.g - h.g) + (foe.ul && !h.ul ? 18 : 0) + 2.2 * all.length);
    return { h, has, life, full: life, atk: Math.pow(Math.min(1.6, Math.max(.5, h.w)), .3) * (1 + .03 * ['drake', 'sun', 'arms8', 'giant', 'burn'].filter(has).length), luck: .08 + .35 * Math.min(.75, Math.max(0, h.d)), turn: 0, sk: 0, uc: 0, up: 0, ward: 0, open: 0, spent: false };
  };
  const A = side(a, b), B = side(b, a), log = [], at = [], edge = [], force = plan(b, seed).map(x => x[1]);
  if (A.has('ambush')) B.life = Math.round(B.life * .9);
  if (B.has('ambush')) A.life = Math.round(A.life * .9);
  const start = [A.life, B.life];
  let who = 0, open = false;
  for (let beat = 0; beat < 80 && A.life > 0 && B.life > 0; beat++, who = 1 - who) {
    const r = beat / BLOWS;
    if (r < ROUNDS && Number.isInteger(r)) {
      const x = sa[r], y = sb[r];
      if (!x || !y) { open = true; break; }
      const e = clash(x, y, sa[r - 1], sb[r - 1]);
      at.push(log.length); edge.push(e); who = e < 0 ? rnd() < .5 ? 0 : 1 : e;
      if (e >= 0) {
        // the free blow
        const me = e ? B : A, foe = e ? A : B, s = behind(me.h, e ? y : x), dmg = Math.min(foe.life, Math.round(FORCE[force[r]] * me.atk * (s ? 1.05 + .04 * s[2] : 1) * (.92 + .16 * rnd())));
        foe.life -= dmg;
        if (foe.life <= 0 && foe.has('undying') && !foe.spent) { foe.spent = true; foe.life = 20; }
        log.push([e, 'c', e ? y : x, force[r], dmg, 0, 0, A.life, B.life, 'counter', s ? s[0] : '']);
        if (foe.life <= 0) break;
      }
    }
    const me = who ? B : A, foe = who ? A : B, h = me.h;
    let kind = 'a', id = '', q = 0, dmg = 9, heal = 0, note = '';
    me.turn++; me.uc += 18 + (me.has('restless') ? 6 : 0);
    if (h.ul && me.uc >= 100) { kind = 'u'; id = h.ul; dmg = me.has('cataclysm') ? 38 : 31; me.uc = 0; }
    else if (h.sk.length && me.turn % 2 === 0) {
      const s = h.sk[me.sk++ % h.sk.length]; kind = 's'; id = s[0]; q = s[2]; dmg = 14 * (1 + .05 * q);
      if (s[1] === 'g') { dmg *= .75; note = 'ward'; } else if (s[1] === 'b') { dmg *= .45; note = 'up'; } else if (s[1] === 'w') { dmg *= .8; note = 'open'; } else if (s[1] === 'h') { dmg *= .4; heal = 12 + q; }
      if (me.has('echo') && rnd() < .2) { dmg *= 1.6; note = note || 'echo'; }
    }
    const lucky = rnd() < me.luck;
    dmg *= me.atk * (.85 + .3 * rnd()) * (lucky ? 1.5 : 1) * (1 + Math.max(0, beat - 18) * .08);
    if (me.up > 0 && note !== 'up') { dmg *= 1.5; me.up--; }
    if (foe.open > 0 && note !== 'open') { dmg *= 1.25; foe.open--; }
    if (me.has('finish') && foe.life < foe.full * .25) dmg *= 1.3;
    if (foe.ward > 0) { dmg *= .5; foe.ward--; }
    if (note === 'ward') me.ward = 1;
    if (note === 'up') me.up = 2;
    if (note === 'open') foe.open = 2;
    dmg = Math.max(1, Math.round(dmg)); heal = Math.min(heal, me.full - me.life);
    me.life += heal; foe.life -= dmg; foe.uc += 5;
    if (foe.life <= 0 && foe.has('undying') && !foe.spent) { foe.spent = true; foe.life = 20; note = 'undying'; }
    log.push([who, kind, id, q, dmg, lucky ? 1 : 0, heal, Math.max(0, A.life), Math.max(0, B.life), note]);
  }
  return { over: !open, win: !open && A.life > 0 && (B.life <= 0 || A.life / A.full >= B.life / B.full), full: [A.full, B.full], start, log, at, edge };
}
// the house keeps a few duelists, so the ring is never empty
const SHADES = [
  { n: 'Old Bracken', g: 1, r: 18, st: 'Melee', p: 'Slayer', w: .85, d: .05, sn: 'bold', q: 1, sk: ['cleave:s:1', 'whirl:s:0'], ul: '', mk: [], ta: [] },
  { n: 'Sister Veil', g: 2, r: 40, st: 'Mage', p: 'Seeker', w: .9, d: .1, sn: 'patient', q: 2, sk: ['fire:s:2', 'ice:w:1', 'mirror:g:1'], ul: '', mk: ['shade'], ta: ['ambush'] },
  { n: 'Ninepence', g: 3, r: 120, st: 'Archer', p: 'Artisan', w: .85, d: .15, sn: 'guarded', q: 3, sk: ['shot:s:2', 'smoke:g:2', 'rain:s:2'], ul: 'flock', mk: ['gale', 'frost'], ta: ['ambush', 'echo'] },
  { n: 'The Toll Keeper', g: 4, r: 260, st: 'Melee', p: 'Slayer', w: .9, d: .15, sn: 'guarded', q: 4, sk: ['quake:s:3', 'riposte:g:3', 'cleave:s:4', 'whirl:s:3'], ul: 'titan', mk: ['ember', 'horns', 'drake'], ta: ['ambush', 'finish', 'giant'] },
  { n: 'Marrow and Lace', g: 6, r: 440, st: 'Archer', p: 'Seeker', w: 1.3, d: .5, sn: 'bold', q: 5, sk: ['pierce:s:4', 'venom:s:4', 'split:s:4', 'smoke:g:4', 'rain:s:4'], ul: 'eclipse', mk: ['shade', 'halo', 'raven', 'rime', 'owl'], ta: ['ambush', 'echo', 'finish', 'restless', 'twin'] },
  { n: 'The Pale Examiner', g: 7, r: 540, st: 'Mage', p: 'Artisan', w: 1.3, d: .5, sn: 'patient', q: 6, sk: ['meteor:s:5', 'chain:s:5', 'mirror:g:5', 'chaos:s:5', 'ice:w:5', 'fire:s:5'], ul: 'hole', mk: ['gale', 'frost', 'blades', 'bloom', 'wyrm', 'moon'], ta: ['ambush', 'echo', 'finish', 'restless', 'twin', 'undying'] }
].map((s, i) => ({ ...s, id: 'house' + i, e: s.g, pr: '', sk: s.sk.map(x => { const [id, k, q] = x.split(':'); return [id, k, +q]; }), wn: Array(13).fill(s.q), uq: {} }));
// the names a hunter may wear. Others only ever see words from these two lists. Boon titles go from Common to God
const TITLES={bd:['Brawler','Beast Breaker','Ravager','Warlord','Titan Feller','Arm of Calamity','Hand of Ruin','The Unbroken Storm'],bx:['Student','Keen Mind','Scholar of the Hunt','Sage','Enlightened One','Mind Beyond Mortals','Keeper of All Pages','The One Who Knows'],
 bl:['Lucky','Fortunate','Treasure Seeker','Favoured of Fate','Fateweaver','Child of Destiny','Darling of the Stars','Fortune Itself'],bq:['Brisk','Swift','Fleetfoot','Stormstep','Time Skimmer','Master of Moments','Before the Bell','The Moment Between'],
 bm:['Forager','Scavenger','Harvester','Hoarder','Lord of Spoils','Devourer of Worlds','Emptier of Worlds','The Endless Hoard'],bs:['Practised','Adept','Skill Savant','Grandmaster','Peerless Technique','Arcane Perfection','Perfect Form','The First Technique'],
 bt:['Steady','Enduring','Unwavering','Unbroken','Everlasting','Eternal Flame','Last Light Standing','The Long Forever'],ba:['Quick Hands','Twin Strike','Blade Dancer','Tempest','Thousand Cuts','Infinite Edge','Nine Hands','The Blur'],bg:['Bold','Challenger','Giant Hunter','Guardian Slayer','Trialbreaker','Godslayer','Fall of Kings','What Giants Fear']};
const HONOURS = ['F-grade Ascendant', 'E-grade Ascendant', 'D-grade Ascendant', 'C-grade Ascendant', 'B-grade Ascendant', 'A-grade Ascendant', 'S-grade Ascendant', 'God Ascendant', 'Tutorial Survivor', 'Who Came', 'Champion of the Ring', 'Top of the Tower', 'Beastbane', 'Endless Hunter', 'Keeper of Forty', 'Naturalist', 'Delver', 'Stormcaller', 'Finder of Strange Things', 'Ring Veteran', 'Founder', 'Stairclimber', 'Cloudwalker', 'Nothing Above', 'Twice Born', 'Old Soul', 'Lantern Bearer', 'First Bloom', 'Child of Midsummer', 'Hollow Walker', 'Keeper of the Long Night'];
// what a season leaves you with: it is drawn round the hunter, so others see it too
const KEEPSAKES = ['lanterns', 'bloom', 'sun', 'hollow', 'long'];
const isTitle = t => HONOURS.includes(t) || Object.values(TITLES).some(l => l.includes(t));
// the tower. Every 25 floors ask for one grade more, from D upwards, and parOf is the floor a usual hunter of that level stands on.
// The board counts floors above it, so any grade can win
const TOWER_AT = [50, 200, 300, 400, 500, 600, 700];
const parOf = r => { const x = Math.max(50, Math.min(699, r)), i = TOWER_AT.findIndex(t => x < t) - 1; return Math.floor(25 * (i + (x - TOWER_AT[i]) / (TOWER_AT[i + 1] - TOWER_AT[i]))); };
const TOWER_MOST = 90;
// what a duel is worth on the ladder
const duelPoints = (win, mine, theirs, again, house) => win ? again ? 3 : house ? 5 : 10 + 3 * Math.min(4, Math.max(-2, theirs - mine)) : again ? 0 : 2;
// does a save hold numbers no hunt could give? x is a short sum of it: k beasts slain, b the most of any one boon, h hunter experience, d bounties and roaming bosses,
// g gold, r the most of any one supply, s stat points, l level, f grade, v lives, e the longest stored bonus. The limits are several times what the luckiest players reach, so honest saves never come near.
// What comes back names what is too high, one letter each
const tooMuch = x => {
  const n = k => { const v = x && x[k]; return typeof v === 'number' && v === v ? v : 0; }, f = Math.min(8, Math.max(0, Math.floor(n('f')))), k = n('k'), worth = Math.pow(2.2, n('v') > 0 ? 5 : Math.max(0, f - 3)), out = [];
  if (n('b') > 300 + 5 * [5, 28, 65, 250, 510, 900, 1300, 1800, 2300][f] + k * .02) out.push('b');
  if (n('h') > 500 + 40 * n('d')) out.push('h');
  if (n('g') > (2e6 + 20 * k) * worth) out.push('g');
  if (n('r') > 1e7) out.push('r');
  if (n('l') < 600 && n('s') > 2000 + 5 * [112, 506, 1700, 7800, 15500, 28000, 80000, 190000, 260000][f]) out.push('s');
  if (n('e') > 3e6 + 16 * k) out.push('e');
  if (n('k') > 1e8) out.push('k');
  if (n('l') >= 200 && k < n('l') * n('l') / 20) out.push('l');
  return out.join('');
};
// a new world boss every three days. Until 4 January 2027 there was one a week, and the count simply goes on from there
const BOSS3 = 20822, bossOf = d => d < BOSS3 ? Math.floor((d + 3) / 7) : 2975 + Math.floor((d - BOSS3) / 3), bossEnd = d => d < BOSS3 ? (bossOf(d) + 1) * 7 - 3 : BOSS3 + 3 * (bossOf(d) - 2974);
// </arena>

// a hunter as others will see it. Anything unknown is dropped, and anything impossible is refused
const MARK_IDS = [['ember', 'gale', 'shade'], ['horns', 'halo', 'frost'], ['drake', 'raven', 'blades'], ['burn', 'bloom', 'rime'], ['wolf', 'owl', 'wyrm'], ['sun', 'moon', 'swords'], ['worlds', 'arms8', 'stars']];
const ULT_IDS = { Melee: ['fall', 'cuts', 'titan'], Archer: ['heart', 'flock', 'eclipse'], Mage: ['sky', 'zero', 'hole'] };
const GRADE_AT = [0, 10, 25, 50, 200, 300, 400, 500, 600, 601];
const SLOT_NAMES = ['Head', 'Chest', 'Legs', 'Feet', 'Hands', 'Main hand', 'Off hand', 'Cloak', 'Necklace', 'Ring 1', 'Ring 2', 'Ring 3', 'Ring 4'];
const word = x => typeof x === 'string' && /^[a-z0-9]{2,12}$/.test(x);
export function cleanHero(d, name) {
  if (!d || typeof d !== 'object' || !ULT_IDS[d.st]) return null;
  const list = x => Array.isArray(x) ? x : [], g = num(d.g, 8), r = num(d.r, 600);
  if (r < GRADE_AT[g] || r > GRADE_AT[g + 1]) return null;
  const part = (x, lo, hi) => Math.round(Math.min(hi, Math.max(lo, Number(x) || 0)) * 100) / 100, once = a => [...new Set(a)];
  // one mark and one talent for each grade from E, an ultimate from D, and no more skills than there is room for
  const mk = once(list(d.mk)).filter(x => MARK_IDS.slice(0, Math.max(0, g - 1)).some(o => o.includes(x))), ta = once(list(d.ta)).filter(word).slice(0, Math.max(0, g - 1));
  if (mk.length > Math.max(0, g - 1) || MARK_IDS.some(o => o.filter(x => mk.includes(x)).length > 1)) return null;
  const sk = list(d.sk).filter(s => Array.isArray(s) && word(s[0]) && 'sgbwh'.includes(s[1]) && s[1].length === 1).slice(0, 5 + (g >= 4) + (g >= 7)).map(s => [s[0], s[1], num(s[2], g < 5 ? 5 : g < 7 ? 6 : 7)]);
  const uq = {};
  if (d.uq && typeof d.uq === 'object') for (const k of SLOT_NAMES) if (word(d.uq[k])) uq[k] = d.uq[k];
  return {
    n: name, g, r, st: d.st, p: CHOICES.path.includes(d.p) ? d.p : '', pr: CHOICES.prof.includes(d.pr) ? d.pr : '', e: num(d.e, g), w: part(d.w, .5, 1.6), d: part(d.d, 0, .75), sk, mk, ta,
    ul: g >= 3 && ULT_IDS[d.st].includes(d.ul) ? d.ul : '', wn: SLOT_NAMES.map((_, i) => { const q = Math.floor(Number(list(d.wn)[i] ?? -1)); return q >= 0 && q <= 7 ? q : -1; }), uq, hm: once(list(d.hm)).filter(x => mk.includes(x)), ws: typeof d.ws === 'string' && /^[0-2]{13}$/.test(d.ws) ? d.ws : '', pl: d.pl === true, sn: STANCE[d.sn] ? d.sn : 'bold', tt: isTitle(d.tt) ? d.tt : '', kw: KEEPSAKES.includes(d.kw) ? d.kw : ''
  };
}

// ---------- the shared goal: everyone's work adds up ----------
// the target follows the number of hunters who played lately, and how last week's went
async function weekly(db, me, mine) {
  const now = Date.now(), week = weekOf(today()), start = (week * 7 - 3) * 864e5;
  let goal = await db.prepare('SELECT * FROM goals WHERE week = ?').bind(week).first();
  const last = await db.prepare('SELECT * FROM goals WHERE week = ?').bind(week - 1).first();
  const sum = async w => (await db.prepare('SELECT COALESCE(SUM(n), 0) AS n FROM tally WHERE week = ?').bind(w).first()).n;
  if (!goal) {
    const people = Math.max(3, (await db.prepare('SELECT COUNT(*) AS n FROM players WHERE seen > ?').bind(now - 7 * 864e5).first()).n), kind = week % WEEKLY.length;
    const scale = last ? Math.min(6, Math.max(.1, last.scale * Math.min(2.5, Math.max(.4, await sum(week - 1) / last.target)))) : .5;
    // a goal first seen in the middle of a week covers only the days that are left
    const left = Math.min(1, Math.max(1 / 7, (start + 7 * 864e5 - now) / (7 * 864e5)));
    await db.prepare('INSERT OR IGNORE INTO goals (week, kind, target, people, scale) VALUES (?, ?, ?, ?, ?)').bind(week, kind, Math.max(100, Math.round(WEEKLY[kind][2] * people * scale * left / 100) * 100), people, scale).run();
    await db.prepare('DELETE FROM tally WHERE week < ?').bind(week - 2).run();
    goal = await db.prepare('SELECT * FROM goals WHERE week = ?').bind(week).first();
  }
  const row = await db.prepare('SELECT n, at FROM tally WHERE week = ? AND pid = ?').bind(week, me).first();
  let you = row?.n || 0;
  // no hunter can have done more than two a second since they last said so
  if (mine && mine.week === week && Number(mine.n) > you) {
    const room = Math.ceil((now - Math.max(row?.at || 0, start, now - 2 * 864e5)) / 1000 * [2, 1.5, .5][goal.kind]) + 30;
    you = Math.min(num(mine.n, 5e6), you + room);
    await db.prepare('INSERT INTO tally (week, pid, n, at) VALUES (?, ?, ?, ?) ON CONFLICT(week, pid) DO UPDATE SET n = excluded.n, at = excluded.at').bind(week, me, you, now).run();
  }
  const was = last && await db.prepare('SELECT n FROM tally WHERE week = ? AND pid = ?').bind(week - 1, me).first();
  const reached = async (g, w) => { const t = await sum(w); return STEPS_AT.filter(x => t >= g.target * x).length; };
  return {
    week, kind: goal.kind, target: goal.target, people: (await db.prepare('SELECT COUNT(*) AS n FROM tally WHERE week = ?').bind(week).first()).n, total: await sum(week), you,
    last: was ? { week: week - 1, kind: last.kind, you: was.n, steps: await reached(last, week - 1) } : null
  };
}

// ---------- messages: gifts, duels and greetings, all made of ready words ----------
const send = async (db, dest, src, name, kind, x) => {
  await db.prepare('INSERT INTO mail (dest, src, name, kind, x, at) VALUES (?, ?, ?, ?, ?, ?)').bind(dest, src, name, kind, x, Date.now()).run();
  await db.prepare('DELETE FROM mail WHERE dest = ? AND id NOT IN (SELECT id FROM mail WHERE dest = ? ORDER BY id DESC LIMIT 20)').bind(dest, dest).run();
};
// messages stay here until the game says it has them
async function post(db, me, got) {
  if (Array.isArray(got)) for (const id of got.slice(0, 20)) if (Number.isInteger(id)) await db.prepare('DELETE FROM mail WHERE id = ? AND dest = ?').bind(id, me).run();
  await db.prepare('DELETE FROM mail WHERE at < ?').bind(Date.now() - 14 * 864e5).run();
  return (await db.prepare('SELECT id, src, name, kind, x FROM mail WHERE dest = ? ORDER BY id LIMIT 20').bind(me).all()).results;
}
// counts something a hunter may do a few times a day, and says how often it has been done. Nothing once the limit is reached
const count = async (db, me, what, most) => (await db.prepare('INSERT INTO daily (pid, day, what, n) VALUES (?, ?, ?, 1) ON CONFLICT(pid, day, what) DO UPDATE SET n = n + 1 WHERE n < ? RETURNING n').bind(me, today(), what, most).first())?.n || 0;
const done = async (db, me, what) => (await db.prepare('SELECT n FROM daily WHERE pid = ? AND day = ? AND what = ?').bind(me, today(), what).first())?.n || 0;

const DUELS = 5, HELP = ['str', 'xp', 'mat'], WORDS = 4;
async function standing(db, me) {
  const week = weekOf(today()), all = async w => (await db.prepare('SELECT pid, name, pts, wins, losses FROM ladder WHERE week = ? ORDER BY pts DESC, wins DESC, pid').bind(w).all()).results;
  const now = await all(week), before = (await all(week - 1)).filter(x => x.pts > 0), at = now.findIndex(x => x.pid === me), was = before.findIndex(x => x.pid === me);
  return { week, left: DUELS - await done(db, me, 'duel'), top: now.slice(0, 10).map(x => ({ id: x.pid, name: x.name, pts: x.pts, wins: x.wins, losses: x.losses, you: x.pid === me })), you: at < 0 ? null : { rank: at + 1, pts: now[at].pts }, prev: was < 0 ? null : { week: week - 1, rank: was + 1, players: before.length } };
}
// the week's climbs
async function climbs(db, me) {
  const week = weekOf(today()), all = async w => (await db.prepare('SELECT pid, name, floor, score FROM tower WHERE week = ? ORDER BY score DESC, floor DESC, pid').bind(w).all()).results;
  const now = await all(week), before = await all(week - 1), at = now.findIndex(x => x.pid === me), was = before.findIndex(x => x.pid === me);
  return { week, top: now.slice(0, 10).map(x => ({ id: x.pid, name: x.name, floor: x.floor, score: x.score, you: x.pid === me })), you: at < 0 ? null : { rank: at + 1, floor: now[at].floor, score: now[at].score }, prev: was < 0 ? null : { week: week - 1, rank: was + 1, players: before.length } };
}
// one more choice from each side. The fight is worked out again from the start, which always gives the same blows up to here
const keepBout = (db, me, b) => db.prepare('INSERT OR REPLACE INTO bouts (pid, foe, seed, mine, theirs, sa, sb, again, at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)').bind(me, b.foe, b.seed, JSON.stringify(b.mine), JSON.stringify(b.theirs), b.sa.join(), b.sb.join(), b.again, Date.now()).run();
async function nextRound(db, me, name, b, stance) {
  // what they do was settled when the duel began, so what the page was shown is always what happens
  const will = plan(b.theirs, b.seed); b.sa.push(stance); b.sb = will.slice(0, b.sa.length).map(x => x[0]);
  const res = spar(b.mine, b.theirs, b.sa, b.sb, b.seed), out = { ...res, mine: b.sa, theirs: b.sb };
  if (!res.over) { await keepBout(db, me, b); return { ...out, next: will.slice(b.sa.length, b.sa.length + 2) }; }
  // the row goes first, so a duel can only be paid once
  const row = await db.prepare('DELETE FROM bouts WHERE pid = ? RETURNING pid').bind(me).first();
  if (!row && b.sa.length > 1) return { ...out, pts: 0, ...await standing(db, me) };
  return { ...out, pts: await settleDuel(db, me, name, b, res), ...await standing(db, me) };
}
async function settleDuel(db, me, name, b, res) {
  const week = weekOf(today()), house = SHADES.some(s => s.id === b.foe), pts = duelPoints(res.win, b.mine.g, b.theirs.g, !!b.again, house);
  const add = (pid, name, p, w, l) => db.prepare('INSERT INTO ladder (week, pid, name, pts, wins, losses) VALUES (?, ?, ?, ?, ?, ?) ON CONFLICT(week, pid) DO UPDATE SET pts = pts + excluded.pts, wins = wins + excluded.wins, losses = losses + excluded.losses, name = excluded.name').bind(week, pid, name, p, w, l).run();
  await add(me, name, pts, res.win ? 1 : 0, res.win ? 0 : 1);
  if (!house) {
    // holding your ground while away is worth a little, a few times a day
    if (!res.win && await count(db, b.foe, 'kept', 5)) await add(b.foe, b.theirs.n, 3, 0, 0);
    if (await count(db, b.foe, 'duelled', 8)) await send(db, b.foe, me, name, 'duel', res.win ? 'lost' : 'won');
  }
  await db.batch([db.prepare('DELETE FROM ladder WHERE week < ?').bind(week - 2), db.prepare('DELETE FROM daily WHERE day < ?').bind(today() - 2)]);
  return pts;
}
async function social(db, data) {
  if (!validId(data?.pid)) return reply({ error: 'Bad request' }, 400);
  const me = await sha(data.pid), week = weekOf(today());
  if ((await watched(db, me))?.banned) return reply({ error: BANNED }, 403);
  const self = await db.prepare('SELECT name, data FROM players LEFT JOIN heroes ON heroes.pid = players.pid WHERE players.pid = ?').bind(me).first();
  if (!self) return reply({ error: 'You are not on the list' }, 403);
  if (data.act === 'ladder') return reply(await standing(db, me));
  if (data.act === 'tower') return reply(await climbs(db, me));
  // what counts on a board has to come from a save that adds up. Pages from before update 36 do not send enough to tell
  if (data.act === 'climb' || data.act === 'duel') {
    if (!isTimed(data.sum)) return reply({ error: 'The game has been updated. Close it and open it again first' }, 426);
    if (tooMuch(data.sum)) return reply({ error: 'This save does not add up, so it cannot be on the boards' }, 403);
    const row = await db.prepare('SELECT * FROM pace WHERE pid = ?').bind(me).first(), now = Date.now();
    if (!row || measure(row, data.sum, now).why) return reply({ error: 'This hunt ran faster than time goes by, so it cannot be on the boards' }, 403);
    if (row.open > now) return reply({ error: 'You are new to the boards. They open to you in ' + Math.ceil((row.open - now) / 36e5) + ' hours' }, 403);
  }
  if (data.act === 'climb') {
    const hero = cleanHero(data.hero, self.name), floor = Math.floor(Number(data.floor));
    // the game says how high it got, so this can only refuse what no hunter of that level could do
    if (!hero || hero.r < 50 || !(floor > 0 && floor <= parOf(hero.r) + TOWER_MOST)) return reply({ error: 'Bad request' }, 400);
    if (!await count(db, me, 'climb', 40)) return reply({ error: 'Enough for today' }, 429);
    await db.prepare('INSERT INTO tower (week, pid, name, floor, score) VALUES (?, ?, ?, ?, ?) ON CONFLICT(week, pid) DO UPDATE SET floor = excluded.floor, score = excluded.score, name = excluded.name WHERE excluded.score > tower.score').bind(week, me, self.name, floor, floor - parOf(hero.r)).run();
    await db.prepare('DELETE FROM tower WHERE week < ?').bind(week - 2).run();
    return reply(await climbs(db, me));
  }
  // duels changed with update 38, and a page from before it would show the wrong thing
  if ((data.act === 'duel' || data.act === 'round') && data.rounds !== ROUNDS) return reply({ error: 'Duels work in a new way now. Close the game and open it again' }, 426);
  if (data.act === 'round') {
    // the next choice in a duel that is under way. It was counted when it began, so one that is left unfinished is simply lost
    const b = await db.prepare('SELECT * FROM bouts WHERE pid = ? AND at > ?').bind(me, Date.now() - 36e5).first();
    if (!b) return reply({ error: 'That duel is over' }, 404);
    if (!Object.hasOwn(STANCE, String(data.stance))) return reply({ error: 'Bad request' }, 400);
    const bout = { ...b, mine: JSON.parse(b.mine), theirs: JSON.parse(b.theirs), sa: b.sa ? b.sa.split(',') : [], sb: [] };
    // an answer that got lost on the way is given again, not counted twice
    if (Number.isInteger(data.n) && data.n >= 0 && data.n < bout.sa.length) data.stance = bout.sa.splice(data.n)[0];
    return reply(await nextRound(db, me, self.name, bout, data.stance));
  }
  const house = SHADES.find(s => s.id === data.id), other = typeof data.id === 'string' && data.id !== me && !house && await db.prepare('SELECT name, data FROM players LEFT JOIN heroes ON heroes.pid = players.pid WHERE players.pid = ?').bind(data.id).first();
  if (!house && !other) return reply({ error: 'That hunter has gone' }, 404);
  const hero = house || (other.data ? { ...JSON.parse(other.data), n: other.name, id: data.id } : null);
  if (data.act === 'hero') return hero ? reply({ hero, helped: await done(db, me, 'help') > 0 }) : reply({ error: 'That hunter has gone' }, 404);
  if (data.act === 'duel') {
    const mine = cleanHero(data.hero, self.name) || (self.data ? JSON.parse(self.data) : null);
    if (!hero || !mine) return reply({ error: 'Bad request' }, 400);
    const n = await count(db, me, 'duel', DUELS);
    if (!n) return reply({ error: 'No ranked duels left today' }, 429);
    const again = await count(db, me, 'duel:' + data.id, 99) > 1, seed = crypto.getRandomValues(new Uint32Array(1))[0];
    const bout = { foe: data.id, seed, mine, theirs: hero, sa: [], sb: [], again: again ? 1 : 0 };
    await keepBout(db, me, bout);
    return reply({ ...spar(mine, hero, [], [], seed), mine: [], theirs: [], next: plan(hero, seed).slice(0, 2) });
  }
  if (house) return reply({ error: 'Bad request' }, 400);
  if (data.act === 'help') {
    if (!HELP.includes(data.kind)) return reply({ error: 'Bad request' }, 400);
    if (!await count(db, me, 'help', 1)) return reply({ error: 'One gift a day' }, 429);
    await send(db, data.id, me, self.name, 'help', data.kind);
    return reply({ ok: true });
  }
  if (data.act === 'met' || data.act === 'word') {
    const x = data.act === 'word' ? num(data.x, WORDS - 1) : data.x === 'race' ? 'race' : 'hunt';
    // at most a few a day, and one of each kind to any one hunter
    if (!await count(db, me, data.act, 12) || await count(db, me, data.act + ':' + data.id, 99) > 1) return reply({ error: 'Enough for today' }, 429);
    await send(db, data.id, me, self.name, data.act, String(x));
    return reply({ ok: true });
  }
  return reply({ error: 'Bad request' }, 400);
}

// ---------- saves kept online ----------
// the id is made from the player's code and says nothing about them. The save is locked on their device before it is sent
async function backup(request, db, data) {
  const id = data?.id, now = Date.now();
  if (typeof id !== 'string' || !/^[0-9a-f]{64}$/.test(id)) return reply({ error: 'Bad request' }, 400);
  const row = await db.prepare('SELECT data, n, at FROM saves WHERE id = ?').bind(id).first();
  if (data.act === 'get') return row ? reply({ data: row.data, n: row.n, at: row.at }) : reply({ error: 'No save was found for that code' }, 404);
  if (data.act === 'drop') { await db.prepare('DELETE FROM saves WHERE id = ?').bind(id).run(); return reply({ ok: true }); }
  if (data.act !== 'put' || typeof data.data !== 'string' || data.data.length < 100 || data.data.length > 64000 || !/^[A-Za-z0-9+/=]+$/.test(data.data)) return reply({ error: 'Bad request' }, 400);
  const n = num(data.n, 1e12);
  // an older phone must not quietly replace a character that has gone further
  if (row && row.n > n && data.force !== true) return reply({ error: 'The online copy is further along', n: row.n, at: row.at }, 409);
  if (row && now - row.at < 10e3) return reply({ error: 'Saved a moment ago. Try again in a few seconds' }, 429);
  const who = await sha('saves' + today() + (request.headers.get('CF-Connecting-IP') || '')); // only good for counting today's new saves
  if (!row) {
    const same = await db.prepare('SELECT COUNT(*) AS n FROM saves WHERE who = ? AND at > ?').bind(who, now - 864e5).first(), all = await db.prepare('SELECT COUNT(*) AS n FROM saves').first();
    if (same.n >= 10 || all.n >= 3000) return reply({ error: 'No room for another save today' }, 429);
  }
  await db.prepare('INSERT INTO saves (id, data, n, at, who) VALUES (?, ?, ?, ?, ?) ON CONFLICT(id) DO UPDATE SET data = excluded.data, n = excluded.n, at = excluded.at').bind(id, data.data, n, now, who).run();
  await db.prepare('DELETE FROM saves WHERE at < ?').bind(now - 400 * 864e5).run();
  return reply({ ok: true, at: now });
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
  fetch: (request, env, ctx) => handle(request, env, ctx).catch(() => reply({ error: 'Something went wrong' }, 500)),
  scheduled: (event, env, ctx) => ctx.waitUntil(check(env))
};
