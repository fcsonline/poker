/* Players: sculpted heads, hair, clothes and hands, all built from code (no model files). */
function createPeople(THREE, scene, mat, paint) {
  const TAU = Math.PI * 2, clamp = (x, a = 0, b = 1) => Math.min(b, Math.max(a, x)), smooth = (a, b, x) => { const t = clamp((x - a) / (b - a)); return t * t * (3 - 2 * t); }, bell = (x, s) => Math.exp(-(x * x) / (2 * s * s));
  const LOOKS = [
    { skin: '#e2b08c', hair: '#3b2619', cut: 'side', stubble: .35, top: 'blazer', cloth: '#39465c' },
    { skin: '#c98d66', hair: '#1d1412', cut: 'long', f: 1, top: 'knit' },
    { skin: '#7a4a33', hair: '#17110f', cut: 'bald', beard: 1, top: 'blazer', cloth: '#8b8170' },
    { skin: '#f0c8ac', hair: '#8d3f1f', cut: 'bob', f: 1, freckles: 1, top: 'blazer', cloth: '#e6ddcc' },
    { skin: '#5f3a29', hair: '#120d0c', cut: 'fade', stubble: .2, top: 'knit' },
    { skin: '#e8bb9b', hair: '#b9b6b0', cut: 'side', beard: 1, glasses: 1, top: 'knit', old: 1 },
    { skin: '#a86f4c', hair: '#2a1a15', cut: 'bun', f: 1, glasses: 1, top: 'blazer', cloth: '#4a3b4f' },
    { skin: '#dba47e', hair: '#5a3a22', cut: 'cap', stubble: .5, top: 'knit' },
    { skin: '#efc6a2', hair: '#c79a55', cut: 'pony', f: 1, top: 'knit' }];
  const HW = .238, HH = .335, HD = .275;
  // Turns a direction on the unit sphere into a point on a head.
  function headPoint(x, y, z, L, out) {
    const front = smooth(-.1, .55, z), low = clamp(-y), f = L.f ? 1 : 0;
    let px = x * HW * (1 - (f ? .4 : .27) * Math.pow(low, 1.7)) * (y > .3 ? 1 - .06 * (y - .3) : 1), py = y * HH, pz = z * HD;
    if (z < 0) pz *= y > 0 ? 1.08 : 1.08 - .42 * smooth(0, .8, low);
    else pz *= 1 - .1 * smooth(.35, 1, y);
    px *= 1 - .07 * bell(y - .3, .16) * smooth(.4, .9, Math.abs(x));                                             // temples
    const ax = Math.abs(x);
    let d = 0;
    d -= .036 * bell(ax - .37, .15) * bell(y - .075, .105);                                                     // eye sockets
    d += (f ? .006 : .014) * bell(y - .25, .07) * bell(ax - .28, .26);                                          // brow
    d += .012 * bell(ax - .5, .16) * bell(y + .17, .14);                                                        // cheekbones
    const bridge = smooth(.27, -.17, y) * smooth(-.31, -.2, y);
    d += (.012 + (f ? .062 : .074) * bridge) * bell(x, .062 + .042 * smooth(0, -.2, y)) * smooth(-.31, -.2, y) * smooth(.34, .1, y); // nose
    d += .02 * bell(ax - .125, .045) * bell(y + .215, .045);                                                    // nostrils
    const lips = bell(x, .19);
    d += (.019 + .006 * f) * lips * bell(y + .365, .036) + (.022 + .007 * f) * lips * bell(y + .458, .06) - .016 * bell(x, .23) * bell(y + .411, .014);
    d += .017 * bell(x, .24) * bell(y + .74, .19) - .003 * bell(x, .2) * bell(y + .56, .06);                       // chin
    pz += d * front; pz += .02 * smooth(-.45, -.9, y) * front;
    return out.set(px, py, pz);
  }
  const V = new THREE.Vector3(), headGeo = {}, sphereDir = new THREE.SphereGeometry(1, 104, 84);
  function shell(L, fn) { const g = sphereDir.clone(), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i); headPoint(x, y, z, L, V); fn?.(V, x, y, z); p.setXYZ(i, V.x, V.y, V.z); } g.computeVertexNormals(); // close the seam in the shading
    const n = g.attributes.normal; for (let r = 0; r <= 84; r++) { const a = r * 105, b = a + 104; V.set(n.getX(a) + n.getX(b), n.getY(a) + n.getY(b), n.getZ(a) + n.getZ(b)).normalize(); n.setXYZ(a, V.x, V.y, V.z); n.setXYZ(b, V.x, V.y, V.z); } return g; }
  const mixc = (a, b, t) => '#' + new THREE.Color(a).lerp(new THREE.Color(b), t).getHexString();
  // Face paint. (x, y) is the direction on the front of the head.
  const R = matchMedia('(pointer: coarse)').matches ? .5 : 1; // smaller textures on phones
  function faceTexture(L) { return paint(2048 * R, 1024 * R, g => { const w = 2048, h = 1024; g.scale(R, R);
    const at = (x, y) => { const s = Math.sqrt(Math.max(1e-6, 1 - y * y)); return [Math.acos(clamp(-x / s, -1, 1)) / TAU * w, Math.acos(y) / Math.PI * h]; };
    g.fillStyle = L.skin; g.fillRect(0, 0, w, h);
    const glow = (x, y, r, c, a) => { const [px, py] = at(x, y), q = g.createRadialGradient(px, py, 0, px, py, r); q.addColorStop(0, c); q.addColorStop(1, 'transparent'); g.globalAlpha = a; g.fillStyle = q; g.fillRect(px - r, py - r, r * 2, r * 2); g.globalAlpha = 1; };
    for (const s of [-1, 1]) { glow(s * .47, -.17, 85, '#c4412c', L.f ? .26 : .17); glow(s * .37, .08, 75, mixc(L.skin, '#3a1a18', .7), .38); }
    glow(0, -.18, 48, '#c4412c', .2); glow(0, -.6, 60, mixc(L.skin, '#3a1a18', .6), .16);
    const poly = (pts, fill) => { g.beginPath(); pts.forEach(([x, y], i) => g[i ? 'lineTo' : 'moveTo'](...at(x, y))); g.closePath(); g.fillStyle = fill; g.fill(); };
    if (L.freckles) { g.fillStyle = '#a85a35'; for (let i = 0; i < 90; i++) { const [x, y] = at((Math.random() - .5) * 1.1, -.12 + (Math.random() - .5) * .26); g.globalAlpha = .35; g.beginPath(); g.arc(x, y, 1 + Math.random() * 1.6, 0, TAU); g.fill(); } g.globalAlpha = 1; }
    if (L.stubble) { g.fillStyle = L.hair; for (let i = 0; i < 16000; i++) { const x = (Math.random() - .5) * 1.9, y = -.2 - Math.random() * .75, in_ = y < -.3 - .02 / (Math.abs(x) + .2) && !(Math.abs(x) < .23 && y > -.5 && y < -.33); if (!in_ || x * x + y * y > .99 || (Math.abs(x) > .35 && y > -.42 - (.9 - Math.abs(x)) * .5 && Math.abs(x) < .8)) continue; const [px, py] = at(x, y); g.globalAlpha = L.stubble; g.fillRect(px, py, 2, 2.4); } g.globalAlpha = 1; }
    const lip = mixc(L.skin, L.f ? '#b3263a' : '#8a3a34', L.f ? .62 : .42), W = .235;
    const up = [], lo = []; for (let i = 0; i <= 20; i++) { const x = -W + i / 20 * 2 * W, k = 1 - (x / W) ** 2; up.push([x, -.412 + .062 * Math.pow(k, .7) - .012 * bell(x, .035)]); lo.push([x, -.412 - .082 * Math.pow(k, .8)]); }
    poly([...up, ...lo.slice().reverse()], lip); g.strokeStyle = mixc(L.skin, '#2a0c0c', .75); g.lineWidth = 4; g.beginPath(); for (let i = 0; i <= 20; i++) { const x = -W * 1.06 + i / 20 * 2.12 * W; g[i ? 'lineTo' : 'moveTo'](...at(x, -.412 + .02 * (x / W) ** 2)); } g.stroke();
    // brows, stroke by stroke
    g.strokeStyle = L.old ? '#8f8b86' : mixc(L.hair, '#1a100c', .35); g.lineCap = 'round'; for (const s of [-1, 1]) for (let i = 0; i < 150; i++) { const t = Math.random(), x = .15 + t * .42, y = .235 + .06 * Math.sin(t * 2.4) + (Math.random() - .5) * (L.f ? .028 : .046) * (1.15 - t); const [a, b] = at(s * x, y), [c, d] = at(s * (x + .035), y + .012 - t * .02); g.lineWidth = L.f ? 2 : 2.8; g.globalAlpha = .7; g.beginPath(); g.moveTo(a, b); g.lineTo(c, d); g.stroke(); } g.globalAlpha = 1;
    for (const s of [-1, 1]) { g.strokeStyle = mixc(L.skin, '#2a0c0c', .6); g.lineWidth = 5; g.beginPath(); const [a, b] = at(s * .115, -.235); g.ellipse(a, b, 11, 6, 0, 0, TAU); g.fillStyle = mixc(L.skin, '#1a0606', .75); g.fill(); }
    if (L.old) { g.strokeStyle = mixc(L.skin, '#5a2a20', .5); g.lineWidth = 3; g.globalAlpha = .55; for (const y of [.42, .5]) { g.beginPath(); for (let i = 0; i <= 14; i++) g[i ? 'lineTo' : 'moveTo'](...at(-.3 + i / 14 * .6, y + .015 * Math.sin(i))); g.stroke(); } for (const s of [-1, 1]) { g.beginPath(); g.moveTo(...at(s * .2, -.2)); g.quadraticCurveTo(...at(s * .32, -.3), ...at(s * .33, -.43)); g.stroke(); } g.globalAlpha = 1; } }); }
  const irisTex = c => paint(256, 128, (g, w, h) => { g.fillStyle = '#f1ece6'; g.fillRect(0, 0, w, h); const x = w * .25, y = h / 2; g.fillStyle = '#1a1210'; g.beginPath(); g.ellipse(x, y, 21, 21, 0, 0, TAU); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, y, 18, 0, TAU); g.fill(); g.fillStyle = '#080606'; g.beginPath(); g.arc(x, y, 9, 0, TAU); g.fill(); g.fillStyle = '#fff'; g.beginPath(); g.arc(x + 6, y - 7, 4, 0, TAU); g.fill(); });
  const strands = paint(512, 256, (g, w, h) => { g.fillStyle = '#d8d8d8'; g.fillRect(0, 0, w, h); for (let i = 0; i < 1500; i++) { const v = 130 + Math.random() * 125; g.strokeStyle = `rgba(${v},${v},${v},.5)`; g.lineWidth = 1 + Math.random() * 1.5; const x = Math.random() * w; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 5, h * .3, x - 5, h * .6, x + (Math.random() - .5) * 16, h); g.stroke(); } });
  const knitTex = paint(256, 256, (g) => { g.fillStyle = '#e4e4e4'; g.fillRect(0, 0, 256, 256); g.fillStyle = 'rgba(0,0,0,.13)'; for (let x = 0; x < 256; x += 8) g.fillRect(x, 0, 3, 256); }); knitTex.wrapS = knitTex.wrapT = THREE.RepeatWrapping; knitTex.repeat.set(5, 1);

  // A skin over rings: { y, x, z, o } = height, half width, half depth, forward offset.
  function loft(rings, gap) { const N = 44, S = 6, p = [], uv = [], ix = [], cr = (a, b, c, d, t) => .5 * (2 * b + (c - a) * t + (2 * a - 5 * b + 4 * c - d) * t * t + (3 * b - a - 3 * c + d) * t * t * t), n = rings.length, rows = (n - 1) * S + 1;
    for (let r = 0; r < rows; r++) { const i = Math.min(n - 2, Math.floor(r / S)), t = r / S - i, R = k => rings[clamp(k, 0, n - 1)], v = k => cr(R(i - 1)[k], R(i)[k], R(i + 1)[k], R(i + 2)[k], t); const y = v('y'), rx = v('x'), rz = v('z'), o = v('o'), open = gap ? gap(y) : 0;
      for (let k = 0; k <= N; k++) { const a = open + k / N * (TAU - 2 * open), c = Math.cos(a), s = Math.sin(a), e = .82; p.push(Math.sign(s) * Math.pow(Math.abs(s), e) * rx, y, Math.sign(c) * Math.pow(Math.abs(c), e) * rz + o); uv.push(k / N, r / rows); if (r < rows - 1 && k < N) { const q = r * (N + 1) + k; ix.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
  // A limb: a tube along points with its own radius at each one.
  function limb(pts, rad, seg = 26, N = 16) { const c = new THREE.CatmullRomCurve3(pts.map(q => new THREE.Vector3(...q)), false, 'catmullrom', .5), fr = c.computeFrenetFrames(seg), p = [], uv = [], ix = []; for (let i = 0; i <= seg; i++) { const t = i / seg, P = c.getPoint(t), f = t * (rad.length - 1), k = Math.min(rad.length - 2, Math.floor(f)), r = rad[k] + (rad[k + 1] - rad[k]) * smooth(0, 1, f - k), u = Math.round(c.getUtoTmapping(0) + t * seg); for (let j = 0; j <= N; j++) { const a = j / N * TAU, n = fr.normals[u], b = fr.binormals[u]; p.push(P.x + (n.x * Math.cos(a) + b.x * Math.sin(a)) * r, P.y + (n.y * Math.cos(a) + b.y * Math.sin(a)) * r, P.z + (n.z * Math.cos(a) + b.z * Math.sin(a)) * r); uv.push(j / N, t); if (i < seg && j < N) { const q = i * (N + 1) + j; ix.push(q, q + 1, q + N + 1, q + 1, q + N + 2, q + N + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); g.computeVertexNormals(); return g; }
  const rounded = (w, h, d, r) => { const s = new THREE.Shape(), x = -w / 2 + r, y = -h / 2 + r; s.moveTo(x, y - r); s.lineTo(-x, y - r); s.quadraticCurveTo(-x + r, y - r, -x + r, y); s.lineTo(-x + r, -y); s.quadraticCurveTo(-x + r, -y + r, -x, -y + r); s.lineTo(x, -y + r); s.quadraticCurveTo(x - r, -y + r, x - r, -y); s.lineTo(x - r, y); s.quadraticCurveTo(x - r, y - r, x, y - r); const b = Math.min(.06, d * .4), g = new THREE.ExtrudeGeometry(s, { depth: d - b * 2, bevelThickness: b, bevelSize: b * .8, bevelSegments: 4, curveSegments: 8 }); g.translate(0, 0, -d / 2 + b); return g; };

  const chairSeat = rounded(1.12, .98, .2, .16), chairBack = rounded(1.12, 1.05, .17, .22), leg = new THREE.CylinderGeometry(.035, .025, .72, 10), leather = mat('#4d4038', { roughness: .5 }), legMat = mat('#1f1a18', { roughness: .4 }), shoe = new THREE.SphereGeometry(.12, 16, 12);
  const cache = {}; // geometry and textures are shared by everyone with the same look
  function parts(k) { if (cache[k]) return cache[k]; const L = LOOKS[k], c = cache[k] = { L };
    c.head = shell(L); c.face = faceTexture(L);
    const cut = L.cut, noise = (x, y, z) => Math.sin(x * 23 + y * 9) * Math.sin(z * 19 - y * 13) * .5 + Math.sin(x * 47 + z * 31) * .25;
    if (cut !== 'bald') c.hair = shell(L, (v, x, y, z) => { // everything below the hairline is tucked inside the head
      const ax = Math.abs(x), low = { side: -.12, fade: .02, long: -.62, bob: -.6, bun: -.2, pony: -.2, cap: -.16 }[cut], part = cut === 'side' || cut === 'bob' || cut === 'long';
      const brow = (part ? .57 + .08 * Math.sin((x + .25) * 3) : cut === 'fade' ? .56 : .58) - .55 * smooth(.42, .86, ax) * (L.f ? .8 : 1);
      const line = z > .05 ? THREE.MathUtils.lerp(brow, low + .1, smooth(.55, .05, z)) : low - (cut === 'side' || cut === 'fade' || cut === 'cap' ? .28 * smooth(.05, -.6, z) : .2), ear = L.f && cut !== 'bun' && cut !== 'pony' ? 0 : .2 * bell(z + .02, .16) * smooth(.8, .95, ax);
      const m = smooth(line + ear - .07, line + ear + .13, y);
      const vol = { side: .035 + .05 * smooth(.45, .95, y) + .012 * smooth(.1, .6, x), fade: .008 + .05 * smooth(.45, .75, y), long: .05 + .015 * smooth(.6, 1, y), bob: .055 + .035 * smooth(.35, -.3, y), bun: .028, pony: .03, cap: .02 }[cut] + .008 * noise(x, y, z);
      const n = Math.hypot(x, y, z) || 1, g = -.022 + (vol + .022) * Math.pow(m, .8); v.x += x / n * g; v.y += y / n * g; v.z += z / n * g; });
    if (L.beard) c.beard = shell(L, (v, x, y, z) => { const ax = Math.abs(x), top = -.2 - .16 * smooth(.62, .3, ax) - .02, m = smooth(top + .04, top - .12, y) * smooth(-.15, .1, z) * (1 - smooth(-.52, -.49, y) * smooth(-.31, -.345, y) * bell(x, .001 + .2) * 1.6 * (ax < .25 ? 1 : 0)) , mous = bell(y + .305, .035) * smooth(.27, .2, ax) * (z > 0 ? 1 : 0), a = clamp(Math.max(m, mous)), g = -.022 + a * (.044 + .03 * smooth(-.35, -.85, y) + .004 * noise(x * 2, y * 2, z)); v.x += x * g; v.y += y * g; v.z += z * g; });
    if (cut === 'long' || cut === 'bob') { const l = cut === 'long' ? -.62 : -.3; c.fall = loft([{ y: l, x: cut === 'long' ? .27 : .265, z: .13, o: -.13 }, { y: l * .6, x: .3, z: .19, o: -.1 }, { y: -.08, x: .285, z: .24, o: -.06 }, { y: .1, x: .262, z: .26, o: -.03 }], y => 1.02 + .25 * smooth(-.1, -.6, y)); }
    return c; }

  return function makePerson(color, look) {
    const k = ((look % 9) + 9) % 9, C = parts(k), L = C.L, g = new THREE.Group(), body = new THREE.Group(), head = new THREE.Group(); g.add(body); scene.add(g); body.position.set(0, 0, 0);
    const add = (geo, m, x, y, z, parent = body, cast = true) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
    const own = mixc(color, '#8a8a8a', .22), skin = mat('#fff', { map: C.face, roughness: .56 }), bare = mat(L.skin, { roughness: .58 }), hair = mat(L.hair, { map: strands, roughness: .52, side: THREE.DoubleSide }), knit = mat(own, { map: knitTex, roughness: .92 }), shirt = mat(L.top === 'blazer' ? own : '#f2eee6', { roughness: .85, side: THREE.DoubleSide }), jacket = L.top === 'blazer' ? mat(L.cloth, { roughness: .8, side: THREE.DoubleSide }) : knit, trousers = mat('#2c3440', { roughness: .9 }), dark = mat('#15181d', { roughness: .35 });
    // chair
    const seat = add(chairSeat, leather, 0, .84, -.08, g); seat.rotation.x = Math.PI / 2; const back = add(chairBack, leather, 0, 1.4, -.6, g); back.rotation.x = -.1; for (const x of [-.46, .46]) for (const z of [-.5, .32]) add(leg, legMat, x, .37, z, g, false);
    // legs
    for (const s of [-1, 1]) { add(limb([[s * .19, 1.02, -.12], [s * .23, 1.05, .38], [s * .24, .92, .66], [s * .24, .45, .68], [s * .24, .12, .64]], [.19, .185, .15, .125, .105]), trousers, 0, 0, 0, g); const f = add(shoe, dark, s * .24, .09, .74, g, false); f.scale.set(.85, .65, 1.7); }
    // torso
    const w = L.f ? .86 : 1, torso = [{ y: .92, x: .37 * w, z: .27, o: -.02 }, { y: 1.15, x: (L.f ? .31 : .38), z: .25, o: 0 }, { y: 1.45, x: .43 * w, z: L.f ? .285 : .28, o: .02 }, { y: 1.68, x: .485 * w, z: .235, o: -.005 }, { y: 1.8, x: .4 * w, z: .19, o: -.02 }, { y: 1.875, x: .22, z: .15, o: -.02 }, { y: 1.93, x: .135, z: .135, o: -.01 }];
    if (L.top === 'blazer') { add(loft(torso), shirt, 0, 0, 0); add(loft(torso.slice(0, 6).map(r => ({ ...r, x: r.x + .035, z: r.z + .035 }))), jacket, 0, 0, 0).geometry = loft(torso.slice(0, 6).map(r => ({ ...r, x: r.x + .035, z: r.z + .04 })), y => .08 + .85 * smooth(1.22, 1.85, y));
      for (const s of [-1, 1]) { const l = add(limb([[s * .05, 1.24, .335], [s * .12, 1.5, .345], [s * .19, 1.72, .25], [s * .17, 1.9, .07], [0, 1.95, -.12]], [.01, .046, .046, .042, .038], 24, 10), jacket, 0, 0, 0); l.scale.z = 1; } }
    else { add(loft(torso), knit, 0, 0, 0); const col = add(new THREE.TorusGeometry(.142, .026, 10, 30), knit, 0, 1.915, .0); col.rotation.x = Math.PI / 2 + .16; }
    add(limb([[0, 1.8, -.03], [0, 1.98, .0], [0, 2.14, .015]], [.15, .122, .125], 10, 20), bare, 0, 0, 0);
    // arms and hands
    const arms = []; for (const s of [-1, 1]) { const a = new THREE.Group(), sx = s * .435 * w, sy = 1.67; a.position.set(sx, sy, -.01); body.add(a); const q = (x, y, z) => [s * x - sx, y - sy, z + .01], wrist = [.27, 1.765, .74];
      add(limb([q(.36 * w, 1.7, -.01), q(.52 * w, 1.6, .0), q(.6, 1.36, .12), q(.61, 1.31, .3), q(.44, 1.58, .53), q(...wrist)], L.top === 'blazer' ? [.115, .14, .12, .108, .09, .082] : [.11, .135, .115, .1, .084, .072], 34), jacket, 0, 0, 0, a);
      const cuff = add(limb([q(.29, 1.748, .71), q(.255, 1.775, .765)], [.07, .066], 4), shirt, 0, 0, 0, a);
      const hand = new THREE.Group(); hand.position.set(...q(.235, 1.785, .82)); hand.rotation.set(.12, -s * .5, 0); a.add(hand); const palm = add(new THREE.SphereGeometry(.085, 18, 14), bare, 0, 0, 0, hand); palm.scale.set(.92, .48, 1.15);
      for (let i = 0; i < 4; i++) { const x = (i - 1.5) * .038, len = [.86, 1, .96, .76][s > 0 ? i : 3 - i]; add(limb([[x, .005, .06], [x * 1.12, .018, .06 + .07 * len], [x * 1.18, -.012, .06 + .125 * len], [x * 1.18, -.045, .06 + .145 * len]], [.024, .022, .019, .015], 9, 8), bare, 0, 0, 0, hand, false); }
      add(limb([[-s * .06, 0, -.01], [-s * .105, .0, .05], [-s * .098, -.012, .11]], [.028, .024, .018], 8, 8), bare, 0, 0, 0, hand, false); arms.push(a); }
    // head
    head.position.set(0, 2.29, .045); body.add(head); add(C.head, skin, 0, 0, 0, head);
    for (const s of [-1, 1]) { const e = add(new THREE.SphereGeometry(.062, 16, 12), bare, s * .232, -.0, -.02, head); e.scale.set(.32, 1, .62); e.rotation.set(-.12, s * .35, 0); }
    const eyeMat = mat('#fff', { map: C.iris ||= irisTex(['#5b3a22', '#3a2417', '#2a1a12', '#4c7a5a', '#241610', '#5d7f98', '#3a2417', '#4a6b80', '#4f86a8'][k]), roughness: .15 }), lidMat = mat(mixc(L.skin, '#4a1f18', L.f ? .34 : .2), { roughness: .6, side: THREE.DoubleSide }), lids = [], eyes = [];
    for (const s of [-1, 1]) { const E = new THREE.Group(); E.position.set(s * .087, .028, .206); head.add(E); eyes.push(add(new THREE.SphereGeometry(.0385, 22, 16), eyeMat, 0, 0, 0, E, false)); const up = add(new THREE.SphereGeometry(.0415, 22, 12, 0, TAU, 0, Math.PI / 2), lidMat, 0, 0, 0, E, false), dn = add(new THREE.SphereGeometry(.041, 22, 12, 0, TAU, Math.PI / 2, Math.PI / 2), lidMat, 0, 0, 0, E, false); up.rotation.x = -.34; dn.rotation.x = .52; lids.push(up);
      if (L.f) { const lash = add(new THREE.TorusGeometry(.0425, .0035, 6, 20, Math.PI), dark, 0, 0, 0, up, false); lash.rotation.x = Math.PI / 2; } }
    if (C.hair) add(C.hair, hair, 0, 0, 0, head); if (C.beard) add(C.beard, hair, 0, 0, 0, head); if (C.fall) add(C.fall, hair, 0, 0, 0, head);
    if (L.cut === 'bun') { const b = add(new THREE.SphereGeometry(.12, 22, 16), hair, 0, .3, -.2, head); b.scale.set(1, .85, 1); }
    if (L.cut === 'pony') add(limb([[0, .2, -.27], [0, .17, -.42], [0, -.1, -.45], [.03, -.42, -.36]], [.05, .085, .08, .02], 22, 14), hair, 0, 0, 0, head);
    if (L.cut === 'cap') { const cm = mat('#55636f', { roughness: .9, side: THREE.DoubleSide }), dome = add(new THREE.SphereGeometry(1, 30, 16, 0, TAU, 0, Math.PI * .5), cm, 0, .1, -.02, head); dome.scale.set(.264, .27, .312); const br = add(new THREE.CylinderGeometry(.27, .27, .016, 30, 1, false, -1.1, 2.2), cm, 0, .118, .2, head); br.scale.z = 1.1; br.rotation.x = .16; }
    if (L.glasses) { const fr = mat('#1b1512', { roughness: .3 }); for (const s of [-1, 1]) { const r = add(new THREE.TorusGeometry(.064, .0065, 8, 28), fr, s * .09, .022, .268, head, false); r.scale.set(1.08, .88, 1); r.rotation.y = s * .12; const arm = add(new THREE.CylinderGeometry(.005, .005, .27, 6), fr, s * .2, .035, .13, head, false); arm.rotation.set(Math.PI / 2, 0, s * .22); } add(new THREE.TorusGeometry(.022, .006, 6, 12, Math.PI), fr, 0, .026, .285, head, false); }
    return { g, body, head, lids, eyes, arms, phase: Math.random() * 9, target: new THREE.Vector3(), lean: 0, cheer: 0, open: -.34 };
  };
}
