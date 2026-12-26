/* Optional game server for Hold'em Night. Needs only Node 18+, no packages:
     node server.js            -> http://localhost:8080   (PORT=3000 to change)
   Keep it next to index.html. The server deals the cards, so no player's browser ever holds the deck.
   Rooms live in memory: run a single instance, and expect a restart to end open games. */
const http = require('http'), fs = require('fs'), path = require('path'), vm = require('vm');
const file = path.join(__dirname, 'index.html'), PORT = process.env.PORT || 8080;
vm.runInThisContext(/<script id="engine">([\s\S]*?)<\/script>/.exec(fs.readFileSync(file, 'utf8'))[1]); // same rules as the page
const page = () => fs.readFileSync(file, 'utf8').replace('<!--SERVER-->', '<script>window.HOLDEM_SERVER=1</script>');
const rooms = new Map(), clean = s => String(s || '').toUpperCase().replace(/[^A-Z0-9-]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 24);

function open(id) {
  const r = { streams: new Map(), used: Date.now() };
  r.table = new Holdem.Table(id, (cid, m) => { r.streams.get(cid)?.write(`data: ${JSON.stringify(m)}\n\n`); });
  rooms.set(id, r); return r;
}
setInterval(() => { for (const r of rooms.values()) try { r.table.tick(); } catch (e) { console.error(e); } }, 200);
setInterval(() => { for (const [id, r] of rooms) { for (const s of r.streams.values()) s.write(': keep-alive\n\n'); if (r.streams.size) r.used = Date.now(); else if (Date.now() - r.used > 30 * 60e3) rooms.delete(id); } }, 10000);

const body = req => new Promise((ok, no) => { let s = ''; req.on('data', d => { s += d; if (s.length > 20000) { no(Error('too big')); req.destroy(); } }); req.on('end', () => { try { ok(JSON.parse(s) || {}); } catch (e) { no(e); } }); req.on('error', no); });
http.createServer(async (req, res) => {
  const u = new URL(req.url, 'http://x'), json = (o, c = 200) => { res.writeHead(c, { 'content-type': 'application/json' }); res.end(JSON.stringify(o)); };
  try {
    if (req.method === 'POST' && u.pathname.endsWith('/api/room')) {
      const b = await body(req), id = clean(b.room), r = rooms.get(id);
      if (id.length < 3) return json({ error: 'The room ID needs at least three letters or numbers.' });
      if (b.create && r && r.table.S.players.length && !r.table.S.players.some(p => p.id === b.token)) return json({ error: `Room ${id} is already open. Use “Join room”, or pick another ID.` });
      if (!b.create && !r) return json({ error: `No open room called ${id}. Check the ID, or create it.` });
      if (!r) { if (rooms.size >= 500) return json({ error: 'The server is full. Try again later.' }); open(id); }
      return json({ ok: true });
    }
    if (req.method === 'POST' && u.pathname.endsWith('/api/send')) {
      const b = await body(req), r = rooms.get(clean(b.room)); if (!r || !r.streams.has(b.cid)) return json({ error: 'gone' }, 410);
      r.table.handle(b.cid, b.m); return json({ ok: true });
    }
    if (u.pathname.endsWith('/api/stream')) {
      const r = rooms.get(clean(u.searchParams.get('room'))), cid = String(u.searchParams.get('cid') || '');
      if (!r || !/^[0-9a-f]{32}$/.test(cid)) return json({ error: 'gone' }, 404);
      res.writeHead(200, { 'content-type': 'text/event-stream', 'cache-control': 'no-cache, no-transform', 'x-accel-buffering': 'no' }); res.write(': hi\n\n');
      r.streams.get(cid)?.end(); r.streams.set(cid, res); r.used = Date.now();
      req.on('close', () => { if (r.streams.get(cid) === res) { r.streams.delete(cid); r.table.drop(cid); } }); return;
    }
    if (req.method === 'GET' && (u.pathname.endsWith('/') || u.pathname.endsWith('/index.html'))) { res.writeHead(200, { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-cache' }); return res.end(page()); }
    const extra = /\/(manifest\.webmanifest|sw\.js|legal\.html|icons\/[a-z0-9-]+\.png|people\/[a-z0-9-]+\.(?:bin|webp))$/.exec(u.pathname)?.[1], f = extra && path.join(__dirname, extra);
    if (req.method === 'GET' && f && fs.existsSync(f)) { res.writeHead(200, { 'content-type': { '.js': 'text/javascript', '.html': 'text/html; charset=utf-8', '.png': 'image/png', '.webp': 'image/webp', '.bin': 'application/octet-stream' }[path.extname(f)] || 'application/manifest+json', 'cache-control': 'no-cache' }); return res.end(fs.readFileSync(f)); }
    res.writeHead(404); res.end('Not found');
  } catch { if (!res.headersSent) json({ error: 'bad request' }, 400); }
}).listen(PORT, () => console.log(`Hold'em Night is running on http://localhost:${PORT}`));
