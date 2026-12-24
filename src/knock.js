/* Experimental: knock twice on the real table to check. The phone lies on the table, feels the knocks (motion sensors)
   and hears them (microphone). The microphone is much more precise; the motion sensors prove that the table itself was
   hit, so talking is not mistaken for knocks. Everything is worked out on this device; no sound is kept or sent.
   Battery: the sensors only work between listen(true) and listen(false), which is your own turn or the test in Settings. */
// Finds short, separate bumps in a stream of strengths. Same code for all sensors, no browser needed.
class KnockFinder {
  constructor({ min, ratio, ring, quiet }) { Object.assign(this, { min, ratio, ring, quiet, floor: 0, hits: [], peak: 0, onset: -1e9, loudAt: -1e9, skip: -1e9, mute: [], level: 0, bad: false }); }
  get bar() { return Math.max(this.min, this.floor * this.ratio); }
  reset() { this.hits = []; this.peak = this.level = 0; this.bad = false; this.onset = this.loudAt = -1e9; }
  block(until) { if (until > this.skip) this.skip = until; this.hits = []; this.bad = false; } // a touch or a vibration shook the phone
  feed(t, v) { // t in ms. Returns 'knock', 'double' or ''
    if (this.mute.length) { this.mute = this.mute.filter(m => m[1] > t); if (this.mute.some(m => t >= m[0])) v = 0; } // the game's own sounds
    this.level = Math.max(v, this.level * .9); if (t < this.skip) { this.peak = 0; this.loudAt = t - this.quiet * .7; return ''; }
    const bar = this.bar, since = t - this.onset, ringing = this.peak * Math.exp(-since / 70), again = since >= 75 && v > bar && v > ringing * 1.8 && v > this.peak * .2; // louder than the first knock can still be: a quick second one
    const loud = v > Math.max(bar, this.peak * .3); let out = '';
    if (!loud && v <= bar) this.floor += (v - this.floor) * .02; else if (this.bad) this.floor += (v - this.floor) * .005; // steady noise raises the bar
    if (loud || again) {
      if (since >= 75 && (again || t - this.loudAt > 70)) { // a new bump
        if (!this.hits.length && t - this.loudAt < this.quiet) this.bad = true; // no silence before it
        this.onset = t; this.peak = v; if (!this.bad) { this.hits.push({ t, v }); out = 'knock'; }
      } else { this.peak = Math.max(this.peak, v); if (this.hits.length) { const h = this.hits.at(-1); h.v = Math.max(h.v, v); } if (since > this.ring) { this.bad = true; this.hits = []; } } // too long for a knock: speech, or someone moving the phone
      this.loudAt = t; return this.bad ? '' : out;
    }
    const calm = t - this.loudAt, h = this.hits, gap = h.length > 1 ? h[1].t - h[0].t : 0; if (calm > 70) this.peak = 0; if (this.bad && calm > this.quiet) this.bad = false;
    if (h.length === 1) { if (t - h[0].t > 1000) this.hits = []; } else if (h.length && t - h.at(-1).t > Math.max(230, Math.min(430, gap * 1.6))) { // the rhythm stopped. A third bump is often the hand landing; more is somebody drumming
      this.hits = []; if (h.length <= 3 && gap <= 950) { this.pair = [h[0].t, h[1].t]; return 'double'; }
    } return '';
  }
}
// Decides with both sensors. fit: how strong this player's knocks are on this table, learned in Settings.
const KNOCK_FIT = { motion: .16, mic: .022, shake: .011, feels: true, hears: true };
class KnockJudge {
  constructor(fit = {}, soft = false) { fit = this.fit = { ...KNOCK_FIT, ...fit }; this.learnt = 'when' in fit;
    this.motion = new KnockFinder({ min: soft ? .07 : fit.motion, ratio: soft ? 2.6 : 3, ring: 330, quiet: 130 }); this.mic = new KnockFinder({ min: soft ? .006 : fit.mic, ratio: soft ? 4 : 5, ring: 75, quiet: 220 });
    this.felt = []; this.heard = []; this.wait = []; this.fired = -1e9; this.hum = .0008; this.keep = soft ? 30000 : 1600; }
  reset() { this.motion.reset(); this.mic.reset(); this.felt = []; this.heard = []; this.wait = []; }
  most(list, t, a, b) { let m = 0; for (const [at, v] of list) if (at >= t - a && at <= t + b && v > m) m = v; return m; }
  get moves() { return this.fit.shake > 0 && this.felt.length > 3; } // the motion sensor works and can feel this table
  shake(t) { let e = 0, n = 0; for (const [at, v] of this.felt) if (at >= t - 130 && at <= t + 150) { e += v * v; n++; } return e - n * this.hum; } // how much the table moved around that moment, above the usual jitter
  shaken(t) { return this.shake(t) > Math.max(this.hum * 7, this.fit.shake * .7); }
  both(a, b) { return this.shake(a) + this.shake(b) > Math.max(this.hum * 10, this.fit.shake * 1.3); } // two knocks are judged together, since a reading can miss most of one
  feed(kind, t, v) { // returns { hits } after a knock, { double: time } after two, or null
    const list = kind === 'motion' ? this.felt : this.heard; list.push([t, v]); while (list[0][0] < t - this.keep) list.shift(); let out = null;
    if (kind === 'motion' && v < this.motion.bar) this.hum += (v * v - this.hum) * .01; const r = this[kind].feed(t, v); if (r === 'knock') { if (kind === 'motion' || !this.moves) out = { hits: Math.min(2, this[kind].hits.length), at: t, kind }; else this.wait.push({ t, n: this.mic.hits.length }); }
    if (r === 'double') { const p = this[kind].pair, sure = kind === 'motion' ? this.fit.feels && this.mic.hits.length < 4 : !this.moves ? this.mic.min >= .02 || this.learnt : this.both(...p); if (sure && p[0] > this.fired + 500) { this.fired = p[1]; this.wait = []; return { double: p[0], kind }; } }
    this.wait = this.wait.filter(w => { if (this.shaken(w.t)) { out ||= { hits: Math.min(2, w.n), at: w.t, kind: 'mic' }; return false; } return t < w.t + 220; });
    if (out) { const old = this.shown; if (old && Math.abs(out.at - old.at) < 230 && out.hits <= old.hits) return null; this.shown = out; } return out; // the other sensor noticed the same knock
  }
}
// Learning: the player knocks a few times and both bars are set below those knocks and above the noise.
function fitKnocks(samples, floor) { // samples: [{ motion, mic, shake }], the strength of each knock. floor: the noise in between, with the strongest jitter and the hum
  const mid = k => { const a = samples.map(s => s[k]).sort((x, y) => x - y); return a[Math.floor((a.length - 1) * .34)]; }, m = mid('motion'), s = mid('mic'), e = mid('shake'); // a rather soft one of them
  const feels = m > Math.max(.1, floor.jitter * 1.8), hears = s > Math.max(.004, floor.mic * 5); return { feels, hears, shake: e > floor.hum * 14 ? Math.max(.006, Math.min(.05, e * .3)) : 0, motion: feels ? Math.max(.08, floor.jitter * 1.6, m * .45) : 9, mic: hears ? Math.max(.003, floor.mic * 4, s * .3) : .3, when: 1 };
}
function createKnock({ sound, shared, onDouble, onKnock }) { // shared(): the microphone of the voice chat, when it is on
  const K = { on: false, running: false, active: false, ready: false, problem: '', feels: false, hears: false, rate: 0, judge: new KnockJudge() };
  let want = false, plug = null, base = null, seen = 0, first = 0, wait, stream = null, nodes = [], run = 0, log = [], fit = null, lesson = null;
  const note = (k, t, v) => { log.push([k, Math.round(t), +v.toFixed(4)]); if (log.length > 6000) log.splice(0, 1000); };
  function take(kind, t, v) { note(kind, t, v); const r = K.judge.feed(kind, t, v); if (lesson) return learn(t, kind, v); if (!r) return; if (r.double !== undefined) { note(kind + ':double', t, 0); onDouble(r.double); } else { note(r.kind + ':knock', r.at, 0); onKnock(r.hits); } }
  function learn(t, kind, v) { // simpler than playing: anything clearly louder than the quiet moment before counts as a knock
    const L = lesson, J = K.judge; if (t < L.from) return; if (t < L.from + 700) { L.noise[kind] = Math.max(L.noise[kind], v); return; }
    if (v > (kind === 'mic' ? Math.max(.006, L.noise.mic * 3) : Math.max(.13, L.noise.motion * 1.9)) && t - L.last > 400 && L.at.length < L.need) { L.last = t; L.at.push(t); L.step(L.at.length); }
    if (L.at.length < L.need || t < L.last + 260) return; const got = L.at.map(at => ({ motion: J.most(J.felt, at, 160, 180), mic: J.most(J.heard, at, 160, 180), shake: J.shake(at) })), f = fitKnocks(got, { motion: J.motion.floor, mic: J.mic.floor, hum: J.hum, jitter: L.noise.motion });
    lesson = null; if (f.feels || f.hears) fit = f; K.judge = new KnockJudge(fit || {}); L.done(f); }
  function move(e) { const a = e.accelerationIncludingGravity || e.acceleration, g = e.rotationRate; if (!a || a.x == null) return; const real = performance.now(), t = Math.abs(real - e.timeStamp) < 2000 ? e.timeStamp : real, now = [a.x, a.y, a.z]; // the event's own time: a slow frame may deliver several at once
    seen++; first ||= t; K.feels = true; K.rate = seen > 20 ? Math.round((seen - 1) * 1000 / (t - first)) : 0; base ||= now; const d = now.map((x, i) => x - base[i]); base = base.map((x, i) => x + Math.max(-.15, Math.min(.15, d[i] * .1)));
    take('motion', t, Math.hypot(...d, .2 * Math.hypot(g?.alpha || 0, g?.beta || 0, g?.gamma || 0))); } // the gyroscope notices small table shakes that the accelerometer rounds away
  const WORKLET = `registerProcessor('knock',class extends AudioWorkletProcessor{constructor(){super();this.x=this.y=0;this.o=[]}process(i){const c=i[0][0];if(c){let p=0;for(const s of c){this.y=.985*(this.y+s-this.x);this.x=s;const a=Math.abs(this.y);if(a>p)p=a}this.o.push(p);if(this.o.length===8){this.port.postMessage(this.o);this.o=[]}}return true}})`;
  async function openMic(mine) { await sound.wake(); const c = sound.ctx, from = shared(); K.from = undefined;
    const s = from ? from.clone() : await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); if (mine !== run) return s.getTracks().forEach(t => t.stop());
    stream = s; s.getAudioTracks().forEach(t => { t.enabled = false; }); if (!c.knockReady) { const u = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })); await c.audioWorklet.addModule(u); URL.revokeObjectURL(u); c.knockReady = true; } if (mine !== run) return;
    const src = c.createMediaStreamSource(s), n = new AudioWorkletNode(c, 'knock', { numberOfOutputs: 1 }), mute = c.createGain(), step = 128000 / c.sampleRate; let clock = 0; mute.gain.value = 0; nodes = [src, n, mute];
    plug = on => { s.getAudioTracks().forEach(t => { t.enabled = on; }); clock = 0; if (on) { src.connect(n); n.connect(mute); mute.connect(c.destination); } else nodes.forEach(x => x.disconnect()); };
    K.from = from; n.port.onmessage = e => { if (mine !== run || !K.active) return; const now = performance.now(); clock = clock && Math.abs(now - clock) < 250 ? clock : now - e.data.length * step; for (const v of e.data) { clock += step; take('mic', clock, v); } }; }
  function apply() { // switches the sensors on or off
    const on = want && K.running && K.ready; if (on === K.active) return; K.active = on; base = null; seen = first = 0; clearTimeout(wait); if (lesson) { lesson = null; K.judge = new KnockJudge(fit || {}); } K.judge.reset();
    if (on) { K.feels = false; addEventListener('devicemotion', move); wait = setTimeout(() => { if (!seen && !K.hears) K.problem = 'This device cannot feel or hear knocks.'; }, 2000); } else removeEventListener('devicemotion', move); plug?.(on); }
  const listen = on => { want = on; apply(); };
  function stop() { run++; K.ready = false; apply(); K.active = false; plug = null; clearTimeout(wait); removeEventListener('devicemotion', move); nodes.forEach(n => n.disconnect()); nodes = []; stream?.getTracks().forEach(t => t.stop()); stream = null; K.running = K.hears = false; }
  async function start({ mic = true, learnt = null } = {}) { // call it from a click: iPhones only then ask for permission
    stop(); const mine = run; fit = learnt; K.noMic = false; K.problem = ''; K.running = true; log = []; K.judge = new KnockJudge(fit || {}); let moves = !!window.DeviceMotionEvent;
    if (window.DeviceMotionEvent?.requestPermission) try { moves = await DeviceMotionEvent.requestPermission() === 'granted'; } catch { moves = false; } if (mine !== run) return;
    if (mic) try { await openMic(mine); if (mine !== run) return; K.hears = true; } catch (e) { console.warn('knock', e); if (mine !== run) return; K.problem = moves ? '' : 'No access to the microphone or the motion sensor.'; K.noMic = true; }
    if (!mic && !moves) K.problem = 'Motion access was refused.'; if (K.problem) { const why = K.problem; stop(); K.problem = why; return; } K.ready = true; apply();
  }
  function teach(need, step, done) { K.judge = new KnockJudge({}, true); lesson = { need, step, done, at: [], noise: { motion: .02, mic: .001 }, last: -1e9, from: performance.now() + 450 }; } // skips the tap on the button, then listens to the quiet for a moment
  const block = ms => { const t = performance.now() + ms; K.judge.motion.block(t); K.judge.mic.block(t); }, mute = (from, to) => { const t = performance.now(); if (K.active || K.running) K.judge.mic.mute.push([t + from, t + to]); };
  const meter = () => { const J = K.judge; return Math.min(1, Math.max(K.feels && J.fit.feels ? J.motion.level / J.motion.bar : 0, K.hears && J.fit.hears ? J.mic.level / J.mic.bar : 0) / 3); }; // one third is the point where a bump counts
  return Object.assign(K, { start, stop, listen, teach, block, mute, meter, get learning() { return !!lesson; }, report: () => { const end = performance.now(); return JSON.stringify({ device: navigator.userAgent, microphone: K.hears, motionPerSecond: K.rate, learnt: fit, floor: [K.judge.motion.floor, K.judge.mic.floor].map(x => +x.toFixed(4)), problem: K.problem, data: log.filter(l => l[1] > end - 10000 && (l[0] !== 'mic' || l[2] > .003)).slice(-2500).map(([k, t, v]) => [k, Math.round(t - end), v]) }); } });
}
