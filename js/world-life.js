// 살아나는 섬: 씨앗을 심은 마을 둘레의 땅이 살아나고, 마을에 꽃·깃발·주민이 돌아온다.
// 걸을 때는 아무것도 살아나지 않는다. 오직 씨앗을 심었을 때(= 해시 테이블에 키가 들어갔을 때)만 살아난다.
// 해싱 계산은 여기서 하지 않는다. world.js가 심은 마을 번호만 알려 준다.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {lerp, smoothstep, clamp} = THREE.MathUtils;
const VILLAGE = 88, HUB0 = 17; // 마을 하나가 살리는 반지름(m), 처음부터 살아 있는 우체국 언덕

// 마을 주민의 말: [황폐할 때, 살아난 뒤]. 순서는 world.js의 LANDMARK(등대, 풍차, 온실, 시계탑, 시장, 천문대, 정자)
const TALK = [
  ['등대 불이 꺼진 지 오래예요. 배가 한 척도 안 와요.', '등대에 다시 불이 켜졌어요! 이제 배가 길을 찾겠죠?'],
  ['땅이 메말라서 밀이 안 자라요. 풍차도 멈췄어요.', '풍차가 다시 돌아요! 내일은 빵을 구울 거예요.'],
  ['온실에 꽃을 심어도 자꾸 시들어요.', '온실이 꽃으로 가득해요. 한 송이 가져갈래요?'],
  ['시계탑에 모이던 친구들이 다 떠났어요.', '친구들이 돌아왔어요! 시계탑 아래에서 만나기로 했어요.'],
  ['시장에 팔 과일이 하나도 없어요.', '과일이 잔뜩 열렸어요. 오늘은 시장 여는 날이에요!'],
  ['먼지가 너무 많아서 별이 안 보여요.', '하늘이 맑아졌어요. 오늘 밤엔 별이 보일 거예요!'],
  ['쉬어 갈 그늘이 하나도 없어요.', '시원한 그늘이 생겼어요. 잠깐 쉬었다 가요!'],
];
const EXTRA = ['꽃향기가 나요!', '산책하기 좋은 날이에요.', '나무가 정말 크게 자랐네요!', '우리 마을에 또 놀러 와요.'];
const FUR = ['#f3e6d2', '#c98f5f', '#a9a4a0', '#f2c879', '#8f6a4f', '#ffffff', '#e8a98a'];

const paint = (g, color) => { // 부품을 색을 품은 한 덩어리로 합치기 위한 준비
  if (g.index) g = g.toNonIndexed(); g.deleteAttribute('uv');
  const c = new THREE.Color(color), a = new Float32Array(g.attributes.position.count * 3); for (let i = 0; i < a.length; i += 3) c.toArray(a, i);
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
};
const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3();
const put = (list, g, color, p, s = [1, 1, 1], r = [0, 0, 0]) => { g = paint(g, color); g.applyMatrix4(M.compose(P.set(...p), Q.setFromEuler(E.set(...r)), S.set(...s))); list.push(g); };
const ball = (n = 14) => new THREE.SphereGeometry(1, n, Math.round(n * 0.7));

// 주민: 두 발로 선 둥근 동물. kind 0 토끼, 1 고양이, 2 곰, 3 오리
function critter(kind, fur, cloth) {
  const l = [], pale = new THREE.Color(fur).lerp(new THREE.Color('#fffaf0'), 0.6), dark = '#3a2d26';
  put(l, ball(18), fur, [0, 0.52, 0], [0.33, 0.4, 0.3]); put(l, ball(), pale, [0, 0.47, 0.11], [0.23, 0.3, 0.21]);
  put(l, ball(20), fur, [0, 1.12, 0], [0.4, 0.36, 0.36]);
  put(l, new THREE.TorusGeometry(0.27, 0.075, 8, 20), cloth, [0, 0.83, 0.01], [1, 1, 1], [Math.PI / 2, 0, 0]); put(l, ball(8), cloth, [0.14, 0.7, 0.27], [0.07, 0.15, 0.04], [0, 0, 0.2]);
  for (const s of [-1, 1]) {
    put(l, ball(8), dark, [s * 0.15, 1.15, 0.325], [0.042, 0.056, 0.03]); put(l, ball(6), '#ffffff', [s * 0.14, 1.172, 0.35], [0.014, 0.014, 0.01]); put(l, ball(8), '#f2a08e', [s * 0.24, 1.04, 0.285], [0.055, 0.035, 0.03]);
    put(l, ball(10), fur, [s * 0.34, 0.58, 0.07], [0.085, 0.19, 0.09], [0, 0, s * 0.35]); put(l, ball(10), kind === 3 ? '#f0a03c' : fur, [s * 0.15, 0.1, 0.07], [0.12, 0.09, 0.17]);
    if (kind === 0) { put(l, ball(10), fur, [s * 0.15, 1.63, -0.02], [0.085, 0.3, 0.06], [0, 0, -s * 0.16]); put(l, ball(8), '#efb3a6', [s * 0.15, 1.62, 0.03], [0.045, 0.22, 0.03], [0, 0, -s * 0.16]); }
    if (kind === 1) { put(l, new THREE.ConeGeometry(0.13, 0.24, 4), fur, [s * 0.23, 1.47, 0], [1, 1, 0.7], [0, Math.PI / 4, -s * 0.25]); }
    if (kind === 2) { put(l, ball(10), fur, [s * 0.28, 1.41, 0], [0.13, 0.13, 0.08]); put(l, ball(8), pale, [s * 0.28, 1.41, 0.05], [0.075, 0.075, 0.045]); }
  }
  if (kind === 3) { put(l, ball(10), '#f0a03c', [0, 1.05, 0.4], [0.15, 0.05, 0.13]); put(l, ball(8), fur, [0, 0.5, -0.32], [0.12, 0.09, 0.14], [0.5, 0, 0]); } else { put(l, ball(10), pale, [0, 1.04, 0.31], [0.14, 0.1, 0.09]); put(l, ball(6), dark, [0, 1.08, 0.4], [0.04, 0.03, 0.02]); put(l, ball(8), kind === 0 ? '#ffffff' : fur, [0, 0.36, -0.31], kind === 1 ? [0.06, 0.06, 0.28] : [0.11, 0.11, 0.1], kind === 1 ? [0.7, 0, 0] : [0, 0, 0]); }
  return mergeGeometries(l);
}
// 따라다니는 꼬마 새: 마을 색
function chick(color) {
  const l = []; put(l, ball(14), color, [0, 0.27, 0], [0.24, 0.25, 0.25]); put(l, ball(10), '#fff6e2', [0, 0.22, 0.09], [0.17, 0.17, 0.18]); put(l, new THREE.ConeGeometry(0.05, 0.13, 6), '#f0932f', [0, 0.3, 0.28], [1.3, 1, 0.7], [Math.PI / 2, 0, 0]); put(l, ball(6), color, [0, 0.54, -0.02], [0.035, 0.08, 0.035], [-0.4, 0, 0]);
  for (const s of [-1, 1]) { put(l, ball(6), '#2a211c', [s * 0.1, 0.35, 0.2], [0.028, 0.036, 0.02]); put(l, ball(8), color, [s * 0.23, 0.26, -0.02], [0.05, 0.12, 0.15], [0.3, 0, s * 0.2]); put(l, ball(6), '#f0932f', [s * 0.08, 0.02, 0.05], [0.05, 0.02, 0.08]); }
  return mergeGeometries(l);
}
// 마을 꾸밈: 광장을 두르는 꽃밭과 가로등 사이 깃발 줄
function decor(tint, rnd, a, ground) {
  const l = [], petals = [tint, '#fff4dc', '#ff9fb2', '#ffd45e'], at = (b, r) => [Math.cos(b) * r, Math.sin(b) * r];
  for (let k = 0; k < 120; k++) {
    const b = rnd() * 6.283, r = 9.3 + rnd() * 1.9; if (Math.abs(Math.atan2(Math.sin(b - a - Math.PI), Math.cos(b - a - Math.PI))) < 0.3) continue; // 우체국 쪽 입구는 비움
    const [x, z] = at(b, r), y = ground(x, z), h = 0.35 + rnd() * 0.3, c = petals[Math.floor(rnd() * petals.length)];
    put(l, new THREE.CylinderGeometry(0.018, 0.025, h, 4, 1, true), '#4f8a35', [x, y + h / 2, z]); put(l, new THREE.IcosahedronGeometry(1, 0), '#5f9a3c', [x, y + 0.08, z], [0.2, 0.13, 0.2]);
    for (let q = 0; q < 5; q++) put(l, new THREE.IcosahedronGeometry(1, 0), c, [x + Math.cos(q * 1.257) * 0.1, y + h, z + Math.sin(q * 1.257) * 0.1], [0.085, 0.045, 0.085]); put(l, new THREE.IcosahedronGeometry(1, 0), '#ffc23c', [x, y + h + 0.03, z], [0.06, 0.05, 0.06]);
  }
  const post = k => { const [x, z] = at(a + k * 1.047 + 0.3, 9.6); return new THREE.Vector3(x, ground(x, z) + 2.62, z); };
  for (let k = 0; k < 6; k++) {
    const p = post(k), q = post(k + 1), dir = Math.atan2(-(q.z - p.z), q.x - p.x), sag = t => p.clone().lerp(q, t).add(new THREE.Vector3(0, -1.6 * t * (1 - t), 0));
    put(l, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([0, 0.25, 0.5, 0.75, 1].map(sag)), 10, 0.018, 4), '#7b6650', [0, 0, 0]);
    for (let f = 1; f < 12; f++) { const o = sag(f / 12), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([-0.23, 0, 0, 0, -0.48, 0, 0.23, 0, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(6, 2)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1, 0, 0, 1], 3)); put(l, g, petals[f % 4], [o.x, o.y, o.z], [1, 1, 1], [0, dir, 0]); }
  }
  return mergeGeometries(l);
}

export function buildLife({scene, camera, spots, TINT, H, env, U, calm, rnd, host}) {
  const L = U.uLife.value, B = spots.length, size = Array(B).fill(0); let last = null, wide = 0, people = 0;
  const mat = env(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.85}), 'life'), flat = env(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.9, side: THREE.DoubleSide}), 'lifeflat');
  const mesh = (g, m = mat) => { const o = new THREE.Mesh(g, m); o.castShadow = o.receiveShadow = true; o.visible = false; scene.add(o); return o; };
  const at = (x, z) => L.some(s => Math.hypot(x - s.x, z - s.y) < s.z - 4);
  const plazaY = s => H(s.x, s.y) + 0.13;

  const decors = spots.map((s, i) => { const y0 = H(s.x, s.y), m = mesh(decor(TINT[i], rnd, Math.atan2(s.y, s.x), (x, z) => H(s.x + x, s.y + z) - y0), flat); m.position.set(s.x, y0, s.y); return m; });
  // 주민: 마을마다 셋. 첫째는 황폐할 때부터 서 있고, 둘째·셋째는 마을이 살아나면 나와서 산책함
  const folk = []; spots.forEach((s, i) => { for (let k = 0; k < 3; k++) folk.push({i, k, m: mesh(critter((i + k) % 4, FUR[(i * 2 + k * 3) % FUR.length], TINT[(i + k * 2) % B])), a: Math.atan2(s.y, s.x) + [2.55, 0.6, -1.5][k], r: [6.6, 5.4, 7.3][k], ry: 0, seed: rnd() * 6}); });
  // 따라다니는 꼬마 새
  const chicks = TINT.map(() => null), trail = [], line = [];
  const talk = document.createElement('div'); talk.className = 'talk'; host.append(talk);
  const pop = t => t <= 0 ? 0 : t >= 1 ? 1 : 1 + 2.2 * (t - 1) ** 3 + 1.2 * (t - 1) ** 2; // 살짝 튀어나왔다 자리 잡음

  function reset() { L.forEach(s => { s.z = -99; }); L[B].z = HUB0; size.fill(0); wide = 0; people = 0; last = null; line.length = trail.length = 0; chicks.forEach(c => { if (c) c.visible = false; }); }
  function wake(i) { const c = chicks[i] ??= mesh(chick(TINT[i])), s = spots[i]; c.position.set(s.x, plazaY(s), s.y); c.scale.setScalar(0.001); line.push(c); }
  function grow(i, t, n) { L[i].z = lerp(-12, VILLAGE, t * t * (3 - 2 * t)); L[B].z = Math.max(L[B].z, lerp(HUB0 + (n - 1) * 7, HUB0 + n * 7, t)); size[i] = clamp((t - 0.3) / 0.6, 0, 1); }
  function finale() { wide = 0.0001; }

  function step(dt, T, pos, quiet) {
    if (wide > 0 && wide < 1) { wide = Math.min(1, wide + dt / (calm ? 0.6 : 7)); L[B].z = lerp(HUB0 + 42, 480, wide * wide * (3 - 2 * wide)); for (let i = 0; i < B; i++) if (at(spots[i].x, spots[i].y)) size[i] = Math.min(1, size[i] + dt / 1.5); }
    decors.forEach((m, i) => { const k = pop(size[i]); m.visible = k > 0.01; m.scale.set(lerp(0.75, 1, k), Math.max(0.001, k), lerp(0.75, 1, k)); });
    let near = null, best = 5.5;
    for (const f of folk) {
      const s = spots[f.i], happy = size[f.i], show = f.k ? smoothstep(happy, 0.2 + f.k * 0.25, 0.5 + f.k * 0.25) : 1; f.m.visible = show > 0.01; if (!f.m.visible) continue;
      const far = Math.hypot(pos.x - s.x, pos.z - s.y); if (far > 170 && camera.position.distanceTo(f.m.position) > 170) { f.m.visible = false; continue; }
      const x = s.x + Math.cos(f.a) * f.r, z = s.y + Math.sin(f.a) * f.r, d = Math.hypot(pos.x - x, pos.z - z), meet = d < 5.5, walk = f.k && happy > 0.9 && !meet && !calm; if (walk) f.a += dt * (f.k === 1 ? 0.17 : -0.12);
      const to = meet ? Math.atan2(pos.x - x, pos.z - z) : walk ? (f.k === 1 ? -f.a : Math.PI - f.a) : Math.atan2(s.x - x, s.y - z); f.ry += Math.atan2(Math.sin(to - f.ry), Math.cos(to - f.ry)) * Math.min(1, dt * 6);
      const hop = calm ? 0 : happy > 0.5 ? Math.abs(Math.sin(T * (walk ? 5 : meet ? 6 : 2.4) + f.seed)) * (walk ? 0.09 : meet ? 0.2 : 0.05) : 0;
      f.m.position.set(x, plazaY(s) + hop, z); f.m.rotation.set(happy > 0.5 ? 0 : 0.2, f.ry, calm ? 0 : Math.sin(T * 1.5 + f.seed) * 0.03); f.m.scale.setScalar(Math.max(0.001, show)); // 황폐할 때는 고개를 떨굼
      if (d < best) { best = d; near = f; }
    }
    if (near !== last && !(near && last && best > 4.6)) { last = near; if (near) { talk.textContent = near.k ? EXTRA[(near.i + near.k) % EXTRA.length] : TALK[near.i][size[near.i] > 0.5 ? 1 : 0]; people++; } }
    if (last && !last.k) { const say = TALK[last.i][size[last.i] > 0.5 ? 1 : 0]; if (talk.textContent !== say) talk.textContent = say; }
    let on = !!near && !quiet; if (on) { P.copy(near.m.position); P.y += 2.05; P.project(camera); on = P.z < 1 && Math.abs(P.x) < 1; talk.style.transform = `translate(${clamp((P.x * 0.5 + 0.5) * innerWidth, 135, innerWidth - 135).toFixed(1)}px,${Math.max(130, (0.5 - P.y * 0.5) * innerHeight).toFixed(1)}px) translate(-50%,-100%)`; } talk.style.opacity = on ? 1 : 0;

    // 꼬마 새들: 너구리가 지나온 길을 두 줄로 따라옴
    if (!trail.length || Math.hypot(pos.x - trail[0].x, pos.z - trail[0].z) > 0.3) { trail.unshift({x: pos.x, z: pos.z}); if (trail.length > 40) trail.pop(); }
    line.forEach((c, j) => {
      const n = Math.min(trail.length - 1, 4 + Math.floor(j / 2) * 4), o = trail[n], q = trail[Math.max(0, n - 2)], h = Math.hypot(q.x - o.x, q.z - o.z) || 1, side = j % 2 ? 1 : -1, tx = o.x + (q.z - o.z) / h * side * 1.05, tz = o.z - (q.x - o.x) / h * side * 1.05;
      const dx = tx - c.position.x, dz = tz - c.position.z, d = Math.hypot(dx, dz), k = 1 - Math.exp(-dt * 5); c.visible = true; c.scale.setScalar(lerp(c.scale.x, 1.15, Math.min(1, dt * 2)));
      if (d > 0.12) { const to = Math.atan2(dx, dz); c.rotation.y += Math.atan2(Math.sin(to - c.rotation.y), Math.cos(to - c.rotation.y)) * Math.min(1, dt * 9); }
      const x = c.position.x + dx * k, z = c.position.z + dz * k, base = spots.some(s => Math.hypot(x - s.x, z - s.y) < 8.8) || Math.hypot(x, z) < 5.2 ? 0.13 : 0;
      c.position.set(x, Math.max(H(x, z), -0.5) + base + (calm ? 0 : Math.abs(Math.sin(T * (d > 0.3 ? 11 : 2.5) + j)) * (d > 0.3 ? 0.28 : 0.04)), z);
    });
  }
  reset();
  return {wake, grow, finale, reset, step, at, size, folk, line, talk, met: () => people};
}
