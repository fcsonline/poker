/* Plays the recordings in sounds.js. Takes change every time, with small pitch differences, and come from the player's side of the table. */
function createSound(volume, played = () => {}, silent = () => false) { // volume(): 0 (off) to 1
  let ctx = null, out, room, buffers = null; const last = {}, rand = (a, b) => a + Math.random() * (b - a);
  async function wake() {
    if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)({ latencyHint: 'interactive' }); } catch { return; }
      const squash = ctx.createDynamicsCompressor(); squash.threshold.value = -14; squash.ratio.value = 4; squash.connect(ctx.destination); out = ctx.createGain(); out.connect(squash);
      // a hint of the room, so everything sounds like it happens in the same place
      const n = Math.floor(ctx.sampleRate * .42), ir = ctx.createBuffer(2, n, ctx.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); let low = 0; for (let i = 0; i < n; i++) { low += (Math.random() * 2 - 1 - low) * .35; d[i] = low * Math.exp(-i / (n * .17)); } } room = ctx.createGain(); room.gain.value = .3; const v = ctx.createConvolver(); v.buffer = ir; room.connect(v); v.connect(squash);
      buffers = {}; for (const [k, takes] of Object.entries(SOUNDS)) buffers[k] = await Promise.all(takes.map(b => new Promise((ok, no) => { const s = atob(b), a = new Uint8Array(s.length); for (let i = 0; i < s.length; i++) a[i] = s.charCodeAt(i); ctx.decodeAudioData(a.buffer, ok, no); }))).catch(() => []); }
    if (ctx.state !== 'running') ctx.resume?.();
  }
  function play(k, { at = 0, vol = 1, pan = 0, rate = 1, vary = .05 } = {}) {
    const loud = volume(), takes = buffers?.[k]; if (!loud || silent(k) || !takes?.length || ctx.state !== 'running') return; let i = Math.floor(Math.random() * takes.length); if (takes.length > 1 && i === last[k]) i = (i + 1) % takes.length; last[k] = i;
    played(k, at); const s = ctx.createBufferSource(), g = ctx.createGain(), p = ctx.createStereoPanner?.(); s.buffer = takes[i]; s.playbackRate.value = rate * rand(1 - vary, 1 + vary); g.gain.value = vol * loud * (vary ? rand(.85, 1.1) : 1); s.connect(g); if (p) { p.pan.value = Math.max(-.7, Math.min(.7, pan)); g.connect(p); }
    (p || g).connect(out); (p || g).connect(room); s.start(ctx.currentTime + at);
  }
  const chips = (n, o = {}) => { for (let i = 0; i < n; i++) play('chip', { ...o, at: (o.at || 0) + i * rand(.035, .06), vol: (o.vol || 1) * rand(.6, 1), vary: .09 }); };
  function heart() { // two soft thumps, while everybody waits for the last cards
    const loud = volume(); if (!loud || silent('heart') || ctx?.state !== 'running') return; for (const [at, v] of [[0, .5], [.27, .32]]) { const t = ctx.currentTime + at, o = ctx.createOscillator(), g = ctx.createGain(); o.type = 'triangle'; o.frequency.setValueAtTime(105, t); o.frequency.exponentialRampToValueAtTime(46, t + .13); g.gain.setValueAtTime(.0001, t); g.gain.exponentialRampToValueAtTime(v * loud, t + .012); g.gain.exponentialRampToValueAtTime(.0001, t + .24); o.connect(g); g.connect(out); o.start(t); o.stop(t + .26); } }
  return { wake, play, heart, get ctx() { return ctx; },
    deal(n) { for (let i = 0; i < n; i++) play('slide', { at: .1 + i * .09, vol: .8, pan: rand(-.4, .4) }); },
    board(n, at) { for (let i = 0; i < n; i++) { play('slide', { at: at + i * .16, vol: .55 }); play('place', { at: at + .3 + i * .16, vol: .9, pan: (i - 1) * .15 }); } },
    check(pan) { play('knock', { at: .2, pan }); play('knock', { at: .54, pan, vol: .85 }); },
    cut(pan) { play('chip', { pan, vol: .16, rate: 1.1, vary: .08 }); },
    riffle(pan) { for (let i = 0; i < 8; i++) play('chip', { at: i * .03 + Math.random() * .008, pan, vol: .1 + i * .012, rate: 1.22, vary: .07 }); play('chip', { at: .33, pan, vol: .2, rate: 1.02 }); }, // both halves of a small stack falling into each other
    fold(pan) { play('shove', { at: .18, pan, vol: .9 }); },
    bet(size, pan) { if (size > .5) play('stack', { at: .16, pan }); chips(2 + Math.round(Math.min(1, size) * 5), { at: .26, pan }); }, // size: compared with the pot
    allin(pan, late = 0) { play('rake', { at: late + .1, pan, vol: 1.1 }); play('stack', { at: late + .55, pan }); chips(10, { at: late + .3, pan }); },
    gather() { play('rake', { at: .1, vol: .55 }); chips(3, { at: .42, vol: .6 }); },
    win(pan, mine) { play('rake', { at: .45, pan, vol: 1.1 }); chips(8, { at: .85, pan }); if (mine) play('win', { at: .55, vary: 0 }); } };
}
