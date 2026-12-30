// 부속 섬(체이닝의 체인): 구름에서 솟는 작은 섬, 집 한 채, 널빤지가 하나씩 놓이는 다리, 문패, 종이비행기
import * as THREE from 'three';
import {U, H, env, canvasTex, isles, spots, ridge, fbm, rnd} from './world-map.js';
import {sprout, trunkGeo, crownGeo, TINT} from './world-flora.js';
import {houseAt, mats, box, cyl, ball} from './world-build.js';
import {addRoof} from './world-roof.js';

const {smoothstep, clamp, lerp} = THREE.MathUtils, PI = Math.PI, V = (x, y, z) => new THREE.Vector3(x, y, z);
const back = t => { const c = 1.70158; return 1 + (c + 1) * (t - 1) ** 3 + c * (t - 1) ** 2; }; // 살짝 넘쳤다가 제자리로
const DROP = 74;

// 문패: 빈집이면 "빈집", 이웃이 들어오면 번호. 이름표 재질은 저마다 다름
export function doorSign(scene, x, y, z, ry, tint) {
  const g = new THREE.Group(), c = document.createElement('canvas'); c.width = 256; c.height = 160; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; g.position.set(x, y, z); g.rotation.y = ry; scene.add(g);
  const face = env(new THREE.MeshStandardMaterial({map: t, roughness: 0.8, emissiveMap: t, emissive: '#ffffff', emissiveIntensity: 0.12}), 'sign'), post = new THREE.Mesh(cyl(0.07, 0.09, 1.7, 10), mats.dark), board = new THREE.Mesh(box(1.3, 0.82, 0.1, 0.05), mats.wood);
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(1.2, 0.74), face); plate.position.set(0, 1.62, 0.056); board.position.y = 1.62; post.position.set(0, 0.8, -0.1); const lamp = new THREE.Mesh(ball(0.13), mats.lamp); lamp.position.set(0, 2.16, 0); g.add(post, board, plate, lamp); for (const m of g.children) m.castShadow = m.receiveShadow = true;
  const draw = () => { const q = c.getContext('2d'), k = g.userData.k; q.fillStyle = k == null ? '#8d745c' : '#fff6e6'; q.fillRect(0, 0, 256, 160); q.strokeStyle = k == null ? '#a88d72' : tint; q.lineWidth = 14; q.strokeRect(7, 7, 242, 146); q.fillStyle = k == null ? '#f3e2cb' : '#50343f'; q.textAlign = 'center'; q.textBaseline = 'middle'; q.font = `700 ${k == null ? 62 : 104}px "Gowun Batang", serif`; q.fillText(k ?? '빈집', 128, 86); t.needsUpdate = true; };
  document.fonts?.ready.then(draw); return {g, set(k) { g.userData.k = k; lamp.visible = k != null; draw(); }};
}

export function paperPlane(scene) { // 이웃이 타고 오는 종이비행기
  const g = new THREE.Group(), tri = (...p) => { const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); q.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); q.computeVertexNormals(); return q; };
  const m = env(new THREE.MeshStandardMaterial({color: '#fff3e2', side: THREE.DoubleSide, flatShading: true, roughness: 0.9, emissive: '#ffd9c8', emissiveIntensity: 0.12}), 'b0'), edge = env(new THREE.MeshStandardMaterial({color: '#d9665c', side: THREE.DoubleSide, roughness: 0.9}), 'b0'); m.defines = {...m.defines, SOUL: ''}; edge.defines = {...edge.defines, SOUL: ''};
  for (const s of [-1, 1]) { g.add(new THREE.Mesh(tri(0, 0, 2.1, s * 1.55, 0.26, -1.35, s * 0.2, 0, -1.35), m), new THREE.Mesh(tri(0, 0, 2.1, s * 0.2, 0, -1.35, 0, -0.62, -1.2), m), new THREE.Mesh(tri(s * 1.55, 0.262, -1.35, s * 1.36, 0.24, -1.35, 0, 0.004, 2.1), edge)); }
  for (const q of g.children) q.castShadow = q.receiveShadow = true; scene.add(g); return g;
}

export function buildAnnex(scene, under, solids, q, base = null) { // base: 다리가 시작되는 땅의 높이(앞의 부속 섬에서 이어질 때)
  const {i, a, c, d, r, L} = q, root = new THREE.Group(), yA = base ?? H(q.at.x, q.at.z) + 0.14, y = yA + 1.1; scene.add(root); root.visible = false;
  const coast = b => r * (1 + 0.07 * Math.sin(b * 3 + 1) + 0.05 * Math.sin(b * 5 + 2)), top = (R, t) => (fbm(R[0] / 9 + 3, R[1] / 9, 2) - 0.5) * 0.5 * (1 - t) - smoothstep(t, 0.86, 1) ** 2 * 0.7;
  // 섬 몸통. 재질이 세상 좌표로 색을 정하므로 도형도 세상 좌표로 만들고, 솟을 때는 위아래로만 움직임
  { const P = [], T = [], I = [], S = 96, A = 10, D = 16, row = (f, t) => { for (let j = 0; j < S; j++) { const b = j / S * PI * 2, [R, h] = f(b); P.push(q.x + Math.cos(b) * R, y + h, q.z + Math.sin(b) * R); T.push(t); } };
    for (let k = 0; k <= A; k++) row(b => { const R = coast(b) * k / A; return [R, top([q.x + Math.cos(b) * R, q.z + Math.sin(b) * R], k / A)]; }, 0);
    for (let k = 1; k <= D; k++) row(b => { const t = k / D, n = ridge(Math.cos(b) * 2.6 + 31, Math.sin(b) * 2.6 + t * 1.2 + 9, 3); return [k === D ? 0 : coast(b) * (1 - t ** 1.4 * 0.96) * (1 + smoothstep(t, 0, 0.15) * (n - 0.5) * 0.5 * (1 - t * 0.4)), -0.7 - smoothstep(t, 0, 0.1) * 1.2 - r * 1.25 * t ** 0.9 * (k === D ? 1 : 0.45 + n * 0.9)]; }, 0.04 + k / D * 0.8);
    for (let k = 0; k < A + D; k++) for (let j = 0; j < S; j++) { const m = (j + 1) % S; I.push(k * S + j, k * S + m, k * S + S + j, k * S + m, k * S + S + m, k * S + S + j); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); g.setIndex(I); g.computeVertexNormals(); const m = new THREE.Mesh(g, under); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; root.add(m); }
  // 풀과 꽃
  const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), put = (n, clear) => Array.from({length: n}, () => { for (let t = 0; t < 40; t++) { const b = rnd() * 6.283, R = Math.sqrt(rnd()) * coast(b) * 0.93, u = Math.cos(b - a) * R, v = Math.sin(b - a) * R; if (clear(u, v)) return [q.x + Math.cos(b) * R, top([q.x + Math.cos(b) * R, q.z + Math.sin(b) * R], R / coast(b)), q.z + Math.sin(b) * R, rnd() * 6.3, 0.7 + rnd() * 0.7]; } return [q.x, -5, q.z, 0, 0.01]; });
  const open = (u, v) => !(u < 2 && Math.abs(v) < 1.7) && !(u > -2.5 && Math.abs(v + 7) < 3.6), G0 = U.uGA.value[i], G1 = U.uGB.value[i];
  const blades = (() => { const P = [], C = []; for (let k = 0; k < 7; k++) { const b = k * 2.4, o = 0.24 * Math.sqrt(k / 7), x = Math.cos(b) * o, z = Math.sin(b) * o, w = 0.034, h = 0.20 + (k % 3) * 0.08, lx = Math.cos(b) * 0.10, lz = Math.sin(b) * 0.10; P.push(x - Math.sin(b) * w, 0, z + Math.cos(b) * w, x + Math.sin(b) * w, 0, z - Math.cos(b) * w, x + lx, h, z + lz); for (const s of [0.8, 0.8, 1.7]) C.push(s, s, s); } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, n) => n % 3 === 1 ? 1 : 0), 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); return g; })();
  const tufts = put(3000, open), grass = new THREE.InstancedMesh(blades, env(new THREE.MeshLambertMaterial({side: THREE.DoubleSide, vertexColors: true}), 'annexgrass', s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed.x += sin(uT*1.9+instanceMatrix[3].x*0.5+instanceMatrix[3].z*0.3)*0.10*position.y;'); }), tufts.length), col = new THREE.Color(); grass.receiveShadow = true;
  tufts.forEach((_, n) => grass.setColorAt(n, col.copy(G0).lerp(G1, 0.35 + rnd() * 0.65)));
  const buds = put(90, open), flowers = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.075, 0).translate(0, 0.27, 0), env(new THREE.MeshLambertMaterial({color: '#ffffff'}), 'b0'), buds.length); buds.forEach((_, n) => flowers.setColorAt(n, col.set(['#ff9dbd', '#fff4ea', '#ffd36e'][n % 3])));
  const plant = (mesh, list, k) => { list.forEach(([x, h, z, b, s], n) => mesh.setMatrixAt(n, M.compose(V(x, y + h, z), Q.setFromEuler(E.set(0, b, 0)), V(s * k, s * k, s * k)))); mesh.instanceMatrix.needsUpdate = true; }; for (const m of [grass, flowers]) { m.frustumCulled = false; root.add(m); }
  // 집 한 채: 다리를 건너온 사람을 보고 있음. u는 다리에서 멀어지는 방향, v는 옆
  const at = (u, v) => ({x: q.x + c * u - d * v, z: q.z + d * u + c * v}), houses = [-1].map((s, k) => { const p = at(2.5, s * 7), ry = Math.atan2(-c * 0.9 + d * s * 0.55, -d * 0.9 - c * s * 0.55), g = houseAt(i, q.n + 1, new THREE.Matrix4()); g.position.set(p.x, y - 0.1, p.z); g.rotation.y = ry; root.add(g); const o = {x: p.x, z: p.z, r: -9, y, h: 7, roof: addRoof('house', i, q.n + 1, p.x, y - 0.1, p.z, ry, () => annex.up >= 1)}; solids.push(o); return {g, o, x: p.x, z: p.z, ry, u: [Math.sin(ry), Math.cos(ry)]}; });
  const tree = sprout(trunkGeo(5.4, 0.42, 1.3), '#6a4a45', crownGeo([[0, 7.2, 0, 2.3, 0.8], [2.0, 6.2, 0.6, 1.8, 0.75], [-1.9, 6.4, 0.7, 1.8, 0.75], [0.3, 6.1, -2.0, 1.8, 0.75], [0.2, 6.0, 2.1, 1.7, 0.75]], 60, 1.9), 'blossom', '#ffb4cc', {glow: 0.24}), TP = at(9.8, 0), wood = new THREE.Group(); wood.position.set(TP.x, y - 0.1, TP.z); wood.add(...tree.meshes); root.add(wood); const treeO = {x: TP.x, z: TP.z, r: -9, y, h: 7}; solids.push(treeO);
  // 다리
  const bridge = new THREE.Group(), N = Math.round(L / 0.56), yB = y - 0.02, sag = t => lerp(yA, yB, t) - Math.sin(t * PI) * 1.15, on = t => V(q.at.x + c * L * t, sag(t), q.at.z + d * L * t); scene.add(bridge); bridge.visible = false;
  const planks = new THREE.InstancedMesh(box(2.5, 0.11, 0.46, 0.03), mats.wood, N); planks.castShadow = planks.receiveShadow = true; planks.frustumCulled = false; bridge.add(planks); const ry = Math.atan2(c, d);
  const ropes = [-1, 1].flatMap(s => [1.02, 0.52].map(h => { const g = new THREE.TubeGeometry(new THREE.CatmullRomCurve3(Array.from({length: 15}, (_, k) => { const p = on(k / 14); return V(p.x - d * s * 1.24, p.y + h, p.z + c * s * 1.24); })), 70, 0.045, 6), m = new THREE.Mesh(g, mats.rope); m.castShadow = true; m.frustumCulled = false; bridge.add(m); return g; }));
  const posts = []; for (let k = 0; k <= 6; k++) for (const s of [-1, 1]) { const t = k / 6, p = on(t), end = k % 6 === 0, g = new THREE.Group(); g.position.set(p.x - d * s * 1.24, p.y, p.z + c * s * 1.24); const m = new THREE.Mesh(cyl(end ? 0.13 : 0.05, end ? 0.16 : 0.05, end ? 1.9 : 1.1, 10), mats.dark); m.position.y = end ? 0.75 : 0.52; const b = new THREE.Mesh(ball(end ? 0.24 : 0.13), mats.lamp); b.position.y = end ? 1.86 : 1.18; g.add(m, b); m.castShadow = true; g.userData.t = t; bridge.add(g); posts.push(g); }
  const annex = {
    q, y, houses, up: 0, x: q.x, z: q.z, mid: V((q.at.x + q.x) / 2, y, (q.at.z + q.z) / 2),
    // t 0→1: 섬이 솟음 → 풀과 집 → 벚나무 → 다리
    set(t) {
      annex.up = t; root.visible = t > 0.03; bridge.visible = t > 0.56; const rise = clamp((t - 0.03) / 0.40, 0, 1); root.position.y = -DROP * (1 - rise) ** 3;
      plant(grass, tufts, smoothstep(t, 0.36, 0.56)); plant(flowers, buds, smoothstep(t, 0.46, 0.66)); houses.forEach((h, k) => { const e = clamp((t - 0.42 - k * 0.06) / 0.16, 0, 1); h.g.visible = e > 0; h.g.scale.set(Math.max(0.01, back(e)), Math.max(0.01, back(e)), Math.max(0.01, back(e))); h.o.r = t >= 1 ? 3 : -9; }); treeO.r = t >= 1 ? 0.6 : -9; tree.u.value = smoothstep(t, 0.44, 0.84);
      for (let k = 0; k < N; k++) { const e = clamp((t - 0.58 - 0.30 * k / N) / 0.07, 0, 1), p = on((k + 0.5) / N); M.compose(V(p.x, p.y - 0.06 + (1 - e) * 3, p.z), Q.setFromEuler(E.set((1 - e) * 1.4, ry, 0, 'YXZ')), V(1, 1, 1).multiplyScalar(Math.max(0.001, back(e)))); planks.setMatrixAt(k, M); } planks.instanceMatrix.needsUpdate = true;
      const f = clamp((t - 0.60) / 0.32, 0, 1); for (const g of ropes) g.setDrawRange(0, Math.floor(f * 70) * 6 * 6); for (const g of posts) g.scale.setScalar(Math.max(0.001, back(clamp((f - g.userData.t * 0.9) / 0.1, 0, 1))));
    },
    floor(x, z, py) { // 발 디딜 높이
      if (annex.up < 1) return -Infinity; let f = -Infinity; const R = Math.hypot(x - q.x, z - q.z), C = coast(Math.atan2(z - q.z, x - q.x)); if (R < C && py > y - 2) f = y + top([x, z], R / C);
      const u = (x - q.at.x) * c + (z - q.at.z) * d, v = (z - q.at.z) * c - (x - q.at.x) * d; if (u >= -0.4 && u <= L + 0.6 && Math.abs(v) < 1.35) { const b = sag(clamp(u / L, 0, 1)); if (py > b - 1.6) f = Math.max(f, b); } return f;
    },
    at, on,
  };
  annex.set(0); return annex;
}
