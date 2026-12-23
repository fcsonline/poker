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
  scene.add(new THREE.HemisphereLight('#d6e0f2', '#6d6f68', 1.15));
  const lamp = new THREE.SpotLight('#fff0d6', 165, 24, .72, .5, 1.7); lamp.position.set(0, 8.2, 0); lamp.target.position.set(0, 0, 0);
  lamp.castShadow = true; lamp.shadow.mapSize.set(1024, 1024); lamp.shadow.bias = -.0006; lamp.shadow.normalBias = .03; lamp.shadow.camera.near = 2; lamp.shadow.camera.far = 12; scene.add(lamp, lamp.target);
  const fill = new THREE.DirectionalLight('#fff1e4', 1.55); fill.position.set(2, 6, 9); scene.add(fill);
  const fire = new THREE.PointLight('#ff8a45', 9, 7, 1.8); fire.position.set(-8.4, 1.3, -4.2); scene.add(fire);
  const barGlow = new THREE.PointLight('#9fb6d8', 8, 9, 1.7); barGlow.position.set(8.2, 3.4, -4.4); scene.add(barGlow);

  // ---------- room
  const wood = mat('#3a2e28', { roughness: .65 }), darkWood = mat('#2a211d', { roughness: .6 }), wall = mat('#2b353f', { roughness: .95 }), panel = mat('#232c35', { roughness: .85 }), brass = mat('#d8a24a', { metalness: .75, roughness: .3 });
  const floorTex = paint(1024, 1024, (g, w, h) => { for (let y = 0; y < 16; y++) for (let x = -1; x < 5; x++) { g.fillStyle = `hsl(${22 + rand() * 6} ${16 + rand() * 5}% ${13 + rand() * 4}%)`; g.fillRect(x * 256 + (y % 2) * 128, y * 64, 254, 62); } });
  floorTex.wrapS = floorTex.wrapT = THREE.RepeatWrapping; floorTex.repeat.set(3, 3);
  const floor = mesh(new THREE.PlaneGeometry(30, 28), mat('#fff', { map: floorTex, roughness: .55 }), 0, 0, 2, scene, false); floor.rotation.x = -Math.PI / 2;
  const rugTex = paint(1024, 700, (g, w, h) => { const e = (a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(w / 2, h / 2, a, b, 0, 0, TAU); g.fill(); }; e(508, 346, '#4b5663'); e(500, 339, '#1f2832'); e(476, 318, '#4b5663'); e(471, 314, '#26313c'); });
  const rug = mesh(new THREE.PlaneGeometry(17, 11.6), new THREE.MeshStandardMaterial({ map: rugTex, transparent: true, roughness: 1 }), 0, .015, 0, scene, false); rug.rotation.x = -Math.PI / 2;
  const W = 11, B = -8, H = 7.6;
  const addWall = (w, x, z, ry) => { const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; scene.add(g); mesh(box(w, H, .2), wall, 0, H / 2, -.1, g, false); mesh(box(w, 1.7, .08), panel, 0, .85, .04, g, false); mesh(box(w, .12, .16), wood, 0, 1.75, .06, g, false); mesh(box(w, .25, .14), wood, 0, .125, .06, g, false);
    for (let i = 0; i < w / 1.6 - 1; i++) mesh(box(1.2, 1.05, .05), wall, -w / 2 + 1.4 + i * 1.6, .92, .09, g, false); return g; };
  const back = addWall(22, 0, B, 0); addWall(26, -W, 5, Math.PI / 2); addWall(26, W, 5, -Math.PI / 2);
  const ceil = mesh(new THREE.PlaneGeometry(30, 30), mat('#171c22'), 0, H, 3, scene, false); ceil.rotation.x = Math.PI / 2;
  // window with the city at night
  const city = paint(1024, 640, (g, w, h) => { const s = g.createLinearGradient(0, 0, 0, h); s.addColorStop(0, '#1b1f5e'); s.addColorStop(.55, '#7a3b8f'); s.addColorStop(1, '#ff9e6b'); g.fillStyle = s; g.fillRect(0, 0, w, h);
    g.fillStyle = '#fff'; for (let i = 0; i < 90; i++) { g.globalAlpha = .3 + rand() * .7; g.fillRect(rand() * w, rand() * h * .5, 2, 2); } g.globalAlpha = 1; g.fillStyle = '#ffeec7'; g.beginPath(); g.arc(770, 130, 52, 0, TAU); g.fill();
    for (let l = 0; l < 2; l++) { let x = -20; while (x < w) { const bw = 50 + rand() * 70, bh = (l ? 120 : 210) + rand() * 190; g.fillStyle = l ? '#1c1338' : '#3b2360'; g.fillRect(x, h - bh, bw, bh); g.fillStyle = '#ffd27a'; for (let yy = h - bh + 14; yy < h; yy += 20) for (let xx = x + 8; xx < x + bw - 10; xx += 15) if (rand() < (l ? .42 : .2)) g.fillRect(xx, yy, 7, 10); x += bw + 3; } } });
  const pane = mesh(new THREE.PlaneGeometry(7.4, 3.7), new THREE.MeshBasicMaterial({ map: city, fog: false, color: '#6f7a90' }), 0, 4.35, .06, back, false); pane.receiveShadow = false;
  for (const x of [-3.8, 0, 3.8]) mesh(box(.16, 4, .2), wood, x, 4.35, .1, back, false);
  for (const y of [2.4, 4.7, 6.3]) mesh(box(7.8, y === 4.7 ? .1 : .18, .24), wood, 0, y, .1, back, false);
  const curtain = new THREE.PlaneGeometry(1.5, 5.6, 36, 1); { const p = curtain.attributes.position; for (let i = 0; i < p.count; i++) p.setZ(i, Math.sin((p.getX(i) + .75) / 1.5 * TAU * 4) * .1); curtain.computeVertexNormals(); }
  for (const x of [-4.5, 4.5]) mesh(curtain, mat('#33475a', { side: THREE.DoubleSide, roughness: 1 }), x, 3.7, .38, back, false);
  const rod = mesh(cyl(.05, .05, 11), brass, 0, 6.6, .38, back, false); rod.rotation.z = Math.PI / 2;
  // fireplace (left)
  const fp = new THREE.Group(); fp.position.set(-W + .1, 0, -4.2); fp.rotation.y = Math.PI / 2; scene.add(fp);
  const brick = mat('#4a4340', { roughness: .95 });
  mesh(box(.7, 2.6, 1), brick, -1.35, 1.3, .5, fp); mesh(box(.7, 2.6, 1), brick, 1.35, 1.3, .5, fp); mesh(box(3.4, .7, 1), brick, 0, 2.5, .5, fp); mesh(box(3.9, .18, 1.25), darkWood, 0, 2.94, .55, fp); mesh(box(2.3, H - 3, .7), brick, 0, 3 + (H - 3) / 2, .35, fp); mesh(box(2, 2.2, .1), mat('#170a10'), 0, 1.1, .1, fp, false);
  for (const [x, r] of [[-.25, .25], [.25, -.3], [0, 0]]) { const l = mesh(cyl(.12, .12, 1.4, 10), darkWood, x * .6, .22 + (r === 0 ? .18 : 0), .55, fp); l.rotation.set(0, r, Math.PI / 2); }
  const flames = []; for (let i = 0; i < 7; i++) { const f = mesh(new THREE.ConeGeometry(.2, .9, 8), new THREE.MeshBasicMaterial({ color: ['#ffb02e', '#ff7a1a', '#ffd968'][i % 3], transparent: true, opacity: .9 }), -.55 + i * .18, .6, .5 + (i % 2) * .14, fp, false); f.receiveShadow = false; flames.push(f); }
  for (const [x, c, h] of [[-1.4, '#2f7f86', .5], [-.9, '#e8a13c', .32], [1.35, '#ec6fb0', .6]]) mesh(cyl(.12, .16, h, 16), mat(c), x, 3.03 + h / 2, .6, fp);
  // bar with bottles (right)
  const bar = new THREE.Group(); bar.position.set(W - .1, 0, -4.2); bar.rotation.y = -Math.PI / 2; scene.add(bar);
  mesh(box(4.6, 1.9, .9), darkWood, 0, .95, 1.6, bar); mesh(box(4.9, .12, 1.15), mat('#6b5b4c', { roughness: .4 }), 0, 1.95, 1.6, bar); for (let i = 0; i < 5; i++) mesh(box(.75, 1.4, .05), wood, -1.8 + i * .9, .95, 2.07, bar, false);
  mesh(box(4.4, 2.9, .1), mat('#2b3947', { emissive: '#6f93b8', emissiveIntensity: .12 }), 0, 3.9, .06, bar, false);
  const bottleColors = ['#3f6a58', '#8a6a3a', '#7a4438', '#456a75', '#5a4c74', '#8d8672'];
  for (let s = 0; s < 3; s++) { mesh(box(4.4, .1, .5), wood, 0, 2.6 + s * 1, .3, bar, false); for (let i = 0; i < 10; i++) { const h = .4 + rand() * .3, m = mat(bottleColors[(i * 5 + s) % 6], { roughness: .15, metalness: .1 }), x = -1.95 + i * .43; mesh(cyl(.11, .11, h, 10), m, x, 2.65 + s + h / 2, .3, bar, false); mesh(cyl(.04, .06, .2, 8), m, x, 2.72 + s + h, .3, bar, false); } }
  // bookcases, plant, pictures
  for (const x of [-7.9, 7.9]) { const g = new THREE.Group(); g.position.set(x, 0, .25); back.add(g); mesh(box(3, 5.6, .5), darkWood, 0, 2.8, 0, g, false); for (let s = 0; s < 5; s++) { mesh(box(2.8, .08, .56), wood, 0, .5 + s * 1.02, .06, g, false); let bx = -1.3; while (bx < 1.2) { const w = .1 + rand() * .12, h = .5 + rand() * .32; if (rand() > .12) mesh(box(w, h, .3), mat(['#6e463c', '#3b5558', '#7a6444', '#8b8172', '#54384a', '#434f68'][Math.floor(rand() * 6)]), bx + w / 2, .54 + s * 1.02 + h / 2, .18, g, false); bx += w + .015; } } }
  const plant = new THREE.Group(); plant.position.set(-5.5, 0, -6.9); scene.add(plant); mesh(cyl(.45, .32, .8), mat('#6a6258'), 0, .4, 0, plant);
  for (let i = 0; i < 16; i++) { const l = mesh(new THREE.SphereGeometry(.5, 10, 8), mat(i % 2 ? '#2c5540' : '#38684d'), 0, 0, 0, plant); l.scale.set(.3, 1.25, .08); const a = i * 2.4, t = .25 + (i % 4) * .22; l.rotation.set(0, a, t, 'YXZ'); l.position.set(-Math.cos(a) * Math.sin(t) * .8, 1.1 + Math.cos(t) * .55 + (i % 3) * .12, Math.sin(a) * Math.sin(t) * .8); }
  const pictures = [paint(256, 256, (g) => { g.fillStyle = '#f0c9a0'; g.fillRect(0, 0, 256, 256); g.fillStyle = '#d9583f'; g.beginPath(); g.arc(128, 100, 58, 0, TAU); g.fill(); g.fillStyle = '#2f7f86'; g.beginPath(); g.moveTo(0, 256); g.lineTo(0, 170); g.lineTo(90, 120); g.lineTo(170, 190); g.lineTo(256, 140); g.lineTo(256, 256); g.fill(); }),
    paint(256, 256, (g) => { g.fillStyle = '#2f7f86'; g.fillRect(0, 0, 256, 256); g.save(); g.translate(48, 44); g.scale(1.65, 1.65); g.fillStyle = '#ffe3b8'; g.fill(new Path2D(SUIT_PATH[0])); g.restore(); })];
  [[-W + .06, 4.6, 1, Math.PI / 2, 0], [W - .06, 4.6, 1, -Math.PI / 2, 1]].forEach(([x, y, z, r, i]) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = r; scene.add(g); mesh(box(2.3, 2.3, .1), brass, 0, 0, 0, g, false); mesh(new THREE.PlaneGeometry(2, 2), mat('#8a8a8a', { map: pictures[i] }), 0, 0, .06, g, false); });
  // ceiling lamp
  const shade = new THREE.Group(); shade.position.y = 6.75; scene.add(shade);
  const shadeMesh = mesh(new THREE.CylinderGeometry(.5, 1.5, .8, 40, 1, true), mat('#d9583f', { side: THREE.DoubleSide, emissive: '#ff7a3a', emissiveIntensity: .35 }), 0, 0, 0, shade, false); shadeMesh.receiveShadow = false;
  mesh(new THREE.SphereGeometry(.28, 16, 12), new THREE.MeshBasicMaterial({ color: '#fff3d0' }), 0, -.12, 0, shade, false); mesh(cyl(.03, .03, 1), brass, 0, .8, 0, shade, false);

  // ---------- table
  const firstTablePart = scene.children.length;
  const ring = (a, b, hole) => { const s = new THREE.Shape(); s.absellipse(0, 0, a, b, 0, TAU); if (hole) { const h = new THREE.Path(); h.absellipse(0, 0, hole[0], hole[1], 0, TAU, true); s.holes.push(h); } return s; };
  const flat = (shape, depth, bevel, m, y) => { const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: !!bevel, bevelThickness: bevel, bevelSize: bevel, bevelSegments: 5, curveSegments: 64 }); g.rotateX(-Math.PI / 2); return mesh(g, m, 0, y, 0); };
  { // padded rail: a tube swept around the ellipse
    const N = 160, K = 16, p = [], ix = []; for (let i = 0; i <= N; i++) { const a = i / N * TAU, nx = Math.cos(a) * RZ, nz = Math.sin(a) * RX, l = Math.hypot(nx, nz); for (let k = 0; k <= K; k++) { const b = k / K * TAU, o = .25 + Math.cos(b) * .27; p.push(Math.cos(a) * RX + nx / l * o, Math.sin(b) * .14, Math.sin(a) * RZ + nz / l * o); if (i < N && k < K) { const q = i * (K + 1) + k; ix.push(q, q + 1, q + K + 1, q + 1, q + K + 2, q + K + 1); } } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals(); mesh(g, mat('#c58a55', { roughness: .4, side: THREE.DoubleSide }), 0, TOP + .02, 0);
    for (const k of [0, .53]) { const q = [], a = RX + k, b = RZ + k; for (let i = 0; i < 128; i++) q.push(V3(Math.cos(i / 128 * TAU) * a, TOP + (k ? -.02 : .06), Math.sin(i / 128 * TAU) * b)); mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(q, true), 200, .026, 8, true), brass, 0, 0, 0); } }
  flat(ring(RX + .1, RZ + .1), .2, 0, darkWood, TOP - .24);
  mesh(cyl(.7, 1.3, TOP - .2, 32), darkWood, 0, (TOP - .2) / 2, 0).scale.set(1.7, 1, 1); mesh(cyl(1.7, 1.8, .14, 40), wood, 0, .08, 0).scale.set(1.5, 1, 1);
  const feltMat = mat('#fff', { roughness: .98 }); let feltTex;
  function setFelt(color) { feltTex?.dispose(); feltTex = paint(1880, 1100, (g, w, h) => { const gr = g.createRadialGradient(w / 2, h / 2, 100, w / 2, h / 2, w * .55); const c = new THREE.Color(color), d = c.clone().multiplyScalar(.74); gr.addColorStop(0, '#' + c.clone().lerp(new THREE.Color('#fff'), .06).getHexString()); gr.addColorStop(1, '#' + d.getHexString()); g.fillStyle = gr; g.fillRect(0, 0, w, h);
      g.fillStyle = 'rgba(255,255,255,.035)'; for (let i = 0; i < 9000; i++) g.fillRect(Math.random() * w, Math.random() * h, 2, 2);
       });
    feltMat.map = feltTex; feltMat.needsUpdate = true; }
  { const g = new THREE.ShapeGeometry(ring(RX + .06, RZ + .06), 96), p = g.attributes.position, uv = g.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, p.getX(i) / (RX * 2) + .5, p.getY(i) / (RZ * 2) + .5); g.rotateX(-Math.PI / 2); mesh(g, feltMat, 0, TOP, 0, scene, false); }

  const tableGroup = new THREE.Group(); tableGroup.add(...scene.children.slice(firstTablePart)); scene.add(tableGroup);

  // ---------- cards
  const CW = .74, CH = 1.04, cardGeo = (() => { const r = .07, s = new THREE.Shape(), x = -CW / 2, y = -CH / 2; s.moveTo(x + r, y); s.lineTo(x + CW - r, y); s.quadraticCurveTo(x + CW, y, x + CW, y + r); s.lineTo(x + CW, y + CH - r); s.quadraticCurveTo(x + CW, y + CH, x + CW - r, y + CH); s.lineTo(x + r, y + CH); s.quadraticCurveTo(x, y + CH, x, y + CH - r); s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
    const g = new THREE.ShapeGeometry(s, 6), p = g.attributes.position; for (let i = 0; i < p.count; i++) g.attributes.uv.setXY(i, p.getX(i) / CW + .5, p.getY(i) / CH + .5); return g; })();
  const backTex = paint(256, 360, (g, w, h) => { g.fillStyle = '#fff7ea'; g.fillRect(0, 0, w, h); g.fillStyle = '#c23b4e'; g.fillRect(16, 16, w - 32, h - 32); g.strokeStyle = '#ffd9a0'; g.lineWidth = 3; for (let i = -h; i < w; i += 26) { g.save(); g.beginPath(); g.rect(24, 24, w - 48, h - 48); g.clip(); g.beginPath(); g.moveTo(i, 0); g.lineTo(i + h, h); g.moveTo(i + h, 0); g.lineTo(i, h); g.stroke(); g.restore(); } g.strokeRect(24, 24, w - 48, h - 48); });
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
  function flyChips(amount, from, to, done, delay = 0, d = .5) { if (amount <= 0) return done?.(); const g = buildPile(amount); g.position.copy(from); g.visible = false; scene.add(g); tween(d, t => { g.visible = true; const e = ease(t); g.position.lerpVectors(from, to, e); g.position.y += Math.sin(e * Math.PI) * .45; }, () => { freePile(g); done?.(); }, delay); }

  // ---------- players
  // Every player starts as an empty chair; the person sits down once their files are here. Without them (page opened
  // as a file, very old browser) the simple built-in figures from people.js are used.
  const humans = createHumans(THREE); let simple = null;
  const leather = mat('#4d4038', { roughness: .5 }), legMat = mat('#1f1a18', { roughness: .4 }), softBox = (w, h, d, r) => { const s = new THREE.Shape(), x = w / 2 - r, y = h / 2 - r; s.absarc(x, y, r, 0, Math.PI / 2); s.absarc(-x, y, r, Math.PI / 2, Math.PI); s.absarc(-x, -y, r, Math.PI, Math.PI * 1.5); s.absarc(x, -y, r, Math.PI * 1.5, TAU); const g = new THREE.ExtrudeGeometry(s, { depth: d - .08, bevelThickness: .04, bevelSize: .035, bevelSegments: 4, curveSegments: 8 }); g.translate(0, 0, -(d - .08) / 2); return g; };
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
  const stackPos = (t, me) => me ? mix(t, .775, tall ? -.35 : -1.4) : mix(t, .81, .62), betPos = t => { const p = spot(t, tall ? .6 : .56); if (tall && Math.abs(p.z + .12) < .98) p.z = -.12 + (p.z < -.12 ? -.98 : .98); return p; }, // keep bets off the shared cards
    cardPos = (t, i) => mix(t, .83, -.28 + i * .2).setY(TOP + .02 + i * .012);
  function setPot(a) { if ((potPile?.userData.amount || 0) === a) return; freePile(potPile); potPile = buildPile(a); potPile.position.copy(POT); scene.add(potPile); }

  function sync(v, demo) {
    const old = cur; cur = v; unit = [25, 5, 1].find(u => (v.sb || v.cfg?.sb || 5) % u === 0) || 1; relayout(v);
    const sameHand = old && old.hand === v.hand && old.room === v.room, reseat = reshape || !old || old.you !== v.you || old.players.map(p => p.seat).join() !== v.players.map(p => p.seat).join();
    for (const [k, s] of seats) if (!v.players.some(p => p.seat === k)) { removePerson(s.person); scene.remove(s.pad); freePile(s.stack); freePile(s.betP); s.cards.forEach(trash); seats.delete(k); }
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
      // chips
      const bw = was ? was.bet : 0;
      if (p.bet > bw && !demo) { const amt = p.bet - bw; setPile(s, 'stack', p.chips); flyChips(amt, stackPos(t, me), betPos(t), () => { const n = cur.players.find(q => q.seat === p.seat); if (n) setPile(s, 'betP', n.bet); }, 0, .38); }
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
    for (let i = board.length; i < v.board.length; i++) { const c = makeCard(), d = (demo || !sameHand ? 0 : (streetMoved ? .35 : 0) + (i - (v.board.length - fresh)) * .16); setFace(c, v.board[i]); c.position.copy(SHOE); c.quaternion.copy(DOWN()); c.visible = d === 0; tween(.01, () => { c.visible = true; }, null, d); moveCard(c, boardPos(i), UP(), demo ? .01 : .5, d, .55, 1.04 * size()); board.push(c); }
    const win = v.results?.find(r => r.cards)?.cards; board.forEach((c, i) => { setFace(c, v.board[i]); const hot = !win || win.includes(v.board[i]); c.userData.f.material.color.set(hot ? '#fff' : '#8d8598'); if (win && !old?.results) moveCard(c, boardPos(i, hot ? .2 : 0), UP(), .4, .3, 0, 1.04 * size()); });
    if (!win) for (const s of seats.values()) s.cards.forEach(c => c.userData.f.material.color.set('#fff')); else for (const p of v.players) seats.get(p.seat).cards.forEach((c, i) => c.userData.f.material.color.set(!p.cards || win.includes(p.cards[i]) || v.results.some(r => r.seat === p.seat && r.cards?.includes(p.cards[i])) ? '#fff' : '#8d8598'));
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
  let turnLeft = 1, focus = 1; let viewMode = 'seat', orbit = false, w = 1, h = 1; const look = V3(0, 1.2, 0), eye = V3(0, 6, 10);
  function resize() { w = canvas.clientWidth || innerWidth; h = canvas.clientHeight || innerHeight; const q = prefs.quality === 'low' ? 1 : prefs.quality === 'high' ? 2 : 1.5; renderer.setPixelRatio(Math.min(devicePixelRatio || 1, q)); renderer.setSize(w, h, false); camera.aspect = w / h; lamp.castShadow = prefs.quality !== 'low'; fitKey = ''; setTall(w <= h); }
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
    if (orbit) { const t = clock * .05, a = w / h; e = V3(Math.sin(t) * 7.6, 4.7, Math.cos(t) * 3.2 + 6.8); l = V3(a > 1.2 ? -2.4 : 0, 1.6, a > 1.2 ? 0 : .6); }
    else { const p0 = viewMode === 'top' ? 1.3 : tall ? .98 : .56, p = Math.min(1.45, p0 + camAng.pitch); f = fit(p0); const close = cur && !tall && (cur.results?.some(r => r.cards) || cur.players?.some(p => p.shown && p.inHand && p.seat !== cur.you)) ? .965 : 1; focus += (close - focus) * (calm ? 1 : Math.min(1, dt * 1.6)); const d = f.d * camAng.zoom * focus; e = V3(Math.sin(camAng.yaw) * Math.cos(p) * d, TOP + Math.sin(p) * d, Math.cos(camAng.yaw) * Math.cos(p) * d); }
    const k = calm ? 1 : 1 - Math.exp(-dt * 3.2); eye.lerp(e, k); look.lerp(l, k); shift.x += (f.x - shift.x) * k; shift.y += (f.y - shift.y) * k;
    ceil.visible = shade.visible = eye.y < H - .5; camera.setViewOffset(w, h, -shift.x, -shift.y, w, h);
    camera.position.copy(eye); camera.lookAt(look);
  }

  // ---------- gestures: what a player just did, readable at a glance
  let star = -1, starUntil = 0; const E = new THREE.Euler(), bits = [], bump = (a, from, to) => a <= from || a >= to ? 0 : Math.sin((a - from) / (to - from) * Math.PI), hold = (a, up, down) => a < up ? ease(a / up) : a < down ? 1 : 1 - ease((a - down) / (1 - down)), LEN = { check: .9, call: 1, raise: 1.05, allin: 1.5, fold: .95, win: 2.6 };
  function gesture(P, k, a) { // moves the hands; returns how far the body leans in
    const [L, R] = P.arms, h = hold(a, .3, .55), tilt = (A, x, z = 0) => A.turn.setFromEuler(E.set(x, 0, z));
    if (k === 'check') { const n = bump(a, .06, .38) + bump(a, .44, .76); R.offset.set(0, .17 * n, .05); tilt(R, -.45 * n); return .03; }
    if (k === 'call' || k === 'raise') { R.offset.set(.1 * h, .05 * bump(a, 0, .5), .5 * h); tilt(R, -.12 * h); return .13 * h; }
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

  let last = performance.now(); const tmp = V3(0, 0, 0), qa = new THREE.Quaternion();
  function step(now) {
    const dt = Math.max(0, Math.min(5, (now - last) / 1000)); last = Math.max(last, now); clock += dt; const c = clock;
    for (let i = 0; i < anims.length; i++) { const a = anims[i]; if (c < a.s) continue; const t = Math.min(1, (c - a.s) / a.d); if (!a.begun) { a.begun = true; a.fn(0); } a.fn(t); if (t >= 1) { anims.splice(i--, 1); a.done?.(); } }
    if (!calm) { fire.intensity = 8 + Math.sin(c * 11) * 1.4 + Math.sin(c * 23.7); flames.forEach((f, i) => { f.scale.y = .8 + Math.sin(c * (7 + i) + i * 2) * .3; f.position.y = .3 + .45 * f.scale.y; }); }
    for (const [k, s] of seats) { const P = s.person, p = cur.players.find(q => q.seat === k); if (!p) continue; { const { fill, edge, left } = s.pad.userData, on = cur.turn === k, won = c < starUntil && star === k, off = p.folded || (cur.hand > 0 && !p.inHand); left.value = on ? turnLeft : 1; const hurry = on && turnLeft < .25; fill.material.color.set(hurry ? '#ff6a5e' : on || won ? '#ffd257' : '#ffffff'); fill.material.opacity = on || won ? .34 + (calm ? 0 : .1 * Math.sin(c * 4)) : off ? .04 : .13; edge.material.color.set(hurry ? '#ff6a5e' : on || won ? '#ffd257' : s.color); edge.material.opacity = off ? .3 : 1; } if (!P) continue;
      P.g.position.lerp(P.target, 1 - Math.exp(-dt * 5)); P.g.rotation.y = tall ? Math.atan2(-P.g.position.x * 1.5, -P.g.position.z + .0001) : Math.atan2(-P.g.position.x, -P.g.position.z * 1.5 + .0001);
      const away = p.sit || !p.on, out = p.folded || away || (cur.hand > 0 && !p.inHand), act = cur.turn === k, joy = c < P.cheer, down = c < P.sadUntil;
      if (act && !P.was) P.peek = c + .15; P.was = act;                                  // look at the cards first
      // where to look: own cards, the winner, whoever is acting, the shared cards
      let yaw = 0, nod = .16; const peek = P.peek && c > P.peek && c < P.peek + 1.1, who = c < starUntil ? star : cur.turn, T = seats.get(who);
      if (!p.on) nod = .5; else if (peek) nod = .42; else if (T && who !== k) { const at = T.me ? tmp.set(0, 0, tall ? 7 : 5.5) : T.person.g.position; yaw = Math.atan2(at.x - P.g.position.x, at.z - P.g.position.z) - P.g.rotation.y; yaw = Math.atan2(Math.sin(yaw), Math.cos(yaw)); nod = T.me ? -.02 : .04; } else if (act) { yaw = calm ? 0 : Math.sin(c * .55 + P.phase) * .2; nod = .2; }
      yaw = Math.max(-1.05, Math.min(1.05, yaw)); if (down) nod = .34;
      if (P.old) { oldPerson(P.old, c, dt, { act, out, joy, yaw, p }); continue; } if (!P.ready) continue;
      const k1 = Math.min(1, dt * 3.4), breath = calm ? 0 : Math.sin(c * 1.5 + P.phase); P.yaw += (yaw - P.yaw) * k1; P.nod += (nod - P.nod) * k1; P.lean += ((act ? .1 : out ? -.13 : 0) - P.lean) * Math.min(1, dt * 3);
      const shake = down && !calm ? Math.sin((P.sadUntil - c) * 7) * .13 * Math.min(1, P.sadUntil - c) : 0;
      let push = 0; for (const A of P.arms) { A.offset.set(0, 0, 0); A.turn.identity(); }
      if (P.do) { const a = (c - P.do.at) / P.do.d; if (a >= 1) P.do = null; else push = gesture(P, P.do.k, Math.max(0, a)); }
      P.spine.rotation.set(P.lean + push + breath * .008, P.yaw * .12, 0); P.neck.rotation.set(P.nod * .4 - P.lean * .5, P.yaw * .34 + shake * .4, 0); P.headBone.rotation.set(P.nod * .6 - P.lean * .4 - push * .5 + breath * .006, P.yaw * .5 + shake, 0);
      const ey = Math.max(-.4, Math.min(.4, (yaw - P.yaw) * .8 + yaw * .06)) + (calm ? 0 : Math.sin(c * .9 + P.phase * 3) * .03); for (const e of P.eyeBones) e.rotation.set(Math.max(-.1, (nod - P.nod) * .5), ey, 0);
      for (const A of P.arms) humans.reach(P, A);
      const m = P.mesh.morphTargetInfluences, bl = (c * 1.02 + P.phase * 3) % 4.1; m[0] = !p.on ? 1 : bl < .16 ? 1 - Math.abs(bl / .08 - 1) : out ? .16 : 0; P.smile += ((joy ? 1 : down || out ? 0 : .22) - P.smile) * k1; P.sad += ((down ? .9 : 0) - P.sad) * k1; m[1] = P.smile; m[2] = P.sad; if (m.length > 3) { P.mouth = (P.mouth || 0) + ((P.talk || 0) - (P.mouth || 0)) * Math.min(1, dt * 18); m[3] = Math.min(1, P.mouth * (1.1 + .5 * Math.sin(c * 21 + P.phase))); }
    }
    for (let i = 0; i < bits.length; i++) { const b = bits[i], a = c - b.at; if (a > 1.7) { scene.remove(b.m); b.m.geometry.dispose(); bits.splice(i--, 1); continue; } b.list.forEach((q, n) => { E.set(a * q.r, a * q.r * 1.3, q.r); M.makeRotationFromEuler(E); M.setPosition(q.p.x + q.v.x * a, Math.max(TOP + .02, q.p.y + q.v.y * a - 3.6 * a * a), q.p.z + q.v.z * a); b.m.setMatrixAt(n, M); }); b.m.instanceMatrix.needsUpdate = true; b.m.material.opacity = Math.min(1, (1.7 - a) * 2); }
    aim(dt);
  }
  const render = () => renderer.render(scene, camera);
  const project = (x, y, z) => { tmp.set(x, y, z).project(camera); return [(tmp.x + 1) / 2 * w, (1 - tmp.y) / 2 * h]; };
  setFelt(prefs.felt); resize(); aim(99);
  return { boardBox() { const k = size(), q = [[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z]) => project(x * 2.05 * k, TOP + (z < 0 ? .45 : .08) * k, -.12 + z * .5 * k)); return [Math.min(...q.map(a => a[0])), Math.min(...q.map(a => a[1])), Math.max(...q.map(a => a[0])), Math.max(...q.map(a => a[1]))]; }, act: show, talk(seat, level) { const P = seats.get(seat)?.person; if (P) P.talk = level; }, side(seat) { const P = seats.get(seat)?.person; return P ? Math.max(-1, Math.min(1, P.g.position.x / 6)) * .7 : 0; }, set turnLeft(x) { turnLeft = x; }, setSafe(o) { Object.assign(safe, o); }, get busy() { return anims.length > 0 || bits.length > 0 || [...seats.values()].some(s => s.person?.do); }, sync, resize, step, render, setFelt, camAng, stats: () => renderer.info.render,
    headPos: seat => { const P = seats.get(seat)?.person; return P && project(P.g.position.x, P.headY, P.g.position.z); }, betPos: seat => layout[seat] === undefined ? null : (({ x, z }) => z < 0 ? project(x, TOP + .62, z) : project(x, TOP, z + .34))(betPos(layout[seat])), potPos: () => project(0, TOP, -.12 + .6 * size()),
    recolor() { board.forEach((c, i) => setFace(c, cur.board[i])); for (const p of cur?.players || []) if (p.cards) seats.get(p.seat)?.cards.forEach((c, i) => setFace(c, p.cards[i])); },
    set view(m) { viewMode = m; }, get view() { return viewMode; }, set orbit(b) { orbit = b; } };
}
