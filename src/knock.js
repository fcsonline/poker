/* Battery: the sensors only work between listen(true) and listen(false), which is your own turn or the test in Settings.
   Experimental: knock twice on the real table to check. The phone lies on the table and feels the knocks (motion
   sensor), hears them (microphone), or both. Everything is worked out on this device; no sound is kept or sent. */
// Finds two short, separate bumps in a stream of strengths. Same code for both sensors, no browser needed.
class KnockFinder {
  constructor({ min, ratio, ring }) { Object.assign(this, { min, ratio, ring, floor: 0, hits: [], peak: 0, onset: -1e9, loudAt: -1e9, calm: -1e9, skip: -1e9, level: 0, bad: false }); }
  get bar() { return Math.max(this.min, this.floor * this.ratio); }
  block(until) { if (until > this.skip) this.skip = until; this.hits = []; this.bad = false; } // something else shook or sounded: a touch, a vibration, the game itself
  feed(t, v) { // t in ms. Returns 'knock', 'double' or ''
    this.level = Math.max(v, this.level * .9); if (t < this.skip) { this.peak = 0; this.loudAt = t - 220; return ''; }
    const bar = this.bar, since = t - this.onset, ringing = this.peak * Math.exp(-since / 70), again = since >= 75 && v > bar && v > ringing * 1.8 && v > this.peak * .2; // louder than the first knock can still be: a quick second one
    const loud = v > Math.max(bar, this.peak * .3); let out = '';
    if (!loud && v <= bar) this.floor += (v - this.floor) * .02; else if (this.bad) this.floor += (v - this.floor) * .005; // steady noise raises the bar
    if (loud || again) {
      if (since >= 75 && (again || t - this.loudAt > 70)) { // a new bump
        if (!this.hits.length && t - this.loudAt < 300) this.bad = true; // no silence before it
        this.onset = t; this.peak = v; if (!this.bad) { this.hits.push({ t, v }); out = 'knock'; }
      } else { this.peak = Math.max(this.peak, v); if (this.hits.length) { const h = this.hits.at(-1); h.v = Math.max(h.v, v); } if (since > this.ring) { this.bad = true; this.hits = []; } } // too long for a knock: speech, or someone moving the phone
      this.loudAt = t; return this.bad ? '' : out;
    }
    const calm = t - this.loudAt, h = this.hits, gap = h.length > 1 ? h[1].t - h[0].t : 0; if (calm > 70) this.peak = 0; if (this.bad && calm > 300) this.bad = false;
    if (h.length === 1) { if (t - h[0].t > 850) this.hits = []; } else if (h.length && t - h.at(-1).t > Math.max(230, gap * 1.4)) { // no third knock in the same rhythm: three or more is somebody drumming
      this.hits = []; const r = h[0].v / h[1].v; if (h.length === 2 && gap <= 800 && r < 15 && r > 1 / 15) { this.pair = h[0].t; return 'double'; }
    } return '';
  }
}
const KNOCK_LEVELS = { motion: { low: .7, normal: .24, high: .16 }, sound: { low: .12, normal: .04, high: .015 } }; // m/s², and part of full volume
function createKnock({ sound, shared, onDouble, onKnock }) { // shared(): the microphone of the voice chat, when it is on
  const K = { mode: 'off', running: false, problem: '', active: false, ready: false, motion: null, mic: null, rate: 0 }; let want = false, plug = null, base = null, seen = 0, first = 0, wait, stream = null, nodes = [], level = 'normal', run = 0, log = [], pairs = {};
  const uses = k => K.mode === k || K.mode === 'both', note = (k, t, v) => { log.push([k, Math.round(t), +v.toFixed(3)]); if (log.length > 5000) log.splice(0, 1000); };
  function got(kind, r, at) { if (!r) return; note(kind + ':' + r, performance.now(), 0); if (r === 'knock') { if (K.mode !== 'both' || kind === 'motion') onKnock(); return; }
    if (K.mode !== 'both') return onDouble(at); pairs[kind] = at; if (Math.abs((pairs.motion ?? -1e9) - (pairs.mic ?? 1e9)) < 220) { pairs = {}; onDouble(at); } } // both sensors must notice the same two knocks
  function move(e) { const a = e.accelerationIncludingGravity || e.acceleration; if (!a || a.x == null) return; const t = performance.now(), now = [a.x, a.y, a.z]; seen++; first ||= t; K.rate = seen > 20 ? Math.round(seen * 1000 / (t - first)) : 0;
    base ||= now; const d = now.map((x, i) => x - base[i]), v = Math.hypot(...d); base = base.map((x, i) => x + Math.max(-.15, Math.min(.15, d[i] * .1))); note('motion', t, v); got('motion', K.motion.feed(t, v), K.motion.pair); }
  const WORKLET = `registerProcessor('knock',class extends AudioWorkletProcessor{constructor(){super();this.x=this.y=0;this.o=[]}process(i){const c=i[0][0];if(c){let p=0;for(const s of c){this.y=.985*(this.y+s-this.x);this.x=s;const a=Math.abs(this.y);if(a>p)p=a}this.o.push(p);if(this.o.length===8){this.port.postMessage(this.o);this.o=[]}}return true}})`;
  async function openMic(mine) { await sound.wake(); const c = sound.ctx, from = shared(); K.from = undefined;
    const s = from ? from.clone() : await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false } }); if (mine !== run) return s.getTracks().forEach(t => t.stop());
    stream = s; s.getAudioTracks().forEach(t => { t.enabled = false; }); if (!c.knockReady) { const u = URL.createObjectURL(new Blob([WORKLET], { type: 'text/javascript' })); await c.audioWorklet.addModule(u); URL.revokeObjectURL(u); c.knockReady = true; } if (mine !== run) return;
    const src = c.createMediaStreamSource(s), n = new AudioWorkletNode(c, 'knock', { numberOfOutputs: 1 }), mute = c.createGain(), step = 128000 / c.sampleRate; let clock = 0; mute.gain.value = 0; nodes = [src, n, mute];
    plug = on => { s.getAudioTracks().forEach(t => { t.enabled = on; }); clock = 0; if (on) { src.connect(n); n.connect(mute); mute.connect(c.destination); } else nodes.forEach(x => x.disconnect()); };
    K.from = from; n.port.onmessage = e => { if (mine !== run || !K.active) return; const now = performance.now(); clock = clock && Math.abs(now - clock) < 250 ? clock : now - e.data.length * step; let top = 0; for (const v of e.data) { clock += step; top = Math.max(top, v); got('mic', K.mic.feed(clock, v), K.mic.pair); } note('mic', clock, top); }; }
  function apply() { // switches the sensors on or off
    const on = want && K.running && K.ready; if (on === K.active) return; K.active = on; base = null; seen = first = 0; pairs = {}; clearTimeout(wait); for (const f of [K.motion, K.mic]) if (f) { f.hits = []; f.peak = f.level = 0; f.bad = false; f.onset = f.loudAt = -1e9; }
    if (uses('motion')) { if (on) { addEventListener('devicemotion', move); wait = setTimeout(() => { if (!seen) K.problem = 'This device has no motion sensor.'; }, 2000); } else removeEventListener('devicemotion', move); } plug?.(on); }
  const listen = on => { want = on; apply(); };
  function stop() { run++; K.ready = false; apply(); K.active = false; plug = null; clearTimeout(wait); removeEventListener('devicemotion', move); nodes.forEach(n => n.disconnect()); nodes = []; stream?.getTracks().forEach(t => t.stop()); stream = null; K.running = false; base = null; seen = first = 0; pairs = {}; }
  async function start(mode, sensitivity) { // call it from a click: iPhones only then ask for permission
    stop(); const mine = run; K.mode = mode; level = sensitivity; K.problem = ''; if (mode === 'off') return; K.running = true; log = [];
    K.motion = new KnockFinder({ min: KNOCK_LEVELS.motion[level], ratio: 3, ring: 200 }); K.mic = new KnockFinder({ min: KNOCK_LEVELS.sound[level], ratio: 6, ring: 110 });
    try { if (uses('motion')) { if (!window.DeviceMotionEvent) throw 'none'; if (DeviceMotionEvent.requestPermission && await DeviceMotionEvent.requestPermission() !== 'granted') throw 'refused'; if (mine !== run) return; }
    } catch (e) { if (mine === run) { stop(); K.problem = e === 'none' ? 'This device has no motion sensor.' : 'Motion access was refused.'; } return; }
    if (uses('sound')) try { await openMic(mine); } catch (e) { console.warn('knock', e); if (mine === run) { stop(); K.problem = 'No access to the microphone.'; } return; }
    if (mine === run) { K.ready = true; apply(); }
  }
  const block = (ms, only) => { const t = performance.now() + ms; if (only !== 'mic') K.motion?.block(t); if (only !== 'motion') K.mic?.block(t); };
  const meter = () => { const f = uses('motion') && K.mode !== 'sound' ? K.motion : K.mic; return f ? Math.min(1, f.level / f.bar / 3) : 0; }; // one third is the point where a bump counts
  return Object.assign(K, { start, stop, listen, block, meter, uses, report: () => { const end = performance.now(); return JSON.stringify({ device: navigator.userAgent, mode: K.mode, sensitivity: level, motionPerSecond: K.rate, problem: K.problem, data: log.filter(l => l[1] > end - 10000).map(([k, t, v]) => [k, Math.round(t - end), v]) }); } });
}
