/* The 3D room: walls, table, players, cards and chips. sync(view) moves everything to match the game. */
const SUIT_PATH = [
  'M50 5C34 28 9 41 9 63c0 12 9 20 20 20 7 0 13-3 17-9-1 10-4 15-11 21h30c-7-6-10-11-11-21 4 6 10 9 17 9 11 0 20-8 20-20C91 41 66 28 50 5z',
  'M50 91C22 64 7 50 7 31 7 17 17 8 29 8c9 0 17 5 21 13C54 13 62 8 71 8c12 0 22 9 22 23 0 19-15 33-43 60z',
  'M50 4L86 50 50 96 14 50z',
  'M50 5a20 20 0 0 1 17 31 20 20 0 1 1-13 37c1 9 4 16 11 22H35c7-6 10-13 11-22a20 20 0 1 1-13-37A20 20 0 0 1 50 5z'];
const RANK = ['2','3','4','5','6','7','8','9','10','J','Q','K','A'];
const SUIT_COLORS = [['#1d1a26','#d9263e','#d9263e','#1d1a26'], ['#1d1a26','#d9263e','#1f6fd1','#17874f']];

function createScene(THREE, canvas, prefs) {
  let RX = 4.7, RZ = 2.75, tall = false; // on tall screens the table stands upright: the two swap
  const TOP = 1.5, TAU = Math.PI * 2;
  const renderer = new THREE.WebGLRenderer({ canvas, context: canvas.getContext('webgl2', { alpha: false, antialias: true, powerPreference: 'high-performance' }) || undefined });
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene(); scene.background = new THREE.Color('#0d1117'); scene.fog = new THREE.Fog('#0d1117', 20, 46);
  const camera = new THREE.PerspectiveCamera(42, 1, .1, 80);
  const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const anims = []; let clock = 0;
  const V3 = (x, y, z) => new THREE.Vector3(x, y, z);
  const mat = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: .75, ...o });
  const mesh = (g, m, x = 0, y = 0, z = 0, parent = scene, cast = true) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; parent.add(o); return o; };
  const box = (w, h, d) => new THREE.BoxGeometry(w, h, d);
  const cyl = (a, b, h, s = 24) => new THREE.CylinderGeometry(a, b, h, s);
  // Pictures painted in code. They live in normal memory (willReadFrequently), because phones can empty canvases kept in
  // graphics memory while the page is in the background; and all of them are painted again whenever the graphics come back.
  const painted = new Map(), paint = (w, h, fn) => { const c = document.createElement('canvas'), draw = () => { c.width = w; c.height = h; fn(c.getContext('2d', { willReadFrequently: true }), w, h); }; draw(); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; painted.set(t, draw); t.addEventListener('dispose', () => painted.delete(t)); return t; };
  canvas.addEventListener('webglcontextrestored', () => { for (const [t, draw] of painted) { draw(); t.needsUpdate = true; } resize(); });
  const tween = (d, fn, done, delay = 0) => anims.push({ s: clock + delay, d: calm ? Math.min(d, .01) : d, fn, done });
  const ease = t => t < .5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2;
  let seed = 7; const rand = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

  // ---------- light
  const sky = new THREE.HemisphereLight('#e6e2ee', '#6e6258', 1.12); scene.add(sky);
  const lamp = new THREE.SpotLight('#fff0d6', 165, 24, .72, .5, 1.7); lamp.position.set(0, 8.2, 0); lamp.target.position.set(0, 0, 0);
  lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .03; lamp.shadow.camera.near = 2; lamp.shadow.camera.far = 12; scene.add(lamp, lamp.target);
  const fill = new THREE.DirectionalLight('#fff1e4', 1.55); fill.position.set(2, 6, 9); scene.add(fill);
  const fire = new THREE.PointLight('#ff8a45', 9, 7, 1.8); fire.position.set(-8.4, 1.3, -4.2); scene.add(fire);
  const barGlow = new THREE.PointLight('#ffb765', 11, 9, 1.7); barGlow.position.set(8.2, 3.4, -4.4); scene.add(barGlow);

  // ---------- room: an Art Deco salon. Everything here is decoration; the table stays the brightest thing in it
  const GOLD = '#e2b25a', rad = (g, x, y, a, b, stops) => { const k = g.createRadialGradient(x, y, a, x, y, b); stops.forEach(([o, c]) => k.addColorStop(o, c)); return k; };
  // what polished things reflect: a dark warm room with a few lamps
  const shine = paint(512, 256, (g, w, h) => { const k = g.createLinearGradient(0, 0, 0, h); k.addColorStop(0, '#3a2c22'); k.addColorStop(.45, '#5a4030'); k.addColorStop(.55, '#1d1a22'); k.addColorStop(1, '#0a0a10'); g.fillStyle = k; g.fillRect(0, 0, w, h);
    for (const [x, y, q, c] of [[60, 60, 46, '#fff3d6'], [190, 40, 60, '#ffffff'], [320, 66, 40, '#ffe2b0'], [440, 50, 54, '#fff0d0'], [256, 118, 34, '#ffb870'], [20, 122, 26, '#ff9d5c'], [390, 124, 22, '#bcd2ff']]) { g.fillStyle = rad(g, x, y, 0, q, [[0, c], [.35, c + 'cc'], [1, c + '00']]); g.fillRect(x - q, y - q, q * 2, q * 2); } }); shine.mapping = THREE.EquirectangularReflectionMapping;
  const glossy = [], halos = []; let plain = false; // the Light graphics setting leaves out reflections and glows
  const gloss = (color, roughness, envMapIntensity, o = {}) => { const m = mat(color, { roughness, envMap: shine, envMapIntensity, ...o }); glossy.push([m, m.metalness]); return m; };
  const brass = gloss(GOLD, .24, 1.9, { metalness: 1 }), wood = gloss('#4a2119', .34, .5), darkWood = gloss('#2b1314', .3, .5), velvet = mat('#7d1735', { roughness: .95, side: THREE.DoubleSide }), ivory = gloss('#d9cfbd', .28, .5), lacquer = gloss('#10201e', .22, .7);
  const lots = (geo, m, list, parent = scene) => { const o = new THREE.InstancedMesh(geo, m, list.length), d = new THREE.Object3D(); list.forEach(([x, y, z, sx = 1, sy = sx, sz = sx, rx = 0, ry = 0, rz = 0], n) => { d.position.set(x, y, z); d.scale.set(sx, sy, sz); d.rotation.set(rx, ry, rz); d.updateMatrix(); o.setMatrixAt(n, d.matrix); }); o.receiveShadow = false; parent.add(o); return o; };
  const glowTex = paint(128, 128, g => { g.fillStyle = rad(g, 64, 64, 0, 64, [[0, 'rgba(255,255,255,1)'], [.18, 'rgba(255,255,255,.55)'], [.5, 'rgba(255,255,255,.13)'], [1, 'rgba(255,255,255,0)']]); g.fillRect(0, 0, 128, 128); });
  const halo = (x, y, z, size, color, opacity, parent = scene) => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color, opacity, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); o.position.set(x, y, z); o.scale.setScalar(size); parent.add(o); halos.push(o); return o; };
  const veins = (g, w, h, n, color) => { g.strokeStyle = color; for (let i = 0; i < n; i++) { let x = rand() * w, y = rand() * h, a = rand() * TAU; g.globalAlpha = .12 + rand() * .3; g.lineWidth = .6 + rand() * 1.8; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 9; k++) { a += (rand() - .5) * 1.1; x += Math.cos(a) * w * .05; y += Math.sin(a) * w * .05; g.lineTo(x, y); } g.stroke(); } g.globalAlpha = 1; };
  const fan = (g, x, y, R, color, lw = 3, n = 7) => { g.strokeStyle = color; g.lineWidth = lw; for (const k of [1, .72, .44]) { g.beginPath(); g.arc(x, y, R * k, Math.PI, 0); g.stroke(); } for (let i = 0; i <= n; i++) { const a = Math.PI + i / n * Math.PI; g.beginPath(); g.moveTo(x + Math.cos(a) * R * .44, y + Math.sin(a) * R * .44); g.lineTo(x + Math.cos(a) * R, y + Math.sin(a) * R); g.stroke(); } };
  // black marble with brass inlay
  const floorTex = paint(1024, 1024, (g, w, h) => { for (let y = 0; y < 4; y++) for (let x = 0; x < 4; x++) { g.save(); g.beginPath(); g.rect(x * 256, y * 256, 256, 256); g.clip(); g.fillStyle = (x + y) % 2 ? '#14181d' : '#1b2128'; g.fillRect(x * 256, y * 256, 256, 256); g.translate(x * 256, y * 256); veins(g, 256, 256, 7, '#8f9aa6'); g.restore(); }
    g.strokeStyle = '#a67f3c'; g.lineWidth = 3; for (let k = 0; k <= 4; k++) { g.beginPath(); g.moveTo(k * 256, 0); g.lineTo(k * 256, h); g.moveTo(0, k * 256); g.lineTo(w, k * 256); g.stroke(); } g.fillStyle = '#b98f47'; for (let y = 0; y <= 4; y++) for (let x = 0; x <= 4; x++) { g.beginPath(); g.moveTo(x * 256, y * 256 - 26); g.lineTo(x * 256 + 26, y * 256); g.lineTo(x * 256, y * 256 + 26); g.lineTo(x * 256 - 26, y * 256); g.fill(); } });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 2.8);
  const floor = mesh(new THREE.PlaneGeometry(30, 28), gloss('#fff', .2, .55, { map: floorTex }), 0, 0, 2, scene, false); floor.rotation.x = -Math.PI / 2;
  // midnight rug: gold rays and a border of fans
  const rugTex = paint(1500, 1024, (g, w, h) => { const cx = w / 2, cy = h / 2, e = (k, c, fill) => { g.beginPath(); g.ellipse(cx, cy, (cx - 4) * k, (cy - 4) * k, 0, 0, TAU); if (fill) { g.fillStyle = c; g.fill(); } else { g.strokeStyle = c; g.stroke(); } };
    e(1, '#b48a42', 1); e(.988, '#171d3a', 1); g.lineWidth = 4; e(.965, '#b48a42'); e(.8, '#b48a42'); g.lineWidth = 2; e(.785, '#b48a42'); const N = 44; for (let i = 0; i < N; i++) { const a = i / N * TAU, x = cx + Math.cos(a) * cx * .815, y = cy + Math.sin(a) * cy * .815, out = Math.atan2(Math.sin(a) * cx, Math.cos(a) * cy); g.save(); g.translate(x, y); g.rotate(out + Math.PI / 2); g.globalAlpha = .75; fan(g, 0, 0, 40, '#b48a42', 2.4, 6); g.restore(); }
    g.globalAlpha = .3; g.strokeStyle = '#8c6c36'; g.lineWidth = 2; for (let i = 0; i < 88; i++) { const a = i / 88 * TAU; g.beginPath(); g.moveTo(cx + Math.cos(a) * cx * .3, cy + Math.sin(a) * cy * .3); g.lineTo(cx + Math.cos(a) * cx * .77, cy + Math.sin(a) * cy * .77); g.stroke(); } g.globalAlpha = 1; });
  const rug = mesh(new THREE.PlaneGeometry(17, 11.6), new THREE.MeshStandardMaterial({ map: rugTex, transparent: true, roughness: 1 }), 0, .015, 0, scene, false); rug.rotation.x = -Math.PI / 2;
  const W = 11, B = -8, H = 7.6;
  const wallTex = paint(256, 256, (g, w, h) => { g.fillStyle = '#103a33'; g.fillRect(0, 0, w, h); g.globalAlpha = .5; for (const [x, y] of [[0, 128], [256, 128], [128, 256], [128, 0], [0, 384], [256, 384]]) fan(g, x, y, 122, '#b9924c', 2.4, 8); g.globalAlpha = 1; }); wallTex.wrapS = wallTex.wrapT = THREE.RepeatWrapping; wallTex.repeat.set(17, 5.4);
  const insetTex = paint(256, 224, (g, w, h) => { g.fillStyle = '#14211f'; g.fillRect(0, 0, w, h); g.strokeStyle = '#c79a4d'; g.lineWidth = 5; g.strokeRect(12, 12, w - 24, h - 24); g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48); fan(g, w / 2, h - 26, 74, '#a37d3e', 2.5, 8); });
  const wall = mat('#fff', { map: wallTex, roughness: .8 }), inset = gloss('#fff', .35, .4, { map: insetTex });
  const addWall = (w, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); mesh(box(w, H, .2), wall, 0, H / 2, -.1, g, false); mesh(box(w, 1.7, .08), darkWood, 0, .85, .04, g, false); mesh(box(w, .08, .16), brass, 0, 1.75, .06, g, false); mesh(box(w, .25, .14), lacquer, 0, .125, .06, g, false); mesh(box(w, .05, .15), brass, 0, .27, .06, g, false); mesh(box(w, .16, .3), brass, 0, H - .5, .1, g, false);
    lots(box(1.2, 1.12, .05), inset, Array.from({ length: Math.ceil(w / 1.6 - 1) }, (_, i) => [-w / 2 + 1.4 + i * 1.6, .98, .09]), g); return g; };
  const back = addWall(22, 0, B, 0); addWall(26, -W, 5, Math.PI / 2); addWall(26, W, 5, -Math.PI / 2);
  const ceil = mesh(new THREE.PlaneGeometry(30, 30), mat('#1a1a20'), 0, H, 3, scene, false); ceil.rotation.x = Math.PI / 2;
  // window with the city at night
  const city = paint(1024, 640, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#070b24'); s.addColorStop(.5, '#1d2154'); s.addColorStop(.8, '#6b3566'); s.addColorStop(1, '#e08a5e'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; for (let i = 0; i < 130; i++) { g.globalAlpha = .25 + rand() * .75; const q = 1 + rand() * 2; g.fillRect(rand() * w, rand() * h * .55, q, q); } g.globalAlpha = 1; g.fillStyle = rad(g, 770, 120, 30, 150, [[0, 'rgba(255,238,199,.5)'], [1, 'rgba(255,238,199,0)']]); g.fillRect(600, 0, 340, 280); g.fillStyle = '#fff3d6'; g.beginPath(); g.arc(770, 120, 44, 0, TAU); g.fill();
    for (const [x, a] of [[250, -.35], [430, .22], [880, -.18]]) { g.save(); g.translate(x, h); g.rotate(a); const b = g.createLinearGradient(0, 0, 0, -620); b.addColorStop(0, 'rgba(255,236,190,.34)'); b.addColorStop(1, 'rgba(255,236,190,0)'); g.fillStyle = b; g.beginPath(); g.moveTo(-6, 0); g.lineTo(6, 0); g.lineTo(60, -620); g.lineTo(-60, -620); g.fill(); g.restore(); } // searchlights
    for (let l = 0; l < 2; l++) { let x = -20; while (x < w) { const bw = 50 + rand() * 70, bh = (l ? 100 : 190) + rand() * 190; g.fillStyle = l ? '#0b0d20' : '#1c1d42'; g.fillRect(x, h - bh, bw, bh); if (rand() < .55) { g.fillRect(x + bw * .25, h - bh - 16, bw * .5, 17); g.fillRect(x + bw * .47, h - bh - 58, bw * .06, 60); } for (let yy = h - bh + 14; yy < h; yy += 18) for (let xx = x + 8; xx < x + bw - 10; xx += 14) if (rand() < (l ? .5 : .28)) { g.fillStyle = rand() < .8 ? '#ffd98a' : '#fff6df'; g.fillRect(xx, yy, 6, 9); } x += bw + 3; } } });
  const pane = mesh(new THREE.PlaneGeometry(7.4, 3.7), new THREE.MeshBasicMaterial({ map: city, fog: false, color: '#a9adbd' }), 0, 4.35, .06, back, false); pane.receiveShadow = false;
  for (const x of [-3.8, -1.9, 0, 1.9, 3.8]) mesh(box(Math.abs(x) === 3.8 ? .18 : .07, 4, .2), brass, x, 4.35, .1, back, false);
  for (const y of [2.4, 5.35, 6.3]) mesh(box(7.8, y === 5.35 ? .07 : .18, .24), brass, 0, y, .1, back, false);
  const curtain = new THREE.PlaneGeometry(1.7, 5.7, 44, 12); { const p = curtain.attributes.position; for (let i = 0; i < p.count; i++) { const y = p.getY(i), tie = 1 - .52 * Math.exp(-((y + .9) ** 2) / .5), x = p.getX(i); p.setX(i, x * tie); p.setZ(i, Math.sin((x + .85) / 1.7 * TAU * 5) * .11 * (.55 + tie * .45)); } curtain.computeVertexNormals(); } // drawn in at the tie
  for (const x of [-4.55, 4.55]) { mesh(curtain, velvet, x, 3.6, .4, back, false); const t = mesh(new THREE.TorusGeometry(.44, .05, 8, 28), brass, x, 2.7, .4, back, false); t.rotation.x = Math.PI / 2; t.scale.y = .5; }
  { const s = new THREE.Shape(), n = 7, w = 10.9; s.moveTo(-w / 2, .55); s.lineTo(w / 2, .55); s.lineTo(w / 2, 0); const edge = []; for (let i = n; i > 0; i--) { const a = -w / 2 + i * w / n, b = a - w / n; s.quadraticCurveTo((a + b) / 2, -.95, b, 0); for (let k = 0; k < 10; k++) { const t = k / 10; edge.push(V3((1 - t) * a + t * b, -.95 * 2 * t * (1 - t), 0)); } } s.lineTo(-w / 2, .55); mesh(new THREE.ShapeGeometry(s, 14), velvet, 0, 6.5, .62, back, false); edge.push(V3(-w / 2, 0, 0)); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(edge), 140, .035, 6), brass, 0, 6.5, .63, back, false); mesh(box(w + .2, .14, .4), brass, 0, 7.08, .45, back, false); }
  // wall lamps
  const lampFan = (() => { const s = new THREE.Shape(); s.moveTo(-.12, 0); for (let i = 0; i <= 5; i++) { const a = Math.PI * (.86 - i * .144); s.lineTo(Math.cos(a) * .52, Math.sin(a) * .78 + .1); } s.lineTo(.12, 0); return new THREE.ExtrudeGeometry(s, { depth: .06, bevelEnabled: false }); })(), lampLit = new THREE.MeshBasicMaterial({ color: '#ffdf9e', fog: false });
  const sconce = (x, y, z, ry) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; scene.add(g); mesh(lampFan, lampLit, 0, 0, .1, g, false); for (const a of [-.42, 0, .42]) { const b = mesh(box(.035, .86, .05), brass, Math.sin(a) * .4, .42, .18, g, false); b.rotation.z = -a; } mesh(cyl(.13, .05, .3, 14), brass, 0, -.08, .13, g, false); mesh(new THREE.SphereGeometry(.07, 12, 8), brass, 0, -.28, .13, g, false); halo(0, .5, .35, 3.4, '#ffb35c', .5, g); };
  for (const x of [-5.85, 5.85]) sconce(x, 4.1, B + .05, 0); for (const z of [-1.2, 3.2]) { sconce(-W + .05, 4.1, z, Math.PI / 2); sconce(W - .05, 4.1, z, -Math.PI / 2); }
  // fireplace (left), pale marble under a sunburst mirror
  const fp = new THREE.Group(); fp.position.set(-W + .1, 0, -4.2); fp.rotation.y = Math.PI / 2; scene.add(fp);
  mesh(box(.7, 2.6, 1), ivory, -1.35, 1.3, .5, fp); mesh(box(.7, 2.6, 1), ivory, 1.35, 1.3, .5, fp); mesh(box(3.4, .7, 1), ivory, 0, 2.5, .5, fp); mesh(box(3.9, .18, 1.25), lacquer, 0, 2.94, .55, fp); mesh(box(3.92, .05, 1.27), brass, 0, 2.83, .55, fp); mesh(box(2.3, H - 3, .5), lacquer, 0, 3 + (H - 3) / 2, .25, fp); mesh(box(2, 2.2, .1), mat('#170a10'), 0, 1.1, .1, fp, false);
  lots(box(.05, 2.1, .04), brass, [-1.55, -1.35, -1.15, 1.15, 1.35, 1.55].map(x => [x, 1.2, 1.01]), fp); lots(new THREE.ConeGeometry(.055, 1, 4), brass, Array.from({ length: 28 }, (_, i) => { const a = i / 28 * TAU, l = i % 2 ? .5 : .82, R = .5 + l / 2; return [Math.cos(a) * R, 4.85 + Math.sin(a) * R, .54, 1, l, .5, 0, 0, a - Math.PI / 2]; }), fp); { const m = mesh(cyl(.52, .52, .08, 40), brass, 0, 4.85, .55, fp, false); m.rotation.x = Math.PI / 2; const n = mesh(cyl(.44, .44, .1, 40), gloss('#cfd8e0', .04, 2.2, { metalness: 1 }), 0, 4.85, .56, fp, false); n.rotation.x = Math.PI / 2; }
  for (const [x, r] of [[-.25, .25], [.25, -.3], [0, 0]]) { const l = mesh(cyl(.12, .12, 1.4, 10), darkWood, x * .6, .22 + (r === 0 ? .18 : 0), .55, fp); l.rotation.set(0, r, Math.PI / 2); }
  const flames = []; for (let i = 0; i < 7; i++) { const f = mesh(new THREE.ConeGeometry(.2, .9, 8), new THREE.MeshBasicMaterial({ color: ['#ffb02e', '#ff7a1a', '#ffd968'][i % 3], transparent: true, opacity: .9 }), -.55 + i * .18, .6, .5 + (i % 2) * .14, fp, false); f.receiveShadow = false; flames.push(f); } halo(0, .7, 1, 4.2, '#ff8a3c', .5, fp);
  for (const x of [-1.5, 1.5]) { mesh(cyl(.05, .13, .5, 12), brass, x, 3.28, .6, fp, false); mesh(cyl(.045, .045, .4, 10), ivory, x, 3.72, .6, fp, false); halo(x, 4, .6, .9, '#ffc873', .9, fp); }
  // glass things on lit shelves: bottles, cups and vases, one draw per kind
  const bottleGeo = new THREE.LatheGeometry([[0, 0], [.11, 0], [.115, .03], [.115, .34], [.1, .42], [.045, .52], [.04, .7], [.05, .71], [.05, .74], [0, .74]].map(p => new THREE.Vector2(...p)), 14), cupGeo = new THREE.LatheGeometry([[0, 0], [.13, 0], [.13, .03], [.03, .06], [.025, .22], [.05, .27], [.15, .4], [.17, .6], [.15, .6], [.13, .42], [0, .32]].map(p => new THREE.Vector2(...p)), 18);
  const glassMat = gloss('#fff', .08, 1.5, { emissive: '#3a2408', emissiveIntensity: .5 }), tint = (o, colors) => { for (let i = 0; i < o.count; i++) o.setColorAt(i, new THREE.Color(colors[(i * 7 + (i >> 2)) % colors.length])); return o; }, DRINKS = ['#1f7a4d', '#c97b1c', '#8a1f33', '#d9a441', '#24607a', '#e8dcc0', '#5b2d7a'];
  const litTex = paint(64, 256, (g, w, h) => { for (let k = 0; k < 4; k++) { const y = k * 64, l = g.createLinearGradient(0, y, 0, y + 64); l.addColorStop(0, '#3b1f0c'); l.addColorStop(1, '#ffb95c'); g.fillStyle = l; g.fillRect(0, y, w, 64); } }), litMat = new THREE.MeshBasicMaterial({ map: litTex, color: '#a08a72', fog: false });
  const cabinet = (parent, x, y, z, w, h) => { const g = new THREE.Group(); g.position.set(x, y, z); parent.add(g); const lit = mesh(new THREE.PlaneGeometry(w - .2, h - .2), litMat, 0, h / 2, .02, g, false); lit.receiveShadow = false; for (const k of [-1, 1]) { mesh(box(.16, h, .5), darkWood, k * (w / 2 - .02), h / 2, .22, g, false); mesh(box(.05, h, .04), brass, k * (w / 2 - .02), h / 2, .49, g, false); } mesh(box(w + .3, .16, .62), darkWood, 0, h, .24, g, false); mesh(box(w + .36, .05, .66), brass, 0, h + .09, .24, g, false);
    const bottles = [], cups = [], step = (h - .2) / 4; for (let k = 0; k < 4; k++) { const sy = .1 + k * step; mesh(box(w - .1, .05, .44), brass, 0, sy, .24, g, false); for (let bx = -w / 2 + .35; bx < w / 2 - .25; bx += .31) { const q = rand(); if (q < .7) bottles.push([bx, sy + .03, .25, .92, .8 + rand() * .35, .92]); else if (q < .85) cups.push([bx, sy + .03, .25, .9 + rand() * .2]); } }
    tint(lots(bottleGeo, glassMat, bottles, g), DRINKS); if (cups.length) lots(cupGeo, brass, cups, g); return g; };
  for (const x of [-8, 8]) { mesh(box(3, 1.8, .7), lacquer, x, .9, .3, back, false); mesh(box(3.1, .07, .8), brass, x, 1.83, .3, back, false); cabinet(back, x, 1.86, .06, 2.9, 4.1); halo(x, 3.9, .9, 5.4, '#ff9f45', .2, back); }
  // champagne bar (right)
  const bar = new THREE.Group(); bar.position.set(W - .1, 0, -4.2); bar.rotation.y = -Math.PI / 2; scene.add(bar);
  mesh(box(4.6, 1.9, .9), lacquer, 0, .95, 1.6, bar); mesh(box(4.9, .12, 1.15), ivory, 0, 1.95, 1.6, bar); mesh(box(4.94, .04, 1.19), brass, 0, 1.87, 1.6, bar, false); lots(box(.05, 1.6, .04), brass, Array.from({ length: 19 }, (_, i) => [-2.16 + i * .24, .95, 2.06, 1, i % 3 ? .8 : 1, 1]), bar); cabinet(bar, 0, 2.3, .06, 4.5, 3.7); halo(0, 4, 1, 6, '#ffae55', .24, bar);
  { const glass = new THREE.LatheGeometry([[0, 0], [.07, 0], [.012, .02], [.012, .15], [.05, .17], [.12, .24], [.125, .28]].map(p => new THREE.Vector2(...p)), 16), wine = cyl(.112, .06, .05, 14), at = []; let y = 2.01; for (let n = 4; n > 0; n--) { for (let a = 0; a < n; a++) for (let b = 0; b < n; b++) at.push([(a - (n - 1) / 2) * .25 + 1.1, y, (b - (n - 1) / 2) * .25 + 1.6]); y += .285; } lots(glass, gloss('#fff8e6', .05, 2.4, { transparent: true, opacity: .42, side: THREE.DoubleSide, depthWrite: false }), at, bar); lots(wine, new THREE.MeshBasicMaterial({ color: '#f0b94e' }), at.map(([a, b, c]) => [a, b + .235, c]), bar); halo(1.1, 2.6, 1.6, 2.4, '#ffd27a', .5, bar);
    mesh(cyl(.26, .2, .42, 20), brass, -.9, 2.22, 1.6, bar, false); for (const [x, z, k] of [[-.98, 1.56, .3], [-.8, 1.66, -.35]]) { const m = mesh(bottleGeo, gloss('#1d5b3b', .1, 1.4), x, 2.2, z, bar, false); m.rotation.z = k; } }
  // palms in gold pots
  const leaf = new THREE.SphereGeometry(.5, 10, 8); for (const px of [-5.3, 5.3]) { const plant = new THREE.Group(); plant.position.set(px, 0, -6.7); scene.add(plant); mesh(cyl(.45, .3, .8), brass, 0, .4, 0, plant); for (let i = 0; i < 18; i++) { const l = mesh(leaf, mat(i % 2 ? '#1f5a41' : '#2f7752', { roughness: .5 }), 0, 0, 0, plant); l.scale.set(.2, 1.6, .06); const a = i * 2.4, t = .22 + (i % 5) * .2; l.rotation.set(0, a, t, 'YXZ'); l.position.set(-Math.cos(a) * Math.sin(t) * .95, 1.15 + Math.cos(t) * .7 + (i % 3) * .14, Math.sin(a) * Math.sin(t) * .95); } }
  // posters
  const poster = suit => paint(256, 384, (g, w, h) => { g.fillStyle = suit ? '#6d1530' : '#0f1b3d'; g.fillRect(0, 0, w, h); g.save(); g.translate(w / 2, h * .62); for (let i = 0; i < 32; i += 2) { g.fillStyle = 'rgba(226,178,90,.22)'; g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, 420, i / 32 * TAU, (i + 1) / 32 * TAU); g.fill(); } g.restore(); g.save(); g.translate(w / 2 - 82, h * .62 - 90); g.scale(1.64, 1.64); g.fillStyle = '#e8c27a'; g.fill(new Path2D(SUIT_PATH[suit])); g.restore(); g.strokeStyle = '#e2b25a'; g.lineWidth = 6; g.strokeRect(14, 14, w - 28, h - 28); g.lineWidth = 2; g.strokeRect(24, 24, w - 48, h - 48); fan(g, w / 2, 112, 58, '#e2b25a', 3, 8); });
  [[-W + .06, 1, Math.PI / 2, 0], [W - .06, 1, -Math.PI / 2, 1]].forEach(([x, z, ry, k]) => { const g = new THREE.Group(); g.position.set(x, 4.5, z); g.rotation.y = ry; scene.add(g); mesh(box(2.1, 3, .1), brass, 0, 0, 0, g, false); mesh(new THREE.PlaneGeometry(1.86, 2.76), mat('#c8c8c8', { map: poster(k) }), 0, 0, .06, g, false); });
  // chandelier: seen on the start screen; during a game the camera is above it
  const shade = new THREE.Group(), twinkles = []; shade.position.set(0, 5.3, -.9); shade.scale.setScalar(.85); scene.add(shade); { const drop = new THREE.OctahedronGeometry(.045), list = []; mesh(cyl(.03, .03, 2.6), brass, 0, 1.4, 0, shade, false); for (const [R, y, n, len] of [[1.25, 0, 44, 4], [.85, .34, 32, 3], [.45, .66, 18, 2]]) { const t = mesh(new THREE.TorusGeometry(R, .045, 10, 64), brass, 0, y, 0, shade, false); t.rotation.x = Math.PI / 2; for (let i = 0; i < n; i++) { const a = i / n * TAU; for (let k = 0; k < len - (i % 2); k++) list.push([Math.cos(a) * (R - k * .02), y - .13 - k * .14, Math.sin(a) * (R - k * .02), .8, 1.25, .8, 0, a]); } }
    for (let k = 0; k < 6; k++) for (let i = 0; i < 12 - k * 2; i++) { const a = i / (12 - k * 2) * TAU, R = .62 - k * .11; list.push([Math.cos(a) * R, -.2 - k * .15, Math.sin(a) * R, 1, 1.4, 1, 0, a]); } lots(drop, gloss('#fff3df', .02, 2.6, { emissive: '#ffdca0', emissiveIntensity: .12, flatShading: true, transparent: true, opacity: .8 }), list, shade); const bulbs = []; for (let i = 0; i < 12; i++) { const a = i / 12 * TAU; bulbs.push([Math.cos(a) * 1.25, .2, Math.sin(a) * 1.25, 1, 1.7, 1]); } lots(new THREE.SphereGeometry(.055, 10, 8), new THREE.MeshBasicMaterial({ color: '#fff1cf', fog: false }), bulbs, shade); lots(cyl(.035, .05, .16, 8), brass, bulbs.map(([x, , z]) => [x, .07, z]), shade);
    halo(0, 0, 0, 7, '#ffc270', .42, shade); for (let i = 0; i < 16; i++) { const q = list[(i * 23) % list.length]; twinkles.push(halo(q[0], q[1], q[2], .5, '#fff6df', 0, shade)); } }
  // gold dust in the lamp light, only on the start screen
  const dust = (() => { const n = 90, p = new Float32Array(n * 3); for (let i = 0; i < n; i++) { p[i * 3] = (rand() - .5) * 13; p[i * 3 + 1] = 1.6 + rand() * 4.6; p[i * 3 + 2] = (rand() - .5) * 9; } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const o = new THREE.Points(g, new THREE.PointsMaterial({ map: glowTex, size: .11, color: '#ffd58a', transparent: true, opacity: .75, depthWrite: false, blending: THREE.AdditiveBlending, fog: false })); o.frustumCulled = false; scene.add(o); return o; })();

  // ---------- table
  // The room steps back while people play: less light, colour and contrast for everything around the table, nothing for
  // the table, the players, the cards or the chips. x: share that is left; y: colour that is left.
  const calmRoom = { value: new THREE.Vector2(1, 1) }, CALM = { low: [.3, .5], mid: [.5, .66], high: [1, 1] };
  { const soften = m => { if (m.userData.soft) return; m.userData.soft = true; m.onBeforeCompile = m.blending === THREE.AdditiveBlending ? sh => { sh.uniforms.calmRoom = calmRoom; sh.fragmentShader = 'uniform vec2 calmRoom;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.a *= calmRoom.x;\n#include <tonemapping_fragment>'); }
      : sh => { sh.uniforms.calmRoom = calmRoom; sh.fragmentShader = 'uniform vec2 calmRoom;\n' + sh.fragmentShader.replace('#include <tonemapping_fragment>', 'gl_FragColor.rgb = mix(vec3(.007, .010, .017), mix(vec3(dot(gl_FragColor.rgb, vec3(.3, .59, .11))), gl_FragColor.rgb, calmRoom.y), calmRoom.x);\n#include <tonemapping_fragment>'); }; };
    scene.traverse(o => { if (o.material) for (const m of [o.material].flat()) soften(m); }); }
  const gilt = gloss(GOLD, .24, 1.9, { metalness: 1 });
  const firstTablePart = scene.children.length;
  const ring = (a, b, hole) => { const s = new THREE.Shape(); s.absellipse(0, 0, a, b, 0, TAU); if (hole) { const h = new THREE.Path(); h.absellipse(0, 0, hole[0], hole[1], 0, TAU, true); s.holes.push(h); } return s; };
  const flat = (shape, depth, bevel, m, y) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: !!bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 64 }); g.rotateX(-Math.PI / 2); return mesh(g, m, 0, y, 0); };
  { // padded rail: a tube swept around the ellipse
    const N = 160, K = 16, p = [], ix = []; for (let i = 0; i <= N; i++) { const a = i / N * TAU, nx = Math.cos(a) * RZ, nz = Math.sin(a) * RX, l = Math.hypot(nx, nz); for (let k = 0; k <= K; k++) { const b = k / K * TAU, o = .25 + Math.cos(b) * .27; p.push(Math.cos(a) * RX + nx / l * o, Math.sin(b) * .14, Math.sin(a) * RZ + nz / l * o); if (i < N && k < K) { const q = i * (K + 1) + k; ix.push(q, q + 1, q + K + 1, q + 1, q + K + 2, q + K + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); mesh(g, gloss('#6e202c', .3, .75, { side: THREE.DoubleSide }), 0, TOP + .02, 0);
    for (const k of [0, .53]) { const q = [], a = RX + k, b = RZ + k; for (let i = 0; i < 128; i++) q.push(V3(Math.cos(i / 128 * TAU) * a, TOP + (k ? -.02 : .06), Math.sin(i / 128 * TAU) * b)); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q, true), 200, k ? .05 : .042, 8, true), gilt, 0, 0, 0); }
    const studs = []; for (let i = 0; i < 72; i++) { const a = i / 72 * TAU, nx = Math.cos(a) * RZ, nz = Math.sin(a) * RX, l = Math.hypot(nx, nz); studs.push([Math.cos(a) * RX + nx / l * .42, TOP + .13, Math.sin(a) * RZ + nz / l * .42]); } lots(new THREE.SphereGeometry(.032, 10, 6), gilt, studs); }
  flat(ring(RX + .1, RZ + .1), .2, 0, darkWood, TOP - .24);
  mesh(cyl(.7, 1.3, TOP - .2, 32), darkWood, 0, (TOP - .2) / 2, 0).scale.set(1.7, 1, 1); mesh(cyl(1.7, 1.8, .14, 40), lacquer, 0, .08, 0).scale.set(1.5, 1, 1); for (const [R, y] of [[1.72, .16], [1.24, .24], [.74, TOP - .32]]) { const t = mesh(new THREE.TorusGeometry(R, .04, 8, 60), gilt, 0, y, 0, scene, false); t.rotation.x = Math.PI / 2; t.scale.set(R > 1.5 ? 1.5 : 1.7, 1, 1); }
  const feltMat = mat('#fff', { roughness: .98 }); let feltTex;
  function setFelt(color) { feltTex?.dispose(); feltTex = paint(1880, 1100, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, w * .55); const c = new THREE.Color(color), d = c.clone().multiplyScalar(.74); gr.addColorStop(0, '#' + c.clone().lerp(new THREE.Color('#fff'), .06).getHexString()); gr.addColorStop(1, '#' + d.getHexString()); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 9000; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
      g.save(); g.translate(w / 2, h / 2); g.fillStyle = 'rgba(255,255,255,.022)'; for (let i = 0; i < 48; i += 2) { g.beginPath(); g.moveTo(0, 0); g.arc(0, 0, w, i / 48 * TAU, (i + 1) / 48 * TAU); g.fill(); } // faint rays, woven in
      for (const [k, lw, a] of [[.975, 5, .8], [.957, 2, .55]]) { g.strokeStyle = `rgba(233,190,104,${a})`; g.lineWidth = lw; g.beginPath(); g.ellipse(0, 0, w / 2 * k, h / 2 * k - (1 - k) * w * .2, 0, 0, TAU); g.stroke(); } g.restore(); });
    feltMat.map = feltTex; feltMat.needsUpdate = true; }
  { const g = new THREE.ShapeGeometry(ring(RX + .06, RZ + .06), 96), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (RX * 2) + .5, p.getY(i) / (RZ * 2) + .5); g.rotateX(-Math.PI / 2); mesh(g, feltMat, 0, TOP, 0, scene, false); }

  const tableGroup = new THREE.Group(); tableGroup.add(...scene.children.slice(firstTablePart)); scene.add(tableGroup);

  // ---------- cards
  const CW = .74, CH = 1.04, cardGeo = (() => { const r = .07, s = new THREE.Shape(), x = -CW / 2, y = -CH / 2; s.moveTo(x + r, y); s.lineTo(x + CW - r, y); s.quadraticCurveTo(x + CW, y, x + CW, y + r); s.lineTo(x + CW, y + CH - r); s.quadraticCurveTo(x + CW, y + CH, x + CW - r, y + CH); s.lineTo(x + r, y + CH); s.quadraticCurveTo(x, y + CH, x, y + CH - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ShapeGeometry(s, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i) / CW + .5, p.getY(i) / CH + .5); return g; })();
  const backTex = paint(256, 360, (g, w, h) => { g.fillStyle = '#fff7ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#a3203f'; g.fillRect(14, 14, w - 28, h - 28); g.save(); g.beginPath(); g.rect(22, 22, w - 44, h - 44); g.clip(); g.strokeStyle = '#f3c777'; for (let y = 22; y < h + 60; y += 40) for (let x = ((y - 22) / 40 % 2) * 40 - 18; x < w + 40; x += 80) { g.fillStyle = '#a3203f'; g.beginPath(); g.arc(x, y + 20, 42, Math.PI, 0); g.fill(); fan(g, x, y + 20, 40, '#f3c777', 2.6, 5); } g.restore(); g.strokeStyle = '#f3c777'; g.lineWidth = 4; g.strokeRect(22, 22, w - 44, h - 44);
    g.fillStyle = '#a3203f'; g.beginPath(); g.arc(w / 2, h / 2, 48, 0, TAU); g.fill(); g.stroke(); g.save(); g.translate(w / 2 - 30, h / 2 - 31); g.scale(.6, .6); g.fillStyle = '#f3c777'; g.fill(new Path2D(SUIT_PATH[0])); g.restore(); });
  const faceCache = {};
  const face = c => faceCache[c + '-' + (prefs.four ? 1 : 0)] ||= paint(320, 450, (g, w, h) => { const col = SUIT_COLORS[prefs.four ? 1 : 0][c & 3], r = RANK[c >> 2]; g.fillStyle = '#fffdf8'; g.fillRect(0, 0, w, h); g.fillStyle = col; g.font = `800 ${r === '10' ? 170 : 196}px Figtree, Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'alphabetic'; g.fillText(r, r === '10' ? 112 : 92, 176);
    const s = (x, y, k) => { g.save(); g.translate(x, y); g.scale(k, k); g.fill(new Path2D(SUIT_PATH[c & 3])); g.restore(); }; s(92, 214, 2.05); });
  const backMat = mat('#fff', { map: backTex, roughness: .5 });
  function makeCard() { const g = new THREE.Group(), f = new THREE.Mesh(cardGeo, new THREE.MeshBasicMaterial({ toneMapped: false, fog: false })), b = new THREE.Mesh(cardGeo, backMat); b.rotation.y = Math.PI; f.position.z = .006; b.position.z = -.006; f.castShadow = b.castShadow = true; g.add(f, b); g.userData.f = f; g.userData.b = b; scene.add(g); return g; }
  const setFace = (card, c) => { if (card.userData.c === c && card.userData.four === prefs.four) return; card.userData.c = c; card.userData.four = prefs.four; card.userData.f.material.map = face(c); card.userData.f.material.needsUpdate = true; };
  const DOWN = (yaw = 0) => new THREE.Quaternion().setFromEuler(new THREE.Euler(Math.PI / 2, 0, yaw, 'XYZ'));
  const UP = (tilt = .42) => new THREE.Quaternion().setFromEuler(new THREE.Euler(-Math.PI / 2 + tilt, 0, 0));
  function moveCard(card, pos, q, d = .45, delay = 0, arc = .5, scale = 1) { const p0 = card.position.clone(), q0 = card.quaternion.clone(), s0 = card.scale.x; card.userData.job = (card.userData.job || 0) + 1; const job = card.userData.job; tween(d, t => { if (card.userData.job !== job) return; if (t === 0) { p0.copy(card.position); q0.copy(card.quaternion); } const e = ease(t); card.position.lerpVectors(p0, pos, e); card.position.y += Math.sin(e * Math.PI) * arc; card.quaternion.slerpQuaternions(q0, q, e); card.scale.setScalar(s0 + (scale - s0) * e); }, null, delay); }
  const trash = card => { scene.remove(card); card.userData.f.material.dispose(); };

  // ---------- chips
  const DENOMS = [[25000, '#1fa6a0'], [5000, '#e8579a'], [1000, '#f29a2e'], [500, '#7b52d6'], [100, '#2a2833'], [25, '#2f9e5e'], [5, '#d63a3f'], [1, '#e9e4da']];
  const chipGeo = cyl(.165, .165, .052, 28);
  const chipMats = DENOMS.map(([v, c]) => { const ink = v === 1 ? '#3a3442' : '#fff8ea';
    const side = paint(256, 16, (g, w, h) => { g.fillStyle = c; g.fillRect(0, 0, w, h); g.fillStyle = v === 1 ? '#4f6fb5' : '#fff8ea'; for (let i = 0; i < 8; i++) g.fillRect(i * 32 + 8, 0, 13, h); g.fillStyle = 'rgba(0,0,0,.3)'; g.fillRect(0, 0, w, 2); });
    const top = paint(128, 128, (g) => { g.fillStyle = c; g.fillRect(0, 0, 128, 128); g.translate(64, 64); g.fillStyle = v === 1 ? '#4f6fb5' : '#fff8ea'; for (let i = 0; i < 8; i++) { g.rotate(TAU / 8); g.fillRect(-9, -64, 18, 20); } g.beginPath(); g.arc(0, 0, 41, 0, TAU); g.fillStyle = '#fff8ea'; g.fill(); g.beginPath(); g.arc(0, 0, 36, 0, TAU); g.fillStyle = c; g.fill(); g.fillStyle = ink; g.font = `800 ${v >= 1000 ? 30 : 34}px Figtree, Arial`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(v >= 1000 ? v / 1000 + 'K' : v, 0, 2); });
    return [mat('#fff', { map: side, roughness: .5 }), mat('#fff', { map: top, roughness: .5 }), mat('#fff', { map: top, roughness: .5 })]; });
  let unit = 5;
  function breakdown(amount) { // a natural mix of chips instead of the fewest possible
    const out = []; let rem = amount; const use = DENOMS.map((d, i) => [d[0], i]).filter(([v]) => v >= unit);
    use.forEach(([v, i], k) => { let n = Math.floor(rem / v); if (k < use.length - 1 && n > 0 && n < 12 && amount < v * 14) n--; n = Math.min(n, 60); if (n) out.push([i, n]); rem -= n * v; });
    for (let i = 0; i < DENOMS.length; i++) { const n = Math.floor(rem / DENOMS[i][0]); if (n && DENOMS[i][0] < unit) out.push([i, n]); if (DENOMS[i][0] < unit) rem -= n * DENOMS[i][0]; }
    return out; }
  const M = new THREE.Matrix4();
  function buildPile(amount, per = 14) { const g = new THREE.Group(); g.userData.amount = amount; if (amount <= 0) return g; const cols = [];
    for (const [i, n] of breakdown(amount)) for (let k = 0; k < n; k += per) cols.push([i, Math.min(per, n - k)]);
    const across = Math.min(4, Math.ceil(Math.sqrt(cols.length * 1.6)));
    cols.forEach(([i, n], c) => { const im = new THREE.InstancedMesh(chipGeo, chipMats[i], n), row = Math.floor(c / across), x = (c % across - (Math.min(across, cols.length) - 1) / 2) * .36 + (row % 2) * .1, z = row * .34; for (let k = 0; k < n; k++) { M.makeRotationY((k * 1.7 + c) % 6); M.setPosition(x + Math.sin(k * 5.1 + c) * .008, .028 + k * .053, z + Math.cos(k * 3.7 + c) * .008); im.setMatrixAt(k, M); } im.castShadow = im.receiveShadow = true; g.add(im); });
    return g; }
  const freePile = g => { g?.traverse(o => o.isInstancedMesh && o.dispose()); if (g) scene.remove(g); };
  // All in: the whole stack slides over the felt, pushed by both hands. The player first reaches behind the chips.
  const SHOVE = { reach: .38, push: .72 };
  function shoveChips(s, amount, from, to, done) { const g = buildPile(amount), P = s.person, box = new THREE.Box3().setFromObject(g), wait = P && !calm ? SHOVE.reach : 0; g.position.copy(from); scene.add(g); if (P) P.shove = { g, wide: Math.min(.4, Math.max(.13, (box.max.x - box.min.x) / 2 - .05)), deep: .17, mid: (box.max.z + box.min.z) / 2 };
    tween(SHOVE.push, t => g.position.lerpVectors(from, to, ease(t)), () => { if (!done(g)) freePile(g); }, wait); }
  function flyChips(amount, from, to, done, delay = 0, d = .5) { if (amount <= 0) return done?.(); const g = buildPile(amount); g.position.copy(from); g.visible = false; scene.add(g); tween(d, t => { g.visible = true; const e = ease(t); g.position.lerpVectors(from, to, e); g.position.y += Math.sin(e * Math.PI) * .45; }, () => { freePile(g); done?.(); }, delay); }

  // ---------- players
  // Every player starts as an empty chair; the person sits down once their files are here. Without them (page opened
  // as a file, very old browser) the simple built-in figures from people.js are used.
  const humans = createHumans(THREE); let simple = null;
  const leather = mat('#5f1a33', { roughness: .85 }), legMat = brass, softBox = (w, h, d, r) => { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, TAU); const g = new THREE.ExtrudeGeometry(s, { depth: d - .08, bevelThickness: .04, bevelSize: .035, bevelSegments: 4, curveSegments: 8 }); g.translate(0, 0, -(d - .08) / 2); return g; };
  const seatGeo = softBox(1.02, .9, .18, .14), backGeo = softBox(1.02, 1.05, .15, .2), legGeo = cyl(.035, .025, .74, 10);
  function makePerson(color, look) {
    const g = new THREE.Group(), body = new THREE.Group(), chair = new THREE.Group(); g.add(chair, body); scene.add(g); body.visible = false;
    const seat = mesh(seatGeo, leather, 0, .84, -.12, chair); seat.rotation.x = Math.PI / 2; mesh(backGeo, leather, 0, 1.42, -.66, chair).rotation.x = -.09; for (const x of [-.44, .44]) for (const z of [-.5, .26]) mesh(legGeo, legMat, x, .37, z, chair, false);
    const P = { g, body, chair, phase: Math.random() * 9, target: V3(0, 0, 0), sway: V3(0, 0, 0), lean: 0, cheer: 0, sadUntil: 0, yaw: 0, nod: .1, headY: 3.05, do: null, smile: .2, sad: 0 };
    humans.dress(P, color, look).then(() => { if (P.gone) return; body.visible = true; tween(.45, t => body.scale.setScalar(.86 + .14 * ease(t))); }).catch(() => { if (P.gone) return; simple ||= createPeople(THREE, scene, mat, paint); P.old = simple(color, look); g.remove(chair, body); P.old.g.position.set(0, 0, 0); g.add(P.old.g); P.headY = 2.84; });
    return P;
  }
  const removePerson = P => { if (P) { P.gone = true; scene.remove(P.g); } };

  // ---------- where things go
  let reshape = false; let boardK = 1; const size = () => tall ? boardK : 1; // on the upright table the shared cards grow when nobody sits right beside them
  let cur = null, layout = {}; const seats = new Map(), board = []; let potPile = null, dealer, camAng = { yaw: 0, pitch: 0, zoom: 1 };
  const spot = (t, k) => V3(-Math.sin(t) * RX * k, TOP + .005, Math.cos(t) * RZ * k), side = t => V3(-Math.cos(t) * RX, 0, -Math.sin(t) * RZ).normalize();
  const mix = (t, k, s) => spot(t, k).addScaledVector(side(t), s);
  const POT = V3(0, TOP + .005, -1.32), SHOE = V3(0, TOP + .3, -1.2), MUCK = V3(1.25, TOP + .03, -1.25);
  const boardPos = (i, up = 0) => V3((i - 2) * .84 * size(), TOP + .24 + up, -.12);
  dealer = new THREE.Group(); { const t = paint(128, 128, g => { g.fillStyle = '#fff8ea'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#d9583f'; g.font = '800 92px Figtree, Arial'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('D', 64, 70); }), side0 = mat('#d9583f'); const d = new THREE.Mesh(cyl(.2, .2, .06, 32), [side0, mat('#fff', { map: t }), side0]); d.position.y = .03; d.rotation.y = Math.PI / 2; d.castShadow = true; dealer.add(d); dealer.visible = false; scene.add(dealer); }
  // the blinds have their own discs, with the letters of the player's language
  const blind = (key, color) => { const g = new THREE.Group(), side0 = mat(color), top = mat('#fff'), d = new THREE.Mesh(cyl(.2, .2, .06, 32), [side0, top, side0]); d.position.y = .03; d.rotation.y = Math.PI / 2; d.castShadow = true; g.add(d); g.visible = false; scene.add(g); let was = ''; return { g, write() { const t = tr(key); if (t === was) return; was = t; top.map?.dispose(); top.map = paint(128, 128, c => { c.fillStyle = color; c.fillRect(0, 0, 128, 128); c.strokeStyle = '#10151b'; c.lineWidth = 5; c.beginPath(); c.arc(64, 64, 55, 0, TAU); c.stroke(); c.fillStyle = '#10151b'; c.font = '800 60px Figtree, Arial'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(t, 64, 69); }); top.needsUpdate = true; } }; };
  const smallDisc = blind('SB', '#7cc4ff'), bigDisc = blind('BB', '#ff8fc7');

  // The red triangle a tournament dealer puts in front of a player who is all in. It lies in front of them.
  const triShape = (r, c) => { const s = new THREE.Shape(), p = [90, 210, 330].map(a => [Math.cos(a / 180 * Math.PI) * r, Math.sin(a / 180 * Math.PI) * r]), at = (i, j) => { const [x, y] = p[i], [u, v] = p[j], d = Math.hypot(u - x, v - y); return [x + (u - x) * c / d, y + (v - y) * c / d]; }; s.moveTo(...at(0, 1)); for (const [i, j, k] of [[0, 1, 2], [1, 2, 0], [2, 0, 1]]) { s.lineTo(...at(j, i)); s.quadraticCurveTo(...p[j], ...at(j, k)); } return s; };
  const triBody = new THREE.ExtrudeGeometry(triShape(.62, .2), { depth: .05, bevelEnabled: false }), triTop = new THREE.ShapeGeometry(triShape(.62, .2), 8); { const p = triTop.attributes.position, u = triTop.attributes.uv; for (let i = 0; i < p.count; i++) u.setXY(i, p.getX(i) / 1.24 + .5, p.getY(i) / 1.24 + .5); }
  const triSide = mat('#8f1220'), triFace = new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }); let triWord = '';
  function writeTri() { const t = tr('All in').toUpperCase(); if (t === triWord) return; triWord = t; triFace.map?.dispose(); const path = (g, k) => { const s = triShape(.62 * k, .2 * k).getPoints(8); g.beginPath(); s.forEach((q, i) => g[i ? 'lineTo' : 'moveTo'](128 + q.x / 1.24 * 256, 128 - q.y / 1.24 * 256)); g.closePath(); };
    triFace.map = paint(256, 256, g => { g.fillStyle = '#e01f34'; g.fillRect(0, 0, 256, 256); path(g, .84); g.strokeStyle = '#fff'; g.lineWidth = 6; g.lineJoin = 'round'; g.stroke(); g.fillStyle = '#fff'; g.textAlign = 'center'; g.textBaseline = 'middle'; const w = t.split(/[ -]/), two = w.length === 2; let z = 58; const fit = (s, m) => { do { g.font = `800 ${z}px Figtree, Arial`; } while (g.measureText(s).width > m && --z > 16); }; if (two) { fit(w[0], 84); fit(w[1], 104); g.fillText(w[0], 128, 112); g.fillText(w[1], 128, 112 + z * .92); } else { fit(t, 128); g.fillText(t, 128, 146); } }); triFace.needsUpdate = true; }
  function setTri(s, on, t, me, quick, late) {
    if (!on) { if (s.tri) { const m = s.tri; s.tri = null; const k0 = m.scale.x; tween(.25, k => m.scale.setScalar(Math.max(.001, k0 * (1 - k))), () => scene.remove(m)); } return; }
    writeTri(); const flip = side(t).z < -.35, disc = [cur.button, cur.sbSeat, cur.bbSeat].includes(s.seat), // on the side of the cards that faces the viewer, past the dealer and blind discs
      to = (me ? mix(t, .76, tall ? -.2 : -.7) : !tall && cur.players.length > 7 && Math.cos(t) > .5 && !flip ? mix(t, .79, .97) : mix(t, .69, flip ? (disc ? -1.3 : -.98) : 1)).setY(TOP + .1), big = me ? .72 : .62;
    if (s.tri) { s.tri.position.copy(to); s.tri.scale.setScalar(big); return; }
    const m = s.tri = new THREE.Group(), body = new THREE.Mesh(triBody, triSide), top = new THREE.Mesh(triTop, triFace); body.castShadow = true; top.position.z = .053; m.add(body, top); m.rotation.x = -Math.PI / 2 + (tall ? .15 : .38); m.position.copy(to); m.scale.setScalar(big); scene.add(m); if (quick) return;
    m.visible = false; tween(.01, () => { m.visible = true; }, null, late); tween(.38, k => { const e = ease(k); m.position.y = to.y + (1 - e) * 1.1; m.rotation.z = (1 - e) * .9; }, null, late); } // dropped once the chips have been pushed in

  function relayout(v) {
    const n = v.players.length, me = v.players.findIndex(p => p.seat === v.you), base = me < 0 ? .5 : 0, start = me < 0 ? 0 : me; layout = {};
    v.players.forEach((p, i) => { layout[p.seat] = ((i - start + n) % n + base) / Math.max(n, 1) * TAU; });
    if (tall && n <= 7) for (const s in layout) { const t = layout[s]; const c = Math.cos(t); if (c > -.4 && c < .52) { const near = c > .05 ? 1 : 1.983; layout[s] = Math.sin(t) > 0 ? near : TAU - near; } } // nobody right beside the shared cards
    const beside = Object.values(layout).some(t => Math.abs(Math.cos(t)) * RZ * .815 < 1.5), k = beside ? .9 : 1.22; if (tall && k !== boardK) { boardK = k; placeSlots(); board.forEach((c, i) => moveCard(c, boardPos(i), UP(), .3, 0, 0, 1.04 * size())); }
  }
  // Each player's place on the felt: a pale mat with an edge in the player's colour. It lights up on their turn.
  const PW = 2.12, PH = .98, padShape = (o = 0) => { const s = new THREE.Shape(), x = PW / 2 - o, y = PH / 2 - o, r = .24 - o; s.moveTo(-x + r, -y); s.lineTo(x - r, -y); s.quadraticCurveTo(x, -y, x, -y + r); s.lineTo(x, y - r); s.quadraticCurveTo(x, y, x - r, y); s.lineTo(-x + r, y); s.quadraticCurveTo(-x, y, -x, y - r); s.lineTo(-x, -y + r); s.quadraticCurveTo(-x, -y, -x + r, -y); return s; };
  const padGeo = new THREE.ShapeGeometry(padShape(), 8), edgeGeo = (() => { const s = padShape(); s.holes.push(new THREE.Path(padShape(.07).getPoints(8).reverse())); return new THREE.ShapeGeometry(s, 8); })();
  function makePad() { const g = new THREE.Group(), lay = (geo, y, o) => { const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ transparent: true, depthWrite: false, toneMapped: false, ...o })); m.rotation.x = -Math.PI / 2; m.position.y = y; g.add(m); return m; }; g.userData = { fill: lay(padGeo, .004, { color: '#fff', opacity: .13 }), edge: lay(edgeGeo, .008, { color: '#fff' }), left: { value: 1 } }; const u = g.userData; u.edge.material.onBeforeCompile = s => { s.uniforms.left = u.left; s.vertexShader = 'varying vec2 vAt;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvAt = position.xy;'); s.fragmentShader = 'uniform float left; varying vec2 vAt;\n' + s.fragmentShader.replace('#include <color_fragment>', '#include <color_fragment>\nfloat turn = atan(vAt.x, vAt.y) / 6.2831853; if (turn < 0.) turn += 1.; if (turn > left) diffuseColor = vec4(0., 0., 0., .45);'); }; scene.add(g); return g; }
  function setPile(s, key, amount) { if (s[key]?.userData.amount === amount) return; freePile(s[key]); s[key] = buildPile(amount); const t = layout[s.seat]; s[key].position.copy(key === 'stack' ? stackPos(t, s.me) : betPos(t)); scene.add(s[key]); }
  const stackPos = (t, me) => me ? mix(t, .775, tall ? -.35 : cur.players.length > 7 ? -.85 : -1.4) : mix(t, .81, .62), betPos = t => { const p = spot(t, tall ? .6 : .56); if (tall && Math.abs(p.z + .12) < .98) p.z = -.12 + (p.z < -.12 ? -.98 : .98); return p; }, // keep bets off the shared cards
    cardPos = (t, i) => mix(t, .83, -.28 + i * .2).setY(TOP + .02 + i * .012);
  function setPot(a) { if ((potPile?.userData.amount || 0) === a) return; freePile(potPile); potPile = buildPile(a); potPile.position.copy(POT); scene.add(potPile); }

  function sync(v, demo) {
    const old = cur; cur = v; unit = [25, 5, 1].find(u => (v.sb || v.cfg?.sb || 5) % u === 0) || 1; relayout(v);
    const sameHand = old && old.hand === v.hand && old.room === v.room, reseat = reshape || !old || old.you !== v.you || old.players.map(p => p.seat).join() !== v.players.map(p => p.seat).join();
    for (const [k, s] of seats) if (!v.players.some(p => p.seat === k)) { removePerson(s.person); scene.remove(s.pad); if (s.tri) scene.remove(s.tri); freePile(s.stack); freePile(s.betP); s.cards.forEach(trash); seats.delete(k); }
    const streetMoved = sameHand && v.street !== old.street, dealing = !sameHand && v.players.some(p => p.n);
    let gathered = 0;
    v.players.forEach((p, idx) => {
      const t = layout[p.seat], me = p.seat === v.you, was = sameHand ? old.players.find(q => q.seat === p.seat) : null; let s = seats.get(p.seat);
      if (!s) seats.set(p.seat, s = { seat: p.seat, cards: [], key: '' });
      s.pad ||= makePad(); s.pad.position.copy(me ? mix(0, .775, tall ? 0 : -1.0) : mix(t, .815, .17)); s.pad.rotation.y = Math.atan2(-side(t).z, side(t).x); s.color = p.color; s.pad.visible = !(me && demo);
      s.me = me; const key = me ? '' : p.color + p.look; if (s.key !== key) { removePerson(s.person); s.person = me ? null : makePerson(p.color, p.look); s.key = key; s.fresh = true; }
      if (s.person) { s.person.target.set(-Math.sin(t) * (RX + .94), 0, Math.cos(t) * (RZ + .94)); if (s.fresh) { s.person.g.position.copy(s.person.target); s.fresh = false; } }
      if (reseat) { freePile(s.stack); freePile(s.betP); s.stack = s.betP = null; }
      // cards on the table
      if (!sameHand || !p.n) { s.cards.forEach(trash); s.cards = []; }
      if (!me && p.n && !p.folded && !s.cards.length) for (let i = 0; i < 2; i++) { const c = makeCard(); c.position.copy(SHOE); c.quaternion.copy(DOWN()); s.cards.push(c); const d = dealing && !demo ? .1 + (i * v.players.length + ((idx - v.players.findIndex(q => q.seat === v.button) + v.players.length - 1) % v.players.length)) * .09 : 0; c.visible = d === 0; tween(.01, () => { c.visible = true; }, null, d); moveCard(c, cardPos(t, i), DOWN(-t * .0 + (i - .5) * .18), demo ? .01 : .4, d, .3, .82); }
      if (p.folded && s.cards.length) { const cs = s.cards; s.cards = []; cs.forEach((c, i) => { moveCard(c, MUCK.clone().add(V3(i * .1, i * .01, 0)), DOWN(i), .45, 0, .25, .6); tween(.01, () => {}, () => trash(c), .5); }); }
      if (!me && p.cards && s.cards.length) { const open = !s.open; s.open = true; s.cards.forEach((c, i) => { setFace(c, p.cards[i]); if (open || reseat) { const q = mix(t, .79, 0).add(V3((i - .5) * .7, .34 + i * .012, 0)); if (Math.abs(Math.sin(t)) > .8) q.x += -Math.sign(Math.sin(t)) * -.1; moveCard(c, q, UP(.5), .5, i * .08, .7, .9); } }); } else { s.open = false; if (reseat) s.cards.forEach((c, i) => moveCard(c, cardPos(t, i), DOWN((i - .5) * .18), .4, 0, .1, .82)); }
      const bw = was ? was.bet : 0, shove = p.bet > bw && !demo && v.ev?.some(e => e.k === 'act' && e.a === 'allin' && e.seat === p.seat);
      setTri(s, !demo && p.inHand && !p.folded && p.chips === 0 && !v.results, t, me, !was, shove ? SHOVE.push + (me || calm ? 0 : SHOVE.reach) : .55);
      // chips
      if (p.bet > bw && !demo) { const amt = p.bet - bw, there = () => { const n = cur.players.find(q => q.seat === p.seat); if (n) setPile(s, 'betP', n.bet); }; setPile(s, 'stack', p.chips); if (shove) shoveChips(s, amt, stackPos(t, me), betPos(t), g => { const n = cur.players.find(q => q.seat === p.seat); if (!n || seats.get(p.seat) !== s || n.bet !== p.bet || amt < bw * 4 || layout[p.seat] !== t) { there(); return false; } freePile(s.betP); s.betP = g; g.userData.amount = n.bet; return true; }); else flyChips(amt, stackPos(t, me), betPos(t), there, 0, .38); }
      else if (bw && p.bet < bw) { // street over, or the bet went back
        const togo = streetMoved || v.results; setPile(s, 'betP', 0); if (togo) { gathered = 1; flyChips(bw, betPos(t), POT, () => setPot(cur.results ? 0 : cur.pot), 0, .5); } setPile(s, 'stack', p.chips - (v.results ? p.won : 0)); }
      else { setPile(s, 'betP', p.bet); if (!(v.results && was && !old.results)) setPile(s, 'stack', p.chips); }
      if (v.results && !(sameHand && old.results) && p.won) { setPile(s, 'stack', p.chips - p.won); const d = gathered || v.players.some(q => (old?.players.find(o => o.seat === q.seat)?.bet || 0) > 0) ? .65 : .35; tween(.01, () => {}, () => setPot(0), d); flyChips(p.won, POT, stackPos(t, me), () => { const n = cur.players.find(q => q.seat === p.seat); if (n) setPile(s, 'stack', n.chips); }, d, .7); celebrate(p.seat, d); }
    });
    if (!gathered && !v.results) setPot(v.pot);
    if (!sameHand && !v.results) setPot(v.pot);
    // community cards
    if (!sameHand || v.board.length < board.length) while (board.length) trash(board.pop());
    const fresh = v.board.length - board.length;
    for (let i = board.length; i < v.board.length; i++) { const c = makeCard(), d = (demo || !sameHand ? 0 : (streetMoved ? .35 : 0) + (i - (v.board.length - fresh)) * .16); setFace(c, v.board[i]); c.position.copy(SHOE); c.quaternion.copy(DOWN()); c.visible = d === 0; tween(.01, () => { c.visible = true; }, null, d);
      if (v.run && sameHand && !v.results) { moveCard(c, boardPos(i), DOWN(), .5, d, .4, 1.04 * size()); const n = v.board.length, turnAt = n === 3 ? 1.1 + i * .4 : n === 4 ? 1.3 : 1.7, job = c.userData.job; tween(.01, () => {}, () => { if (c.userData.job === job) moveCard(c, boardPos(i), UP(), n === 5 ? 1.15 : .8, 0, .7, 1.04 * size()); }, turnAt); } // all in: the cards lie face down for a moment and turn slowly
      else moveCard(c, boardPos(i), UP(), demo ? .01 : .5, d, .55, 1.04 * size()); board.push(c); }
    const win = v.results?.find(r => r.cards)?.cards, kicks = (v.results || []).map(r => r.kick), KICK = '#7fd4ff'; board.forEach((c, i) => { setFace(c, v.board[i]); const hot = !win || win.includes(v.board[i]); c.userData.f.material.color.set(kicks.includes(v.board[i]) ? KICK : hot ? '#fff' : '#8d8598'); if (win && !old?.results) moveCard(c, boardPos(i, hot ? .2 : 0), UP(), .4, .3, 0, 1.04 * size()); });
    if (!win) for (const s of seats.values()) s.cards.forEach(c => c.userData.f.material.color.set('#fff')); else for (const p of v.players) seats.get(p.seat).cards.forEach((c, i) => c.userData.f.material.color.set(p.cards && kicks.includes(p.cards[i]) ? KICK : !p.cards || win.includes(p.cards[i]) || v.results.some(r => r.seat === p.seat && r.cards?.includes(p.cards[i])) ? '#fff' : '#8d8598'));
    // blind discs; heads-up the dealer is also the small blind, so that one moves aside
    for (const [b, seat] of [[smallDisc, v.sbSeat], [bigDisc, v.bbSeat]]) { const t = layout[seat]; if (!(seat >= 0) || t === undefined) { b.g.visible = false; continue; } b.write(); const both = seat === v.button, me = seat === v.you, to = me ? mix(0, .74, both ? .48 : .95) : mix(t, .7, both ? -1.18 : -.72), from = b.g.visible ? b.g.position.clone() : to.clone(); b.g.visible = true; if (from.distanceTo(to) > .01) tween(.7, k => b.g.position.lerpVectors(from, to, ease(k))); else b.g.position.copy(to); }
    // dealer button
    if (v.hand > 0 && layout[v.button] !== undefined) { const me = v.button === v.you, to = me ? mix(0, .74, .95) : mix(layout[v.button], .7, -.72), from = dealer.visible ? dealer.position.clone() : to.clone(); dealer.visible = true; if (from.distanceTo(to) > .01) tween(.7, t => dealer.position.lerpVectors(from, to, ease(t))); else dealer.position.copy(to); } else dealer.visible = false;
  }

  // the five printed card slots
  const slots = new THREE.Group(); scene.add(slots); { const tex = paint(200, 280, (g, w, h) => { g.beginPath(); g.roundRect(4, 4, w - 8, h - 8, 18); g.fillStyle = 'rgba(0,0,0,.16)'; g.fill(); g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = 5; g.stroke(); }); for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(new THREE.PlaneGeometry(.78, 1.06), new THREE.MeshBasicMaterial({ map: tex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; slots.add(m); } }
  function placeSlots() { slots.children.forEach((m, i) => { m.position.copy(boardPos(i)).setY(TOP + .006); m.scale.setScalar(size()); }); }
  function setTall(on) {
    if (on !== tall) { tall = on; [RX, RZ] = [RZ, RX]; tableGroup.rotation.y = on ? Math.PI / 2 : 0; rug.rotation.z = on ? Math.PI / 2 : 0; if (cur) { const v = cur; reshape = true; sync(v); reshape = false; for (const s of seats.values()) s.person?.g.position.copy(s.person.target); board.forEach((c, i) => moveCard(c, boardPos(i), UP(), .01, 0, 0, 1.04 * size())); potPile?.position.copy(POT); } }
    placeSlots();
  }

  // ---------- camera
  let turnLeft = 1, focus = 1, tense = 0; let viewMode = 'seat', orbit = false, w = 1, h = 1; const look = V3(0, 1.2, 0), eye = V3(0, 6, 10);
  function resize() { w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight; const q = prefs.quality === 'low' ? 1 : prefs.quality === 'high' ? 2 : 1.5; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q)); renderer.setSize(w, h, false); camera.aspect = w / h; lamp.castShadow = prefs.quality !== 'low'; if (plain !== (prefs.quality === 'low')) { plain = !plain; for (const o of halos) o.visible = !plain; for (const [m, metal] of glossy) { m.envMap = plain ? null : shine; m.metalness = plain ? Math.min(metal, .25) : metal; m.needsUpdate = true; } } fitKey = ''; setTall(w <= h); }
  // Finds the closest camera distance at which the table and the players fit in the free part of the screen.
  const CENTER = V3(0, TOP, 0), shift = { x: 0, y: 0 }, probe = new THREE.PerspectiveCamera(), safe = { top: 0, bottom: 0, left: 0, right: 0 }; let fitKey = '', fitted;
  function fit(pitch) {
    const key = [w, h, pitch, tall, ...Object.values(safe)].join(); if (key === fitKey) return fitted; fitKey = key;
    probe.fov = camera.fov; probe.aspect = w / h; probe.updateProjectionMatrix(); const pts = [], P = V3(0, 0, 0);
    for (let i = 0; i < 24; i++) { const t = i / 24 * TAU; pts.push([-Math.sin(t) * (RX + .55), TOP, Math.cos(t) * (RZ + .55)]); if (Math.cos(t) < .5) pts.push([-Math.sin(t) * (RX + (tall ? .8 : 1.15)), 2.95, Math.cos(t) * (RZ + .94)]); }
    let lo = 4, hi = 70, box; const at = d => { probe.position.set(0, TOP + Math.sin(pitch) * d, Math.cos(pitch) * d); probe.lookAt(CENTER); probe.updateMatrixWorld(); const b = [1e9, 1e9, -1e9, -1e9]; for (const q of pts) { P.set(...q).project(probe); const x = (P.x + 1) / 2 * w, y = (1 - P.y) / 2 * h; b[0] = Math.min(b[0], x); b[1] = Math.min(b[1], y); b[2] = Math.max(b[2], x); b[3] = Math.max(b[3], y); } return b; };
    const W = w - safe.left - safe.right, Hh = h - safe.top - safe.bottom; for (let i = 0; i < 22; i++) { const m = (lo + hi) / 2; box = at(m); if (box[2] - box[0] <= W && box[3] - box[1] <= Hh) hi = m; else lo = m; }
    box = at(hi); return fitted = { d: hi, x: safe.left + W / 2 - (box[0] + box[2]) / 2, y: safe.top + Hh / 2 - (box[1] + box[3]) / 2 };
  }
  function aim(dt) {
    let e, l = CENTER, f = { d: 1, x: 0, y: 0 };
    if (orbit) { const t = clock * .05, a = w / h; e = V3(Math.sin(t) * 7.6, 4.7, Math.cos(t) * 3.2 + 6.8); l = V3(a > 1.2 ? h < 520 ? -4.4 : -2.4 : 0, 2.1, a > 1.2 ? 0 : .6); }
    else { const p0 = viewMode === 'top' ? 1.3 : tall ? .98 : .56, p = Math.min(1.45, p0 + camAng.pitch); f = fit(p0); const close = cur?.run && !cur.results && !cur.paused ? (tall ? .95 : .92) : cur && !tall && (cur.results?.some(r => r.cards) || cur.players?.some(p => p.shown && p.inHand && p.seat !== cur.you)) ? .965 : 1; focus += (close - focus) * (calm ? 1 : Math.min(1, dt * 1.6)); const d = f.d * camAng.zoom * focus; e = V3(Math.sin(camAng.yaw) * Math.cos(p) * d, TOP + Math.sin(p) * d, Math.cos(camAng.yaw) * Math.cos(p) * d); }
    const k = calm ? 1 : 1 - Math.exp(-dt * 3.2); eye.lerp(e, k); look.lerp(l, k); shift.x += (f.x - shift.x) * k; shift.y += (f.y - shift.y) * k;
    { const [x, y] = orbit ? [.86, .9] : CALM[prefs.room] || CALM.mid, k = calm ? 1 : Math.min(1, dt * 1.5), v = calmRoom.value, dim = 1 - .6 * tense; v.x += (x * dim - v.x) * k; v.y += (y - v.y) * k; }
    { const to = cur?.run && !cur.results && !cur.paused && !orbit ? 1 : 0; if (tense !== to) { tense += (to - tense) * (calm ? 1 : Math.min(1, dt * 1.8)); if (Math.abs(tense - to) < .004) tense = to; sky.intensity = 1.12 * (1 - .5 * tense); fill.intensity = 1.55 * (1 - .5 * tense); lamp.intensity = 165 * (1 + .12 * tense); barGlow.intensity = 11 * (1 - .8 * tense); } } // everybody all in: the room goes dark and the lamp over the table stays
    ceil.visible = shade.visible = eye.y < H - .5; dust.visible = orbit; camera.setViewOffset(w, h, -shift.x, -shift.y, w, h);
    camera.position.copy(eye); camera.lookAt(look);
  }

  // ---------- gestures: what a player just did, readable at a glance
  let star = -1, starUntil = 0; const E = new THREE.Euler(), bits = [], bump = (a, from, to) => a <= from || a >= to ? 0 : Math.sin((a - from) / (to - from) * Math.PI), hold = (a, up, down) => a < up ? ease(a / up) : a < down ? 1 : 1 - ease((a - down) / (1 - down)), LEN = { check: .9, call: 1, raise: 1.05, allin: 1.75, fold: .95, win: 2.6 };
  function gesture(P, k, a) { // moves the hands; returns how far the body leans in
    const [L, R] = P.arms, h = hold(a, .3, .55), tilt = (A, x, z = 0) => A.turn.setFromEuler(E.set(x, 0, z));
    if (k === 'check') { const n = bump(a, .06, .38) + bump(a, .44, .76); R.offset.set(0, .17 * n, .05); tilt(R, -.45 * n); return .03; }
    if (k === 'call' || k === 'raise') { R.offset.set(.1 * h, .05 * bump(a, 0, .5), .5 * h); tilt(R, -.12 * h); return .13 * h; }
    if (k === 'allin' && P.shove) { const S = P.shove, x = P.g.worldToLocal(V3().copy(S.g.position).setZ(S.g.position.z + S.mid)), w = hold(a, SHOVE.reach / LEN.allin, .7); let lean = 0; // both hands behind the chips, and with them as far as the arms go
      for (const A of [L, R]) { const goal = V3(x.x + A.s * S.wide, 1.8, x.z - S.deep - .36); lean = Math.max(lean, leanFor(P, A, goal, .5)); A.offset.copy(goal).sub(A.pw).multiplyScalar(w); A.offset.y += .16 * bump(a, 0, SHOVE.reach / LEN.allin) + .1 * bump(a, .7, 1); tilt(A, .12 * w, 0); } return w * (lean - P.lean); }
    if (k === 'allin') { L.offset.set(.04 * h, .04 * h, .55 * h); R.offset.set(-.04 * h, .04 * h, .55 * h); return .24 * h; }
    if (k === 'fold') { const f = hold(a, .32, .42); R.offset.set(.16 * f, .16 * bump(a, 0, .7), .42 * f); tilt(R, -.5 * bump(a, .15, .7), .5 * f); return .06 * f; }
    if (k === 'win') { const o = hold(a, .22, .4), lift = bump(a, .5, 1); L.offset.set(.16 * o, .05 * o + .34 * lift, .5 * o + .1 * lift); R.offset.set(-.16 * o, .05 * o + .34 * lift, .5 * o + .1 * lift); tilt(L, -.7 * lift); tilt(R, -.7 * lift); return .16 * o - .06 * lift; }
    return 0; }
  const show = (seat, k) => { const P = seats.get(seat)?.person; if (P && !calm) P.do = { k, at: clock, d: LEN[k] || 1 }; };
  function celebrate(seat, delay) { tween(.01, () => {}, () => { star = seat; starUntil = clock + 3.2; const s = seats.get(seat), P = s?.person; if (P) { P.cheer = clock + 3.4; show(seat, 'win'); } for (const [k, o] of seats) if (k !== seat && o.person && cur.players.some(p => p.seat === k && p.inHand && !p.folded && !p.won)) o.person.sadUntil = clock + 2.4;
      if (calm || !s || prefs.quality === 'low') return; const at = stackPos(layout[seat], s.me), m = new THREE.InstancedMesh(new THREE.PlaneGeometry(.075, .05), new THREE.MeshBasicMaterial({ side: THREE.DoubleSide, transparent: true, toneMapped: false }), 46), list = []; for (let i = 0; i < 46; i++) { const a = Math.random() * TAU, r = .3 + Math.random() * .9; list.push({ p: at.clone(), v: V3(Math.cos(a) * r, 2.2 + Math.random() * 1.5, Math.sin(a) * r), r: 3 + Math.random() * 7 }); m.setColorAt(i, new THREE.Color(['#ffd257', '#ffffff', s.color, '#ffb03a'][i % 4])); } m.frustumCulled = false; scene.add(m); bits.push({ m, list, at: clock }); }, delay); }
  function oldPerson(P, c, dt, { act, out, joy, yaw, p }) { // the simple figures
    P.lean += ((act ? .13 : out ? -.17 : 0) - P.lean) * Math.min(1, dt * 4); P.body.rotation.x = P.lean; const b = calm ? 0 : Math.sin(c * 1.7 + P.phase); P.body.position.y = b * .012 + (joy ? Math.abs(Math.sin(c * 7)) * .12 : 0); P.arms.forEach(a => { a.rotation.x += ((joy ? -1.15 : 0) - a.rotation.x) * Math.min(1, dt * 7); });
    const blink = (c + P.phase * 3) % 4.3 < .12 || !p.on; P.lids.forEach(l => l.rotation.x = blink ? .5 : out ? -.12 : -.34); P.head.rotation.y += (Math.max(-.9, Math.min(.9, yaw)) - P.head.rotation.y) * Math.min(1, dt * 3); P.head.rotation.x += ((act ? .22 : .1) + b * .02 - P.head.rotation.x) * Math.min(1, dt * 3); }

  // ---------- playing with chips while waiting (a setting): cut a small stack in two, riffle both halves together, again and again
  const RIFFLE = { h: .038, a: .128, k: .7, at: V3(-.56, TOP + .005, 1.32), cols: [[4, 5], [3, 6], [2, 4], [5, 6], [3, 5], [6, 4]] }; let onChips = null; const qz = new THREE.Quaternion(), vp = V3(0, 0, 0), vs = V3(RIFFLE.k, RIFFLE.k, RIFFLE.k), soft = (v, a, b) => ease(Math.max(0, Math.min(1, (v - a) / (b - a))));
  function chipToy(P, k) { const g = new THREE.Group(), c = RIFFLE.cols[k % RIFFLE.cols.length]; g.position.copy(RIFFLE.at); const m = c.map(i => { const o = new THREE.InstancedMesh(chipGeo, chipMats[i], 4); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; g.add(o); return o; }); P.g.add(g); return { g, m, order: [0, 4, 1, 5, 2, 6, 3, 7], t0: -1, next: clock + 2 + Math.random() * 12, hand: 0, drawn: -1 }; }
  const dropToy = P => { if (P.toy) { P.toy.m.forEach(m => m.dispose()); P.g.remove(P.toy.g); P.toy = null; } };
  function setToy(F, v) { // v: 0 to 1 through one round. The stack is whole at both ends
    if (F.drawn === v) return; F.drawn = v; const cut = soft(v, 0, .34), { h, a } = RIFFLE;
    F.order.forEach((id, slot) => { const d = slot < 4 ? -1 : 1, i = slot % 4, p = Math.max(0, Math.min(1, ((v - .44) / .42 - i * .14) / .58)); let x, y, z = 0;
      if (p <= 0) { x = d * a * cut; y = d < 0 ? i : slot + (i - slot) * cut + Math.sin(cut * Math.PI) * 1.6; } else { x = d * a * (1 - ease(p)); y = i + (i + (d > 0 ? 1 : 0)) * ease(Math.min(1, p * 1.7)); z = -d * .45 * Math.sin(p * Math.PI); }
      E.set(0, id, z); M.compose(vp.set(x, (y + .5) * h, 0), qz.setFromEuler(E), vs); F.m[id >> 2].setMatrixAt(id & 3, M); }); F.m.forEach(m => { m.instanceMatrix.needsUpdate = true; }); }
  // How far this body bends so that the hand gets to the chips: arms and hands are not equally long.
  function leanFor(P, A, goal, most) { let l = 0; while (l < most && vp.copy(A.pu).sub(P.pivot).applyQuaternion(qz.setFromEuler(E.set(l, 0, 0))).add(P.pivot).distanceTo(goal) > (A.a + A.b) * .96) l += .01; return l; }
  function chipLean(P) { const A = P.arms[1], small = Math.max(0, 1.18 - A.a - A.b), goal = V3(-.58, 2.02 - .7 * small, 1.16 + small); P.toy.to = goal.clone().sub(A.pw); return Math.max(.12, leanFor(P, A, goal, .6)); }
  function playChips(P, k, p, free, dt) {
    if (!prefs.fidget || !p.on || p.sit || !p.chips || !cur.hand || ['lobby', 'gameover', 'demo'].includes(cur.phase)) { dropToy(P); return 0; }
    const F = P.toy ||= chipToy(P, k), c = clock; F.lean ??= chipLean(P); if (cur.paused || cur.run) free = false;
    if (F.t0 < 0 && free && c > F.next) { if ([...seats.values()].filter(s => s.person?.toy?.t0 >= 0).length > 1) F.next = c + 1 + Math.random() * 3; else { F.t0 = c + .4; F.len = 1.3 + Math.random() * .5; F.left = 2 + Math.floor(Math.random() * 4); F.heard = 0; } } // at most two at the same time
    if (F.t0 >= 0) { let v = (c - F.t0) / F.len;
      if (v >= 1) { F.order = [0, 4, 1, 5, 2, 6, 3, 7].map(i => F.order[i]); F.heard = 0; F.t0 += F.len; if (c - F.t0 > F.len) F.t0 = c; v = 0; if (--F.left <= 0) F.t0 = -1; }
      if (!free && F.t0 >= 0 && (v < .02 || v > .86)) F.t0 = -1;
      if (F.t0 < 0) { F.next = c + 8 + Math.random() * 16; v = 0; } else { if (v > .27 && !F.heard) { F.heard = 1; onChips?.(k, 'cut'); } if (v > .46 && F.heard === 1) { F.heard = 2; onChips?.(k, 'riffle'); } }
      setToy(F, calm ? 0 : Math.max(0, v)); F.v = v; } else setToy(F, 0);
    F.hand += ((F.t0 >= 0 && !calm ? 1 : 0) - F.hand) * Math.min(1, dt * 9); if (F.hand < .01) return 0;
    const w = F.hand, v = Math.max(0, F.v), up = Math.sin(soft(v, 0, .34) * Math.PI), r = v > .44 && v < .88 ? Math.sin((v - .44) / .44 * Math.PI) : 0, A = P.arms[1]; // the hand hovers over the chips and lifts with the cut
    A.offset.x += w * (F.to.x + .06 * up); A.offset.y += w * (F.to.y + .06 * up + .035 * r + (r ? Math.sin(c * 42) * .006 : 0)); A.offset.z += w * F.to.z; A.turn.multiply(qz.setFromEuler(E.set(w * (.72 - .2 * up + .1 * r), 0, w * .1 * up))); return w * (F.lean - P.lean);
  }

  let last = performance.now(); const tmp = V3(0, 0, 0), qa = new THREE.Quaternion();
  function step(now) {
    const dt = Math.max(0, Math.min(5, (now - last) / 1000)); last = Math.max(last, now); clock += dt; const c = clock;
    for (let i = 0; i < anims.length; i++) { const a = anims[i]; if (c < a.s) continue; const t = Math.min(1, (c - a.s) / a.d); if (!a.begun) { a.begun = true; a.fn(0); } a.fn(t); if (t >= 1) { anims.splice(i--, 1); a.done?.(); } }
    if (!calm) { fire.intensity = 8 + Math.sin(c * 11) * 1.4 + Math.sin(c * 23.7); flames.forEach((f, i) => { f.scale.y = .8 + Math.sin(c * (7 + i) + i * 2) * .3; f.position.y = .3 + .45 * f.scale.y; }); if (shade.visible) { twinkles.forEach((t, i) => { t.material.opacity = Math.max(0, Math.sin(c * (1.1 + i % 5 * .23) + i * 2.1)) ** 6; }); dust.position.set(Math.sin(c * .13) * .5, Math.sin(c * .21) * .25, Math.cos(c * .11) * .4); } }
    for (const [k, s] of seats) { const P = s.person, p = cur.players.find(q => q.seat === k); if (!p) continue; { const { fill, edge, left } = s.pad.userData, on = cur.turn === k, won = c < starUntil && star === k, off = p.folded || (cur.hand > 0 && !p.inHand); left.value = on ? turnLeft : 1; const hurry = on && turnLeft < .25; fill.material.color.set(hurry ? '#ff6a5e' : on || won ? '#ffd257' : '#ffffff'); fill.material.opacity = on || won ? .34 + (calm ? 0 : .1 * Math.sin(c * 4)) : off ? .04 : .13; edge.material.color.set(hurry ? '#ff6a5e' : on || won ? '#ffd257' : s.color); edge.material.opacity = off ? .3 : 1; } if (!P) continue;
      P.g.position.lerp(P.target, 1 - Math.exp(-dt * 5)); P.g.rotation.y = tall ? Math.atan2(-P.g.position.x * 1.5, -P.g.position.z + .0001) : Math.atan2(-P.g.position.x, -P.g.position.z * 1.5 + .0001);
      const away = p.sit || !p.on, out = p.folded || away || (cur.hand > 0 && !p.inHand), act = cur.turn === k, joy = c < P.cheer, down = c < P.sadUntil;
      if (act && !P.was) P.peek = c + .15; P.was = act;                                  // look at the cards first
      // where to look: own cards, the winner, whoever is acting, the shared cards
      let yaw = 0, nod = -.02; const peek = P.peek && c > P.peek && c < P.peek + 1.1, who = c < starUntil ? star : cur.turn, T = seats.get(who);
      if (!p.on) nod = .5; else if (peek) nod = .42; else if (T && who !== k) { const at = T.me ? tmp.set(0, 0, tall ? 7 : 5.5) : T.person.g.position; yaw = Math.atan2(at.x - P.g.position.x, at.z - P.g.position.z) - P.g.rotation.y; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); nod = T.me ? -.17 : -.07; } else if (act) { yaw = calm ? 0 : Math.sin(c * .55 + P.phase) * .2; nod = .02; }
      yaw = Math.max(-1.05, Math.min(1.05, yaw)); if (down) nod = .2;
      if (P.old) { oldPerson(P.old, c, dt, { act, out, joy, yaw, p }); continue; } if (!P.ready) continue;
      const k1 = Math.min(1, dt * 3.4), breath = calm ? 0 : Math.sin(c * 1.5 + P.phase); P.yaw += (yaw - P.yaw) * k1; P.nod += (nod - P.nod) * k1; P.lean += ((act ? .1 : out ? -.13 : 0) - P.lean) * Math.min(1, dt * 3);
      const shake = down && !calm ? Math.sin((P.sadUntil - c) * 7) * .13 * Math.min(1, P.sadUntil - c) : 0;
      let push = 0; for (const A of P.arms) { A.offset.set(0, 0, 0); A.turn.identity(); }
      if (P.do) { const a = (c - P.do.at) / P.do.d; if (a >= 1) P.do = null; else push = gesture(P, P.do.k, Math.max(0, a)); }
      push += playChips(P, k, p, !act && !joy && !down && !P.do, dt);
      P.spine.rotation.set(P.lean + push + breath * .008, P.yaw * .12, 0); P.neck.rotation.set(P.nod * .4 - P.lean * .5, P.yaw * .34 + shake * .4, 0); P.headBone.rotation.set(P.nod * .6 - P.lean * .4 - push * .5 + breath * .006, P.yaw * .5 + shake, 0);
      const ey = Math.max(-.4, Math.min(.4, (yaw - P.yaw) * .8 + yaw * .06)) + (calm ? 0 : Math.sin(c * .9 + P.phase * 3) * .03); for (const e of P.eyeBones) e.rotation.set(Math.max(-.1, (nod - P.nod) * .5), ey, 0);
      for (const A of P.arms) humans.reach(P, A);
      const m = P.mesh.morphTargetInfluences, bl = (c * 1.02 + P.phase * 3) % 4.1; m[0] = !p.on ? 1 : bl < .16 ? 1 - Math.abs(bl / .08 - 1) : out ? .16 : 0; P.smile += ((joy ? 1 : down ? 0 : out ? .2 : .36) - P.smile) * k1; P.sad += ((down ? .7 : 0) - P.sad) * k1; m[1] = P.smile; m[2] = P.sad; if (m.length > 3) { P.mouth = (P.mouth || 0) + ((P.talk || 0) - (P.mouth || 0)) * Math.min(1, dt * 18); m[3] = Math.min(1, P.mouth * (1.1 + .5 * Math.sin(c * 21 + P.phase))); }
    }
    for (let i = 0; i < bits.length; i++) { const b = bits[i], a = c - b.at; if (a > 1.7) { scene.remove(b.m); b.m.geometry.dispose(); bits.splice(i--, 1); continue; } b.list.forEach((q, n) => { E.set(a * q.r, a * q.r * 1.3, q.r); M.makeRotationFromEuler(E); M.setPosition(q.p.x + q.v.x * a, Math.max(TOP + .02, q.p.y + q.v.y * a - 3.6 * a * a), q.p.z + q.v.z * a); b.m.setMatrixAt(n, M); }); b.m.instanceMatrix.needsUpdate = true; b.m.material.opacity = Math.min(1, (1.7 - a) * 2); }
    aim(dt);
  }
  const render = () => renderer.render(scene, camera);
  const project = (x, y, z) => { tmp.set(x, y, z).project(camera); return [(tmp.x + 1) / 2 * w, (1 - tmp.y) / 2 * h]; };
  setFelt(prefs.felt); resize(); aim(99);
  return { set onChips(f) { onChips = f; }, boardBox() { const k = size(), q = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => project(x * 2.05 * k, TOP + (z < 0 ? .45 : .08) * k, -.12 + z * .5 * k)); return [Math.min(...q.map(a => a[0])), Math.min(...q.map(a => a[1])), Math.max(...q.map(a => a[0])), Math.max(...q.map(a => a[1]))]; }, act: show, talk(seat, level) { const P = seats.get(seat)?.person; if (P) P.talk = level; }, side(seat) { const P = seats.get(seat)?.person; return P ? Math.max(-1, Math.min(1, P.g.position.x / 6)) * .7 : 0; }, set turnLeft(x) { turnLeft = x; }, setSafe(o) { Object.assign(safe, o); }, get busy() { return anims.length > 0 || (tense > 0 && tense < 1) || bits.length > 0 || [...seats.values()].some(s => s.person?.do); }, sync, resize, step, render, setFelt, camAng, stats: () => renderer.info.render,
    headPos: seat => { const P = seats.get(seat)?.person; return P && project(P.g.position.x, P.headY, P.g.position.z); }, betPos: seat => layout[seat] === undefined ? null : (({ x, z }) => z < 0 ? project(x, TOP + .62, z) : project(x, TOP, z + .34))(betPos(layout[seat])), potPos: () => project(0, TOP, -.12 + .6 * size()),
    recolor() { board.forEach((c, i) => setFace(c, cur.board[i])); for (const p of cur?.players || []) if (p.cards) seats.get(p.seat)?.cards.forEach((c, i) => setFace(c, p.cards[i])); },
    set view(m) { viewMode = m; }, get view() { return viewMode; }, set orbit(b) { orbit = b; } };
}
