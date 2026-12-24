/* The people at the table: loads people/*.bin (made by tools/make_people.py) and moves them.
   Bodies bend at a few joints; hands are placed with inverse kinematics, so they can rest on the table while the body moves. */
function createHumans(THREE, base = 'people/') {
  const files = {}, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), Q = () => new THREE.Quaternion(), YES = V3(1, 0, 0), UP = V3(0, 1, 0);
  const picture = src => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = new THREE.Texture(i); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; ok(t); }; i.onerror = () => no(Error('missing ' + src)); i.src = src; });
  const load = k => files[k] ||= (async () => {
    const [res, skin, hair] = await Promise.all([fetch(`${base}${k}.bin?PEOPLEV`), picture(`${base}${k}.webp?PEOPLEV`), picture(`${base}${k}-hair.webp?PEOPLEV`)]); if (!res.ok) throw Error('missing person ' + k);
    const buf = await new Response(res.body.pipeThrough(new DecompressionStream('gzip'))).arrayBuffer(), n = new DataView(buf).getUint32(0, true), H = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, 4, n))), N = H.verts; let at = 4 + n;
    const take = (T, len) => { const a = new T(buf, at, len); at += len * T.BYTES_PER_ELEMENT; return a; };
    const index = take(Uint16Array, H.solid + H.soft), p = take(Uint16Array, N * 3), uv = take(Uint16Array, N * 2), moves = Object.entries(H.morphs).map(([name, c]) => [name, take(Uint16Array, c), take(Int16Array, c * 3)]), nor = take(Int8Array, N * 3), si = take(Uint8Array, N * 4), sw = take(Uint8Array, N * 4), tint = take(Uint8Array, N);
    const g = new THREE.BufferGeometry(), pos = new Float32Array(N * 3); for (let i = 0; i < pos.length; i++) pos[i] = H.lo[i % 3] + p[i] / 65535 * H.size[i % 3];
    g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3, true)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); g.setAttribute('skinIndex', new THREE.BufferAttribute(si, 4)); g.setAttribute('skinWeight', new THREE.BufferAttribute(sw, 4, true)); g.setAttribute('tint', new THREE.BufferAttribute(tint, 1, true)); g.setIndex(new THREE.BufferAttribute(index, 1)); g.addGroup(0, H.solid, 0); g.addGroup(H.solid, H.soft, 1);
    g.morphTargetsRelative = true; g.morphAttributes.position = moves.map(([name, ids, d]) => { const a = new Float32Array(N * 3); for (let i = 0; i < ids.length; i++) for (let j = 0; j < 3; j++) a[ids[i] * 3 + j] = d[i * 3 + j] / 1e5; const b = new THREE.BufferAttribute(a, 3); b.name = name; return b; });
    g.boundingSphere = new THREE.Sphere(V3(0, 1.6, .2), 2.4);
    return { H, g, skin, hair };
  })();

  // Fills `person` (made by the scene, already showing a chair) once the files are here.
  async function dress(person, color, look) {
    const { H, g, skin, hair } = await load(look); if (person.gone) return;
    const shirt = new THREE.Color(color).lerp(new THREE.Color('#9a9a9a'), .12), solid = new THREE.MeshStandardMaterial({ map: skin, roughness: .68 }), soft = new THREE.MeshStandardMaterial({ map: hair, roughness: .68, side: THREE.DoubleSide, alphaTest: .38, alphaToCoverage: true });
    solid.onBeforeCompile = s => { s.uniforms.shirt = { value: shirt }; s.vertexShader = 'attribute float tint; varying float vTint;\n' + s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nvTint = tint;'); s.fragmentShader = 'uniform vec3 shirt; varying float vTint;\n' + s.fragmentShader.replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * shirt * 1.25, smoothstep(.4, .6, vTint));').replace('#include <emissivemap_fragment>', 'if (vMapUv.x < .5 || (vMapUv.x < .75 && vMapUv.y < .5)) totalEmissiveRadiance += diffuseColor.rgb * .16;'); }; // skin glows a little, so faces stay clear in the dark room
    const mesh = new THREE.SkinnedMesh(g, [solid, soft]), bones = H.joints.map(() => new THREE.Bone()), J = H.joints.map(j => V3(...j)); bones.forEach((b, i) => { const p = H.parent[i]; b.position.copy(J[i]); if (p >= 0) { b.position.sub(J[p]); bones[p].add(b); } });
    mesh.add(bones[0]); mesh.updateMatrixWorld(true); mesh.bind(new THREE.Skeleton(bones)); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false;
    if (H.glasses) { const m = new THREE.MeshStandardMaterial({ color: '#17120f', roughness: .3 }), G = new THREE.Group(), mid = J[4].clone().add(J[5]).multiplyScalar(.5).sub(J[3]); G.position.copy(mid); const w = Math.abs(J[4].x), add = (geo, x, y, z) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); G.add(o); return o; };
      for (const s of [-1, 1]) { const r = add(new THREE.TorusGeometry(w * .84, .0065, 8, 30), s * w * 1.04, -.006, .108); r.scale.y = .82; r.rotation.y = s * .16; const a = add(new THREE.CylinderGeometry(.005, .005, .34, 6), s * w * 1.94, .012, -.066); a.rotation.set(Math.PI / 2, 0, s * -.06); } add(new THREE.CylinderGeometry(.005, .005, w * .5, 6), 0, .006, .121).rotation.z = Math.PI / 2; bones[3].add(G); }
    const at = n => H.names.indexOf(n), arm = s => { const u = at('upperarm01.' + s), e = at('lowerarm01.' + s), h = at('wrist.' + s); return { s: s === 'L' ? 1 : -1, U: bones[u], E: bones[e], W: bones[h], pu: J[u], pe: J[e], pw: J[h], a: J[e].distanceTo(J[u]), b: J[h].distanceTo(J[e]), du: J[e].clone().sub(J[u]).normalize(), de: J[h].clone().sub(J[e]).normalize(), offset: V3(), turn: Q(), goalTurn: Q() }; };
    Object.assign(person, { mesh, bones, spine: bones[1], neck: bones[2], headBone: bones[3], eyeBones: [bones[4], bones[5]], arms: [arm('L'), arm('R')], pivot: J[1], ready: true, headY: J[3].y + .62 }); person.body.add(mesh);
  }

  const t = V3(), d = V3(), pole = V3(), el = V3(), q1 = Q(), q2 = Q(), inv = Q();
  // Puts the wrist at its resting place + arm.offset, turned by arm.turn, wherever the body is leaning.
  function reach(P, A) {
    inv.copy(P.spine.quaternion).invert(); t.copy(A.pw).add(A.offset).sub(P.pivot).sub(P.sway).applyQuaternion(inv).add(P.pivot).sub(A.pu);
    const L = Math.min(t.length(), (A.a + A.b) * .995); t.normalize(); d.copy(A.pe).sub(A.pu); pole.copy(d).addScaledVector(t, -d.dot(t)).normalize(); const x = (A.a * A.a + L * L - A.b * A.b) / (2 * L);
    el.copy(t).multiplyScalar(x).addScaledVector(pole, Math.sqrt(Math.max(0, A.a * A.a - x * x))); q1.setFromUnitVectors(A.du, d.copy(el).normalize()); q2.setFromUnitVectors(A.de, d.copy(t).multiplyScalar(L).sub(el).normalize());
    A.U.quaternion.copy(q1); A.E.quaternion.copy(q1).invert().multiply(q2); A.W.quaternion.copy(q2).invert().multiply(inv).multiply(A.turn);
  }
  return { load, dress, reach };
}
