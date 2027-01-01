/* Texas Hold'em engine. Pure logic: no DOM, no network. Runs in the host's browser or in server.js.
   A card is 0..51: rank = c>>2 (0 = two, 12 = ace), suit = c&3 (spade, heart, diamond, club). */
var Holdem = (() => {
  const NAMES = ['Two','Three','Four','Five','Six','Seven','Eight','Nine','Ten','Jack','Queen','King','Ace'];
  const plural = r => NAMES[r] + (r === 4 ? 'es' : 's');
  const LEVELS = [1, 1.5, 2, 3, 4, 6, 8, 12, 16, 24, 32, 48, 64, 96, 128, 200, 300, 400, 600, 800, 1200, 1600, 2400, 3200, 4800, 6400];
  const COLORS = ['#ef5b5b','#3f8efc','#f6b93b','#2fbf8f','#a66cff','#ff8a3d','#ec6fb0','#4cc9e0','#9bc53d'];
  // The nine bodies in people/ (same order as tools/make_people.py), and bot names that fit them.
  const WOMEN = [1, 3, 6, 8], isWoman = look => WOMEN.includes(look);
  const BOT_NAMES = { // by the language of the host
    en: { women: ['Emma','Grace','Ruby','Alice','Chloe','Hazel'], men: ['Oliver','Harry','George','Noah','Leo','Oscar'] },
    fr: { women: ['Léa','Manon','Chloé','Inès','Juliette','Margaux'], men: ['Louis','Hugo','Jules','Théo','Antoine','Bastien'] },
    es: { women: ['Lucía','Carmen','Marta','Paula','Elena','Rocío'], men: ['Álvaro','Javier','Pablo','Diego','Sergio','Rubén'] },
    it: { women: ['Giulia','Chiara','Francesca','Sofia','Martina','Alessia'], men: ['Marco','Luca','Matteo','Lorenzo','Davide','Enzo'] },
    ca: { women: ['Laia','Núria','Mireia','Berta','Aina','Queralt'], men: ['Pau','Biel','Jordi','Arnau','Oriol','Martí'] } };
  const SEATS = 9, GUESTS = 12;
  const DEFAULTS = { chips: 1000, sb: 5, ante: 'none', levelMin: 0, total: 0, time: 30, bank: 30, betting: 'nl',
    rebuys: 'unlimited', maxPlayers: 9, late: true, showAll: false, pause: 6 };

  function rnd(n) { // unbiased, cryptographic
    const a = new Uint32Array(1), lim = Math.floor(2 ** 32 / n) * n;
    do globalThis.crypto.getRandomValues(a); while (a[0] >= lim);
    return a[0] % n;
  }
  function shuffle() {
    const d = Array.from({ length: 52 }, (_, i) => i);
    for (let i = 51; i > 0; i--) { const j = rnd(i + 1); [d[i], d[j]] = [d[j], d[i]]; }
    return d;
  }

  // Best five of 1..7 cards: { score, cat, cards, name }
  function best(cs, naming = true) {
    const s = [...cs].sort((a, b) => (b >> 2) - (a >> 2));
    const suits = [[], [], [], []], ranks = {};
    for (const c of s) { suits[c & 3].push(c); (ranks[c >> 2] ||= []).push(c); }
    const straight = a => {
      const u = [];
      for (const c of a) if (!u.length || (u[u.length - 1] >> 2) !== (c >> 2)) u.push(c);
      const wheel = u.length && (u[0] >> 2) === 12;
      if (wheel) u.push(u[0]);
      for (let i = 0; i + 5 <= u.length; i++) {
        const low = wheel && i + 4 === u.length - 1 ? -1 : u[i + 4] >> 2;
        if ((u[i] >> 2) - low === 4) return u.slice(i, i + 5);
      }
      return null;
    };
    const groups = Object.values(ranks).sort((a, b) => b.length - a.length || (b[0] >> 2) - (a[0] >> 2));
    const flush = suits.find(x => x.length >= 5);
    const rest = (...used) => s.filter(c => !used.flat().includes(c));
    let cat, cards, t;
    if (flush && (t = straight(flush))) { cat = 8; cards = t; }
    else if (groups[0].length === 4) { cat = 7; cards = [...groups[0], ...rest(groups[0]).slice(0, 1)]; }
    else if (groups[0].length === 3 && groups[1]?.length >= 2) {
      const pair = groups.slice(1).filter(g => g.length >= 2).sort((a, b) => (b[0] >> 2) - (a[0] >> 2))[0];
      cat = 6; cards = [...groups[0], ...pair.slice(0, 2)];
    }
    else if (flush) { cat = 5; cards = flush.slice(0, 5); }
    else if ((t = straight(s))) { cat = 4; cards = t; }
    else if (groups[0].length === 3) { cat = 3; cards = [...groups[0], ...rest(groups[0]).slice(0, 2)]; }
    else if (groups[0].length === 2 && groups[1]?.length === 2) { cat = 2; cards = [...groups[0], ...groups[1], ...rest(groups[0], groups[1]).slice(0, 1)]; }
    else if (groups[0].length === 2) { cat = 1; cards = [...groups[0], ...rest(groups[0]).slice(0, 3)]; }
    else { cat = 0; cards = s.slice(0, 5); }
    const r = cards.map(c => c >> 2);
    const key = cat === 8 || cat === 4 ? [r[0]] : r;
    let score = cat;
    for (let i = 0; i < 5; i++) score = score * 14 + (key[i] === undefined ? 0 : key[i] + 1);
    if (!naming) return { score };
    const name = [
      () => NAMES[r[0]] + ' high', () => 'Pair of ' + plural(r[0]), () => `Two pair, ${plural(r[0])} and ${plural(r[2])}`,
      () => 'Three ' + plural(r[0]), () => 'Straight, ' + NAMES[r[0]] + ' high', () => 'Flush, ' + NAMES[r[0]] + ' high',
      () => `Full house, ${plural(r[0])} over ${plural(r[3])}`, () => 'Four ' + plural(r[0]),
      () => r[0] === 12 ? 'Royal flush' : 'Straight flush, ' + NAMES[r[0]] + ' high'][cat]();
    return { score, cat, cards, name };
  }

  function cleanCfg(c, old = DEFAULTS) {
    const o = { ...old }, int = (v, lo, hi, d) => Number.isFinite(+v) ? Math.min(hi, Math.max(lo, Math.round(+v))) : d;
    const pick = (v, list, d) => list.includes(v) ? v : d;
    c = c && typeof c === 'object' ? c : {};
    if ('sb' in c) o.sb = int(c.sb, 1, 100000, o.sb);
    if ('chips' in c) o.chips = int(c.chips, 10, 10000000, o.chips);
    o.chips = Math.max(o.chips, o.sb * 4);
    if ('ante' in c) o.ante = pick(c.ante, ['none', 'each', 'bb'], o.ante);
    if ('levelMin' in c) o.levelMin = int(c.levelMin, 0, 120, o.levelMin);
    if ('total' in c) o.total = +c.total ? int(c.total, 10, 720, o.total) : 0;   // planned length of the whole game in minutes; 0 = no end
    if ('time' in c) o.time = +c.time ? int(c.time, 5, 300, o.time) : 0;
    if ('bank' in c) o.bank = int(c.bank, 0, 300, o.bank);
    if ('betting' in c) o.betting = pick(c.betting, ['nl', 'pl', 'fl'], o.betting);
    if ('rebuys' in c) o.rebuys = pick(c.rebuys, ['none', 'one', 'unlimited'], o.rebuys);
    if ('maxPlayers' in c) o.maxPlayers = int(c.maxPlayers, 2, SEATS, o.maxPlayers);
    if ('late' in c) o.late = !!c.late;
    if ('showAll' in c) o.showAll = !!c.showAll;
    if ('pause' in c) o.pause = int(c.pause, 2, 30, o.pause);
    return o;
  }
  const text = (v, n) => String(v ?? '').replace(/[\u0000-\u001f\u007f]/g, ' ').trim().slice(0, n);

  // How many blind levels a game with a planned length needs. Games end about when the blinds are so big that
  // only END_BB big blinds are left on the table (checked by playing whole games: test/length.test.js).
  const END_BB = 16;
  const levelsNeeded = (allChips, sb) => { const i = LEVELS.findIndex(l => l * sb * 2 * END_BB >= allChips); return Math.max(1, i < 0 ? LEVELS.length - 1 : i); };
  const minutesPerLevel = (cfg, players) => cfg.total ? cfg.total / (levelsNeeded(cfg.chips * Math.max(2, players), cfg.sb) + .5) : cfg.levelMin;

  // What the table remembers about each player, for the statistics window. Only things everybody could see.
  const newStats = chips => ({ hands: 0, won: 0, joined: 0, big: 0, seen: 0, seenWon: 0, allin: 0, best: 0, bestName: '', kos: 0, out: null, paid: chips });
  // How well a player's connection does: 0 good, 1 slow, 2 bad, null unknown (or a bot). rtt: their last measured round trip.
  const health = (p, now) => p.bot ? null : !p.on ? 2 : p.heard === undefined ? null : now - p.heard > 11000 ? 2 : now - p.heard > 6500 || p.rtt > 350 ? p.rtt > 1000 ? 2 : 1 : 0;

  // SHA-256 of a short text. Safety copies hold this instead of a player's secret token, so a copy can't be used to take somebody's seat.
  const K = [], H0 = []; for (let n = 2; K.length < 64; n++) { let prime = true; for (let i = 2; i * i <= n; i++) if (n % i === 0) { prime = false; break; } if (!prime) continue; const frac = x => (x - Math.floor(x)) * 4294967296 | 0; if (H0.length < 8) H0.push(frac(Math.sqrt(n))); K.push(frac(Math.cbrt(n))); }
  function sha(t) {
    const b = [...new TextEncoder().encode(t)], bits = b.length * 8, h = [...H0], ro = (x, n) => x >>> n | x << 32 - n; b.push(128); while (b.length % 64 !== 56) b.push(0); b.push(0, 0, 0, 0, bits >>> 24 & 255, bits >>> 16 & 255, bits >>> 8 & 255, bits & 255);
    for (let o = 0; o < b.length; o += 64) {
      const w = []; for (let i = 0; i < 64; i++) w[i] = i < 16 ? b[o + i * 4] << 24 | b[o + i * 4 + 1] << 16 | b[o + i * 4 + 2] << 8 | b[o + i * 4 + 3] : (ro(w[i - 2], 17) ^ ro(w[i - 2], 19) ^ w[i - 2] >>> 10) + w[i - 7] + (ro(w[i - 15], 7) ^ ro(w[i - 15], 18) ^ w[i - 15] >>> 3) + w[i - 16] | 0;
      let [A, B, C, D, E, F, G, H] = h; for (let i = 0; i < 64; i++) { const x = H + (ro(E, 6) ^ ro(E, 11) ^ ro(E, 25)) + (E & F ^ ~E & G) + K[i] + w[i] | 0, y = (ro(A, 2) ^ ro(A, 13) ^ ro(A, 22)) + (A & B ^ A & C ^ B & C) | 0; H = G; G = F; F = E; E = D + x | 0; D = C; C = B; B = A; A = x + y | 0; }
      [A, B, C, D, E, F, G, H].forEach((x, i) => { h[i] = h[i] + x | 0; });
    }
    return h.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  }
  const hide = id => /^(bot-|#)/.test(id) ? id : '#' + sha(id); // the id a player has in a safety copy

  // The chance of each open hand to win, in percent (a split pot counts as a share). Only from cards everybody can see.
  function odds(hands, board) {
    const need = 5 - board.length, deck = Array.from({ length: 52 }, (_, i) => i).filter(c => !board.includes(c) && !hands.some(h => h.includes(c))), sum = hands.map(() => 0); let n = 0;
    const count = more => { const b = [...board, ...more], s = hands.map(h => best([...h, ...b], false).score), top = Math.max(...s), k = s.filter(x => x === top).length; s.forEach((x, i) => { if (x === top) sum[i] += 1 / k; }); n++; };
    if (need === 1) for (const c of deck) count([c]);
    else if (need === 2) { for (let i = 0; i < deck.length; i++) for (let j = i + 1; j < deck.length; j++) count([deck[i], deck[j]]); }
    else for (let t = 0; t < 2500; t++) { for (let i = 0; i < need; i++) { const k = i + Math.floor(Math.random() * (deck.length - i)); [deck[i], deck[k]] = [deck[k], deck[i]]; } count(deck.slice(0, need)); }
    return sum.map(x => { const p = x / n * 100; return p <= 0 ? 0 : p >= 99.999 ? 100 : Math.min(99, Math.max(1, Math.round(p))); });
  }

  class Table {
    constructor(room, out, saved, now = Date.now) {
      this.out = out; this.now = now; this.conns = new Map(); this.guests = new Map(); this.ev = []; // guests: connection -> who is only watching
      this.S = saved || { room, cfg: { ...DEFAULTS }, nextCfg: null, phase: 'lobby', hand: 0, players: [], board: [], deck: [],
        button: -1, host: null, turn: -1, turnId: 0, street: 0, bet: 0, minRaise: 0, raises: 0, dead: 0, aggr: -1, results: null, paused: false,
        wake: 0, deadline: 0, levelStart: 0, sb: 0, bb: 0, level: 0, log: [], left: {}, banned: [] };
      if (saved) for (const p of this.S.players) if (!p.bot) { p.on = false; p.voice = null; p.offAt = now(); }
      this.last = now();
    }
    // ---------- lookups
    at(seat) { return this.S.players.find(p => p.seat === seat); }
    order(from) { // seated players clockwise, starting after `from`
      const d = p => (p.seat - from - 1 + SEATS * 2) % SEATS;
      return [...this.S.players].sort((a, b) => d(a) - d(b));
    }
    live() { return this.S.players.filter(p => p.inHand && !p.folded); }
    get inHand() { return ['bet', 'gather', 'deal', 'show'].includes(this.S.phase); }
    collected() { return this.S.dead + this.S.players.reduce((s, p) => s + p.total - p.bet, 0); }
    potAll() { return this.S.dead + this.S.players.reduce((s, p) => s + p.total, 0); }
    say(kind, seat, m, more) { this.S.log.push({ k: kind, seat, m, ...more, name: this.at(seat)?.name ?? more?.name, c: this.at(seat)?.color, n: (this.S.logN = (this.S.logN || 0) + 1) }); if (this.S.log.length > 60) this.S.log.shift(); }
    emit(k, o = {}) { this.ev.push({ k, ...o }); }

    // ---------- messages from people
    handle(cid, m) {
      if (!m || typeof m !== 'object') return;
      const S = this.S;
      if (m.t === 'ping') { // each guest measures its own round trip and tells the table with the next ping
        const q = S.players.find(x => x.id === this.conns.get(cid)); if (q) { q.heard = this.now(); if (Number.isFinite(m.rtt) && m.rtt >= 0) q.rtt = Math.min(9999, Math.round(m.rtt)); }
        return this.out(cid, { t: 'pong', n: m.n });
      }
      if (m.t === 'join') return this.join(cid, m);
      if (m.t === 'report') return this.conns.has(cid) ? this.out(cid, { t: 'report', r: this.report() }) : undefined;
      const id = this.conns.get(cid), p = S.players.find(x => x.id === id), host = !!id && (id === S.host || (!!p && p === this.helper()));
      if (!p) { // somebody without a seat may talk and go. Only a table run by a TV screen has a host without a seat
        const g = this.guests.get(cid); if (!g) return;
        if (m.t === 'chat') { const s = text(m.m, 160); if (!s) return; this.say('chat', -1, s, { name: g.name }); this.emit('chat', { seat: -1, m: s }); return this.push(); }
        if (m.t === 'leave') return this.drop(cid); if (!host || !['start', 'cfg', 'bot', 'botlang', 'finish', 'kick', 'pause'].includes(m.t)) return;
      }
      switch (m.t) {
        case 'act': if (S.phase === 'bet' && !S.paused && S.turn === p.seat && m.turnId === S.turnId) { p.misses = 0; this.act(p, m.a, m.to); } break;
        case 'chat': { const s = text(m.m, 160); if (s) { this.say('chat', p.seat, s); this.emit('chat', { seat: p.seat, m: s }); } break; }
        case 'voice': p.voice = m.on && text(m.id, 24) ? { id: text(m.id, 24), muted: !!m.muted } : null; break;
        case 'rtc': { const q = this.at(m.to); if (p.voice && q?.voice && q !== p && JSON.stringify(m.d ?? null).length < 16000) for (const [c, id] of this.conns) if (id === q.id) this.out(c, { t: 'rtc', from: p.seat, id: p.voice.id, d: m.d }); return; }
        case 'rebuy': if (this.canRebuy(p)) this.rebuy(p); break;
        case 'sit': if (m.v && !p.sit && p.chips > 0 && !['lobby', 'gameover'].includes(S.phase)) this.out(cid, { t: 'note', m: 'While you sit out, you still pay the blinds.' }); p.sit = !!m.v; p.misses = 0; break;
        case 'show': if (S.phase === 'over' && p.inHand && p.cards.length && !p.shown) { // time for everybody to look: 10 seconds more, and never less than 10 after the last one who shows
          S.wake = S.results.some(r => r.wait) ? Math.max(S.wake, this.now() + 10000) : S.wake + 10000; S.results[0].wait = true; p.shown = true; } break;
        case 'leave': this.remove(p); this.conns.delete(cid); break;
        case 'start': if (host && (S.phase === 'lobby' || S.phase === 'gameover')) this.start(cid); break;
        case 'cfg': if (host) { const c = cleanCfg(m.cfg, S.nextCfg || S.cfg); if (this.inHand || S.phase === 'over') S.nextCfg = c; else this.useCfg(c); this.say('info', -1, 'The host changed the settings'); } break;
        case 'bot': if (host) this.addBot(cid, m.lang); break;
        case 'look': if (Number.isInteger(m.look) && m.look >= 0 && m.look < 9 && !S.players.some(q => q !== p && q.look === m.look)) p.look = m.look; break;
        case 'finish': if (!host || ['lobby', 'gameover'].includes(S.phase)) return; if (S.phase === 'wait') this.end(); else if (!S.last) { S.last = true; this.say('info', -1, 'The game ends after this hand'); for (const c of this.conns.keys()) this.out(c, { t: 'note', m: 'The game ends after this hand' }); } break;
        case 'botlang': if (host && S.phase === 'lobby') for (const b of S.players) if (b.bot) { b.name = ''; b.name = this.botName(b.look, m.lang); } break; // the host changed language before the game
        case 'kick': if (host && m.guest) { for (const [c, g] of this.guests) if (g.n === m.guest && this.conns.get(c) !== S.host) { S.banned.push(g.token); this.out(c, { t: 'err', fatal: true, m: 'The host removed you from the room.' }); this.drop(c); } return; } { const q = this.at(m.seat); if (host && q && q !== p) { for (const [c, id] of this.conns) if (id === q.id) { this.out(c, { t: 'err', fatal: true, m: 'The host removed you from the room.' }); this.conns.delete(c); } if (!q.bot) S.banned.push(q.id); this.remove(q); } break; }
        case 'pause': if (host) { S.paused = !S.paused; this.say('info', -1, S.paused ? 'Game paused' : 'Game resumed'); } break;
        default: return;
      }
      this.push();
    }
    join(cid, m) {
      const S = this.S, token = text(m.token, 80), name = text(m.name, 14) || 'Player';
      if (token.length < 8 || /^(bot-|#)/.test(token)) return;
      if (S.hidden) { const h = hide(token), q = S.players.find(x => x.id === h); if (q) { q.id = token; if (S.host === h) S.host = token; } if (S.left[h]) { S.left[token] = S.left[h]; delete S.left[h]; } if (S.banned.includes(h)) S.banned.push(token); } // the table came from a safety copy
      if (S.banned.includes(token)) return this.out(cid, { t: 'err', fatal: true, m: 'The host removed you from this room.' });
      const led = S.host && S.host === this.conns.get(cid), lead = id => { if (!S.host || led || cid === 'me') S.host = id; if (S.host === id) this.lost = 0; }; // whoever opened the room keeps it when they change place; 'me' is the browser that runs the table
      let p = S.players.find(x => x.id === token);
      if (p) {
        p.gone = false;
        for (const [c, id] of this.conns) if (id === token && c !== cid) { this.conns.delete(c); this.out(c, { t: 'err', fatal: true, m: 'You opened this seat in another tab.' }); }
        if (p.autoSit) p.sit = p.autoSit = false;
        p.on = true; p.pc = !!m.pc; p.name = name; p.misses = 0; delete p.heard; delete p.rtt;
      } else {
        const why = this.noSeat(token);
        const as = /^(new|watch|tv)$/.test(m.as || (m.watch && 'watch')) ? m.as || 'watch' : ''; // new: at the door, still choosing
        if (as || why) { // without a seat, by choice or because there is none
          const kind = as || 'watch', before = this.guests.get(cid); if (cid !== 'me' && [...this.guests].filter(([c, g]) => c !== cid && (g.as === 'new') === (kind === 'new')).length >= GUESTS) return this.out(cid, { t: 'err', fatal: true, m: 'Too many people are watching this table.' });
          if (!as) this.out(cid, { t: 'note', m: why }); if (kind === 'watch' && ![...this.guests.values()].some(g => g.token === token && g.as === 'watch') && !this.known?.has(token)) { this.say('info', -1, 'is watching', { name }); (this.known ||= new Set()).add(token); }
          this.guests.set(cid, { n: before?.n || (this.guestN = (this.guestN || 0) + 1), name, token, as: kind }); const id = 'watch:' + token; if (kind !== 'new' || !S.players.some(x => x.id === S.host)) lead(id); this.conns.set(cid, id); return this.push();
        }
        const playing = !['lobby', 'gameover'].includes(S.phase), back = playing && S.left[token]?.chips > 0; // leaving and coming back must not save anybody a blind
        p = this.seat({ id: token, name, on: true, pc: !!m.pc, look: Math.abs(m.look | 0) % 9, ...S.left[token], wait: back }); // coming back keeps the same chips
        delete S.left[token]; if (back) this.out(cid, { t: 'note', m: 'You play again when the big blind reaches you.' });
        this.say('info', p.seat, 'joined');
      }
      this.guests.delete(cid); this.conns.set(cid, token);
      lead(token);
      this.push();
    }
    hostTv() { const h = this.S.host; return !!h && [...this.guests].some(([c, g]) => g.as === 'tv' && this.conns.get(c) === h); }
    helper() { return this.hostTv() ? this.S.players.find(p => !p.bot && p.on && !p.gone) || null : null; } // a TV has no hands: the first player gets the host's buttons too
    noSeat(token) { const S = this.S; // why somebody new can't sit down now
      return S.players.filter(x => !x.gone).length >= S.cfg.maxPlayers || S.players.length >= SEATS ? 'The table is full, so you are watching.' : S.phase !== 'lobby' && (!S.cfg.late || (this.halfway() && !S.left[token])) ? 'This game is closed to new players, so you are watching.' : ''; }
    seat(o) {
      const S = this.S; let seat = 0;
      // spread people out: the free seat after the last one, then the first gap
      const free = Array.from({ length: SEATS }, (_, i) => i).filter(i => !this.at(i));
      seat = free.find(i => S.players.every(p => p.seat < i)) ?? free[0];
      const used = S.players.map(p => p.color);
      const p = { bot: false, chips: S.cfg.chips, bet: 0, total: 0, cards: [], inHand: false, folded: false, faced: null, act: '', bank: S.cfg.bank,
        buys: 0, sit: false, misses: 0, shown: false, fresh: !['lobby', 'gameover'].includes(S.phase), color: COLORS.find(c => !used.includes(c)) || COLORS[0], ...o, seat };
      if (p.st) delete S.past?.[p.st.id]; else this.fresh(p);
      const free9 = Array.from({ length: 9 }, (_, i) => (p.look + i) % 9).filter(l => !S.players.some(q => q.look === l)); // no twins; if the look is taken, prefer a similar body
      p.look = free9.includes(p.look) ? p.look : free9.find(l => isWoman(l) === isWoman(p.look)) ?? free9[0] ?? p.look;
      S.players.push(p); S.players.sort((a, b) => a.seat - b.seat);
      return p;
    }
    botName(look, lang) { // a name nobody at the table has, ignoring accents
      const plain = n => n.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(), used = this.S.players.map(p => plain(p.name));
      const names = (BOT_NAMES[Object.hasOwn(BOT_NAMES, lang) ? lang : 'en'])[isWoman(look) ? 'women' : 'men'].filter(n => !used.includes(plain(n))); return names.length ? names[rnd(names.length)] : 'Bot';
    }
    addBot(cid, lang) {
      const S = this.S;
      if (S.players.filter(p => !p.gone).length >= S.cfg.maxPlayers || S.players.length >= SEATS) return this.out(cid, { t: 'note', m: 'The table is full.' });
      const looks = Array.from({ length: 9 }, (_, i) => i).filter(l => !S.players.some(p => p.look === l)), look = looks.length ? looks[rnd(looks.length)] : rnd(9);
      const name = this.botName(look, lang);
      this.seat({ id: 'bot-' + name + rnd(1e9), name, bot: true, on: true, look });
    }
    drop(cid) {
      const id = this.conns.get(cid); this.conns.delete(cid); if (this.guests.delete(cid)) return this.push();
      const p = this.S.players.find(x => x.id === id);
      if (p) { p.on = false; p.voice = null; p.offAt = this.now(); this.push(); }
    }
    remove(p) {
      const S = this.S; this.say('info', p.seat, 'left');
      p.gone = true; p.on = false; p.voice = null;
      if (S.host === p.id) this.passHost();
      const playing = p.inHand && this.inHand;
      if (!playing) { if (!(p.inHand && S.phase === 'over')) this.purge(); return; }
      if (p.folded || !p.chips || S.open || this.live().length === 1) return; // all in, or nothing left to decide: the cards play on, and what they win stays with the one who left
      if (S.phase === 'bet' && S.turn === p.seat) this.act(p, 'fold');
      else { p.folded = true; p.act = 'Fold'; if (this.live().length === 1 && S.phase !== 'show') this.foldWin(); }
    }
    purge(all) { const S = this.S; S.players = S.players.filter(p => { if (!all && p.gone && p.inHand && (this.inHand || S.phase === 'over')) return true; /* their bets are still in the pot */ if (p.gone && !p.bot && S.phase !== 'lobby') S.left[p.id] = { chips: p.chips, buys: p.buys, bank: p.bank, st: p.st }; if (p.gone && S.phase !== 'lobby') { const { name, color, look, bot, chips, buys } = p; (S.past ||= {})[this.stat(p).id] = { name, color, look, bot, chips, buys, st: p.st }; } return !p.gone; }); }
    passHost() { const S = this.S, n = S.players.find(p => !p.bot && !p.gone && p.on); S.host = n ? n.id : null; if (n) this.say('info', n.seat, 'is now the host'); }

    // ---------- moving the table to another browser
    handOver(q) { // the host leaves on purpose: everything moves, also the hand being played
      const S = this.S, h = S.players.find(p => p.id === S.host); S.host = q.id; if (h) this.remove(h); this.say('info', q.seat, 'is now the host'); return structuredClone(S);
    }
    // A copy for the other players, in case the host disappears. It never holds cards, so nobody can peek: a hand being
    // played counts as cancelled in it, with every bet back at its owner.
    backup() {
      const S = structuredClone(this.S), cut = this.inHand;
      if (cut) {
        const d = S.players.find(p => p.seat === S.bbSeat); if (d) d.chips += S.dead;
        for (const p of S.players) if (p.inHand) { if (p.st) { p.st.hands--; if (p.in) p.st.joined--; if (!p.chips && p.total) p.st.allin--; } p.chips += p.total; }
        S.hand--; if (S.lastSeats) [S.button, S.sbSeat, S.bbSeat] = S.lastSeats; const i = S.log.findLastIndex(l => l.k === 'hand'); S.log = S.log.filter((l, k) => k < i || l.k === 'info' || l.k === 'chat');
      }
      for (const p of S.players) { Object.assign(p, { id: hide(p.id), bet: 0, total: 0, cards: [], inHand: false, folded: false, faced: null, act: '', shown: false, won: 0, voice: null }); delete p.best; }
      Object.assign(S, { hidden: true, host: S.host && hide(S.host), banned: S.banned.map(hide), left: Object.fromEntries(Object.entries(S.left).map(([k, v]) => [hide(k), v])), deck: [], board: [], results: null, turn: -1, bet: 0, dead: 0, street: 0, open: false, run: false, inBank: false });
      if (!['lobby', 'gameover'].includes(S.phase)) S.phase = 'wait';
      const next = this.S.players.filter(p => !p.bot && p.on && !p.gone && p.id !== this.S.host).sort((a, b) => !!b.pc - !!a.pc || a.seat - b.seat).map(p => hide(p.id)); // who takes over first: computers, then phones
      return { S, cut, next, now: this.now() };
    }
    adopt({ shift = 0, seats }) { // continues a table that came from another browser, once its players are back (or after 20 seconds)
      const S = this.S; S.logN = (S.logN || 0) + 1000; /* so it continues after lines the players already saw */ for (const k of ['wake', 'deadline', 'turnAt', 'levelStart', 'gameStart', 'autoAt', 'endAt']) if (S[k]) S[k] += shift;
      if (S.phase === 'wait') S.wake = this.now() + 1500; S.hold = { until: this.now() + 20000, seats };
    }
    freeze(dt) { const S = this.S; S.wake += dt; S.deadline += S.deadline ? dt : 0; S.turnAt += dt; S.levelStart += dt; S.gameStart += dt; S.autoAt += dt; }

    // ---------- game flow
    useCfg(c) {
      const S = this.S;
      if (S.phase === 'lobby') for (const p of S.players) { p.chips = c.chips; p.bank = c.bank; this.fresh(p, c.chips); }
      if (c.levelMin !== S.cfg.levelMin || c.sb !== S.cfg.sb || !!c.total !== !!S.cfg.total) S.levelStart = this.now();
      const plan = c.total !== S.cfg.total || c.sb !== S.cfg.sb; if (c.total && !S.cfg.total) S.gameStart = this.now(); // set during a game, the time counts from now
      S.cfg = c; S.nextCfg = null; if (plan && S.phase !== 'lobby') { S.autoLevel = 0; this.planLevel(); }
    }
    start(cid) {
      const S = this.S;
      if (S.players.filter(p => !p.gone).length < 2) return this.out(cid, { t: 'note', m: 'You need at least two players. Invite a friend or add a bot.' });
      if (S.nextCfg) { S.cfg = S.nextCfg; S.nextCfg = null; }
      S.left = {};
      for (const p of S.players) Object.assign(p, { chips: S.cfg.chips, bank: S.cfg.bank, buys: 0, sit: false, misses: 0 });
      Object.assign(S, { past: {}, bigPot: null, endAt: 0, last: false }); for (const p of S.players) this.fresh(p); S.track = []; this.mark(0);
      S.levelStart = S.gameStart = this.now(); S.autoLevel = 0; this.planLevel(); S.button = S.players[rnd(S.players.length)].seat; S.sbSeat = S.bbSeat = -1; S.hand = 0; S.paused = false;
      this.newHand();
    }
    fresh(p, chips = this.S.cfg.chips) { p.st = newStats(chips); p.st.id = this.S.ids = (this.S.ids || 0) + 1; }
    stat(p) { if (!p.st?.id) this.fresh(p, p.chips + p.total); return p.st; } // games saved by an older version have none
    mark(hand) { // everyone's chips after each hand, for the chart. Long games keep every second point, so it stays small
      const S = this.S, t = S.track ||= []; t.push([hand, Object.fromEntries(S.players.map(p => [this.stat(p).id, p.chips]))]); if (t.length > 120) S.track = t.filter((x, i) => i % 2 === 0 || i === t.length - 1); }
    report() { // the whole game so far, also for people who left. Places: chips first, then who lasted longest
      const S = this.S, over = S.phase === 'gameover', one = (p, gone) => { const { id, paid, best, ...t } = p.st, chips = p.chips + (p.total || 0); return { ...t, id, best, seat: gone ? -1 : p.seat, name: p.name, color: p.color, look: p.look, bot: !!p.bot, buys: p.buys || 0, chips: p.chips, up: p.chips - paid, gone, rank: gone && !(over && p.seat === S.champion && p.chips) ? 2 : chips > 0 ? 0 : 1, size: chips }; };
      const all = [...S.players.map(p => (this.stat(p), one(p, !!p.gone))), ...Object.values(S.past || {}).map(p => one(p, true))].filter(p => !p.gone || p.hands);
      all.sort((a, b) => a.rank - b.rank || b.size - a.size || (b.out?.[0] || 0) - (a.out?.[0] || 0) || (b.out?.[1] || 0) - (a.out?.[1] || 0)); for (const p of all) { delete p.rank; delete p.size; delete p.out; }
      return { over, hands: S.hand, time: S.hand ? Math.max(0, (S.endAt || this.now()) - (S.gameStart || this.now())) : 0, sb: S.sb, bb: S.bb, big: S.bigPot || null, track: S.track || [], players: all }; }
    canRebuy(p) { const r = this.S.cfg.rebuys; return p.chips === 0 && !this.halfway() && !p.gone && !(p.inHand && this.inHand) && !['lobby', 'gameover'].includes(this.S.phase) && (r === 'unlimited' || (r === 'one' && p.buys < 1)); }
    rebuy(p) { p.chips = this.S.cfg.chips; p.buys++; this.stat(p).paid += p.chips; p.st.out = null; p.inHand = this.S.phase === 'over' ? p.inHand : false; this.say('info', p.seat, 'bought in again'); }
    // With a planned length, each level lasts the time left divided by the levels left. It adapts when chips are added.
    planLevel() { const S = this.S; if (!S.cfg.total) return; const now = this.now(), all = S.players.reduce((s, p) => s + p.chips + p.total, 0) + (S.dead || 0), left = S.gameStart + S.cfg.total * 60000 - now, need = levelsNeeded(all, S.cfg.sb) - S.autoLevel + .5; S.autoAt = now + Math.max(60000, left / Math.max(1, need)); }
    halfway() { const S = this.S; return !!S.cfg.total && this.now() > S.gameStart + S.cfg.total * 30000; } // no more buy-ins or new players after this
    levelNow() { const S = this.S; return S.cfg.total ? S.autoLevel : S.cfg.levelMin ? Math.min(LEVELS.length - 1, Math.floor((this.now() - S.levelStart) / (S.cfg.levelMin * 60000))) : 0; }

    end() { // whoever has most chips wins
      const S = this.S, w = S.players.reduce((a, b) => b.chips > (a?.chips || 0) ? b : a, null); Object.assign(S, { phase: 'gameover', endAt: this.now(), champion: w?.seat ?? -1, last: false, paused: false, results: null, turn: -1 }); this.emit('gameover', { seat: S.champion });
    }
    newHand() {
      const S = this.S, now = this.now(), rich = S.players.filter(p => p.chips > 0);
      if (rich.length === 1 && rich[0].gone && S.phase === 'over' && !S.players.some(p => this.canRebuyLater(p) || (p.bot && this.canRebuy(p)))) return this.end(); // somebody left while all in and won every chip: they win the game
      this.purge(true);
      if (S.nextCfg) this.useCfg(S.nextCfg);
      for (const p of S.players) {
        if (p.bot && this.canRebuy(p)) this.rebuy(p);
        Object.assign(p, { bet: 0, total: 0, cards: [], inHand: false, folded: false, faced: null, act: '', shown: false, won: 0 });
      }
      Object.assign(S, { board: [], results: null, dead: 0, turn: -1, bet: 0, street: 0, aggr: -1, raises: 0, open: false, run: false });
      const withChips = S.players.filter(p => p.chips > 0);
      if (S.last || (withChips.length < 2 && !S.players.some(p => !withChips.includes(p) && this.canRebuyLater(p)))) return this.end();
      const away = p => !p.bot && (p.sit || !p.on), people = S.players.filter(p => !p.bot);
      if (withChips.length < 2 || withChips.every(away) || (people.some(p => p.chips > 0) && !people.some(p => p.on))) { S.phase = 'wait'; S.wake = now + 1000; return; } // nobody is there: no blinds are taken
      const { play, sbP, bbP, sbSeat, button } = this.positions(withChips, away);
      if (S.cfg.total && now >= S.autoAt && S.autoLevel < LEVELS.length - 1) { S.autoLevel++; this.planLevel(); }
      S.hand++; S.level = this.levelNow();
      S.sb = Math.max(1, Math.round(S.cfg.sb * LEVELS[S.level])); S.bb = S.sb * 2;
      S.lastSeats = [S.button, S.sbSeat, S.bbSeat]; S.button = button; S.sbSeat = sbSeat; S.bbSeat = bbP.seat;
      for (const p of play) { p.inHand = true; p.in = p.wait = p.fresh = false; this.stat(p).hands++; }
      const post = (p, n) => { n = Math.min(n, p.chips); p.chips -= n; p.bet += n; p.total += n; };
      if (S.cfg.ante === 'each') for (const p of play) { const n = Math.min(Math.max(1, Math.round(S.bb / 10)), p.chips); p.chips -= n; p.total += n; }
      if (sbP) { post(sbP, S.sb); sbP.act = 'Small blind'; } post(bbP, S.bb); bbP.act = 'Big blind';
      if (S.cfg.ante === 'bb') { const n = Math.min(S.bb, bbP.chips); bbP.chips -= n; S.dead += n; }
      S.deck = shuffle();
      for (let i = 0; i < 2; i++) for (const p of play) p.cards.push(S.deck.pop());
      for (const p of play) if (away(p)) { p.folded = true; p.act = 'Fold'; } // not at the table when the cards are dealt: the blinds are paid and the hand is dead
      S.bet = S.bb; S.minRaise = S.bb; S.full = S.bb; S.capped = false; S.raises = 1; S.aggr = -1;
      this.say('hand', -1, `Hand ${S.hand}, blinds ${S.sb}/${S.bb}`, { blinds: [sbP, bbP].filter(Boolean).map(p => [p.name, p.color, p.bet, p.seat]) }); this.emit('hand');
      S.phase = 'deal'; S.first = bbP.seat; S.wake = now + 700 + play.length * 180;
    }
    // Who plays the next hand and where the blinds are, by the "dead button" rule: the big blind always moves to the next
    // player, so nobody pays it twice in a row or skips it. The small blind goes to the last big blind and the button to
    // the last small blind, also when that seat is now empty. With two players the button is the small blind.
    positions(all, away) {
      const S = this.S, from = (seat, list) => this.order(seat).filter(p => list.includes(p)), far = (a, b) => (b - a + SEATS) % SEATS;
      const two = (list, bbP) => { const o = list.find(p => p !== bbP); return { play: [bbP, o], sbP: o, bbP, sbSeat: o.seat, button: o.seat }; };
      if (!(S.bbSeat >= 0)) { const o = from(S.button, all); if (o.length === 2) return two(o, o[1]); return { play: [...o.slice(1), o[0]], sbP: o[1], bbP: o[2], sbSeat: o[1].seat, button: o[0].seat }; } // first hand
      const bbP = from(S.bbSeat, all)[0]; let list = all.filter(p => p === bbP || !p.wait); if (list.length < 2 || list.every(away)) list = all; // who left and came back waits for the big blind, unless nobody else is there
      if (list.length === 2) return two(list, bbP);
      const sbSeat = S.bbSeat; let button = S.sbSeat;
      if (!(button >= 0) || button === sbSeat || far(button, sbSeat) >= far(button, bbP.seat) || button === bbP.seat) button = from(sbSeat, list).filter(p => p.seat !== sbSeat && p !== bbP).at(-1).seat; // after a hand between two players
      const ready = list.filter(p => !p.fresh || p.seat === button || far(button, p.seat) >= far(button, sbSeat)); if (!ready.every(away)) list = ready; // somebody new never starts between the button and the small blind, unless nobody else is there
      if (list.length === 2) return two(list, bbP);
      return { play: from(button, list), sbP: list.find(p => p.seat === sbSeat), bbP, sbSeat, button };
    }
    canRebuyLater(p) { const r = this.S.cfg.rebuys; return !p.bot && p.on && !p.sit && !p.gone && p.chips === 0 && !this.halfway() && (r === 'unlimited' || (r === 'one' && p.buys < 1)); }

    needs(p) {
      const S = this.S;
      if (!p.inHand || p.folded || p.chips <= 0) return false;
      const others = this.live().filter(q => q !== p);
      if (others.every(q => q.chips <= 0)) return p.bet < Math.max(...others.map(q => q.bet)); // nobody left to bet against
      return p.faced === null || p.bet < S.bet;
    }
    next(from) {
      const S = this.S;
      if (this.live().length === 1) return this.foldWin();
      const p = this.order(from).find(q => this.needs(q));
      if (!p) return this.endStreet();
      S.phase = 'bet'; S.turn = p.seat; S.turnId++; S.turnAt = this.now(); S.inBank = false;
      S.deadline = S.cfg.time ? S.turnAt + S.cfg.time * 1000 : 0; S.span = S.cfg.time * 1000;
      if (p.bot) S.wake = S.turnAt + 900 + rnd(1400);
    }
    legal(p) {
      const S = this.S, need = Math.max(0, S.bet - p.bet), all = p.bet + p.chips, fl = S.cfg.betting === 'fl';
      const most = Math.max(0, ...S.players.filter(q => q !== p && q.inHand).map(q => q.folded ? q.bet : q.bet + q.chips)), toCall = Math.max(0, Math.min(need, most - p.bet)); // never ask for more than somebody else can put in
      const o = { toCall: Math.min(toCall, p.chips), check: toCall === 0, raise: false, min: 0, max: 0, bet: S.bet === 0 };
      const rivals = this.live().some(q => q !== p && q.chips > 0), full = S.full ?? S.bet; // full: the bet without an all-in that was too short to count
      const reopened = p.faced === null || (fl ? full > (p.full ?? p.faced) : S.bet - p.faced >= S.minRaise); // a short all-in does not reopen the betting
      if (p.chips <= need || !rivals || !reopened) return o;
      let min = S.bet + S.minRaise, max = all;
      if (S.cfg.betting === 'pl') max = S.bet + this.potAll() + need;
      if (fl) { if (S.capped) return o; min = max = full + this.unit(); }
      o.raise = true; o.max = Math.min(max, all); o.min = Math.min(min, o.max);
      return o;
    }
    unit() { return this.S.street < 2 ? this.S.bb : this.S.bb * 2; } // the bet size in fixed limit
    act(p, a, to) {
      const S = this.S, L = this.legal(p), now = this.now();
      if (a === 'check' && !L.check) return;
      if (a === 'call' && L.check) a = 'check';
      if (a === 'raise') { to = Math.round(+to); if (!L.raise || !Number.isFinite(to)) return; to = Math.min(L.max, Math.max(L.min, to)); }
      else if (!['fold', 'check', 'call'].includes(a)) return;
      if (S.inBank) p.bank = Math.max(0, Math.floor((S.deadline - now) / 1000));
      const put = n => { p.chips -= n; p.bet += n; p.total += n; if (n > 0 && !p.in) { p.in = true; this.stat(p).joined++; } if (n > 0 && !p.chips) this.stat(p).allin++; };
      if (a === 'fold') { p.folded = true; p.act = 'Fold'; }
      else if (a === 'check') p.act = 'Check';
      else if (a === 'call') { put(L.toCall); p.act = p.chips ? 'Call ' + L.toCall : 'All in'; }
      else {
        const opening = S.bet === 0, size = to - S.bet;
        put(to - p.bet);
        if (S.cfg.betting === 'fl') { // an all-in of at least half a bet counts as a whole raise; a smaller one only as a call
          const unit = this.unit(), full = S.full ?? S.bet; S.full = full; if ((to - full) * 2 >= unit) { S.full = full + unit; S.raises++; if (S.raises >= 4 && this.live().length > 2) S.capped = true; }
        } else if (size >= S.minRaise) { S.minRaise = size; S.raises++; }
        S.bet = to; S.aggr = p.seat;
        p.act = p.chips === 0 ? 'All in' : (opening ? 'Bet ' : 'Raise to ') + to;
      }
      p.faced = S.bet; p.full = S.full;
      this.say('act', p.seat, p.act, { s: S.street, pot: this.potAll(), to: p.bet }); this.emit('act', { seat: p.seat, a: p.act === 'All in' ? 'allin' : a });
      this.next(p.seat);
    }
    refund() { // return the part of a bet nobody matched
      const t = this.S.players.filter(p => p.inHand).sort((a, b) => b.total - a.total);
      if (t.length < 2 || t[0].folded) return;
      const x = t[0].total - t[1].total;
      if (x > 0) { t[0].total -= x; t[0].bet = Math.max(0, t[0].bet - x); t[0].chips += x; }
    }
    endStreet() {
      const S = this.S; S.turn = -1; this.refund();
      const live = this.live();
      if (live.filter(p => p.chips > 0).length <= 1) S.open = true;     // all-in: hands go face up
      if (S.open && S.street < 3) S.run = true;                        // the rest of the cards decide it: everybody watches, with the odds
      S.phase = 'gather'; const shoved = S.players.some(p => p.inHand && p.act === 'All in' && p.bet); S.wake = this.now() + (S.run ? 2600 : S.open || shoved ? 1400 : 800); // time to see the chips pushed in
    }
    street() {
      const S = this.S;
      for (const p of S.players) { p.bet = 0; p.faced = null; if (p.inHand && !p.folded && p.chips > 0) p.act = ''; }
      if (S.street === 3) return this.showdown();
      S.street++; S.bet = S.full = 0; S.capped = false; S.minRaise = S.bb; S.raises = 0; S.aggr = -1;
      if (S.cfg.betting === 'fl' && S.street >= 2) S.minRaise = S.bb * 2;
      S.deck.pop();
      for (let i = S.street === 1 ? 3 : 1; i > 0; i--) S.board.push(S.deck.pop());
      this.emit('board', { n: S.board.length });
      if (S.open) { S.phase = 'gather'; S.wake = this.now() + (S.street === 1 ? 3800 : 3500); }
      else { S.phase = 'deal'; S.first = S.button; S.wake = this.now() + (S.street === 1 ? 900 : 600); }
    }
    pots(paid = p => p.total) {
      const S = this.S, inn = S.players.filter(p => p.inHand), live = this.live();
      const cuts = [...new Set(live.map(paid))].sort((a, b) => a - b), out = [];
      let prev = 0;
      cuts.forEach((cut, i) => {
        const top = i === cuts.length - 1 ? Infinity : cut;
        const amt = inn.reduce((s, p) => s + Math.max(0, Math.min(paid(p), top) - prev), 0) + (i === 0 ? S.dead : 0);
        const seats = live.filter(p => paid(p) >= cut).map(p => p.seat);
        const l = out[out.length - 1];
        if (l && l.seats.length === seats.length) l.amt += amt; else if (amt > 0) out.push({ amt, seats });
        prev = cut;
      });
      return out;
    }
    foldWin() {
      const S = this.S; this.refund();
      const w = this.live()[0], amt = this.potAll();
      this.finish([{ seat: w.seat, amt, hand: '', pot: '' }], 0);
    }
    showdown() {
      const S = this.S, live = this.live();
      for (const p of live) p.best = best([...p.cards, ...S.board]);
      const pots = this.pots(), res = [];
      pots.forEach((pot, i) => {
        const c = pot.seats.map(s => this.at(s)), top = Math.max(...c.map(p => p.best.score));
        const w = this.order(S.button).filter(p => c.includes(p) && p.best.score === top); // odd chips go left of the button first
        const share = Math.floor(pot.amt / w.length); let odd = pot.amt - share * w.length;
        for (const p of w) res.push({ seat: p.seat, amt: share + (odd-- > 0 ? 1 : 0), hand: p.best.name, cards: p.best.cards, pot: pots.length > 1 ? (i ? 'Side pot ' + i : 'Main pot') : '' });
      });
      // last aggressor shows first; a beaten hand may be mucked
      const o = this.order(S.button).filter(p => live.includes(p)), k = o.findIndex(p => p.seat === S.aggr);
      const seq = k > 0 ? [...o.slice(k), ...o.slice(0, k)] : o; let top = -1;
      for (const p of seq) {
        if (S.open || S.cfg.showAll || p.best.score >= top || res.some(r => r.seat === p.seat)) { p.shown = true; top = Math.max(top, p.best.score); }
        else p.act = 'Muck';
      }
      pots.forEach((pot, i) => { const name = pots.length > 1 ? (i ? 'Side pot ' + i : 'Main pot') : '', won = res.filter(r => r.pot === name), lost = pot.seats.map(s => this.at(s)).filter(p => p.shown && !won.some(r => r.seat === p.seat)).sort((a, b) => b.best.score - a.best.score)[0]; // only against a hand everybody can see
        if (lost) for (const r of won) { const k = kicker(this.at(r.seat).best, lost.best); if (k !== null) r.kick = k; } });
      for (const p of live) { const t = this.stat(p); t.seen++; if (res.some(r => r.seat === p.seat)) t.seenWon++; if (p.shown && p.best.score > t.best) { t.best = p.best.score; t.bestName = p.best.name; } }
      const beaten = p => { const i = pots.findLastIndex(x => x.seats.includes(p.seat)), name = pots.length > 1 ? (i ? 'Side pot ' + i : 'Main pot') : ''; return this.at(res.find(r => r.pot === name).seat); }; // who won the last chips of a player
      this.finish(res, 2000 + 900 * (pots.length - 1), beaten);
    }
    finish(res, extra, beaten) {
      const S = this.S;
      for (const r of res) { const p = this.at(r.seat); p.chips += r.amt; p.won = (p.won || 0) + r.amt; }
      for (const seat of new Set(res.map(r => r.seat))) { const p = this.at(seat), t = this.stat(p); t.won++; t.big = Math.max(t.big, p.won); }
      S.finalPot = res.reduce((s, r) => s + r.amt, 0); const by = [...new Set(res.map(r => r.seat))].map(s => this.at(s)), top = by.reduce((a, b) => b.won > a.won ? b : a);
      if (S.finalPot > (S.bigPot?.amt || 0)) S.bigPot = { hand: S.hand, amt: S.finalPot, by: by.map(p => p.name), with: res[0].hand };
      for (const p of S.players) if (p.inHand && !p.chips) { this.stat(p).out = [S.hand, p.total]; this.stat(beaten && !p.folded ? beaten(p) : top).kos++; }
      this.mark(S.hand);
      for (const p of S.players) { p.bet = 0; p.total = 0; delete p.best; }
      S.dead = 0; S.turn = -1; S.results = res; S.phase = 'over';
      for (const seat of new Set(res.map(r => r.seat))) { const r = res.find(x => x.seat === seat), p = this.at(seat); this.say('win', seat, `wins ${p.won}${r.hand ? ' with ' + r.hand.toLowerCase().replace(/\b(ace|king|queen|jack|ten|nine|eight|seven|six|five|four|three|two)/g, x => x[0].toUpperCase() + x.slice(1)) : ''}`); }
      this.emit('win'); S.wake = this.now() + S.cfg.pause * 1000 + extra;
    }
    timeout(p) {
      p.misses++; const L = this.legal(p);
      this.act(p, L.check ? 'check' : 'fold');
      if (!p.on || p.misses >= 2) { p.sit = true; p.autoSit = !p.on; this.say('info', p.seat, 'is sitting out'); }
    }
    // Call a few times a second.
    tick() {
      const S = this.S, now = this.now(), dt = now - this.last; this.last = now;
      if (!(now - this.checked < 1000)) { this.checked = now; const h = S.players.map(p => health(p, now)).join(); if (h !== this.healths) { this.healths = h; this.push(); } }
      if (S.paused) return this.freeze(dt);
      if (S.hold) { if (now < S.hold.until && S.hold.seats.some(s => { const p = this.at(s); return p && !p.gone && !p.on; })) return this.freeze(dt); delete S.hold; }
      const h = S.players.find(p => p.id === S.host), away = String(S.host).startsWith('watch:') && ![...this.conns.values()].includes(S.host); if (!away) this.lost = 0; else this.lost ||= now; // a TV that runs the table and is reloading
      if ((!h && (!String(S.host).startsWith('watch:') || (away && !this.keepHost && now - this.lost > 20000)) && S.players.some(p => !p.bot && p.on)) || (h && !this.keepHost && !h.on && now - h.offAt > 20000 && S.players.some(p => !p.bot && p.on))) { this.passHost(); this.push(); }
      if (S.phase === 'bet') {
        const p = this.at(S.turn);
        if (p.bot) { if (now >= S.wake) { this.botMove(p); this.push(); } return; }
        if (!p.on && now - Math.max(p.offAt, S.turnAt) > 15000) { this.timeout(p); return this.push(); }
        if (S.deadline && now >= S.deadline) {
          if (!S.inBank && p.bank > 0 && p.on) { S.inBank = true; S.span = p.bank * 1000; S.deadline = now + S.span; this.emit('bank', { seat: p.seat }); }
          else { if (S.inBank) p.bank = 0; S.inBank = false; this.timeout(p); }
          this.push();
        }
        return;
      }
      if (['lobby', 'gameover'].includes(S.phase) || now < S.wake) return;
      if (S.phase === 'deal') this.next(S.first);
      else if (S.phase === 'gather') this.street();
      else if (S.phase === 'over' || S.phase === 'wait') { const was = S.phase; this.newHand(); if (was === 'wait' && S.phase === 'wait') return; }
      this.push();
    }

    // ---------- bots
    botMove(p) {
      const S = this.S, L = this.legal(p), rivals = this.live().length - 1, N = 160; let w = 0;
      const deck = Array.from({ length: 52 }, (_, i) => i).filter(c => !p.cards.includes(c) && !S.board.includes(c));
      for (let i = 0; i < N; i++) {
        const need = 5 - S.board.length + rivals * 2;
        for (let j = 0; j < need; j++) { const k = j + Math.floor(Math.random() * (deck.length - j)); [deck[j], deck[k]] = [deck[k], deck[j]]; }
        const b = [...S.board, ...deck.slice(rivals * 2, need)], me = best([...p.cards, ...b], false).score;
        let top = 0; for (let r = 0; r < rivals; r++) top = Math.max(top, best([deck[r * 2], deck[r * 2 + 1], ...b], false).score);
        w += me > top ? 1 : me === top ? .5 : 0;
      }
      const eq = w / N, pot = this.potAll(), odds = L.toCall / (pot + L.toCall || 1), fair = 1 / (rivals + 1), r = Math.random();
      const strong = eq > Math.min(.8, fair * 1.7), size = Math.round((S.bet + (pot + L.toCall) * (.45 + Math.random() * .5)) / S.sb) * S.sb;
      if (L.raise && ((strong && r < .65) || (eq > fair && L.check && r < .3) || r < .04) && (S.raises < 4 || eq > .75)) return this.act(p, 'raise', Math.max(L.min, size));
      if (L.check) return this.act(p, 'check');
      const scared = L.toCall > p.chips * .4 ? .12 : .02;
      this.act(p, eq > odds + scared || (L.toCall <= S.bb && r < .5) ? 'call' : 'fold');
    }

    chances() { // worked out once for everybody, each time a card falls
      const S = this.S; if (!S.run || S.phase !== 'gather' || S.board.length > 4) return null;
      const live = this.live(), key = [S.hand, S.board.length, ...live.map(p => p.seat)].join(); if (this.oddsKey !== key) { this.oddsKey = key; const o = odds(live.map(p => p.cards), S.board); this.oddsNow = Object.fromEntries(live.map((p, i) => [p.seat, o[i]])); } return this.oddsNow;
    }
    // ---------- what each person may see
    view(id) {
      const S = this.S, me = S.players.find(p => p.id === id), now = this.now();
      const guest = me ? null : [...this.guests].find(([c]) => this.conns.get(c) === id)?.[1];
      const shown = p => p.shown || (S.open && p.inHand && !p.folded);
      return {
        room: S.room, you: me ? me.seat : -1, isHost: !!id && (id === S.host || (!!me && me === this.helper())), role: [guest?.as, me && 'play', 'watch'].find(Boolean), tv: [...this.guests.values()].some(g => g.as === 'tv'), tvHost: this.hostTv(), phase: S.phase, paused: S.paused, cfg: S.nextCfg || S.cfg, hand: S.hand,
        button: S.button, sbSeat: (this.inHand || S.phase === 'over') && this.at(S.sbSeat)?.inHand ? S.sbSeat : -1 /* nobody, when that seat is empty */, bbSeat: this.inHand || S.phase === 'over' ? S.bbSeat : -1, sb: S.sb, bb: S.bb, street: S.street, board: S.board, pot: this.collected(), potAll: this.potAll(), bet: S.bet, turn: S.turn, turnId: S.turnId,
        left: S.phase === 'bet' && S.deadline ? Math.max(0, (S.paused ? S.deadline - this.last : S.deadline - now)) : 0, span: S.span || 0, inBank: !!S.inBank, results: S.results, finalPot: S.finalPot || 0,
        gameLeft: S.cfg.total && !['lobby', 'gameover'].includes(S.phase) ? Math.max(0, S.gameStart + S.cfg.total * 60000 - now) : 0,
        levelLeft: S.cfg.total ? (!['lobby', 'gameover'].includes(S.phase) ? Math.max(0, S.autoAt - now) : 0) : S.cfg.levelMin && !['lobby', 'gameover'].includes(S.phase) ? Math.max(0, S.levelStart + (this.levelNow() + 1) * S.cfg.levelMin * 60000 - now) : 0,
        champion: S.phase === 'gameover' ? S.champion : -1, watching: [...this.guests.values()].filter(g => g.as === 'watch').map(g => ({ n: g.n, name: g.name })), canSit: !me && !this.noSeat(String(id).replace(/^watch:/, '')),
        pots: this.inHand && S.street > 0 ? this.pots(p => p.total - p.bet).map(p => p.amt) : [], log: S.log.slice(-30), ev: this.ev,
        run: !!S.run && ['gather', 'over'].includes(S.phase), odds: this.chances(), legal: me && S.phase === 'bet' && S.turn === me.seat ? this.legal(me) : null, canRebuy: !!me && this.canRebuy(me),
        players: S.players.filter(p => !p.gone || p.inHand).map(p => ({ seat: p.seat, name: p.name, color: p.color, look: p.look, chips: p.chips, bet: p.bet, inHand: p.inHand, folded: p.folded, act: p.act,
          on: p.on, pc: !!p.pc, bot: p.bot, sit: p.sit, bank: p.bank, buys: p.buys, won: p.won || 0, host: p.id === S.host, voice: p.voice || null, net: p.id === S.host && this.keepHost ? 0 : health(p, now), rtt: p.id === S.host && this.keepHost ? 0 : p.rtt ?? null, st: this.stats(p), n: p.cards.length,
          cards: p.cards.length && (p === me || shown(p)) ? p.cards : null, shown: shown(p) }))
      };
    }
    stats(p) { const { paid, best, id, out, ...t } = this.stat(p); return { ...t, up: p.chips - paid }; }
    push() {
      for (const [cid, id] of this.conns) this.out(cid, { t: 'view', v: this.view(id) });
      this.ev = []; this.onchange?.();
    }
  }
  // The card that broke a tie: both hands are worth the same until one side card is higher. Null when something else decided.
  const SIDE = { 0: 1, 1: 2, 2: 4, 3: 3, 5: 1, 7: 4 }; // where the side cards start, by kind of hand
  function kicker(a, b) { if (a.cat !== b.cat || !(a.cat in SIDE)) return null; const i = a.cards.findIndex((c, k) => c >> 2 !== b.cards[k] >> 2); return i >= SIDE[a.cat] ? a.cards[i] : null; }
  return { Table, best, odds, sha, hide, kicker, cleanCfg, minutesPerLevel, DEFAULTS, COLORS };
})();
