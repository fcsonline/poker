/* Voice chat. Every two people who join it connect directly to each other with WebRTC; the table only passes on
   the messages they need to find each other. Nobody hears or sends anything before pressing the microphone. */
function createVoice({ send, ice, sound, failed }) {
  const V = { on: false, muted: false, mic: false, id: '', busy: false, quiet: new Set() }, links = new Map(); let stream = null, mine = null, told = 0, loop = 0;
  const newId = () => Array.from(crypto.getRandomValues(new Uint8Array(9)), b => (b % 36).toString(36)).join(''), tell = () => { told = Date.now(); send({ t: 'voice', on: V.on, id: V.id, muted: V.muted || !V.mic }); };
  function meter(s) { try { const c = sound.ctx, a = c.createAnalyser(), n = c.createMediaStreamSource(s); a.fftSize = 512; n.connect(a); const d = new Float32Array(512); return { level: 0, read() { a.getFloatTimeDomainData(d); let e = 0; for (const x of d) e += x * x; const l = Math.min(1, Math.max(0, Math.sqrt(e / 512) - .006) * 9); this.level = l > this.level ? this.level + (l - this.level) * .6 : this.level * .82; }, stop() { n.disconnect(); } }; } catch { return null; } }
  function shut(seat) { const l = links.get(seat); if (!l) return; links.delete(seat); clearTimeout(l.wait); l.meter?.stop(); l.pc.onconnectionstatechange = l.pc.onicecandidate = l.pc.ontrack = null; l.pc.close(); if (l.audio) { l.audio.srcObject = null; l.audio.remove(); } }
  function open(seat, id, tries = 0) { // the person whose id sorts first makes the call
    shut(seat); const pc = new RTCPeerConnection({ iceServers: ice }), l = { pc, id, n: newId(), early: [], state: 'new', tries, caller: V.id < id }; links.set(seat, l); const say = d => send({ t: 'rtc', to: seat, d: { ...d, for: id, n: l.n } });
    if (stream) for (const t of stream.getAudioTracks()) pc.addTrack(t, stream); else if (l.caller) pc.addTransceiver('audio', { direction: 'recvonly' });
    pc.onicecandidate = e => { if (e.candidate) say({ c: e.candidate.toJSON() }); };
    pc.ontrack = e => { const s = e.streams[0] || new MediaStream([e.track]); l.audio ||= document.body.appendChild(Object.assign(document.createElement('audio'), { autoplay: true, hidden: true })); l.audio.playsInline = true; l.audio.srcObject = s; l.audio.muted = V.quiet.has(seat); l.audio.play().catch(() => addEventListener('pointerdown', () => l.audio?.play().catch(() => {}), { once: true })); l.meter?.stop(); l.meter = meter(s); };
    pc.onconnectionstatechange = () => { l.state = pc.connectionState; if (l.state === 'connected') l.tries = 0; if (l.state === 'failed' && l.caller && links.get(seat) === l) { if (l.tries < 4) l.wait = setTimeout(() => V.on && links.get(seat) === l && open(seat, id, l.tries + 1), 1500 * (l.tries + 1)); else failed(seat); } };
    l.say = say; if (l.caller) (async () => { try { await pc.setLocalDescription(await pc.createOffer()); say({ sdp: pc.localDescription.toJSON() }); } catch (e) { console.warn('voice', e); } })(); return l;
  }
  const bitrate = d => ({ type: d.type, sdp: d.sdp });
  async function hear(from, id, d) { // a message from another player's browser
    if (!V.on || !d || d.for !== V.id) return; let l = links.get(from); if (d.sdp?.type === 'offer') { if (V.id < id) return; if (!l || l.id !== id || l.n !== d.n) l = open(from, id); l.n = d.n; } if (!l || l.id !== id || l.n !== d.n) return;
    try { if (d.sdp) { await l.pc.setRemoteDescription(bitrate(d.sdp)); for (const c of l.early.splice(0)) await l.pc.addIceCandidate(c); if (d.sdp.type === 'offer') { await l.pc.setLocalDescription(await l.pc.createAnswer()); l.say({ sdp: l.pc.localDescription.toJSON() }); } } else if (d.c) { if (l.pc.remoteDescription) await l.pc.addIceCandidate(d.c); else l.early.push(d.c); } } catch (e) { console.warn('voice', e); }
  }
  async function start() { // returns '' or the reason why there is no microphone
    if (V.on || V.busy) return ''; if (!window.RTCPeerConnection) return 'none'; V.busy = true; let why = ''; await sound.wake();
    try { if (!navigator.mediaDevices?.getUserMedia) why = 'insecure'; else { stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }); stream.getAudioTracks()[0].onended = () => { V.mic = false; if (V.on) tell(); }; } } catch (e) { why = e.name === 'NotAllowedError' ? 'blocked' : 'missing'; }
    V.busy = false; V.mic = !!stream; V.on = true; V.muted = false; V.id = newId(); mine = stream && meter(stream); tell(); loop = setInterval(() => { mine?.read(); for (const l of links.values()) l.meter?.read(); }, 60); return why;
  }
  function stop() { if (!V.on) return; V.on = V.mic = false; for (const s of [...links.keys()]) shut(s); clearInterval(loop); mine?.stop(); mine = null; stream?.getTracks().forEach(t => t.stop()); stream = null; tell(); V.id = ''; }
  function mute(m) { V.muted = m; stream?.getAudioTracks().forEach(t => { t.enabled = !m; }); tell(); }
  function sync(players, you) { // called with every update from the table
    if (!V.on) return; const me = players.find(p => p.seat === you); if (me && me.voice?.id !== V.id) { if (Date.now() - told < 2500) return; for (const s of [...links.keys()]) shut(s); V.id = newId(); return tell(); } // the table lost us, for example after a reconnection
    const there = new Map(players.filter(p => p.voice && p.seat !== you).map(p => [p.seat, p.voice.id])); for (const [s, l] of links) if (there.get(s) !== l.id) shut(s); for (const [s, id] of there) if (!links.has(s) && V.id < id) open(s, id);
  }
  return Object.assign(V, { track: () => stream, start, stop, mute, sync, hear, level: seat => seat === 'me' ? (V.muted ? 0 : mine?.level || 0) : V.quiet.has(seat) ? 0 : links.get(seat)?.meter?.level || 0, state: seat => links.get(seat)?.state, silence(seat, q) { q ? V.quiet.add(seat) : V.quiet.delete(seat); const a = links.get(seat)?.audio; if (a) a.muted = q; }, links });
}
