/* Screens, controls and networking. */
const THREE_URL = 'https://cdn.jsdelivr.net/npm/three@0.188.0/build/three.module.min.js';
const PEER_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.5/dist/peerjs.min.js';
// To use your own PeerServer or TURN relay, put PeerJS options here, e.g. { host: 'peer.example.com', secure: true, config: { iceServers: [...] } }
const PEER_OPTIONS = window.PEER_OPTIONS || {};

const $ = s => document.querySelector(s), fmt = n => I18N.numbers.format(Math.round(n)), raw = s => document.createTextNode(s ?? ''); // raw: names and chat, never translated
// Fixed texts are translated here, so the code below can stay in English.
const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (let [k, v] of Object.entries(o)) { if (['title', 'aria-label', 'placeholder'].includes(k)) v = tr(v); k === 'on' ? Object.entries(v).forEach(([n, f]) => e.addEventListener(n, f)) : k === 'class' ? e.className = v : k === 'css' ? Object.entries(v).forEach(([n, x]) => e.style.setProperty(n, x)) : k in e && k !== 'list' ? e[k] = v : e.setAttribute(k, v); } e.append(...kids.filter(x => x != null && x !== false).map(x => typeof x === 'string' ? tr(x) : x)); return e; };
const btn = (label, click, cls = '', o = {}) => el('button', { type: 'button', class: cls, on: { click }, ...o }, ...[].concat(label));
const ICONS = { gear: 'M10.1 5.2L10.5 2.4L13.5 2.4L13.9 5.2L15.5 5.8L17.7 4.1L19.9 6.3L18.2 8.5L18.8 10.1L21.6 10.5L21.6 13.5L18.8 13.9L18.2 15.5L19.9 17.7L17.7 19.9L15.5 18.2L13.9 18.8L13.5 21.6L10.5 21.6L10.1 18.8L8.5 18.2L6.3 19.9L4.1 17.7L5.8 15.5L5.2 13.9L2.4 13.5L2.4 10.5L5.2 10.1L5.8 8.5L4.1 6.3L6.3 4.1L8.5 5.8zM12 8.9a3.1 3.1 0 100 6.2 3.1 3.1 0 000-6.2z', chat: 'M4 5h16v11H9l-5 4z', hands: 'M4 12a8 8 0 108-8 8 8 0 00-6.5 3.4L4 9M4 4v5h5M12 8v4.5l3 1.8', cards: 'M4 7l9-3 4 12-9 3zM17 6l4 1-3 12-4-1', eye: 'M2 12s4-7 10-7 10 7 10 7-4 7-10 7-10-7-10-7zM12 9a3 3 0 100 6 3 3 0 000-6z', out: 'M10 4H5v16h5M14 8l5 4-5 4M19 12H9', pause: 'M8 5v14M16 5v14', play: 'M7 4l12 8-12 8z', mic: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4', phone: 'M7 3h10v18H7zM11 18h2', tv: 'M3 5h18v12H3zM8 21h8', full: 'M4 9V4h5M15 4h5v5M20 15v5h-5M9 20H4v-5', micoff: 'M12 3a3 3 0 00-3 3v6a3 3 0 006 0V6a3 3 0 00-3-3zM6 11a6 6 0 0012 0M12 17v4M4 4l16 16' };
const icon = n => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 24 24'); s.setAttribute('class', 'ico'); s.setAttribute('aria-hidden', 'true'); p.setAttribute('d', ICONS[n]); s.append(p); return s; };
const store = { get(k, d) { try { return JSON.parse(localStorage.getItem('holdem:' + k)) ?? d; } catch { return d; } }, set(k, v) { try { v === null ? localStorage.removeItem('holdem:' + k) : localStorage.setItem('holdem:' + k, JSON.stringify(v)); } catch {} } };
const session = { get() { try { return JSON.parse(sessionStorage.getItem('holdem:active')); } catch { return null; } }, set(v) { try { v ? sessionStorage.setItem('holdem:active', JSON.stringify(v)) : sessionStorage.removeItem('holdem:active'); } catch {} } };
const uid = () => Array.from(crypto.getRandomValues(new Uint8Array(16)), b => b.toString(16).padStart(2, '0')).join('');
const touch = matchMedia('(pointer: coarse)').matches, compactQ = matchMedia('(max-aspect-ratio: 1/1), (max-height: 520px)'), compact = () => compactQ.matches;
setLang(store.get('lang'));
const prefs = { sound: 1, fidget: false, four: false, room: 'mid', knock: false, knockMic: true, knockFit: null, felt: '#1a8f68', place: 'bar', quality: 'mid', ...store.get('prefs', {}) };

const cardEl = (c, cls = '') => { const s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); s.setAttribute('viewBox', '0 0 100 100'); p.setAttribute('d', SUIT_PATH[c & 3]); s.append(p);
  return el('div', { class: 'card ' + cls, role: 'img', 'aria-label': tr('{0} of ' + ['spades', 'hearts', 'diamonds', 'clubs'][c & 3], RANK[c >> 2]), css: { '--k': SUIT_COLORS[prefs.four ? 1 : 0][c & 3] } }, el('b', {}, RANK[c >> 2]), s); };

// ---------- sound
if (typeof prefs.knock === 'string') { prefs.knockMic = prefs.knock !== 'motion'; prefs.knock = prefs.knock !== 'off'; } // older saved settings
prefs.sound = prefs.sound === true ? 1 : +prefs.sound || 0; // older saved settings
const audio = createSound(() => document.hidden ? prefs.sound * .8 : prefs.sound, (k, at) => { if (k !== 'low') knock?.mute(at * 1000 - 10, at * 1000 + 320); }, k => handOn() && !['turn', 'low', 'bank', 'pop'].includes(k)); // the TV plays the sounds of the table
addEventListener('pointerdown', () => audio.wake()); addEventListener('keydown', () => audio.wake());

// ---------- networking: three ways to reach a table, one interface { send, close }
const cleanRoom = s => String(s || '').toUpperCase().replace(/[^A-Z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);
const script = src => new Promise((ok, no) => { const s = el('script', { src }); s.onload = ok; s.onerror = () => no(Error('Could not load the connection library. Check your internet connection.')); document.head.append(s); });
const SERVER = !!window.HOLDEM_SERVER;
// ---------- voice chat
const ICE = PEER_OPTIONS.config?.iceServers || [{ urls: 'stun:stun.l.google.com:19302' }, { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' }]; // the same relay as PeerJS
const voice = createVoice({ send: m => net?.send(m), ice: ICE, sound: audio, failed: seat => toast(tr('No voice connection with {0}.', V?.players.find(p => p.seat === seat)?.name || '')) });
const WHY = { blocked: 'The microphone is blocked, so you can only listen. Allow it in your browser and join again.', missing: 'No microphone found, so you can only listen.', insecure: 'The microphone needs a secure page (https), so you can only listen.', none: 'This browser does not support voice chat.' };
async function pressMic() { if (!voice.on) { const why = await voice.start(); toast(why ? WHY[why] : 'You are in the voice chat. Tap the microphone to mute yourself.'); } else if (!voice.mic) { voice.stop(); } else voice.mute(!voice.muted); micLook(); }
function micLook() { const b = $('#tools [data-i=mic]'); if (!b) return; const live = voice.on && voice.mic && !voice.muted, t = tr(!voice.on ? 'Join the voice chat' : !voice.mic ? 'Leave the voice chat' : voice.muted ? 'Unmute' : 'Mute'); b.replaceChildren(icon(voice.on && !live ? 'micoff' : 'mic')); b.className = voice.on ? live ? 'live' : 'mutedmic' : ''; b.title = t; b.setAttribute('aria-label', t); b.setAttribute('aria-pressed', String(live)); if ($('#settings').open && tab === 'mine') drawSettings(); }
let net = null, V = null, me = null, turnEnd = 0;
const link = { rtt: null, sent: new Map(), n: 0, heard: 0 }; // how long a message takes to the table and back
const pingNow = () => { link.n++; link.sent.set(link.n, performance.now()); if (link.sent.size > 6) link.sent.delete(link.sent.keys().next().value); return { t: 'ping', n: link.n, rtt: link.rtt ?? undefined }; };
function pong(n) { const at = link.sent.get(n); link.heard = Date.now(); if (at === undefined) return; link.sent.delete(n); const ms = performance.now() - at; link.rtt = link.rtt === null ? ms : ms > link.rtt ? link.rtt * .4 + ms * .6 : link.rtt * .7 + ms * .3; } // quick to notice trouble, slower to forget it
const linkBad = () => (net?.kind === 'peer' || net?.kind === 'server') && link.heard > 0 && Date.now() - link.heard > 9000; // this device hears nothing: its own dot can't wait for the table to say so

// The table lives in this browser. `peer` lets friends in; without it this is offline practice.
async function hostTable(room, online, start = null) { // start: a table that comes from another browser
  let peer = null, dead = false, frozen = false, took = null, spareWas = ''; const links = new Map(), saveKey = 'table:' + room;
  if (online) peer = start?.peer || await openPeer(room, 0, !!start);
  const old = online ? store.get(saveKey) : null, saved = start ? start.S : old && Date.now() - old.at < 6 * 3600e3 ? old.S : null;
  const out = (cid, m) => { if (cid === 'me') { const c = structuredClone(m); queueMicrotask(() => !dead && receive(c)); } else { const l = links.get(cid); if (l?.conn.open) post(l.conn, m); } };
  const table = new Holdem.Table(room, out, saved); table.keepHost = true;
  if (start) table.adopt(start); else if (saved && old.now) { const gap = Date.now() - old.now; for (const k of ['wake', 'deadline', 'turnAt', 'levelStart', 'gameStart', 'autoAt']) if (saved[k]) saved[k] += gap; }
  table.onchange = () => { if (!online || dead || frozen) return; store.set(saveKey, { at: Date.now(), now: Date.now(), S: table.S }); // so the host can reload mid-hand
    const S = table.S, k = JSON.stringify([S.hand, table.inHand, S.phase === 'lobby', S.phase === 'gameover', S.cfg, S.nextCfg, S.level, S.last, S.players.map(p => [p.id, p.on, p.gone, p.sit, p.name, p.look, p.buys, p.chips + p.total])]); if (k === spareWas) return; spareWas = k; // every guest keeps a copy without cards, in case this browser disappears
    if (links.size) { const b = { t: 'spare', ...table.backup() }; for (const l of links.values()) if (l.conn.open) post(l.conn, b); } };
  const told = new Set(), news = cid => { if (!start || told.has(cid) || Date.now() - began > 60000) return; told.add(cid); out(cid, { t: 'note', m: `${start.by} now runs the table.${start.cut ? ' The hand was cancelled and all bets were returned.' : ''}` }); }, began = Date.now();
  // Another browser already runs this room (this one was away for too long): join it as a guest.
  const stepDown = () => { if (dead) return; dead = true; worker.terminate(); store.set(saveKey, null); for (const l of links.values()) post(l.conn, { t: 'moved' }); setTimeout(() => peer.destroy(), 300); becomeGuest(room); };
  const drop = cid => { if (links.delete(cid) && !dead) { table.drop(cid); if (took?.cid === cid) took.ok(false); } };
  const wire = p => {
    p.on('connection', conn => { const cid = conn.connectionId + ':' + uid().slice(0, 6); links.set(cid, { conn, seen: Date.now() });
      conn.on('data', m => { const l = links.get(cid); if (!l) return; l.seen = Date.now(); if (frozen) { if (m?.t === 'took' && took?.cid === cid) took.ok(true); return; } if (JSON.stringify(m).length < 20000) { table.handle(cid, m); if (m?.t === 'join') news(cid); } }); conn.on('close', () => drop(cid)); conn.on('error', () => drop(cid)); });
    p.on('error', e => { if (e.type === 'unavailable-id') stepDown(); });
    p.on('disconnected', () => setTimeout(() => { if (!dead && !p.destroyed) try { p.reconnect(); } catch {} }, 2000)); };
  if (peer) wire(peer);
  // A worker keeps time even while this tab is in the background.
  const worker = new Worker(URL.createObjectURL(new Blob(['setInterval(()=>postMessage(0),200)'], { type: 'text/javascript' })));
  worker.onmessage = () => { if (frozen) return; table.tick(); const now = Date.now(); for (const [cid, l] of links) if (now - l.seen > 16000) { l.conn.close(); drop(cid); } };
  // The host leaves and `seat` goes on with the table. If their browser doesn't answer, nothing changes here.
  async function handOver(seat) {
    const q = table.at(seat), cid = [...table.conns].find(([c, id]) => id === q?.id && links.has(c))?.[0]; if (!cid || frozen || dead) return false;
    const keep = structuredClone(table.S), seats = table.S.players.filter(p => !p.bot && p.on && !p.gone && p.id !== table.S.host).map(p => p.seat); frozen = true;
    const ok = await new Promise(done => { took = { cid, ok: done }; setTimeout(done, 7000, false); post(links.get(cid).conn, { t: 'take', S: table.handOver(q), seats, now: Date.now() }); }); took = null;
    if (!ok) { table.S = keep; table.ev = []; frozen = false; table.push(); return false; }
    dead = true; worker.terminate(); store.set(saveKey, null); for (const [c, l] of links) if (c !== cid) post(l.conn, { t: 'moved', name: q.name }); setTimeout(() => peer.destroy(), 300); return true;
  }
  return { kind: online ? 'host' : 'solo', table, handOver, send: m => { if (frozen || dead) return; table.handle('me', m); if (m.t === 'join') news('me'); }, close() { if (dead) return; dead = true; worker.terminate(); if (online) store.set(saveKey, null); for (const l of links.values()) { try { l.conn.send({ t: 'err', fatal: true, m: 'The host closed the room.' }); } catch {} } setTimeout(() => peer?.destroy(), 400); } };
}
// Messages between browsers can't be bigger than 16 KB, so big ones travel in pieces.
function post(conn, m) { try { const s = JSON.stringify(m); if (s.length < 5000 || new TextEncoder().encode(s).length < 15000) return conn.send(m); const id = uid().slice(0, 8), n = Math.ceil(s.length / 4000); for (let i = 0; i < n; i++) conn.send({ t: 'part', id, i, n, d: s.slice(i * 4000, i * 4000 + 4000) }); } catch {} }
function joiner() { let id = '', got = []; return m => { if (m?.t !== 'part') return m; if (m.id !== id) { id = m.id; got = []; } got[m.i] = m.d; if (Object.keys(got).length < m.n) return null; try { return JSON.parse(got.join('')); } catch { return null; } finally { got = []; id = ''; } }; }
const pause = ms => new Promise(r => setTimeout(r, ms));
// This browser continues a table that another one was running.
async function becomeHost(start) {
  const room = me.room, wait = net = { kind: 'peer', send() {}, close() { wait.off = true; } }; status('You now run the table. One moment…'); let h = null;
  for (let i = 0; i < 25 && !h && !wait.off; i++) try { h = await hostTable(room, true, start); } catch { await pause(1000); }
  if (wait.off) return h?.close(); if (!h) { net = null; return leave('The room is gone. The host may have closed it.'); }
  net = h; me.mode = 'create'; link.heard = 0; keepMe(); net.send(hello()); buildTools();
}
async function becomeGuest(room) { // the other way round: the table moved while this browser was away
  const wait = net = { kind: 'peer', send() {}, close() { wait.off = true; } }; status('Connection lost. Reconnecting…'); let g = null;
  for (let i = 0; i < 6 && !g && !wait.off; i++) try { g = await joinPeer(room, hello); } catch { await pause(2000); }
  if (wait.off) return g?.close(); if (!g) { net = null; return leave('The room is gone. The host may have closed it.'); }
  net = g; me.mode = 'join'; keepMe(); buildTools();
}
async function hostOrReturn(room) { // the host reloaded or came back: usually the room is still theirs, but a friend may have taken over
  const mine = !!store.get('table:' + room);
  for (let i = 0; ; i++) try { return await hostTable(room, true); } catch (e) {
    if (!e.taken || !mine || i >= 9) throw e; status('Taking your room back…');
    try { const g = await joinPeer(room, hello, true); store.set('table:' + room, null); me.mode = 'join'; return g; } catch {} await pause(2500); }
}
const peerId = room => 'holdem-night-' + room;
async function openPeer(room, tries = 0, wait = false) { // claims the room ID on the signalling service
  if (!window.Peer) await script(PEER_URL);
  return new Promise((ok, no) => { const p = new Peer(peerId(room), PEER_OPTIONS); let open = false; const t = setTimeout(() => { if (!open) { p.destroy(); no(Error('The connection service did not answer. Try again, or practice against bots for now.')); } }, 15000);
    p.on('open', () => { if (!open) { open = true; clearTimeout(t); ok(p); } });
    p.on('error', e => { if (open) return; clearTimeout(t); p.destroy(); if (e.type === 'unavailable-id') { if (wait && tries < 25) setTimeout(() => openPeer(room, tries + 1, true).then(ok, no), 1000); else no(Object.assign(Error(`Room ${room} is already open. Use “Join room”, or pick another ID.`), { taken: true })); } else no(Error('Could not reach the connection service. Check your internet connection.')); }); });
}
async function joinPeer(room, hello, once = false) {
  if (!window.Peer) await script(PEER_URL);
  let dead = false, conn = null, peer = null, seen = Date.now(), ever = false, fails = 0, spare = null, lost = 0, absent = 0, whole = joiner();
  const quit = () => { dead = true; clearInterval(timer); setTimeout(() => peer?.destroy(), 500); };
  const connect = () => new Promise((ok, no) => { peer?.destroy(); peer = new Peer(PEER_OPTIONS); const mine = peer; const t = setTimeout(() => { mine.destroy(); no(Error('No connection to the host. Their network or yours may block direct connections.')); }, once ? 5000 : 15000);
    mine.on('error', e => { clearTimeout(t); no(Object.assign(Error(e.type === 'peer-unavailable' ? `No open room called ${room}. Check the ID, or create it.` : 'Could not reach the room. Check your internet connection.'), { absent: e.type === 'peer-unavailable' })); });
    mine.on('open', () => { const c = mine.connect(peerId(room), { reliable: true, serialization: 'json' }); c.on('open', () => { clearTimeout(t); conn = c; seen = Date.now(); c.send(hello()); c.send(pingNow()); ok(); }); c.on('data', x => { seen = Date.now(); if (dead || conn !== c) return; const m = whole(x); if (!m) return;
        if (m.t === 'spare') spare = { ...m, shift: Date.now() - m.now };
        else if (m.t === 'moved') { status(m.name ? `${m.name} now runs the table. Reconnecting…` : 'Connection lost. Reconnecting…'); conn = null; lost = Date.now() + 8000; absent = 0; setTimeout(again, 1500); }
        else if (m.t === 'take') { c.send({ t: 'took' }); quit(); becomeHost({ S: m.S, shift: Date.now() - m.now, seats: m.seats, by: me.name }); }
        else receive(m); }); }); });
  try { await connect(); } catch (e) { if (once) { dead = true; peer?.destroy(); } if (once || e.message.startsWith('No open room')) throw e; await connect(); } ever = true; // a first attempt can fail by chance, so try twice
  const again = async () => { if (dead || busy) return; busy = true; if (!status.on) status('Connection lost. Reconnecting…'); lost ||= Date.now();
    try { await connect(); fails = absent = lost = 0; } catch (e) { fails++; absent = e.absent ? absent + 1 : 0; }
    // Nobody runs the room any more. The first player in line claims it after a while (the host may just be reloading), the next ones a bit later.
    const turn = spare ? spare.next.indexOf(Holdem.hide(me?.token || '')) : -1;
    if (!dead && absent >= 2 && turn >= 0 && Date.now() - lost > 9500 + turn * 6000) try { const p = await openPeer(room); if (dead) p.destroy(); else { quit(); const S = spare.S, gone = S.players.find(q => q.id === S.host); S.host = spare.next[turn]; becomeHost({ S, shift: spare.shift, peer: p, by: me.name, cut: spare.cut, seats: S.players.filter(q => spare.next.includes(q.id)).map(q => q.seat) }); } } catch { absent = 0; }
    busy = false; if (fails > 40 && !dead) return leave('The room is gone. The host may have closed it.'); if (fails && !dead) setTimeout(again, 400); }; let busy = false;
  const timer = setInterval(() => { if (busy) return; if (conn?.open) try { conn.send(pingNow()); } catch {} if (!conn?.open || Date.now() - seen > 12000) again(); }, 2500);
  return { kind: 'peer', wake() { if (!conn?.open || Date.now() - seen > 6000) again(); }, send: m => conn?.open && conn.send(m), close: quit };
}
async function joinServer(room, hello, create) { // used when the page is served by server.js
  const cid = uid(); let es, dead = false, queue = Promise.resolve();
  const post = m => queue = queue.then(() => fetch('api/send', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ room, cid, m }) })).catch(() => {});
  const r = await fetch('api/room', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ room, create, token: me.token }) }).then(x => x.json()).catch(() => ({ error: 'The server did not answer.' })); if (r.error) throw Error(r.error);
  es = new EventSource(`api/stream?room=${encodeURIComponent(room)}&cid=${cid}`); es.onopen = () => { post(hello()); post(pingNow()); }; es.onmessage = e => !dead && receive(JSON.parse(e.data)); es.onerror = () => { if (dead) return; status('Connection lost. Reconnecting…'); setTimeout(() => { if (!dead && es.readyState === 2) leave('The room is gone. Create it again to keep playing.'); }, 1500); }; // the delay ignores errors caused by a page reload
  const timer = setInterval(() => post(pingNow()), 3000);
  return { kind: 'server', send: post, close() { dead = true; clearInterval(timer); es.close(); } };
}

const hello = () => ({ t: 'join', name: me.name, token: me.token, look: me.look, pc: !touch, as: me.role === 'play' ? undefined : me.role });
const seatToken = (room, name) => { const k = `token:${room}:${name.toLowerCase()}`; let t = store.get(k); if (!t) store.set(k, t = uid()); return t; };
function sitDown() { if (!net || !me || V?.you >= 0) return; setRole('play'); net.send(hello()); } // from watching to playing
// new: at the door, looking at the welcome view; play; watch; tv: the big screen for everybody in the room
const keepMe = () => { if (me.mode !== 'solo') session.set({ mode: me.mode, room: me.room, name: me.name, role: me.role, vt: me.vt, hand: me.hand }); };
function setRole(role) { me.role = role; me.token = role === 'play' && me.mode !== 'solo' ? seatToken(me.room, me.name) : me.vt; keepMe(); document.body.classList.toggle('tv', role === 'tv'); }
async function enter(mode, room, o = {}) { // mode: create | join | solo; o: what this tab was before a reload
  if (net || me) return; home.busy(true); // me without net: still connecting
  say(''); Object.assign(link, { rtt: null, heard: 0 }); link.sent.clear();
    let look = store.get('look'); if (look === null || look === undefined) store.set('look', look = Math.floor(Math.random() * 9)); me = { name: o.name ?? store.get('name', ''), look, room, mode, vt: o.vt || uid(), hand: !!o.hand }; if (mode === 'solo') me.name ||= tr('You'); setRole(mode === 'solo' ? 'play' : o.role || 'new');
  try {
    status(mode === 'join' ? 'Joining…' : mode === 'create' ? 'Opening the room…' : '');
    net = mode === 'solo' ? await hostTable(room, false) : SERVER ? await joinServer(room, hello, mode === 'create') : mode === 'create' ? await hostOrReturn(room) : await joinPeer(room, hello);
    if (net.table) { net.send(hello()); if (mode === 'solo') { for (let i = 0; i < 4; i++) net.send({ t: 'bot', lang: I18N.lang }); } }
    if (mode !== 'solo') { keepMe(); history.replaceState(null, '', location.pathname + '#' + room); }
    status('');
  } catch (e) { net = null; me = null; session.set(null); document.body.classList.remove('tv'); status(''); say(e.message); }
  home.busy(false);
}
function leave(msg = '') { voice.stop(); knock.stop(); if (net) { net.send({ t: 'leave' }); setTimeout((n => () => n.close())(net), net.kind === 'server' ? 300 : 60); } net = null; V = null; me = null; session.set(null); status(''); document.querySelectorAll('dialog[open]').forEach(d => d.close()); showHome(); say(msg); }
function receive(m) {
  if (!m) return;
  if (m.t === 'err') { if (m.fatal) { net?.close(); net = null; leave(m.m); } else toast(m.m); }
  else if (m.t === 'rtc') voice.hear(m.from, m.id, m.d);
  else if (m.t === 'pong') pong(m.n);
  else if (m.t === 'report') { report = m.r; if ($('#stats').open) drawStats(); }
  else if (m.t === 'note') toast(m.m);
  else if (m.t === 'view') { if (me?.role === 'new') { status(''); door = m.v; return drawWelcome(); } if (m.v.role === 'new') return; /* sent before the choice arrived */ status(''); onView(m.v); }
}
let reloading = false; addEventListener('beforeunload', e => { if (!reloading && net?.kind === 'host' && V?.players.some(p => !p.bot && p.seat !== V.you && p.on)) e.preventDefault(); });

// ---------- start screen
const say = t => { $('#msg').textContent = trMessage(t); };
function translatePage() { for (const e of document.querySelectorAll('[data-t]')) e.textContent = tr(e.dataset.t ||= e.textContent); for (const [s, k, t] of [['#room', 'placeholder', 'e.g. FRIDAY-7'], ['#lang', 'aria-label', 'Language'], ['#welcome .x', 'aria-label', 'Leave'], ['#chat', 'placeholder', 'Say something'], ['#chat', 'aria-label', 'Chat message'], ['#talk', 'aria-label', 'Chat'], ['#stage', 'aria-label', '3D poker room']]) $(s).setAttribute(k, tr(t));
  $('#lang').replaceChildren(...Object.entries(LANGS).map(([k, n]) => el('option', { value: k }, raw(n)))); $('#lang').value = I18N.lang; $('#terms a').href = 'legal.html?lang=' + I18N.lang; $('#quick').replaceChildren(...QUICK.map(t => btn(t, () => net?.send({ t: 'chat', m: t })))); }
function chooseLang(l) { setTimeout(drawVersion); setLang(l); store.set('lang', l); say(''); translatePage(); actSig = ''; drawWelcome(); if (V?.isHost && V.phase === 'lobby') net?.send({ t: 'botlang', lang: l }); if (V) { buildTools(); drawInfo(); drawLobby(); drawTags(); drawMe(); drawLog(); drawBanner(); } }
const QUICK = ['Nice hand', 'Good luck', 'Wow', 'I knew it', 'Hurry up', 'Thank you']; // sent in English, shown in each reader's language
$('#lang').onchange = e => chooseLang(e.target.value);
// ---------- experimental: two knocks on the real table are a check
var knock = createKnock({ sound: audio, shared: () => voice.on && voice.mic ? voice.track() : null, onKnock: n => knockShow(n), onDouble: first => {
  knockShow(2, true); if (document.querySelector('dialog[open]') || !V?.legal || veiled() || first < turnAt + 250) return; // only knocks made on your turn count, and they never fold, call or bet
  if (V.legal.check) { toast('Two knocks: you check.'); setTimeout(() => act('check'), 260); } else toast('You can\'t check now, there is a bet to call.'); } });
let turnAt = 0, knockT, knockMeter = 0; const twoDots = () => [el('i'), el('i')];
const knockPad = el('div', { class: 'pad' }, el('div', { class: 'dots' }, ...twoDots()), el('p', { role: 'status' }), el('div', { class: 'bar' }, el('i'))), knockMark = el('div', { id: 'knocks', hidden: true, 'aria-hidden': 'true' }, ...twoDots()); $('#ui').append(knockMark);
function dots(box, n, done, ring = true) { box.classList.toggle('done', done); [...box.children].forEach((d, k) => d.classList.toggle('on', k < n)); if (n && ring) { box.classList.remove('hit'); void box.offsetWidth; box.classList.add('hit'); } }
const padSay = (t, cls = '') => { const p = knockPad.children[1]; p.textContent = tr(t); p.className = cls; };
function knockShow(n, done = false) { for (const b of [knockMark, knockPad.firstChild]) dots(b, n, done); padSay(done ? 'Two knocks!' : 'One knock…', done ? 'yes' : ''); clearTimeout(knockT); knockT = setTimeout(knockIdle, done ? 1500 : 1100); }
function knockIdle() { if (knock.learning) return; if (knockPad.firstChild.children.length !== 2) knockPad.firstChild.replaceChildren(...twoDots()); for (const b of [knockMark, knockPad.firstChild]) dots(b, 0, false); knockMark.classList.remove('hit'); padSay(knock.problem || (knock.noMic && prefs.knockMic ? 'No access to the microphone, so knocks are only felt.' : 'Put the phone on the table and knock twice.'), knock.problem ? 'bad' : ''); }
function knockTeach() { clearTimeout(knockT); const box = knockPad.firstChild; box.replaceChildren(el('i'), el('i'), el('i'), el('i')); box.className = 'dots'; padSay('Knock four times, slowly, the way you do in a game.');
  knock.teach(4, n => dots(box, n, n === 4), f => { const ok = f.feels || f.hears; if (ok) { prefs.knockFit = f; store.set('prefs', prefs); } padSay(ok ? 'Learnt. Now knock twice to try it.' : 'Too faint to notice. Put the phone closer to your hand and try again.', ok ? 'yes' : 'bad'); knockT = setTimeout(() => { box.replaceChildren(...twoDots()); box.className = 'dots'; }, 900); }); }
function knockSync() { // the sensors only work on your turn, or while you test them in Settings
  const test = $('#settings').open && knockPad.isConnected, turn = !!V?.legal && V.turn === V.you && !veiled(); knock.listen(!document.hidden && (test || turn)); knockMark.hidden = !(knock.active && turn && !test);
  if (knock.running && knock.hears && knock.from !== undefined && knock.from !== (voice.on && voice.mic ? voice.track() : null)) knockStart(); // joining or leaving the voice chat changes the microphone
  if (test && !knockMeter) knockMeter = setInterval(() => { if (!$('#settings').open || !knockPad.isConnected) { clearInterval(knockMeter); knockMeter = 0; return knockSync(); } knockPad.lastChild.firstChild.style.transform = `scaleX(${knock.meter()})`; if (knock.problem && knockPad.children[1].className !== 'bad') knockIdle(); }, 60); }
document.addEventListener('visibilitychange', knockSync); $('#settings').addEventListener('close', knockSync);
const knockStart = () => knock.start({ mic: prefs.knockMic, learnt: prefs.knockFit }).then(() => { knockIdle(); knockSync(); });
addEventListener('click', () => { if (V && prefs.knock && !knock.running && !knock.problem) knockStart(); }); // iPhones need a tap before they share the motion sensor
for (const e of ['pointerdown', 'pointermove', 'pointerup']) addEventListener(e, x => { if (x.pointerType !== 'mouse' || e !== 'pointermove') knock.block(450); }, { passive: true, capture: true });
let toastT; function toast(t) { $('#toast').textContent = trMessage(t); $('#toast').hidden = !t; clearTimeout(toastT); if (t) toastT = setTimeout(() => $('#toast').hidden = true, 4200); }
function status(t) { if (t) { clearTimeout(toastT); $('#toast').textContent = trMessage(t); $('#toast').hidden = false; status.on = true; } else if (status.on) { $('#toast').hidden = true; status.on = false; } }
const home = { busy(b) { for (const id of ['create', 'join', 'practice']) $('#' + id).disabled = b; } };
const randomRoom = () => { const w = ['RIVER', 'ACES', 'FLOP', 'LUCKY', 'BLUFF', 'KINGS', 'TURN', 'SPADE'], a = crypto.getRandomValues(new Uint32Array(2)); return w[a[0] % w.length] + '-' + (1000 + a[1] % 9000); };
$('#room').value = cleanRoom(decodeURIComponent(location.hash.slice(1))); $('#dice').onclick = () => { $('#room').value = randomRoom(); };
const go = mode => { const room = mode === 'solo' ? 'PRACTICE' : cleanRoom($('#room').value); if (room.length < 3) { say('The room ID needs at least three letters or numbers.'); return $('#room').focus(); } $('#room').value = mode === 'solo' ? $('#room').value : room; enter(mode, room); };
$('#create').onclick = () => go('create'); $('#join').onclick = () => go('join'); $('#practice').onclick = () => go('solo'); $('#home').onsubmit = e => { e.preventDefault(); go('join'); };
addEventListener('hashchange', () => { if (!net) $('#room').value = cleanRoom(decodeURIComponent(location.hash.slice(1))); });
// ---------- welcome: what kind of game this is, and how to take part
let door = null; const handOn = () => !!me?.hand && me.role === 'play' && V?.you >= 0;
function drawWelcome() {
  const W = $('#welcome'), v = door; if (me?.role !== 'new' || !v) { W.hidden = true; return; } const c = v.cfg, first = W.hidden, on = !['lobby', 'gameover'].includes(v.phase), min = m => m + ' min'; W.hidden = false; $('#home').hidden = true;
  if (first) { $('#name').value = store.get('name', ''); if (!touch) $('#name').focus(); }
  W.querySelector('h2').replaceChildren(tr('Room {0}', v.room));
  const facts = [['Starting chips', fmt(c.chips)], ['Blinds', on && v.sb ? `${fmt(v.sb)}/${fmt(v.bb)}` : `${fmt(c.sb)}/${fmt(c.sb * 2)}`], ['Blinds go up', c.total ? '~' + min(Math.max(1, Math.round(Holdem.minutesPerLevel(c, v.players.length)))) : c.levelMin ? min(c.levelMin) : tr('Never')], ['Time per turn', c.time ? c.time + ' s' : tr('No timer')], c.total ? ['Game length', hours(c.total)] : ['Betting', tr(MODE[c.betting])], ['Buy in again', tr({ none: 'Not allowed', one: 'Once', unlimited: 'Any time' }[c.rebuys])]];
  $('#facts').replaceChildren(...facts.map(([k, x]) => el('div', {}, el('dt', {}, k), el('dd', {}, raw(x)))));
  $('#there').textContent = (on && v.hand ? tr('Hand {0}', v.hand) + '. ' : '') + (v.players.length ? tr('At the table: {0}', v.players.map(p => p.name).join(', ')) : tr('Nobody is at the table yet.'));
  const known = store.get(`token:${v.room}:${$('#name').value.trim().toLowerCase()}`), full = v.canSit === false && !known, way = (role, i, t, s, cls = '', o = {}) => btn([icon(i), el('b', {}, t), el('small', {}, s)], () => choose(role), cls, { 'data-f': role, ...o }), at = document.activeElement?.dataset?.f;
  const sig = JSON.stringify([full, v.players.length, I18N.lang]); if ($('#ways').dataset.sig === sig) return; $('#ways').dataset.sig = sig;
  $('#ways').replaceChildren(way('play', 'cards', 'Play', full ? v.players.length >= c.maxPlayers ? 'The table is full.' : 'This game is closed to new players.' : 'Sit at the table', 'go', { disabled: full }), way('watch', 'eye', 'Just watch', 'See the game without playing'), way('tv', 'tv', 'TV screen', 'The table here, the cards on your phones')); if (at) $(`#ways [data-f=${at}]`)?.focus();
}
function choose(role) {
  if (!net || me?.role !== 'new') return; const name = $('#name').value.trim().slice(0, 14); if (role !== 'tv' && !name) { toast('Type your name first.'); return $('#name').focus(); }
  if (name) { me.name = name; store.set('name', name); } if (role === 'tv') document.documentElement.requestFullscreen?.().catch(() => {}); setRole(role); $('#welcome').hidden = true; audio.wake(); net.send(hello()); if (me.mode === 'create' && role !== 'tv') openSettings();
}
$('#welcome').onsubmit = e => { e.preventDefault(); const b = $('#ways .go'); if (!b.disabled) choose('play'); }; $('#welcome .x').onclick = () => leave(); $('#name').oninput = () => drawWelcome();
// The phone shows only the cards of its player, because the table is on the TV.
function toggleHand() { me.hand = !me.hand; keepMe(); handLook(); if (!me.hand) scene?.sync(V); actSig = ''; drawMe(); buildTools(); relayout?.(); }
function handLook() { document.body.classList.toggle('hand', handOn()); document.body.style.setProperty('--felt', prefs.felt); }
const peek = on => document.body.classList.toggle('peek', on || !!mePlayer()?.shown);
{ const r = $('#hole .row'); r.addEventListener('pointerdown', e => { if (!handOn()) return; try { r.setPointerCapture(e.pointerId); } catch {} peek(true); store.set('peeked', (store.get('peeked', 0) || 0) + 1); }); for (const k of ['pointerup', 'pointercancel', 'lostpointercapture']) r.addEventListener(k, () => { peek(false); drawMid(); }); r.addEventListener('contextmenu', e => e.preventDefault()); }
function drawMid() { const M = $('#mid'); if (!handOn()) return M.replaceChildren(); const last = V.log.findLast(l => l.k === 'act' || l.k === 'hand'), turn = V.players.find(p => p.seat === V.turn), mine = V.turn === V.you;
  M.replaceChildren(el('b', {}, raw(tr('Pot {0}', fmt(V.potAll)))), el('span', {}, raw(last?.k === 'act' ? logLine(last)[0] : '')), el('span', {}, raw(V.paused ? tr('Game paused') : mine ? tr('Your turn!') : turn ? tr('{0} is thinking', turn.name) : mePlayer().cards && !mePlayer().shown && !(store.get('peeked', 0) > 2) ? tr('Press your cards to look at them') : ''))); }
function qrTile() { const url = location.href.split(/[?#]/)[0] + '?hand#' + V.room, m = qrCode(url), s = document.createElementNS('http://www.w3.org/2000/svg', 'svg'), p = document.createElementNS(s.namespaceURI, 'path'); if (!m) return null; s.setAttribute('viewBox', `-4 -4 ${m.length + 8} ${m.length + 8}`); s.setAttribute('role', 'img'); s.setAttribute('aria-label', url); s.setAttribute('shape-rendering', 'crispEdges'); p.setAttribute('d', m.map((r, y) => r.map((on, x) => on ? `M${x} ${y}h1v1h-1z` : '').join('')).join('')); s.append(p); return el('div', { class: 'qr' }, 'Scan to sit down', s, el('small', {}, raw(location.host + location.pathname.replace(/index\.html$|\/$/, '')))); }
let idleT; for (const k of ['pointermove', 'pointerdown', 'keydown']) addEventListener(k, () => { document.body.classList.remove('idle'); clearTimeout(idleT); idleT = setTimeout(() => document.body.classList.add('idle'), 4000); }, { passive: true });
const DEMO = { room: '', you: -1, hand: 1, street: 3, phase: 'demo', board: [48, 45, 41, 38, 32], pot: 1840, button: 3, sb: 10, turn: 4, results: null, players: ['#ef5b5b', '#3f8efc', '#f6b93b', '#2fbf8f', '#a66cff', '#ff8a3d', '#ec6fb0'].map((color, i) => ({ seat: i, color, look: [3, 4, 5, 6, 7, 1, 2][i], chips: [1460, 820, 2310, 640, 1975, 1180, 930][i], bet: [0, 120, 0, 120, 0, 0, 0][i], n: 2, inHand: true, folded: i === 0 || i === 5, on: true, cards: null })) };
function showHome() { document.body.classList.remove('paused', 'myturn', 'docked', 'tv', 'hand', 'peek'); door = null; $('#welcome').hidden = true; if (document.fullscreenElement) document.exitFullscreen().catch(() => {}); $('#ver').hidden = $('#lang').hidden = false; $('#home').hidden = false; for (const s of ['#top', '#lobby', '#me', '#talk', '#banner', '#watching']) $(s).hidden = true; $('#watching').dataset.sig = ''; $('#tags').replaceChildren(); tags.clear(); potTag = null; if (scene) { scene.orbit = true; scene.sync(DEMO, true); } }

// ---------- install as an app
if (/^https?:$/.test(location.protocol)) navigator.serviceWorker?.register('sw.js').catch(() => {});
let installer = null; addEventListener('beforeinstallprompt', e => { e.preventDefault(); installer = e; $('#install').hidden = false; });
addEventListener('appinstalled', () => { $('#install').hidden = true; });
$('#install').onclick = async () => { const i = installer; installer = null; $('#install').hidden = true; await i?.prompt(); };

// ---------- every update from the table
// Everybody all in: the numbers and the name of your hand wait until the new cards have turned, so nothing is given away.
const TURNED = { 3: 2300, 4: 1950, 5: 2550 }; let seen = 0, odds = null, seenT = 0, heartT = 0; const board = () => V.board.slice(0, seen);
function allIn(v, prev) {
  const on = v.run && !v.results, same = prev && prev.hand === v.hand, show = () => { seen = V.board.length; odds = V.run && !V.results ? V.odds : null; };
  if (on && same && v.board.length > prev.board.length) { clearTimeout(seenT); seenT = setTimeout(() => { seenT = 0; if (!V) return; show(); drawTags(); drawMe(); }, TURNED[v.board.length] || 0); }
  else if (!on || !seenT) { clearTimeout(seenT); seenT = 0; show(); }
  if (on && !prev?.run && same) setTimeout(() => V?.run && caption('All in'), 350);
  const beat = on && !v.paused; if (beat && !heartT) heartT = setInterval(() => { if (!V?.run || V.results || V.paused) { clearInterval(heartT); heartT = 0; } else if (!document.hidden) audio.heart(); }, 1150); }
let said = -1, shuffleT = 0; const counts = new Map(); // numbers that count up or down instead of jumping
function count(node, to, make = fmt) { const c = counts.get(node), from = c ? c.now : to; if (c && c.to === to && c.make === make) return; if (from === to || matchMedia('(prefers-reduced-motion: reduce)').matches) { counts.set(node, { now: to, to, make }); node.textContent = make(to); return; } counts.set(node, { now: from, from, to, make, at: performance.now() }); node.textContent = make(from); }
function tickCounts(now) { for (const [n, c] of counts) { if (!n.isConnected) { if (c.seen) counts.delete(n); continue; } c.seen = true; if (c.at === undefined) continue; const a = Math.min(1, (now - c.at) / 520), v = Math.round(c.from + (c.to - c.from) * (1 - (1 - a) ** 3)); if (v !== c.now) { c.now = v; n.textContent = c.make(v); } if (a >= 1) c.at = undefined; } }
function caption(t) { $('#street')?.remove(); if (!t || !scene) return; const n = el('div', { id: 'street' }, t); $('#ui').append(n); place(n, [-999, 0]); n.dataset.w = 1; setTimeout(() => n.remove(), 1500); }
const tags = new Map(); let potTag = null, scene = null, plan = '', sizeTo = 0, lastTurn = -1, unread = 0, bannerT, lowBeep = 0;
function onView(v) {
  v.watching ||= []; // a host with an older version
  const prev = V, first = !prev; V = v; if (veiled()) $('#street')?.remove(); document.body.classList.toggle('paused', veiled()); turnEnd = v.left ? performance.now() + v.left : 0;
  handLook(); peek(false); const hold = handOn();
  if (first) { $('#welcome').hidden = $('#home').hidden = $('#ver').hidden = $('#lang').hidden = true; $('#top').hidden = false; if (scene) { scene.orbit = false; } buildTools(); relayout?.(); keepAwake(); }
  if (prev && (prev.isHost !== v.isHost || prev.paused !== v.paused || prev.phase !== v.phase || prev.tv !== v.tv)) buildTools();
  if (prev && prev.you < 0 !== v.you < 0) { buildTools(); relayout?.(); }
  allIn(v, prev); if (!hold) scene?.sync(v); voice.sync(v.players, v.you); if (prev && !first) for (const p of v.players) { const was = prev.players.find(q => q.seat === p.seat); if (was && !!was.voice !== !!p.voice && p.seat !== v.you && voice.on) audio.play(p.voice ? 'join' : 'leave', { vary: 0 }); }
  for (const e of v.ev) { if (e.k === 'hand') { audio.deal(v.players.filter(p => p.n).length * 2); plan = ''; } if (e.k === 'board') { if (prev?.players.some(p => p.bet)) audio.gather(); audio.board(e.n === 3 ? 3 : 1, v.run ? (e.n === 3 ? 1.4 : e.n === 4 ? 1.5 : 2.1) : .35); if (plan) plan = plan === 'fold' ? 'fold' : ''; } if (e.k === 'act') { if (!hold) scene?.act(e.seat, e.a); said = e.seat; } if (e.k === 'board') caption(['Flop', 'Turn', 'River'][e.n - 3]); if (e.k === 'act') { const side = e.seat === v.you || hold ? 0 : scene?.side(e.seat) || 0; if (e.a === 'fold' || e.a === 'check') audio[e.a](side); else if (e.a === 'allin') audio.allin(side, e.seat === v.you ? 0 : .35); else audio.bet((v.potAll - (prev?.potAll || 0)) / (prev?.potAll || 1), side); } if (e.k === 'win' && v.results?.[0]) { const s = v.results[0].seat; audio.win(s === v.you || hold ? 0 : scene?.side(s) || 0, v.results.some(r => r.seat === v.you)); clearTimeout(shuffleT); shuffleT = setTimeout(() => V?.phase === 'over' && !V.paused && audio.play('shuffle', { vol: .75 }), Math.max(1800, v.cfg.pause * 1000 - 1900)); } if (e.k === 'chat') { bubble(e.seat, e.m); if (e.seat !== v.you || e.seat < 0) audio.play('pop', { vary: .02 }); } if (e.k === 'bank' && e.seat === v.you) audio.play('bank', { vary: 0 }), toast('Time is up. You are now using your time bank.'); }
  if (v.legal && v.turnId !== lastTurn) { lastTurn = v.turnId; turnAt = performance.now(); sizeTo = v.legal.min; raising = false; if (plan) { const L = v.legal, p = plan; plan = ''; const a = p === 'fold' ? (L.check ? 'check' : 'fold') : (L.check ? 'check' : 'call'); setTimeout(() => act(a), 350); } else { audio.play('turn', { at: .25, vary: 0 }); if (touch && navigator.vibrate?.(70)) knock.block(180); } document.title = tr('Your turn!'); } else if (!v.legal) document.title = "Hold'em Night: " + v.room;
  drawInfo(); drawLobby(); drawTags(); drawMe(prev); record(v, prev); drawLog(); drawBanner(prev); said = -1; if ($('#settings').open && !settingsDirty && settingsSig() !== settingsWas) drawSettings(); if ($('#player').open) drawPlayer(); if ($('#leave').open && !handing) drawLeave(); knockSync();
  if (prev && v.phase !== prev.phase) { if (v.phase === 'gameover') { const o = document.querySelector('dialog[open]'); if (!o || o.id === 'stats') openStats(); } else if (prev.phase === 'gameover') { if ($('#stats').open) $('#stats').close(); } else if ($('#stats').open && v.phase === 'over') askReport(); }
}
const veiled = () => !!V?.paused && !['lobby', 'gameover', 'wait'].includes(V.phase); // a pause hides cards and chips from everyone, so nobody can use it to study the hand
const act = (a, to) => { if (V?.legal) { net.send({ t: 'act', a, to, turnId: V.turnId }); V.legal = null; drawMe(); knockSync(); } };
const mePlayer = () => V?.players.find(p => p.seat === V.you);
const clockText = ms => { const s = Math.ceil(ms / 1000); return Math.floor(s / 60) + ':' + String(s % 60).padStart(2, '0'); };
const MODE = { nl: 'No limit', pl: 'Pot limit', fl: 'Fixed limit' };
let levelEnd = 0, relayout = null;
function drawInfo() { const c = V.cfg, playing = !['lobby', 'gameover'].includes(V.phase); levelEnd = V.levelLeft ? performance.now() + V.levelLeft : 0; $('#info').replaceChildren(...[playing && V.hand ? el('b', {}, el('i', {}, 'Blinds '), `${fmt(V.sb)}/${fmt(V.bb)}`) : el('b', {}, el('i', {}, 'Room '), raw(V.room)), el('span', {}, ...(playing && V.hand ? [tr('Hand {0}', V.hand), net?.kind === 'solo' ? null : el('i', {}, tr(', room {0}', V.room)), V.watching.length ? el('em', { title: V.watching.map(g => g.name).join(', '), 'aria-label': V.watching.length === 1 ? tr('1 person is watching.') : tr('{0} people are watching.', V.watching.length) }, icon('eye'), String(V.watching.length)) : null] : [MODE[c.betting]])), levelEnd ? el('span', { id: 'lvl' }) : null].filter(Boolean)); }
function buildTools() { const t = (n, label, f, key) => btn(icon(n), f, '', { title: key ? tr(label) + '. ' + tr('Key: {0}', tr(key)) : label, 'aria-label': label, 'data-i': n }); if (me?.role === 'tv') return $('#tools').replaceChildren(...[V.isHost && !['lobby', 'gameover'].includes(V.phase) && t(V.paused ? 'play' : 'pause', V.paused ? 'Resume game' : 'Pause game', () => net.send({ t: 'pause' }), 'Space'), document.fullscreenEnabled && t('full', 'Full screen', () => document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen().catch(() => {})), t('gear', 'Settings', openSettings), t('out', 'Leave table', askLeave)].filter(Boolean)); $('#tools').replaceChildren(...[mePlayer() && !handOn() && net?.kind !== 'solo' && t('mic', 'Join the voice chat', pressMic), V.isHost && !['lobby', 'gameover'].includes(V.phase) && t(V.paused ? 'play' : 'pause', V.paused ? 'Resume game' : 'Pause game', () => net.send({ t: 'pause' }), 'Space'), mePlayer() && (V.tv || me.hand) && t('phone', me.hand ? 'Show the table' : 'Show only my cards', toggleHand), !handOn() && t('eye', 'Change camera', () => { scene.view = scene.view === 'seat' ? 'top' : 'seat'; Object.assign(scene.camAng, { yaw: 0, pitch: 0, zoom: 1 }); }), t('cards', 'Hand rankings', openRanks), t('chat', 'Chat', () => openTalk('chat')), t('hands', 'Previous hands', () => openTalk('hands')), t('gear', 'Settings', openSettings), t('out', 'Leave table', askLeave)].filter(Boolean)); micLook(); drawLog(); }
// The host chooses who runs the table from now on.
let heir = -1, handing = false; const heirs = () => net?.kind === 'host' && V ? V.players.filter(p => !p.bot && p.on && p.seat !== V.you) : [];
function drawLeave() { const D = $('#leave'), list = heirs(); if (!list.length) return D.close(); const best = list.reduce((a, b) => (b.net || 0) < (a.net || 0) || ((b.net || 0) === (a.net || 0) && b.pc && !a.pc) ? b : a); if (!list.some(p => p.seat === heir)) heir = best.seat; const at = document.activeElement?.dataset?.f;
  D.setAttribute('aria-label', tr('Leave the table?')); D.replaceChildren(el('div', { class: 'dh' }, el('h2', {}, 'Leave the table?'), closeBtn(D)), el('div', { class: 'db' }, el('p', {}, 'The game runs on this device. Choose who runs it from now on.'),
    el('div', { role: 'radiogroup', 'aria-label': 'New host' }, ...list.map(p => btn([el('span', { class: 'face', css: { '--n': p.look, '--c': p.color } }), el('b', {}, dot(el('span'), p), raw(p.name)), el('i', { class: 'rd' })], () => { heir = p.seat; drawLeave(); }, 'heir', { role: 'radio', 'aria-checked': String(p.seat === heir), 'data-f': 'h' + p.seat, disabled: handing }))),
    btn(handing ? 'Handing over…' : 'Hand over and leave', passOn, 'go', { disabled: handing, 'data-f': 'pass' }), btn('Close the room for everyone', () => leave(), '', { disabled: handing, 'data-f': 'shut' })));
  if (at) D.querySelector(`[data-f="${at}"]`)?.focus(); }
async function passOn() { const name = V.players.find(p => p.seat === heir)?.name, n = net; handing = true; drawLeave(); const ok = await n.handOver(heir); handing = false; if (net !== n) return; if (!ok) { if ($('#leave').open) drawLeave(); return toast(`${name} did not answer. Choose somebody else.`); } net = null; leave(`${name} now runs the table.`); }
let leaveT; function askLeave(e) { if (heirs().length) { heir = -1; drawLeave(); return oneWindow($('#leave')); } const b = e.currentTarget; if (b.dataset.sure) return leave(); b.dataset.sure = 1; b.replaceChildren(tr(net?.kind === 'host' ? 'Close room?' : 'Leave?')); b.classList.add('no'); b.style.background = 'var(--no)'; clearTimeout(leaveT); leaveT = setTimeout(() => V && buildTools(), 3000); }

const inviteUrl = () => location.href.split(/[?#]/)[0] + '#' + V.room;
async function invite() { if (touch && navigator.share) try { return await navigator.share({ title: "Hold'em Night", text: tr('Join my poker table, room {0}', V.room), url: inviteUrl() }); } catch (e) { if (e.name === 'AbortError') return; } copy(inviteUrl()); }
async function copy(t, done = 'Invite link copied') { try { await navigator.clipboard.writeText(t); } catch { const i = el('textarea', { value: t }); document.body.append(i); i.select(); document.execCommand('copy'); i.remove(); } toast(done); }
function inviteRow() { const local = !/^https?:$/.test(location.protocol); return local ? el('p', {}, 'This page is open as a local file. Put it online to get an invite link, or have friends open the same file and type the room ID.') : btn(touch && navigator.share ? 'Share invite link' : 'Copy invite link', invite, 'sun'); }
function drawLobby() {
  const L = $('#lobby'), v = V; L.hidden = !['lobby', 'gameover', 'wait'].includes(v.phase); if (L.hidden) return;
  const over = v.phase === 'gameover', champ = v.players.find(p => p.seat === v.champion), n = v.players.length, solo = net?.kind === 'solo', c = v.cfg;
  const keep = document.activeElement?.dataset?.k, tv = me?.role === 'tv', first = v.players.find(p => !p.bot && p.on);
  const items = [!tv &&el('h2', {}, over ? (champ ? raw(tr('{0} wins the game', champ.name)) : 'Game over') : v.phase === 'wait' ? 'Waiting for players' : solo ? 'Practice table' : raw(tr('Room {0}', v.room))),
    v.phase === 'wait' ? el('p', {}, 'The next hand starts when two players with chips are ready.') : el('p', {}, tr('{0} chips each, blinds {1}/{2}, {3}, {4}.', fmt(c.chips), fmt(c.sb), fmt(c.sb * 2), tr(MODE[c.betting]).toLowerCase(), c.time ? tr('{0} seconds per turn', c.time) : tr('no turn timer')) + (c.total ? ' ' + tr('It should last about {0}.', hours(c.total)) : '')),
    !solo && !over && !tv && inviteRow(),
    touch && net?.kind === 'host' && !over && !tv && el('p', {}, 'The game runs on your phone, so keep this page open while you play. A computer is the better host if you have one.'),
    el('ul', { id: 'who' }, ...v.players.map(p => el('li', { css: { '--c': p.color } }, el('i'), el('span', {}, dot(el('span'), p), raw(p.name)), el('small', {}, [p.host && 'host', p.seat === v.you && 'you', p.bot && 'bot', !p.on && 'offline'].filter(Boolean).map(x => tr(x)).join(', ')), v.isHost && p.seat !== v.you ? btn('Remove', () => net.send({ t: 'kick', seat: p.seat })) : null)),
      ...v.watching.map(g => el('li', { class: 'guest' }, icon('eye'), el('span', {}, raw(g.name)), el('small', {}, 'watching'), v.isHost ? btn('Remove', () => net.send({ t: 'kick', guest: g.n })) : null))),
    v.isHost && v.phase !== 'wait' ? el('div', { class: 'two' }, btn('Add bot', () => net.send({ t: 'bot', lang: I18N.lang }), '', { 'data-k': 'bot', disabled: n >= c.maxPlayers }), btn('Settings', openSettings)) : null,
    v.phase === 'wait' && v.hand ? el('div', { class: 'two' }, btn('Game statistics', openStats, '', { 'data-k': 'sum' }), v.isHost ? btn('End the game', () => net.send({ t: 'finish' }), 'sun', { 'data-k': 'end' }) : null) : null,
    over ? btn('See the summary', openStats, 'sun', { 'data-k': 'sum' }) : null,
    v.phase === 'wait' ? null : v.isHost ? btn(over ? 'Play again' : 'Start game', () => net.send({ t: 'start' }), 'go', { disabled: n < 2, 'data-k': 'start' }) : v.you < 0 && v.canSit && !tv ? btn('Take a seat', sitDown, 'sun', { 'data-k': 'sit' }) : el('p', {}, 'The host starts the game.'), tv && v.tvHost && first && v.phase !== 'wait' && el('p', {}, raw(tr('{0} can also start it on the phone.', first.name)))].filter(Boolean);
  if (tv) { const title = el('h2', {}, over ? (champ ? raw(tr('{0} wins the game', champ.name)) : 'Game over') : raw(tr('Room {0}', v.room))), q = L.querySelector('.qr'); L.replaceChildren(...[!over && (q?.dataset.l === I18N.lang ? q : Object.assign(qrTile() || el('div'), {})), el('div', { class: 'side' }, title, ...items)].filter(Boolean)); const n = L.querySelector('.qr'); if (n) n.dataset.l = I18N.lang; }
  else L.replaceChildren(...items);
  if (keep) L.querySelector(`[data-k=${keep}]`)?.focus();
}
const kind = a => a === 'All in' ? 'allin' : a === 'Fold' || a === 'Muck' ? 'fold' : /^(Bet|Raise)/.test(a) ? 'sun' : '';
const trAct = a => { const m = /^(Call|Bet|Raise to) (\d+)$/.exec(a); return m ? tr(m[1] + ' {0}', fmt(+m[2])) : a ? tr(I18N.lang !== 'en' && (a === 'Fold' || a === 'Check') ? a + 's' : a) : ''; }; // "folds", said about a player
// D, SB and BB marks that stay for the whole hand
const places = seat => V.hand && !['lobby', 'gameover', 'wait'].includes(V.phase) ? [seat === V.button && 'D', seat === V.sbSeat && 'SB', seat === V.bbSeat && 'BB'].filter(Boolean) : [];
const badges = (seat, long) => places(seat).map(k => { const name = { D: 'Dealer', SB: 'Small blind', BB: 'Big blind' }[k]; return el('span', { class: 'pos ' + k.toLowerCase(), title: name }, long ? name : k); });
function label(p) { const won = V.results && p.won; if (won) return [tr('Wins {0}', fmt(p.won)), 'won']; if (odds && p.seat in odds) return [odds[p.seat] + '%', odds[p.seat] === Math.max(...Object.values(odds)) ? 'won pct' : 'pct']; if (!p.on) return [tr('Offline'), 'fold']; if (p.sit && (!p.inHand || p.folded)) return [tr('Sitting out'), 'fold']; if (p.chips === 0 && !p.inHand && V.phase !== 'lobby') return [tr('Out of chips'), 'fold']; return [trAct(p.act), kind(p.act)]; }
const NET = [['good', 'Good connection'], ['slow', 'Slow connection'], ['bad', 'Bad connection']], netOf = p => p.bot || !V || net?.kind === 'solo' ? null : !p.on || (p.seat === V.you && linkBad()) ? 2 : p.net ?? null;
function dot(e, p) { const n = netOf(p), k = n === null ? '' : NET[n][0]; if (e.dataset.k === k + I18N.lang) return e; e.dataset.k = k + I18N.lang; e.className = 'net ' + k; e.hidden = !k; if (k) { e.title = tr(!p.on ? 'Offline' : NET[n][1]); e.setAttribute('role', 'img'); e.setAttribute('aria-label', e.title); } return e; }
setInterval(() => { const p = V && mePlayer(); if (p) for (const e of document.querySelectorAll('#mine .net, #player .net.mine')) dot(e, p); }, 1000);
const glow = (seat, c) => { const rs = V.results?.filter(r => r.seat === seat && r.cards?.includes(c)) || []; return rs.some(r => r.kick === c) ? 'kick' : rs.length ? 'hot' : ''; }, kickText = c => tr('Kicker {0}', RANK[c >> 2]); // gold: part of the winning hand; blue: the card that broke the tie
function drawTags() {
  const box = $('#tags'); for (const [k, t] of tags) if (!V.players.some(p => p.seat === k)) { t.root.remove(); t.bet.remove(); tags.delete(k); }
  for (const p of V.players) { let t = tags.get(p.seat); if (!t) { const nm = el('span'), pos = el('span', { class: 'poss' }), mic = el('span', { class: 'mic' }), nt = el('span'), ch = el('div', { class: 'ch' }), i = el('i'), time = el('div', { class: 'time' }, i), d = el('div', { class: 'do' }), hand = el('div', { class: 'mini' }); t = { hand, mic, nt, nm, pos, ch, i, time, d, plate: el('div', { class: 'plate', role: 'button', tabindex: 0, on: { click: () => openPlayer(p.seat), keydown: e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); e.stopPropagation(); openPlayer(p.seat); } } } }, el('div', { class: 'nm' }, nt, mic, nm), pos, ch, time, d), bet: el('div', { class: 'bet' }) }; t.root = el('div', { class: 'tag' }, t.plate, hand); box.append(t.bet, t.root); tags.set(p.seat, t); }
    const hs = JSON.stringify([p.cards, V.results?.map(r => r.cards), prefs.four]); if (t.hs !== hs) { t.hs = hs; const wins = V.results?.some(r => r.seat === p.seat && r.cards); t.hand.replaceChildren(...(p.seat !== V.you && p.cards || []).map(c => cardEl(c, wins ? glow(p.seat, c) : ''))); } t.nm.textContent = p.name; dot(t.nt, p); const about = tr('Statistics of {0}', p.name); if (t.plate.getAttribute('aria-label') !== about) t.plate.setAttribute('aria-label', about); const ps = places(p.seat).join() + I18N.lang; if (t.ps !== ps) { t.ps = ps; t.pos.replaceChildren(...badges(p.seat)); } const ms = p.voice ? p.voice.muted ? 'micoff' : 'mic' : ''; if (t.ms !== ms) { t.ms = ms; t.mic.replaceChildren(...(ms ? [icon(ms)] : [])); } if (p.chips === 0 && p.inHand && !V.results) { counts.delete(t.ch); t.ch.textContent = tr('All in'); } else count(t.ch, p.chips); t.root.style.setProperty('--c', p.color); const [a, k] = label(p); if (said === p.seat && p.seat !== V.you) { t.d.classList.remove('new'); void t.d.offsetWidth; } t.d.textContent = a; t.d.hidden = !a || p.seat === V.you; t.d.className = 'do ' + k + (said === p.seat || k === 'won' || (k.endsWith('pct') && t.was !== a) ? ' new' : ''); t.was = a;
    t.root.className = 'tag' + (V.turn === p.seat ? ' turn' : '') + (p.folded || !p.on || (V.hand && !p.inHand) ? ' off' : ''); t.root.hidden = p.seat === V.you; t.time.hidden = !(V.turn === p.seat && turnEnd); t.bet.hidden = !p.bet; t.bet.textContent = fmt(p.bet); }
  if (!potTag) box.append(potTag = el('div', { class: 'pot' })); potTag.hidden = !veiled() && (!V.potAll || ['lobby', 'over', 'gameover', 'wait'].includes(V.phase)); const side = V.pots.length > 1 ? V.pots.map((x, i) => tr(i ? 'Side {0}' : 'Main {0}', fmt(x))).join(', ') : V.pot && V.pot !== V.potAll && !compact() ? tr('{0} in the middle', fmt(V.pot)) : ''; const pn = potTag.num ||= el('span'); const was = counts.get(pn)?.to || 0; count(pn, V.potAll, x => tr('Pot {0}', fmt(x))); if (V.potAll > was) { potTag.classList.remove('up'); void potTag.offsetWidth; potTag.classList.add('up'); } potTag.replaceChildren(...(veiled() ? [el('span', {}, 'Game paused')] : [pn, side ? el('small', {}, raw(side)) : '']));
}
function bubble(seat, m) { const t = tags.get(seat); if (!t || seat === V.you) return; t.root.querySelector('.say')?.remove(); const b = el('div', { class: 'say' }, raw(QUICK.includes(m) ? tr(m) : m)); t.root.append(b); setTimeout(() => b.remove(), 5000); }
function drawMe() {
  document.body.classList.toggle('myturn', !!V?.legal && !veiled());
  const W = $('#watching'), sees = V.you < 0 && me?.role !== 'tv' && !['lobby', 'gameover', 'wait'].includes(V.phase), ws = sees + ' ' + V.canSit + I18N.lang; if (W.dataset.sig !== ws) { W.dataset.sig = ws; W.hidden = !sees; W.replaceChildren(icon('eye'), el('span', {}, 'You are watching'), ...(V.canSit ? [btn('Take a seat', sitDown, 'sun')] : [])); }
  const p = mePlayer(), root = $('#me'); root.hidden = !p || V.phase === 'lobby' || V.phase === 'gameover';
  const win = V.results?.find(r => r.seat === V.you && r.cards)?.cards || V.results?.find(r => r.cards)?.cards; document.body.classList.toggle('docked', !root.hidden);
  const said_ = board().map(c => cardEl(c).getAttribute('aria-label')).join(', '), bt = $('#boardtext'); if (bt.textContent !== said_) bt.textContent = said_; bt.dataset.n = seen; // for screen readers
  drawMid(); if (root.hidden) return;
  const [a, k] = label(p); $('#mine').className = (V.turn === p.seat ? 'turn' : '') + (p.folded || (V.hand && !p.inHand) ? ' off' : ''); $('#mine').style.setProperty('--c', p.color);
  $('#mine').replaceChildren(el('div', { class: 'nm' }, dot(el('span'), p), raw(p.name)), el('span', { class: 'poss' }, ...badges(p.seat)), el('div', { class: 'ch' }, p.chips === 0 && p.inHand && !V.results ? 'All in' : fmt(p.chips)), a ? el('div', { class: 'do ' + k + (said === p.seat ? ' new' : '') }, raw(a)) : '', V.turn === p.seat && turnEnd ? el('div', { class: 'time', id: 'mytime' }, el('i')) : '');
  const h = $('#hole'), sig = JSON.stringify([p.cards, win, prefs.four, I18N.lang]); if (h.dataset.sig !== sig) { h.dataset.sig = sig; h.querySelector('.row').replaceChildren(...(p.cards || []).map(c => cardEl(c, (p.shown ? glow(p.seat, c) : '') + (h.dataset.hand !== String(V.hand) ? ' deal' : '')))); }
  h.dataset.hand = p.cards ? V.hand : ''; h.className = p.folded ? 'out' : ''; $('#rank').textContent = p.cards && !p.folded ? trHand(Holdem.best([...p.cards, ...board()]).name) : '';
  drawActs(p);
}
let actSig = '', raising = false, actAt = 0;
function drawActs(p) {
  const A = $('#acts'), L = V.legal, big = (t, s, f, c, key) => btn([t, s ? el('small', {}, s) : ''], f, c, { title: key ? tr('Key: {0}', key) : '' });
  const sig = JSON.stringify([L, V.turnId, V.phase, V.canRebuy, p.sit, p.folded, p.inHand, p.shown, plan, V.paused, V.turn === V.you, raising, compact()]); if (sig === actSig) return; actSig = sig;
  if (V.paused) return A.replaceChildren(el('div', { class: 'wait' }, btn('Game paused', () => {}, '', { disabled: true })));
  if (L) {
    if (actAt !== V.turnId) { actAt = V.turnId; A.dataset.t = performance.now(); } const ok = f => () => { if (performance.now() - A.dataset.t > 400) f(); }; // ignore a tap that was meant for the buttons shown just before
    const row = [btn('Fold', ok(() => act('fold')), L.check ? '' : 'no', { title: tr('Key: {0}', 'F') })];
    row.push(L.check ? big('Check', '', ok(() => act('check')), 'go', 'C') : big(L.toCall >= p.chips ? 'Call all in' : 'Call', fmt(L.toCall), ok(() => act('call')), 'go', 'C'));
    const kids = []; if (L.raise) { const word = L.bet ? 'Bet' : 'Raise to', lab = el('small'), rb = btn([word, lab], ok(() => act('raise', sizeTo)), 'sun', { title: tr('Key: {0}', 'R') }), stack = p.bet + p.chips;
      const num = el('input', { type: 'number', min: L.min, max: L.max, id: 'amt', 'aria-label': 'Amount', inputMode: 'numeric' }), rng = el('input', { type: 'range', min: L.min, max: L.max, step: 1, 'aria-label': 'Amount' });
      const set = (x, from) => { x = Math.round(x); if (from !== 'num') { x = Math.max(L.min, Math.min(L.max, x)); if (x !== L.min && x !== L.max) x = Math.max(L.min, Math.min(L.max, Math.round(x / V.sb) * V.sb)); } sizeTo = Math.max(L.min, Math.min(L.max, x || L.min)); if (from !== 'num') num.value = sizeTo; rng.value = sizeTo; lab.textContent = sizeTo === stack ? tr('All in {0}', fmt(sizeTo)) : fmt(sizeTo); };
      num.oninput = () => set(+num.value, 'num'); num.onblur = () => set(sizeTo); num.onkeydown = e => { if (e.key === 'Enter') act('raise', sizeTo); }; rng.oninput = () => set(+rng.value);
      const small = compact() && L.max > L.min; if (small && !raising) { row.push(btn(L.bet ? 'Bet' : 'Raise', ok(() => { raising = true; drawMe(); }), 'sun raise-open')); } else {
      if (L.max > L.min) { const potTo = f => V.bet + f * (V.potAll + L.toCall); kids.push(el('div', { id: 'sizer' }, el('div', { class: 'q' }, btn('Min', () => set(L.min)), btn('½ pot', () => set(potTo(.5))), btn('¾ pot', () => set(potTo(.75))), btn('Pot', () => set(potTo(1))), btn(L.max === stack ? 'All in' : 'Max', () => set(L.max))), el('div', { class: 'l' }, btn('−', () => set(sizeTo - V.bb), '', { 'aria-label': 'Less' }), rng, btn('+', () => set(sizeTo + V.bb), '', { 'aria-label': 'More' }), num))); }
      set(sizeTo || L.min); if (small) row.splice(0, 9, btn('Back', () => { raising = false; drawMe(); })); row.push(rb); } }
    kids.push(el('div', { class: 'btns' }, ...row)); return A.replaceChildren(...kids);
  }
  raising = false; const w = [], pre = (id, t) => btn(t, () => { plan = plan === id ? '' : id; drawMe(); }, '', { 'aria-pressed': String(plan === id) });
  if (V.canRebuy) w.push(btn(raw(tr('Buy in again for {0}', fmt(V.cfg.chips))), () => net.send({ t: 'rebuy' }), 'go'));
  if (V.phase === 'over' && p.inHand && !p.shown && p.cards) w.push(btn('Show my cards', () => net.send({ t: 'show' })));
  if (p.sit) w.push(btn("I'm back", () => net.send({ t: 'sit', v: false }), 'sun')); else if (p.chips > 0 && (V.phase === 'over' || p.folded || !p.inHand)) w.push(btn('Sit out next hand', () => net.send({ t: 'sit', v: true })));
  if (['bet', 'deal', 'gather'].includes(V.phase) && V.turn !== V.you && p.inHand && !p.folded && p.chips > 0) w.push(pre('fold', 'Check or fold'), pre('call', 'Call any'));
  A.replaceChildren(el('div', { class: 'wait' }, ...w));
}
addEventListener('keydown', e => { if (e.key.toLowerCase() === 'm' && voice.on && voice.mic && !e.ctrlKey && !e.metaKey && !e.altKey && !e.repeat && !/INPUT|TEXTAREA|SELECT/.test(e.target.tagName)) { voice.mute(!voice.muted); micLook(); } });
let tabbing = false; addEventListener('keydown', e => { if (e.key === 'Tab') tabbing = true; }, true); addEventListener('pointerdown', () => { tabbing = false; }, true);
// The space bar pauses and resumes, for the host. A button reached with the Tab key still gets its own space bar; one that was only clicked doesn't.
addEventListener('keydown', e => { if (e.key !== ' ' || !V?.isHost || ['lobby', 'gameover'].includes(V.phase) || e.ctrlKey || e.metaKey || e.altKey || /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName) || document.querySelector('dialog[open]')) return;
  const on = document.activeElement; if (on && on !== document.body && on.id !== 'stage') { if (tabbing) return; on.blur(); } e.preventDefault(); e.stopPropagation(); if (!e.repeat) net.send({ t: 'pause' }); }, true);
addEventListener('keydown', e => { if (!V?.legal || e.ctrlKey || e.metaKey || e.altKey || /INPUT|TEXTAREA/.test(e.target.tagName) || document.querySelector('dialog[open]')) return; const k = e.key.toLowerCase(), L = V.legal; if (k === 'f') act('fold'); if (k === 'c') act(L.check ? 'check' : 'call'); if (k === 'r' && L.raise) { const i = $('#amt'); i && sizeTo === L.min && document.activeElement !== i ? (e.preventDefault(), i.focus(), i.select()) : act('raise', sizeTo); } });
function logLine(l) {
  if (l.k === 'chat') return [el('b', {}, raw(l.name + ': ')), QUICK.includes(l.m) ? tr(l.m) : l.m];
  if (l.k === 'hand' || (l.seat < 0 && !l.name)) return [trMessage(l.m)];
  if (l.k === 'act') return [l.name + ': ' + trAct(l.m).toLowerCase()];
  const w = /^wins (\d+)(?: with (.+))?$/.exec(l.m); if (!w) return [l.name + ' ' + tr(l.m)];
  const mine = l.seat === V.you; if (!w[2]) return [mine ? tr('You win {0}', fmt(+w[1])) : l.name + ' ' + tr('Wins {0}', fmt(+w[1])).toLowerCase()];
  const hand = trHand(w[2][0].toUpperCase() + w[2].slice(1)); if (mine) return [tr('You win {0}', fmt(+w[1])) + ': ' + (I18N.lang === 'en' ? w[2] : hand[0].toLowerCase() + hand.slice(1))]; return [l.name + ' ' + tr('wins {0} with {1}', fmt(+w[1]), I18N.lang === 'en' ? w[2] : hand[0].toLowerCase() + hand.slice(1))];
}
// Chat and previous hands. The table only sends its latest lines, so each screen keeps its own record.
let chats = [], hands = [], lastLine = 0, startChips = 0, talkTab = 'chat', openHand = null; const keepKey = () => 'holdem:hands:' + V.room;
function record(v, prev) {
  if (!prev) { chats = []; hands = []; lastLine = 0; try { const k = JSON.parse(sessionStorage.getItem(keepKey())); if (k && net?.kind !== 'solo') ({ chats, hands, lastLine } = k); } catch {} }
  const newest = v.log.at(-1)?.n || 0, my = v.players.find(p => p.seat === v.you); if (newest < lastLine) { chats = []; hands = []; lastLine = 0; } // a new table with the same room ID
  if (v.ev.some(e => e.k === 'hand')) startChips = prev?.players.find(p => p.seat === v.you)?.chips ?? my?.chips ?? 0; let fresh = false;
  for (const l of v.log) { if (l.n <= lastLine) continue; fresh = true; if (l.k === 'chat' || l.k === 'info') { chats.push(l); if (l.k === 'chat' && (l.seat !== v.you || (l.seat < 0 && l.name !== me?.name)) && prev && ($('#talk').hidden || talkTab !== 'chat')) unread++; } else if (l.k === 'hand') { if (hands[0]?.hand === v.hand && !hands[0].won) hands.shift(); /* that hand was cancelled when the host disappeared */ hands.unshift({ hand: v.hand, lines: [], start: startChips, blinds: l.blinds }); } else hands[0]?.lines.push(l); }
  lastLine = Math.max(lastLine, newest); chats = chats.slice(-80); hands = hands.slice(0, 40); const h = hands[0];
  if (h && h.hand === v.hand && v.hand) { h.board = v.board; if (my?.cards) h.cards = my.cards; if (v.results && !h.won) { const by = [...new Set(v.results.map(r => r.seat))]; h.won = by.map(s => { const p = v.players.find(q => q.seat === s); return { seat: s, name: p?.name, c: p?.color, amt: p?.won, hand: v.results.find(r => r.seat === s).hand, kick: v.results.find(r => r.seat === s && r.kick !== undefined)?.kick }; }); h.net = my?.inHand ? my.chips - h.start : null; fresh = true; } if (v.results) h.shown = v.players.filter(p => p.seat !== v.you && p.shown && p.cards).map(p => ({ name: p.name, c: p.color, cards: p.cards })); if (v.results && my?.inHand) { h.c = my.color; h.stayed = !my.folded; } }
  if (fresh || v.results) try { sessionStorage.setItem(keepKey(), JSON.stringify({ chats, hands, lastLine })); } catch {}
}
// One hand: the result first; opened, it reads from top to bottom like it was played, street by street.
const STREETS = ['Pre-flop', 'Flop', 'Turn', 'River'], who = (name, c, cls = '') => el('span', { class: 'pl ' + cls, css: { '--c': c || 'var(--dim)' } }, el('i'), raw(name));
function handRow(h, i) {
  const net = h.won && h.net != null ? h.net : null, mini = (cs, kick) => el('span', { class: 'cs' }, ...(cs || []).map(c => cardEl(c, c === kick ? 'kick' : ''))), small = t => trHand(t), me_ = s => s === V.you, open = openHand === null ? i === 0 : openHand === h.hand;
  const won = h.won ? h.won.map(w => el('span', { class: 'res' }, who(me_(w.seat) ? tr('You win {0}', fmt(w.amt)) : tr('{0} wins {1}', w.name, fmt(w.amt)), w.c), w.hand ? el('small', {}, raw(small(w.hand))) : null, w.kick === undefined ? null : el('span', { class: 'kk' }, raw(kickText(w.kick))))) : [el('span', { class: 'res' }, el('small', {}, 'Playing now'))];
  const d = el('details', { open }, el('summary', {}, el('b', {}, raw(tr('Hand {0}', h.hand))), mini(h.cards), net === null ? el('b') : el('b', { class: net > 0 ? 'up' : net < 0 ? 'down' : '' }, raw(signed(net))), ...won));
  const acts = h.lines.filter(l => l.k === 'act'), last = Math.max(h.board?.length >= 3 ? h.board.length - 2 : 0, ...acts.map(l => l.s || 0)); let pot = 0;
  for (let s = 0; s <= last; s++) {
    const rows = []; if (s === 0) for (const [k, b] of (h.blinds || []).entries()) rows.push(el('div', { class: 'row' }, who(me_(b[3]) ? tr('You') : b[0], b[1]), el('span', { class: 'do' }, raw(tr(k === h.blinds.length - 1 ? 'Big blind' : 'Small blind') + ' ' + fmt(b[2])))));
    const list = acts.filter(l => (l.s || 0) === s); for (let k = 0; k < list.length; k++) { const l = list[k], names = [l]; if (l.m === 'Fold') while (list[k + 1]?.m === 'Fold') names.push(list[++k]);
      rows.push(el('div', { class: 'row' + (l.m === 'Fold' ? ' quiet' : '') }, el('span', { class: 'names' }, ...names.map(x => who(me_(x.seat) ? tr('You') : x.name, x.c))), el('span', { class: 'do ' + kind(l.m) }, raw(trAct(l.m) + (l.m === 'All in' && l.to ? ' ' + fmt(l.to) : ''))))); }
    const cards = s ? h.board?.slice(s === 1 ? 0 : s + 1, s + 2) : null; d.append(el('div', { class: 'st' }, el('b', {}, STREETS[s]), mini(cards), pot ? el('small', {}, raw(tr('Pot {0}', fmt(pot)))) : null), ...(rows.length ? rows : [el('div', { class: 'row quiet' }, 'No more betting')])); pot = list.at(-1)?.pot || pot;
  }
  const end = [h.stayed && h.shown?.length && h.cards && { name: tr('You'), c: h.c, cards: h.cards, me: 1 }, ...(h.shown || [])].filter(Boolean);
  if (end.length) d.append(el('div', { class: 'st' }, el('b', {}, 'Showdown')), ...end.map(x => { const w = h.won?.find(y => x.me ? me_(y.seat) : y.name === x.name); return el('div', { class: 'row show' + (w ? ' win' : '') }, el('span', {}, who(x.name, x.c), h.board?.length === 5 ? el('small', {}, raw(small(Holdem.best([...x.cards, ...h.board]).name))) : null), mini(x.cards, w?.kick)); }));
  d.querySelector('summary').onclick = () => { openHand = d.open ? -1 : h.hand; }; return d; }
function openTalk(t) { const T = $('#talk'); if (!T.hidden && talkTab === t) T.hidden = true; else { T.hidden = false; talkTab = t; openHand = null; } drawLog(); if (!T.hidden && t === 'chat' && !touch) $('#chat').focus(); }
let talkSig = '';
function drawLog() {
  const T = $('#talk'), g = $('#log'); if (!T.hidden && talkTab === 'chat') unread = 0;
  for (const c of document.querySelectorAll('[data-i=chat]')) c.dataset.new = unread ? Math.min(unread, 9) : '';
  if (T.hidden) { talkSig = ''; return; } const seen = veiled() && V.phase !== 'over' ? hands.filter(h => h.hand !== V.hand) : hands, sig = JSON.stringify([talkTab, V.paused, lastLine, I18N.lang, prefs.four, hands[0]?.board, hands[0]?.won, hands[0]?.shown]); if (sig === talkSig) return; const moved = talkSig.slice(0, 7) !== sig.slice(0, 7), top = g.scrollTop; talkSig = sig;
  for (const b of $('#talktabs').querySelectorAll('[role=tab]')) b.setAttribute('aria-selected', String(b.dataset.tab === talkTab)); $('#quick').hidden = $('#talk form').hidden = talkTab !== 'chat'; T.classList.toggle('long', talkTab === 'hands');
  if (talkTab === 'chat') { g.replaceChildren(...(chats.length ? chats.map(l => el('div', { class: l.k }, ...logLine(l).map(x => typeof x === 'string' ? raw(x) : x))) : [el('div', { class: 'info' }, 'No messages yet.')])); g.scrollTop = 1e6; }
  else { g.replaceChildren(...(seen.length ? seen.map(handRow) : [el('div', { class: 'info' }, 'The hands you play will appear here.')])); g.scrollTop = moved ? 0 : top; }
}
$('#talktabs').append(...[['chat', 'Chat'], ['hands', 'Previous hands']].map(([k, t]) => el('button', { type: 'button', role: 'tab', 'data-tab': k, 'data-t': t, on: { click: () => { if (talkTab !== k) openTalk(k); } } }, t)), btn('✕', () => { $('#talk').hidden = true; drawLog(); }, 'x', { 'aria-label': 'Close' }));
$('#dock').append(...[['chat', 'Chat'], ['hands', 'Previous hands']].map(([k, t]) => el('button', { type: 'button', 'data-i': k, on: { click: () => openTalk(k) } }, icon(k), el('span', { class: 'sr', 'data-t': k === 'hands' ? 'Hands' : t }, k === 'hands' ? 'Hands' : t))));
$('#talk form').onsubmit = e => { e.preventDefault(); const i = $('#chat'); if (i.value.trim()) net?.send({ t: 'chat', m: i.value }); i.value = ''; };
translatePage(); $('#rank').onclick = openRanks;
const kickOf = rs => { const k = rs.find(r => r.kick !== undefined)?.kick; return k === undefined ? '' : el('span', { class: 'kk' }, raw(kickText(k))); };
function drawBanner(prev) { const b = $('#banner'); if (!V.results || V.phase !== 'over') { b.hidden = true; clearTimeout(bannerT); return; } if (prev?.results && prev.hand === V.hand) return;
  const by = [...new Set(V.results.map(r => r.seat))], name = s => s === V.you ? tr('You') : V.players.find(p => p.seat === s)?.name || tr('Player'), one = by.length === 1, p = V.players.find(q => q.seat === by[0]);
  b.replaceChildren(el('b', {}, one ? raw(by[0] === V.you ? tr('You win {0}', fmt(p.won)) : tr('{0} wins {1}', name(by[0]), fmt(p.won))) : V.results.some(r => r.pot) ? 'Pots awarded' : 'Split pot'), ...(one ? [V.results[0].hand ? trHand(V.results[0].hand) : tr('Everyone else folded'), kickOf(V.results)] : V.results.map(r => el('div', {}, raw(`${name(r.seat)}: ${fmt(r.amt)}${r.pot ? ', ' + (r.pot === 'Main pot' ? tr('main pot') : tr('side pot {0}', r.pot.replace(/\D/g, ''))) : ''} (${trHand(r.hand)})`), kickOf([r]))))); clearTimeout(bannerT); bannerT = setTimeout(() => b.hidden = false, 500); }

// ---------- settings window
const GROUPS = [
  ['Starting chips', '', 'chips', [[500, '500'], [1000, '1,000'], [2000, '2,000'], [5000, '5,000'], [10000, '10,000']], 'Other'],
  ['Blinds', '', 'sb', [[5, '5/10'], [10, '10/20'], [25, '25/50'], [50, '50/100'], [100, '100/200']], 'Other'],
  ['Ante', 'Extra chips in every pot', 'ante', [['none', 'None'], ['each', 'Everyone pays 10%'], ['bb', 'Big blind pays']]],
  ['Game length', 'With a time limit, the blinds rise to end on time. Nobody can buy in or join after halfway.', 'total', [[0, 'Unlimited'], [30, '30 min'], [60, '1 h'], [90, '1 h 30'], [120, '2 h'], [180, '3 h'], [240, '4 h']]],
  ['Blinds go up', '', 'levelMin', [[0, 'Never'], [5, '5 min'], [10, '10 min'], [15, '15 min'], [20, '20 min'], [30, '30 min']]],
  ['Time per turn', 'Then check or fold', 'time', [[10, '10 s'], [20, '20 s'], [30, '30 s'], [60, '60 s'], [0, 'No timer']]],
  ['Time bank', 'Extra time for the whole game', 'bank', [[0, 'None'], [30, '30 s'], [60, '60 s'], [120, '2 min']]],
  ['Betting', '', 'betting', [['nl', 'No limit'], ['pl', 'Pot limit'], ['fl', 'Fixed limit']]],
  ['Buy in again', '', 'rebuys', [['none', 'Not allowed'], ['one', 'Once'], ['unlimited', 'Any time']]],
  ['Seats', '', 'maxPlayers', [2, 4, 6, 8, 9].map(n => [n, String(n)])],
  ['Joining late', 'New players mid-game', 'late', [[true, 'Allowed'], [false, 'Watch only']]],
  ['Losing hands', '', 'showAll', [[false, 'May stay hidden'], [true, 'Always shown']]],
  ['Pause between hands', '', 'pause', [[4, '4 s'], [6, '6 s'], [10, '10 s'], [15, '15 s']]]];
const PRESETS = [['Friendly', 'Deep stacks, buy in any time', { chips: 1000, sb: 5, ante: 'none', levelMin: 0, total: 0, time: 30, bank: 30, betting: 'nl', rebuys: 'unlimited', late: true, pause: 6 }], ['Tournament', 'Rising blinds, last one wins', { chips: 5000, sb: 25, ante: 'bb', levelMin: 10, total: 0, time: 30, bank: 60, betting: 'nl', rebuys: 'none', late: false, pause: 6 }], ['Turbo', 'Fast blinds, quick turns', { chips: 1500, sb: 25, ante: 'none', levelMin: 5, total: 0, time: 20, bank: 30, betting: 'nl', rebuys: 'none', late: false, pause: 4 }]];
const hours = m => { m = Math.max(1, Math.round(m)); const h = Math.floor(m / 60), r = m % 60; return h ? h + ' h' + (r ? ' ' + String(r).padStart(2, '0') : '') : m + ' min'; };
// Rules are drafted and saved together; everything else changes at once, with the table in view next to the panel.
const FELTS = [['#1a8f68', 'Green'], ['#2b66bd', 'Blue'], ['#b5364e', 'Red'], ['#7646ab', 'Purple'], ['#4d5562', 'Charcoal']], MAIN = ['chips', 'sb', 'time', 'total'];
let draft = null, tab = 'rules', settingsDirty = false, settingsWas = '', moreRules = false;
const inGame = () => !['lobby', 'gameover'].includes(V.phase), settingsSig = () => JSON.stringify([V.cfg, V.isHost, inGame(), V.players.length, V.players.map(p => [p.seat, p.look, p.name, !!p.voice]), Math.round((V.gameLeft || 0) / 60000), I18N.lang]);
// One window at a time: a window opened from another one takes its place, with a button at the top to go back.
const oneWindow = (D, from = null) => { if (D.open) return; for (const o of document.querySelectorAll('dialog[open]')) { o.parked = !!from; o.close(); } D.from = from; D.showModal(); };
const goBack = D => { const f = D.from; D.from = null; D.close(); if (f && V) f.open(); };
const returnTo = title => { const D = document.querySelector('dialog[open]'), box = D.querySelector('.db') || D, y = box.scrollTop, f = document.activeElement?.dataset?.f; return { title, open() { D.parked = false; D.id === 'settings' ? drawSettings() : (askReport(), drawStats()); oneWindow(D); (D.querySelector('.db') || D).scrollTop = y; if (f) D.querySelector(`[data-f="${f}"]`)?.focus({ preventScroll: true }); } }; };
const backBtn = D => D.from ? btn([el('i', { class: 'chev' }), el('span', {}, D.from.title)], () => goBack(D), 'back', { 'data-f': 'back' }) : null, closeBtn = D => D.from ? null : btn('✕', () => D.close(), 'x', { 'aria-label': 'Close', 'data-f': 'x' });
for (const id of ['news', 'player']) $('#' + id).addEventListener('cancel', e => { if (e.currentTarget.from) { e.preventDefault(); goBack(e.currentTarget); } });
function openSettings() { settingsDirty = false; if (!V) return setTimeout(() => V && openSettings(), 200); tab = V.isHost ? 'rules' : 'look'; moreRules = false; drawSettings(); oneWindow($('#settings')); }
function closeSettings() { const D = $('#settings'); if (!settingsDirty) return D.close(); const f = D.querySelector('.df'); f.firstChild.textContent = tr('Save or discard your changes first.'); f.classList.remove('nudge'); void f.offsetWidth; f.classList.add('nudge'); }
const ruleText = (k, x) => { const [, , , list] = GROUPS.find(g => g[2] === k), l = list.find(o => o[0] === x); return k === 'sb' ? `${fmt(x)}/${fmt(x * 2)}` : k === 'chips' ? fmt(x) : l ? tr(l[1]) : String(x); };
function drawSettings() {
  const D = $('#settings'), host = V.isHost, was = D.querySelector('.db'), scroll = was?.dataset.tab === tab ? was.scrollTop : 0, focus = document.activeElement?.dataset?.f; if (!settingsDirty) draft = { ...V.cfg }; settingsWas = settingsSig();
  const change = o => { Object.assign(draft, o); settingsDirty = Object.keys(draft).some(k => draft[k] !== V.cfg[k]); drawSettings(); };
  const pref = (k, x) => { prefs[k] = x; store.set('prefs', prefs); if (k === 'felt') scene?.setFelt(x); if (k === 'place') scene?.setPlace(x); if (k === 'quality') scene?.resize(); if (k === 'four') { scene?.recolor(); drawMe(); drawTags(); } drawSettings(); };
  const words = (t, s) => el('div', { class: 'w' }, el('b', {}, t), s ? el('small', {}, s) : null), block = (t, s, ...body) => el('div', { class: 'set' }, words(t, s), ...body.filter(Boolean)), line = (t, s, control) => { // a switch or a list reacts to the whole row, not only to the small control
    const sw = control.classList.contains('sw'), pick = control.tagName === 'SELECT', d = el('div', { class: 'set line' + (sw || pick ? ' tap' : '') }, words(t, s), control);
    if (sw || pick) d.onclick = e => { if (control.contains(e.target)) return; if (sw) return control.click(); control.focus(); try { control.showPicker(); } catch {} }; return d; };
  const radio = (f, list, val, pick, extra) => el('div', { class: 'opts', role: 'radiogroup' }, ...list.map(([x, t]) => btn(t, () => pick(x), '', { role: 'radio', 'aria-checked': String(x === val), 'data-f': f + x })), extra);
  const toggle = (f, t, val, pick) => btn(el('i'), () => pick(!val), 'sw', { role: 'switch', 'aria-checked': String(!!val), 'aria-label': t, 'data-f': f }), choose = (f, t, list, val, pick) => { const e = el('select', { 'aria-label': t, 'data-f': f }, ...list.map(([x, n]) => el('option', { value: String(x) }, n))); e.value = String(val); e.onchange = () => pick(list.find(l => String(l[0]) === e.value)[0]); return e; };

  const rules = () => {
    if (!host) return [el('p', { class: 'note' }, 'Only the host can change the rules.'), el('dl', {}, ...GROUPS.flatMap(([t, , k]) => k === 'levelMin' && V.cfg.total ? [] : [el('dt', {}, t), el('dd', {}, raw(ruleText(k, V.cfg[k])))]))];
    const own = (k, list, other) => { const custom = !list.some(l => l[0] === draft[k]); return el('input', { type: 'number', min: 1, 'data-f': 'c-' + k, placeholder: other, 'aria-label': tr(GROUPS.find(g => g[2] === k)[0]) + ': ' + tr(other).toLowerCase(), class: custom ? 'on' : '', value: custom ? draft[k] : '', on: { change: e => { const x = Math.round(+e.target.value); if (x > 0) change({ [k]: x }); } } }); };
    const rule = k => { let [t, s, , list, other] = GROUPS.find(g => g[2] === k); const set = x => change({ [k]: x });
      if (k === 'total' && V.gameLeft && V.cfg.total) s = raw(tr(s) + ' ' + tr('About {0} left.', hours(V.gameLeft / 60000))); // the same text for every choice, so nothing moves while you choose
      if (MAIN.includes(k)) return block(t, s, radio(k, list.map(([x]) => [x, raw(ruleText(k, x))]), draft[k], set, other && own(k, list, other)));
      if (k === 'levelMin' && draft.total) { const each = Holdem.minutesPerLevel(draft, V.players.length), about = each < 3 ? Math.round(each * 2) / 2 : Math.round(each); return line(t, 'Set by the game length', choose(k, t, [['auto', raw(tr('About every {0} min', I18N.numbers.format(about)))], ...list], 'auto', x => x !== 'auto' && change({ levelMin: x, total: 0 }))); } // choosing a time by hand turns the length off
      if (k === 'late') return line('Join a game in progress', '', toggle(k, 'Join a game in progress', draft.late, set)); if (k === 'showAll') return line('Show losing hands', '', toggle(k, 'Show losing hands', draft.showAll, set));
      return line(t, s, choose(k, t, list, draft[k], set)); };
    const more = el('details', { open: moreRules }, el('summary', { 'data-f': 'more' }, el('b', {}, 'More rules')), ...['levelMin', 'betting', 'ante', 'rebuys', 'maxPlayers', 'bank', 'pause', 'late', 'showAll'].map(rule)); more.ontoggle = () => { moreRules = more.open; };
    return [inGame() && el('p', { class: 'note' }, 'Changes start with the next hand. Starting chips apply to new players and buy-ins.'), el('div', { class: 'pre', role: 'group', 'aria-label': tr('Game style') }, ...PRESETS.map(([t, s, c]) => btn([el('b', {}, t), el('small', {}, s)], () => change(c), '', { 'data-f': 'p' + t, 'aria-pressed': String(Object.keys(c).every(k => draft[k] === c[k])) }))), ...MAIN.map(rule), more];
  };
  const look = () => { const mine = mePlayer()?.look ?? me?.look;
    return [block('Your player', '', el('div', { class: 'faces', role: 'radiogroup' }, ...Array.from({ length: 9 }, (_, i) => { const by = V.players.find(p => p.look === i && p.seat !== V.you); return btn(by ? el('span', {}, raw(by.name)) : '', () => { store.set('look', i); if (me) me.look = i; net.send({ t: 'look', look: i }); }, '', { role: 'radio', 'aria-checked': String(i === mine), 'aria-label': tr('Player {0}', i + 1), disabled: !!by, 'data-f': 'l' + i, css: { '--n': i } }); }))),
      block('Place', '', radio('p', [['bar', 'Bar'], ['garage', 'Garage'], ['tournament', 'Tournament']], prefs.place, x => pref('place', x))),
      block('Table felt', '', el('div', { class: 'opts', role: 'radiogroup' }, ...FELTS.map(([c, n]) => btn('', () => pref('felt', c), 'felt', { role: 'radio', 'aria-checked': String(prefs.felt === c), 'aria-label': n, title: n, 'data-f': c, css: { '--s': c } })))),
      block('Room lights', '', radio('r', [['low', 'Dim'], ['mid', 'Soft'], ['high', 'Bright']], prefs.room, x => pref('room', x))),
      line('Four colours', 'Blue diamonds, green clubs', toggle('four', 'Four colours', prefs.four, x => pref('four', x)))]; };
  const sound = () => { const others = V.players.filter(p => p.voice && p.seat !== V.you);
    return [block('Sound', '', radio('s', [[0, 'Off'], [.45, 'Quiet'], [1, 'Loud']], prefs.sound, x => { pref('sound', x); audio.wake(); audio.bet(.8, 0); })),
      line('Players play with their chips', '', toggle('fidget', tr('Players play with their chips'), prefs.fidget, x => { pref('fidget', x); audio.wake(); if (x) audio.riffle(0); })),
      net?.kind === 'solo' ? el('p', { class: 'note' }, 'Voice chat is for online rooms.') : !mePlayer() ? null : line('Voice chat', '', btn(voice.on ? 'Leave' : 'Join', async () => { voice.on ? voice.stop() : await pressMic(); micLook(); drawSettings(); }, voice.on ? '' : 'go', { 'data-f': 'voice' })),
      ...(voice.on ? others.map(p => line(raw(p.name), voice.quiet.has(p.seat) ? 'You don\'t hear this player' : 'You hear this player', toggle('v' + p.seat, p.name, !voice.quiet.has(p.seat), x => { voice.silence(p.seat, !x); drawSettings(); }))) : [])]; };
  const device = () => [line('Language', '', choose('lang', 'Language', Object.entries(LANGS).map(([k, n]) => [k, raw(n)]), I18N.lang, k => { chooseLang(k); drawSettings(); })),
    block('Graphics', 'Lower is easier on phones', radio('q', [['low', 'Light'], ['mid', 'Normal'], ['high', 'Sharp']], prefs.quality, x => pref('quality', x))),
    line(el('span', {}, 'Knock twice to check', el('em', { class: 'lab' }, 'Experimental')), 'Knock on the real table when it\'s your turn.', toggle('knock', 'Knock twice to check', prefs.knock, x => { pref('knock', x); if (x) { knockStart(); knockPad.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); } else { knock.stop(); knockSync(); } })),
    ...(prefs.knock ? [el('p', { class: 'trial' }, 'This feature is still being tested. It can miss your knocks, or check when you didn\'t mean to. It never folds, calls or bets.'), line('Listen with the microphone', 'Notices knocks much better. Nothing is recorded or sent.', toggle('kmic', 'Listen with the microphone', prefs.knockMic, x => { prefs.knockFit = null; pref('knockMic', x); knockStart(); })), knockPad, el('div', { class: 'two' }, btn('Teach it your knock', knockTeach, 'sun', { 'data-f': 'teach' }), btn('Copy measurements', () => { copy(knock.report(), 'Measurements copied'); padSay('Measurements copied', 'yes'); }, '', { 'data-f': 'copy' }))] : []),
    btn([words('What\'s new', newer() ? 'A newer version is out. Reload after the game.' : raw(tr('Version {0}', verName()))), el('i', { class: 'chev' })], () => openNews(returnTo('Settings')), 'set line tap', { 'data-f': 'news' })];
  const T = (id, t) => btn(t, () => { tab = id; drawSettings(); }, '', { role: 'tab', 'aria-selected': String(tab === id), 'data-f': 't-' + id });
  D.setAttribute('aria-label', tr('Settings'));
  D.replaceChildren(el('div', { class: 'dh' }, el('h2', {}, 'Settings'), el('div', { class: 'tabs', role: 'tablist' }, T('rules', 'Rules'), T('look', 'Look'), T('sound', 'Sound'), T('device', 'Device')), btn('✕', closeSettings, 'x', { 'aria-label': 'Close', 'data-f': 'x' })),
    el('div', { class: 'db', role: 'tabpanel', 'data-tab': tab }, ...{ rules, look, sound, device }[tab]().filter(Boolean)),
    ...(settingsDirty ? [el('div', { class: 'df' }, el('span', { role: 'status' }, 'Rules not saved yet'), btn('Discard', () => { settingsDirty = false; drawSettings(); }, '', { 'data-f': 'undo' }), btn('Save rules', () => { net.send({ t: 'cfg', cfg: draft }); settingsDirty = false; D.close(); toast('Rules saved'); }, 'go', { 'data-f': 'save' }))] : []));
  D.querySelector('.db').scrollTop = scroll; if (focus) D.querySelector(`[data-f="${focus}"]`)?.focus({ preventScroll: true }); knockSync();
}
$('#settings').addEventListener('close', e => { if (!e.currentTarget.parked) settingsDirty = false; });
$('#settings').addEventListener('cancel', e => { if (settingsDirty) { e.preventDefault(); closeSettings(); } }); $('#settings').addEventListener('click', e => { if (e.target === e.currentTarget) closeSettings(); }); // a tap on the table next to it
// ---------- which version this is, and what changed
const BUILD = '/*BUILD*/', REPO = 'https://github.com/fcsonline/poker'; let published = null; // version.json: the commit that GitHub Pages published
const verName = () => published && published.build === BUILD ? published.commit.slice(0, 7) : BUILD, newer = () => !!published && published.build !== BUILD;
function drawVersion() { const b = $('#ver'); b.textContent = newer() ? tr('A newer version is out') : tr('Version {0}', verName()); b.classList.toggle('newer', newer()); if ($('#news').open) openNews(); }
async function checkVersion() { if (!/^https?:$/.test(location.protocol)) return; try { const v = await (await fetch('version.json', { cache: 'no-store' })).json(); if (/^[0-9a-f]{40}$/.test(v.commit)) { published = v; drawVersion(); } } catch {} } // not on GitHub Pages: the build number is shown instead
function openNews(from) { const D = $('#news'); if (!D.open) D.from = from; const date = (d, o) => new Intl.DateTimeFormat(I18N.lang, o).format(d), old = newer(); D.setAttribute('aria-label', tr('What\'s new'));
  D.replaceChildren(el('div', { class: 'dh' }, backBtn(D), el('h2', {}, 'What\'s new'), closeBtn(D)), el('div', { class: 'db' },
    el('div', { class: 'now' }, el('div', {}, el('b', {}, raw(tr('Version {0}', verName()))), el('p', {}, old ? 'A newer version is out. Reload to get it.' : published ? raw(tr('Published {0}', date(new Date(published.time * 1000), { dateStyle: 'medium', timeStyle: 'short' }))) : 'Local copy')),
      old ? btn('Reload', () => location.reload(), 'go') : el('a', { href: published ? `${REPO}/commit/${published.commit}` : REPO, target: '_blank', rel: 'noopener' }, 'See the code')),
    ...NEWS.flatMap(([d, ...list]) => [el('h3', {}, raw(date(new Date(d + 'T12:00'), { day: 'numeric', month: 'long', year: 'numeric' }))), el('ul', {}, ...list.map(t => el('li', {}, raw(t[Object.keys(LANGS).indexOf(I18N.lang)] || t[0]))))]))); oneWindow(D, from); }
$('#mine').onclick = () => V && openPlayer(V.you); $('#mine').tabIndex = 0; $('#mine').setAttribute('role', 'button'); $('#mine').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openPlayer(V.you); } };
$('#ver').onclick = () => { openNews(); checkVersion(); }; drawVersion(); checkVersion();
// ---------- a player's statistics in this game
const signed = x => (x > 0 ? '+' : x < 0 ? '−' : '') + fmt(Math.abs(x));
let playerSeat = -1; function openPlayer(seat, from) { playerSeat = seat; const D = $('#player'); D.from = from; drawPlayer(); oneWindow(D, from); }
function drawPlayer() {
  const D = $('#player'), p = V?.players.find(q => q.seat === playerSeat); if (!p) return goBack(D); const s = p.st || {}, share = (a, b) => b ? new Intl.NumberFormat(I18N.lang, { style: 'percent', maximumFractionDigits: 0 }).format(a / b) : '–';
  const row = (t, v) => [el('dt', {}, t), el('dd', {}, raw(v))], n = netOf(p), name = dot(el('span'), p); if (p.seat === V.you) name.classList.add('mine');
  const role = [p.seat === V.you && net?.kind !== 'solo' && 'You', p.host && 'Host', p.bot && 'Bot'].filter(Boolean).map(x => tr(x)).join(', '), status = n === null ? '' : tr(!p.on ? 'Offline' : NET[n][1]) + (p.on && p.rtt && n < 2 ? ` (${fmt(p.rtt)} ms)` : '');
  D.setAttribute('aria-label', tr('Statistics of {0}', p.name));
  D.replaceChildren(...[backBtn(D)].filter(Boolean), el('div', { class: 'who' }, el('div', { class: 'face', css: { '--n': p.look, '--c': p.color } }), el('div', {}, el('h2', {}, raw(p.name)), role ? el('p', {}, raw(role)) : null, status ? el('p', {}, name, raw(status)) : null), closeBtn(D)),
    el('div', { class: 'big' }, el('div', {}, el('b', {}, raw(fmt(p.chips))), el('small', {}, 'Chips')), el('div', { class: !s.up ? '' : s.up > 0 ? 'up' : 'down' }, el('b', {}, raw(signed(s.up || 0))), el('small', {}, 'Won or lost'))),
    s.hands ? el('dl', {}, ...row('Hands played', fmt(s.hands)), ...row('Hands won', `${fmt(s.won)} (${share(s.won, s.hands)})`), ...row('Bets in', share(s.joined, s.hands)), ...row('Showdowns won', s.seen ? tr('{0} of {1}', s.seenWon, s.seen) : '–'), ...row('Biggest pot won', s.big ? fmt(s.big) : '–'), ...row('Best hand shown', s.bestName ? trHand(s.bestName) : '–'), ...row('Times all in', fmt(s.allin)), ...(s.kos ? row('Players knocked out', fmt(s.kos)) : []), ...(p.buys ? row('Extra buy-ins', fmt(p.buys)) : []), ...(p.seat === V.you && V.cfg.time && V.cfg.bank ? row('Time bank', p.bank + ' s') : [])) : el('p', { class: 'note' }, 'The numbers appear after the first hand.'));
}
// ---------- the whole game: opened from the box with the blinds, and by itself when somebody has won
let report = null; const askReport = () => net?.send({ t: 'report' });
function openStats() { report = null; askReport(); drawStats(); const D = $('#stats'); oneWindow(D); D.scrollTop = 0; }
const timeText = ms => { const m = Math.round(ms / 60000); return m < 1 ? tr('Under 1 min') : m < 60 ? m + ' min' : Math.floor(m / 60) + ' h' + (m % 60 ? ' ' + m % 60 + ' min' : ''); };
function drawStats() {
  const D = $('#stats'), R = report, over = R?.over, champ = over && R.players[0], mineId = R?.players.find(p => p.seat >= 0 && p.seat === V?.you)?.id, close = btn('✕', () => D.close(), 'x', { 'aria-label': 'Close', 'data-f': 'x' }), top = D.scrollTop;
  D.setAttribute('aria-label', tr(over ? 'Game summary' : 'Game statistics'));
  const face = p => el('span', { class: 'face', css: { '--n': p.look, '--c': p.color } }), head = champ ? el('div', { class: 'champ' }, face(champ), el('div', {}, el('h2', {}, raw(tr('{0} wins the game', champ.name))), el('p', {}, 'Game summary'))) : el('h2', {}, 'Game statistics');
  if (!R && V?.hand) { const gap = h => el('div', { class: 'sk', css: { height: h + 'px' } }); D.replaceChildren(head, close, el('div', { class: 'tiles' }, gap(66), gap(66), gap(66)), ...(V.hand > 2 ? [gap(222)] : []), gap(32), ...V.players.map(() => gap(37))); return; } // the shape of what is coming
  if (!R || !R.hands) { D.replaceChildren(head, close, el('p', { class: 'note' }, 'The numbers appear after the first hand.')); return; }
  const buys = R.players.reduce((s, p) => s + p.buys, 0), best = k => { const m = Math.max(...R.players.map(p => p[k])); return m > 0 ? [m, R.players.filter(p => p[k] === m)] : null; }, names = l => l.length > 2 ? tr('{0} and {1} more', l[0].name, l.length - 1) : l.map(p => p.name).join(', ');
  const tile = (t, v) => el('div', {}, el('b', {}, raw(v)), el('small', {}, t)), fact = (t, v, by) => el('li', {}, el('span', {}, t), el('b', {}, raw(v)), by ? el('small', {}, raw(by)) : null);
  const cells = R.players.map(p => el('td', { class: 'n' }, raw(fmt(p.chips)))), tw = best('won'), ta = best('allin'), tk = best('kos'), tb = best('best');
  const facts = [R.big && fact('Biggest pot', fmt(R.big.amt), R.big.by.join(', ') + ', ' + tr('Hand {0}', R.big.hand).toLowerCase() + (R.big.with ? ', ' + trHand(R.big.with) : '')), tb && fact('Best hand shown', trHand(tb[1][0].bestName), names(tb[1])), tw && fact('Most hands won', fmt(tw[0]), names(tw[1])), tk && fact('Most players knocked out', fmt(tk[0]), names(tk[1])), ta && fact('Most times all in', fmt(ta[0]), names(ta[1])), !over && buys ? fact('Extra buy-ins', fmt(buys)) : null].filter(Boolean);
  D.replaceChildren(head, close, el('div', { class: 'tiles' }, tile('Hands played', fmt(R.hands)), tile('Time played', timeText(R.time)), over ? tile('Extra buy-ins', fmt(buys)) : tile('Blinds', `${fmt(R.sb)}/${fmt(R.bb)}`)),
    ...(R.track.length > 2 ? [chipChart(R, mineId, cells)] : []),
    el('div', { class: 'scroll' }, el('table', {}, el('thead', {}, el('tr', {}, el('th', {}, '#'), el('th', {}, 'Player'), ...['Chips', 'Result', 'Won', buys && 'Buy-ins'].filter(Boolean).map(t => el('th', { class: 'n' }, t)), el('th'))),
      el('tbody', {}, ...R.players.map((p, i) => el('tr', { class: (p.id === mineId ? 'me ' : '') + (p.gone ? 'gone ' : '') + (p.seat >= 0 ? 'tap' : ''), ...(p.seat >= 0 ? { tabIndex: 0, on: { click: () => openPlayer(p.seat, returnTo(over ? 'Game summary' : 'Game statistics')), keydown: e => { if (e.key === 'Enter') e.currentTarget.click(); } } } : {}) }, el('td', {}, raw(p.gone ? '–' : String(i + 1))), el('td', {}, el('div', { class: 'pn' }, face(p), el('span', {}, raw(p.name), p.gone ? el('small', {}, 'Left the game') : null))), cells[i], el('td', { class: 'n ' + (p.up > 0 ? 'up' : p.up < 0 ? 'down' : '') }, raw(signed(p.up))), el('td', { class: 'n' }, raw(fmt(p.won))), buys ? el('td', { class: 'n' }, raw(fmt(p.buys + 1))) : null, el('td', { class: 'go1' }, p.seat >= 0 ? el('i', { class: 'chev' }) : null)))))),
    ...(facts.length ? [el('h3', {}, 'Highlights'), el('ul', { class: 'facts' }, ...facts)] : []),
    ...(over && V.isHost ? [btn('Play again', () => { D.close(); net.send({ t: 'start' }); }, 'go again')] : !over && V.isHost && !['lobby', 'gameover'].includes(V.phase) ? [btn('End the game', e => { const b = e.currentTarget; if (b.dataset.sure) { net.send({ t: 'finish' }); D.close(); } else { b.dataset.sure = 1; b.textContent = tr(V.phase === 'wait' ? 'End it now?' : 'End it after this hand?'); b.classList.add('no'); } }, 'again')] : []));
  D.scrollTop = top;
}
// Everyone's chips after each hand, in their table colours. Slide a finger over it: the table below shows the chips at that moment.
function chipChart(R, mineId, cells) {
  const W = 560, H = 170, L = 6, B = 20, T = 12, last = R.track.at(-1)[0], top = Math.max(...R.track.flatMap(t => Object.values(t[1]))) || 1, X = h => L + (W - L * 2) * h / Math.max(1, last), Y = c => T + (H - T - B) * (1 - c / top), S = (t, a, ...k) => { const e = document.createElementNS('http://www.w3.org/2000/svg', t); for (const [n, v] of Object.entries(a)) e.setAttribute(n, v); e.append(...k); return e; };
  const line = p => S('path', { d: R.track.filter(t => t[1][p.id] !== undefined).map(([h, c], i) => `${i ? 'L' : 'M'}${X(h).toFixed(1)} ${Y(c[p.id]).toFixed(1)}`).join(''), fill: 'none', stroke: p.color, 'stroke-width': p.id === mineId ? 4 : 2, 'stroke-linejoin': 'round', 'stroke-linecap': 'round', 'vector-effect': 'non-scaling-stroke', opacity: p.id === mineId ? 1 : .8 });
  const mark = S('line', { y1: T, y2: H - B, stroke: '#f6f3ec', 'stroke-width': 1.5, 'vector-effect': 'non-scaling-stroke', visibility: 'hidden' }), svg = S('svg', { viewBox: `0 0 ${W} ${H}`, preserveAspectRatio: 'none', 'aria-hidden': 'true' }, ...[0, .5, 1].map(f => S('line', { x1: L, x2: W - L, y1: Y(top * f), y2: Y(top * f), stroke: '#4a5867', 'stroke-width': 1, 'vector-effect': 'non-scaling-stroke' })), ...[...R.players].sort((a, b) => (a.id === mineId) - (b.id === mineId)).map(line), mark);
  const cap = el('b', {}, 'Chips after each hand'), box = el('div', { class: 'chart' }, el('div', { class: 'cap' }, cap, el('small', {}, raw(tr('Top line: {0}', fmt(top))))), svg, el('div', { class: 'ax' }, el('small', {}, 'Start'), el('small', {}, raw(tr('Hand {0}', last)))));
  const at = e => { const q = svg.getBoundingClientRect(), h = (e.clientX - q.left) / q.width * last, t = R.track.reduce((a, b) => Math.abs(b[0] - h) < Math.abs(a[0] - h) ? b : a); mark.setAttribute('x1', X(t[0])); mark.setAttribute('x2', X(t[0])); mark.setAttribute('visibility', 'visible'); cap.textContent = t[0] ? tr('Chips after hand {0}', t[0]) : tr('Start'); R.players.forEach((p, i) => { cells[i].textContent = t[1][p.id] === undefined ? '–' : fmt(t[1][p.id]); cells[i].classList.add('then'); }); };
  const off = () => { mark.setAttribute('visibility', 'hidden'); cap.textContent = tr('Chips after each hand'); R.players.forEach((p, i) => { cells[i].textContent = fmt(p.chips); cells[i].classList.remove('then'); }); };
  svg.addEventListener('pointerdown', e => { try { svg.setPointerCapture(e.pointerId); } catch {} at(e); }); svg.addEventListener('pointermove', at); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) svg.addEventListener(n, off); return box;
}
$('#info').tabIndex = 0; $('#info').setAttribute('role', 'button'); $('#info').onclick = openStats; $('#info').onkeydown = e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openStats(); } };
function openRanks() { const C = s => s.split(' ').map(x => '23456789TJQKA'.indexOf(x[0]) * 4 + 'shdc'.indexOf(x[1])), D = $('#ranks'); D.setAttribute('aria-label', tr('Hand rankings'));
  D.replaceChildren(el('div', { class: 'dh' }, el('h2', {}, 'Hand rankings'), closeBtn(D)), el('div', { class: 'db' }, ...[['Royal flush', 'Ten to ace in one suit', 'As Ks Qs Js Ts'], ['Straight flush', 'Five in a row in one suit', '9h 8h 7h 6h 5h'], ['Four of a kind', 'Four of the same rank', 'Qs Qh Qd Qc 4s'], ['Full house', 'Three of a kind and a pair', 'Ks Kh Kd 7c 7s'], ['Flush', 'Five of one suit', 'Ad Jd 8d 6d 2d'], ['Straight', 'Five in a row. The ace can be low', '8s 7h 6d 5c 4s'], ['Three of a kind', 'Three of the same rank', 'Js Jh Jd 9c 3s'], ['Two pair', 'Two different pairs', 'Ts Th 5d 5c Ks'], ['Pair', 'Two of the same rank', 'As Ah 9d 6c 2s'], ['High card', 'Nothing else, highest card counts', 'Ah Jd 8c 5s 3h']].map(([t, s, c]) => el('div', { class: 'hr' }, el('div', {}, el('b', {}, t), el('small', {}, s)), el('div', {}, ...C(c).map(x => cardEl(x)))))), el('div')); oneWindow(D); }

// ---------- 3D loop and camera control
const place = (n, xy) => { if (n && xy) n.style.transform = `translate(${xy[0].toFixed(1)}px,${xy[1].toFixed(1)}px)`; };
function overlay() { const now = performance.now(); if (levelEnd && $('#lvl')) $('#lvl').textContent = tr(compact() ? 'Up in {0}' : 'Blinds go up in {0}', clockText(Math.max(0, levelEnd - now))); if (!V || !scene) return; const Z = me?.role === 'tv' ? innerHeight / 720 : 0;
  if (handOn()) { tickCounts(now); const m = $('#mytime'), f = V.span ? Math.max(0, Math.min(1, (turnEnd - now) / V.span)) : 0, low = turnEnd - now < 6000; if (m && !V.paused) { m.firstChild.style.transform = `scaleX(${f})`; m.className = 'time' + (low ? ' low' : V.inBank ? ' bank' : ''); if (low && V.legal && now - lowBeep > 1000) { lowBeep = now; if (!knock.active || !knock.hears) audio.play('low', { vary: 0 }); } } if (!knockMark.hidden) place(knockMark, [innerWidth / 2, 176]); return; }
  const W = innerWidth, half = Z ? 90 * Z : compact() ? 57 : 77, top = Z ? 100 * Z : compact() ? (W > innerHeight ? 70 : 88) : 92;
  const f = V.span ? Math.max(0, Math.min(1, (turnEnd - now) / V.span)) : 0, low = turnEnd && turnEnd - now < 6000;
  for (const [k, t] of tags) { const l = voice.on ? voice.level(k) : 0; t.plate.classList.toggle('talks', l > .07); scene.talk(k, l); } $('#mine').classList.toggle('talks', voice.on && voice.level('me') > .07);
  tickCounts(now); scene.turnLeft = V.turn >= 0 && turnEnd ? f : 1; const cap = $('#street'); if (cap) { const q = scene.potPos(); place(cap, [q[0] - cap.offsetWidth / 2, q[1] + 48]); }
  const spots = [], land = compact() && W > innerHeight, right = W - half - (land ? 54 : 0), tw = Z ? 154 * Z : compact() ? 97 : 131;
  for (const [k, t] of tags) { const xy = scene.headPos(k); if (xy) { t.p = [Math.max(half, Math.min(right, xy[0])), Math.max(top, xy[1])]; spots.push(t); t.root.style.zIndex = 1 + Math.max(0, Math.round(xy[1] / 10)); } if (!t.bet.hidden) { const b = scene.betPos(k); if (b) t.bet.style.transform = `translate(${b[0].toFixed(1)}px,${b[1].toFixed(1)}px) translateX(-50%)`; } if (V.turn === k && turnEnd && !V.paused) { t.i.style.transform = `scaleX(${f})`; t.time.className = 'time' + (low ? ' low' : V.inBank ? ' bank' : ''); } }
  // keep name tags apart: the one further from the middle moves outwards, or down when it is at the edge
  const gap = Z ? 80 * Z : 68; for (let n = 0; n < 3; n++) for (const a of spots) for (const b of spots) { if (a === b || Math.abs(a.p[0] - W / 2) < Math.abs(b.p[0] - W / 2)) continue; const dx = a.p[0] - b.p[0], dy = a.p[1] - b.p[1], x = tw - Math.abs(dx); if (x <= 0 || Math.abs(dy) >= gap) continue; const to = Math.max(half, Math.min(right, a.p[0] + (dx < 0 ? -x : x))); if (Math.abs(to - b.p[0]) >= tw - 1) a.p[0] = to; else if (dy >= 0) a.p[1] = b.p[1] + gap; }
  // and never over the shared cards
  const bb = V.board.length && scene.view === 'seat' ? scene.boardBox() : null; if (bb) for (const t of spots) { const hh = Z ? 54 * Z : compact() ? 44 : 46, up = t.d.hidden ? 0 : Z ? 26 * Z : 22, wide = (tw - 3) / 2; if (t.p[0] + wide > bb[0] && t.p[0] - wide < bb[2] && t.p[1] + 8 > bb[1] && t.p[1] - hh - up < bb[3]) t.p[1] = t.p[1] - hh / 2 > (bb[1] + bb[3]) / 2 ? bb[3] + hh + up + 3 : bb[1] - 10; }
  // open cards go beside the name instead of over the face: on the outer side, or the inner one if there is no room
  if (W > innerHeight) for (const t of spots) { const n = t.hand.childElementCount; if (!n) { t.root.dataset.cards = ''; continue; } const wide = t.hand.offsetWidth + 8, free = s => { const a = t.p[0] + s * tw / 2, b = a + s * wide, lo = Math.min(a, b), hi = Math.max(a, b); return lo > 4 && hi < W - (land ? 58 : 4) && !(t.p[1] < (land ? 0 : 118) && hi > W - $('#tools').offsetWidth - 16) && !spots.some(o => o !== t && Math.abs(o.p[1] - t.p[1]) < gap + 6 && o.p[0] + tw / 2 > lo && o.p[0] - tw / 2 < hi); }, out = t.p[0] < W / 2 ? -1 : 1, s = free(out) ? out : free(-out) ? -out : 0, k = s < 0 ? 'left' : s ? 'right' : ''; if (t.root.dataset.cards !== k) t.root.dataset.cards = k; } else for (const t of spots) if (t.root.dataset.cards) t.root.dataset.cards = '';
  for (const t of spots) place(t.root, t.p);
  if (potTag && !potTag.hidden) { const p = scene.potPos(); potTag.style.transform = `translate(${p[0].toFixed(1)}px,${p[1].toFixed(1)}px) translate(-50%,5px)`; } // just below the shared cards
  if (!knockMark.hidden) { const p = scene.potPos(); place(knockMark, [p[0], p[1] + 14 + (potTag && !potTag.hidden ? potTag.offsetHeight : 0)]); }
  const bn = $('#banner'); if (!bn.hidden) bn.style.top = Math.min(scene.potPos()[1] + 8, innerHeight - bn.offsetHeight - 8) + 'px';
  const m = $('#mytime'); if (m && !V.paused) { m.firstChild.style.transform = `scaleX(${f})`; m.className = 'time' + (low ? ' low' : V.inBank ? ' bank' : ''); if (low && V.legal && now - lowBeep > 1000) { lowBeep = now; if (!knock.active || !knock.hears) audio.play('low', { vary: 0 }); } } }
// Phones: keep the screen on at the table, and reconnect at once when the player comes back to the page.
let lock = null; async function keepAwake() { if (V && !lock && !document.hidden) try { lock = await navigator.wakeLock?.request('screen'); lock?.addEventListener('release', () => { lock = null; }); } catch {} }
document.addEventListener('visibilitychange', () => { if (!document.hidden) { keepAwake(); net?.wake?.(); } });
async function boot() {
  try { const THREE = await import(THREE_URL); await Promise.race([document.fonts?.load('800 40px Figtree'), new Promise(r => setTimeout(r, 1500))]).catch(() => {}); scene = createScene(THREE, $('#stage'), prefs); scene.onChips = (seat, k) => { if (V && !knock?.active) audio[k](scene.side(seat)); }; }
  catch (e) { console.error(e); say('The 3D room could not load. Check your internet connection and that WebGL is on, then reload the page.'); home.busy(true); return; }
  // Phones may take the graphics memory away while the page is in the background. Usually it comes back by itself and the
  // scene repaints; if not, reload: everyone keeps their seat, and the host keeps the game. Practice games would be lost, so ask there.
  let gone = 0; const stage = $('#stage'); stage.addEventListener('webglcontextlost', () => { gone = Date.now(); }); stage.addEventListener('webglcontextrestored', () => { gone = 0; });
  setInterval(() => { if (!gone || document.hidden) { if (gone) gone = Date.now(); return; } if (Date.now() - gone < 4000) return; gone = Date.now(); const last = +(sessionStorage.getItem('holdem:reload') || 0); if (net?.kind === 'solo' || Date.now() - last < 60000) return toast('The picture was lost. Reload the page to get it back.'); try { sessionStorage.setItem('holdem:reload', Date.now()); } catch {} reloading = true; location.reload(); }, 1000);
  window.__scene = scene; keepAwake(); let slow = 0, n = 0, drawn = 0, prev = performance.now();
  const frame = now => { if (handOn() && now - drawn < 48) return requestAnimationFrame(frame); if (touch && !scene.busy && now - drawn < (knock.active && !pts.size ? 85 : 30)) return requestAnimationFrame(frame); drawn = now; // fewer frames when nothing moves: saves battery, and leaves the phone time to notice knocks
    if (handOn()) overlay(); else if (!window.__hold) { scene.step(now); scene.render(); overlay(); } // drop quality once if this device struggles
    if (prefs.quality === 'mid' && !document.hidden && n++ > 60 && n < 400) { slow += now - prev > 45 && now - prev < 1000 ? 1 : 0; if (slow > 120) { prefs.quality = 'low'; scene.resize(); } } prev = now; requestAnimationFrame(frame); };
  let shape = ''; const room = () => { // where the controls are. Buttons are only made again when the layout really changes: phones report several sizes while turning, and a tap on a button that is being replaced is lost
    const H = innerHeight, tall = innerWidth <= H, now = `${tall} ${compact()}`; if (now !== shape) { shape = now; actSig = ''; if (V) { drawMe(); drawInfo(); buildTools(); } }
    const beside = Math.min(innerWidth * .19, $('#tools').offsetWidth > 60 && !$('#tools .no') ? 144 : 96); // the same on both sides, so the table is centred above the cards
    scene.setSafe(me?.role === 'tv' ? { top: H * .19, bottom: H * .05, left: 24, right: 24 } : tall ? { top: H < 700 ? 108 : 122, bottom: V?.you < 0 ? 84 : Math.min(230, H * .295), left: 0, right: 0 } : compact() ? { top: 84, bottom: V?.you < 0 ? 62 : 84, left: beside, right: beside } : { top: 132, bottom: V?.you < 0 ? 96 : 172, left: 24, right: 24 }); scene.resize(); };
  relayout = room; addEventListener('resize', room); compactQ.addEventListener('change', room); room();
  const settle = () => { if (/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName || '')) return; if (scrollX || scrollY) scrollTo(0, 0); room(); const u = $('#ui'); u.style.transform = 'translateZ(0)'; requestAnimationFrame(() => requestAnimationFrame(() => { u.style.transform = ''; })); }; // some phones keep the old touch areas or a shifted page after turning or typing
  for (const [t, n] of [[window, 'orientationchange'], [document, 'focusout']]) t.addEventListener(n, () => { setTimeout(settle, 350); setTimeout(settle, 900); });
  const c = $('#stage'), pts = new Map(); let pinch = 0; const A = scene.camAng, lim = () => { A.yaw = Math.max(-.9, Math.min(.9, A.yaw)); A.pitch = Math.max(-.32, Math.min(.6, A.pitch)); A.zoom = Math.max(.6, Math.min(1.35, A.zoom)); };
  c.onpointerdown = e => { pts.set(e.pointerId, [e.clientX, e.clientY]); c.setPointerCapture(e.pointerId); pinch = 0; }; c.onpointerup = c.onpointercancel = e => { pts.delete(e.pointerId); pinch = 0; };
  c.onpointermove = e => { const p = pts.get(e.pointerId); if (!p) return; if (pts.size === 1) { A.yaw -= (e.clientX - p[0]) * .004; A.pitch += (e.clientY - p[1]) * .003; } pts.set(e.pointerId, [e.clientX, e.clientY]); if (pts.size === 2) { const [a, b] = [...pts.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) A.zoom *= pinch / d; pinch = d; } lim(); };
  c.addEventListener('wheel', e => { e.preventDefault(); A.zoom *= 1 + Math.sign(e.deltaY) * .06; lim(); }, { passive: false }); c.ondblclick = () => Object.assign(A, { yaw: 0, pitch: 0, zoom: 1 });
  const early = door; if (V) scene.sync(V); else showHome(); if (early) { door = early; drawWelcome(); } requestAnimationFrame(frame); // early: a room was opened before the 3D was ready
  const s = session.get(), r = cleanRoom(decodeURIComponent(location.hash.slice(1))), mine = store.get('table:' + r); if (s && !net) { $('#room').value = s.room; enter(s.mode === 'create' ? 'create' : 'join', s.room, { ...s, role: s.role || 'play' }); } else if (r.length > 2 && !net) enter(mine && Date.now() - mine.at < 6 * 3600e3 ? 'create' : 'join', r, { hand: new URLSearchParams(location.search).has('hand') }); // an invite link goes straight to the welcome view; // reload keeps your seat
}
boot();
