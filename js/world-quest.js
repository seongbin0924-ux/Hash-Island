// 섬을 돌아다니며 하는 작은 놀이들(셋째 날: 떨어진 별 찾기, 넷째 날: 꿈의 재료 모으기). 순서는 플레이어 마음대로이고 틀려도 벌점이 없다.
// kind마다 하는 일이 다르다: warm 녹이기, roof 지붕 위, sky 날면서 잡기, dog 보리와 술래잡기, shards 조각 모으기, glow 반딧불이 따라가기,
// petals 꽃잎 타기, fall 별똥별 받기, song 노래하는 징검돌, dig 보리가 파는 자리, hide 낙엽 더미 숨바꼭질
import * as THREE from 'three';
import {U, H, isles, spots, slope, coast, isleAt, rnd} from './world-map.js';
import {roofs, roofAt} from './world-roof.js';
import {mats, ball, cyl} from './world-build.js';
import {halo} from './world-isles.js';
import {star} from './world-theme.js';

const {smoothstep, clamp, lerp} = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), TAU = Math.PI * 2;

// X: {scene, solids, hosts, pos, tone, SCALE, toast, floorAt, level, thud}, list: [{key, isle, kind, tint, hint, busy}], item(key): 찾아낼 물건 {g, at}, found(q): 다 했을 때
export function buildQuests(X, list, item, found) {
  const {scene, solids, pos, tone, SCALE, toast, floorAt} = X, root = new THREE.Group(); scene.add(root);
  const free = (x, z, r = 1.6) => slope(x, z) < 0.6 && X.level(x, z) < H(x, z) + 0.1 && !solids.some(o => o.r > 0 && Math.hypot(o.x - x, o.z - z) < o.r + r);
  const safe = (i, a, k, r = 1.6) => { const s = isles[i]; for (let t = 0; t < 160; t++) { const b = a + (t % 2 ? 1 : -1) * t * 0.012, q = clamp(k + Math.sin(t * 1.7) * t * 0.0022, 0.14, 0.86), d = coast(i, b) * q, x = s.x + Math.cos(b) * d, z = s.z + Math.sin(b) * d; if (free(x, z, r)) return V(x, floorAt(x, z), z); } return V(s.x + Math.cos(a) * 12, floorAt(s.x + Math.cos(a) * 12, s.z + Math.sin(a) * 12), s.z + Math.sin(a) * 12); };
  const orb = (tint, s = 1) => { const g = new THREE.Group(), m = new THREE.Mesh(star(0.42 * s), new THREE.MeshBasicMaterial({color: new THREE.Color(tint).multiplyScalar(1.3)})), h = halo(tint, 3.2 * s); g.add(m, h); g.visible = false; root.add(g); return {g, at: g.position, on: false, show(v) { this.on = v; g.visible = v; }}; };
  const ding = (n, v = 0.07) => { tone(SCALE[n % 10] * (n > 9 ? 2 : 1), 0, v, 1.8); tone(SCALE[(n + 2) % 10] * 2, 0.05, v * 0.35, 1.4); }, near = (p, r) => p.distanceTo(tmp.copy(pos).setY(pos.y + 1)) < r, tmp = V();
  const ringMat = new THREE.MeshBasicMaterial({color: '#ffe2a0', transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide});
  const lead = (c, to, v, dt) => { const dx = to.x - c.x, dz = to.z - c.z, d = Math.hypot(dx, dz); if (d < 0.3) return true; const s = Math.min(d, v * dt); c.x += dx / d * s; c.z += dz / d * s; c.ry += wrap(Math.atan2(dx, dz) - c.ry) * Math.min(1, dt * 9); return false; };
  const dogAt = (c, T, hop) => c.m.root.position.set(c.x, floorAt(c.x, c.z) + (hop ? Math.abs(Math.sin(T * 12)) * 0.32 : 0), c.z);

  const KIND = {
    warm(q, it) { // 봉우리 꼭대기의 얼음에 갇힌 별: 곁에 있어 주면 녹음
      let best = null; const s = isles[q.isle]; for (let x = -70; x <= 70; x += 2) for (let z = -90; z <= 90; z += 2) { const X0 = s.x + x, Z0 = s.z + z; if (isleAt(X0, Z0) === q.isle && (!best || H(X0, Z0) > best.y)) best = V(X0, H(X0, Z0), Z0); }
      const ice = new THREE.Mesh(new THREE.IcosahedronGeometry(1.7, 1), mats.pane), at = best.clone().setY(best.y + 1.3); ice.position.copy(at); root.add(ice); let heat = 0, step = 0;
      return {goal: at, reset() { heat = step = 0; ice.visible = true; ice.scale.setScalar(1); }, off() { ice.visible = false; }, tick(dt, T) { it.at.copy(at); it.g.visible = true; const on = near(at, 5.5); heat = clamp(heat + (on ? dt / 3.4 : -dt * 0.15), 0, 1); ice.scale.setScalar(1.02 - heat * 0.55); ice.rotation.y = T * 0.1; if (on && Math.floor(heat * 6) > step) { step = Math.floor(heat * 6); ding(step + 2, 0.05); } if (on) q.busy = `얼음이 녹고 있어요 ${Math.round(heat * 100)}%`; else q.busy = ''; if (heat >= 1) { ice.visible = false; tone(1568, 0, 0.05, 1.2); return true; } }};
    },
    roof(q, it) { // 지붕 위
      const s = isles[q.isle], r = roofs.filter(o => o.kind === 'house' && !o.on && Math.hypot(o.x - s.x, o.z - s.z) < 40)[q.pick ?? 1], at = V(r.x, roofAt(r.x, r.z, 999) + 1.4, r.z); return {goal: at, tick(dt, T) { it.at.copy(at).setY(at.y + Math.sin(T * 1.5) * 0.15); it.g.visible = true; return near(at, 2.6); }};
    },
    sky(q, it) { // 큰 나무 위를 맴도는 별
      const s = spots[q.isle], y = H(s.x, s.z) + 38, at = V(); return {goal: at, tick(dt, T) { const a = T * 0.19; at.set(s.x + Math.cos(a) * 40, y + Math.sin(T * 0.7) * 5, s.z + Math.sin(a) * 40); it.at.copy(at); it.g.visible = true; return near(at, 5.2); }};
    },
    dog(q, it) { // 보리가 별을 이고 달아남. 세 번 따라가면 내어 줌
      const c = X.hosts[q.isle], way = [0.5, 2.0, 3.6, 5.1].map((a, k) => safe(q.isle, a, 0.30 + (k % 2) * 0.08, 2)); let n = 0, run = false, rest = 0; const at = V();
      return {goal: at, reset() { n = 0; run = false; c.x = way[0].x; c.z = way[0].z; c.lock = true; c.mood = 'glad'; c.away = true; }, off() { c.lock = false; }, tick(dt, T) { rest -= dt; if (run) { if (lead(c, way[n % 4], 15.5, dt)) { run = false; rest = 0.5; } } else if (rest < 0 && Math.hypot(c.x - pos.x, c.z - pos.z) < 5 && Math.abs(c.m.root.position.y - pos.y) < 4) { n++; if (n > 3) { tone(523, 0, 0.06, 0.2, 'triangle'); tone(494, 0.16, 0.06, 0.2, 'triangle'); return true; } run = true; q.busy = ['', '보리가 신나서 달아나요!', '한 번 더! 꼬리가 프로펠러 같아요.', '거의 다 잡았어요!'][n]; tone(523, 0, 0.05, 0.15, 'triangle'); } dogAt(c, T, run); at.copy(c.m.root.position); at.y += 1; it.at.copy(at).setY(at.y + 1.0); it.g.visible = true; }};
    },
    shards(q, it) { // 셋으로 깨진 별
      const list = [0.4, 2.3, 4.4].map((a, k) => { const o = orb(q.tint, 1.2), p = safe(q.isle, a, [0.62, 0.42, 0.70][k]); o.at.copy(p).setY(p.y + 1.2); return o; }), goal = V(); let n = 0;
      return {goal, reset() { n = 0; for (const o of list) o.show(true); }, off() { for (const o of list) o.show(false); }, tick(dt, T) { let d = 1e9; for (const o of list) { if (!o.on) continue; o.g.rotation.y = T * 1.4; if (near(o.at, 2.8)) { o.show(false); ding(3 + n * 2); n++; q.busy = n < 3 ? `별 조각 ${n} / 3` : ''; continue; } const e = o.at.distanceTo(pos); if (e < d) { d = e; goal.copy(o.at); } } if (n >= 3) { it.at.copy(pos).setY(pos.y + 3); return true; } }};
    },
    glow(q, it) { // 반딧불이가 앞장서서 데려다줌
      const way = [0.1, 0.9, 1.6, 2.4, 3.1].map((a, k) => { const p = safe(q.isle, spots[q.isle].home + a * 1.1, 0.24 + k * 0.10); p.y += 1.6; return p; }), bugs = Array.from({length: 14}, () => { const h = halo('#c8ff8a', 0.9); h.visible = false; root.add(h); return h; }), at = V(); let n = 0;
      return {goal: at, reset() { n = 0; at.copy(way[0]); for (const h of bugs) h.visible = true; }, off() { for (const h of bugs) h.visible = false; }, tick(dt, T) { const to = way[n], d = at.distanceTo(to); at.lerp(to, Math.min(1, dt * 12 / Math.max(d, 0.1))); bugs.forEach((h, k) => { const r = 0.7 + (k % 5) * 0.3; h.position.set(at.x + Math.sin(T * (1.1 + k * 0.13) + k * 2.4) * r, at.y + Math.sin(T * 1.7 + k) * 0.7, at.z + Math.cos(T * (0.9 + k * 0.11) + k * 1.9) * r); h.material.opacity = 0.35 + 0.65 * Math.abs(Math.sin(T * 1.5 + k * 1.3)); }); if (n === 4) { it.at.copy(way[4]); it.g.visible = true; } if (d < 1 && near(at, 6)) { if (n === 4) return true; n++; ding(n * 2); q.busy = '반딧불이가 앞장서요. 따라가 봐요.'; } }};
    },
    petals(q, it) { // 큰 나무 둘레를 떠다니는 꽃잎을 차례 없이 모음
      const s = spots[q.isle], y = H(s.x, s.z), list = Array.from({length: 5}, () => orb(q.tint, 1.5)), goal = V(); let n = 0;
      return {goal, reset() { n = 0; for (const o of list) o.show(true); }, off() { for (const o of list) o.show(false); }, tick(dt, T) { let d = 1e9; list.forEach((o, k) => { if (!o.on) return; const a = T * 0.16 + k * 1.257, r = 34 + (k % 3) * 5; o.at.set(s.x + Math.cos(a) * r, y + 13 + k * 3 + Math.sin(T * 0.8 + k) * 1.5, s.z + Math.sin(a) * r); o.g.rotation.set(T, T * 0.7, 0); if (near(o.at, 3.4)) { o.show(false); ding(2 + n * 2); n++; q.busy = `꽃잎 ${n} / 5`; return; } const e = o.at.distanceTo(pos); if (e < d) { d = e; goal.copy(o.at); } }); if (n >= 5) { it.at.copy(pos).setY(pos.y + 3); return true; } }};
    },
    fall(q, it) { // 별똥별이 떨어질 자리에 먼저 가 있기
      const base = safe(q.isle, spots[q.isle].home + 0.8, 0.45, 3), o = orb(q.tint, 1.8), m = new THREE.Mesh(new THREE.RingGeometry(2.3, 2.8, 48).rotateX(-Math.PI / 2), ringMat), goal = base.clone(); m.visible = false; root.add(m); let n = 0, t = 0, go = false;
      const nextSpot = () => { let p = null; for (let k = 0; k < 40 && !p; k++) { const a = rnd() * TAU, x = goal.x + Math.cos(a) * 13, z = goal.z + Math.sin(a) * 13; if (isleAt(x, z) === q.isle && Math.hypot(x - isles[q.isle].x, z - isles[q.isle].z) < isles[q.isle].R * 0.72 && free(x, z, 2)) p = V(x, floorAt(x, z), z); } goal.copy(p ?? base); };
      return {goal, reset() { n = t = 0; go = false; goal.copy(base); m.visible = true; }, off() { o.show(false); m.visible = false; }, tick(dt, T) { m.position.copy(goal); m.position.y += 0.25; m.scale.setScalar(1 + Math.sin(T * 3) * 0.05); const d = Math.hypot(pos.x - goal.x, pos.z - goal.z); if (!go) { if (d < 9) { go = true; t = 0; tone(1175, 0, 0.04, 1.6); } else return; } t += dt / 3.4; o.show(true); o.at.set(goal.x + (1 - t) * 26, goal.y + 1 + (1 - t) * 46, goal.z - (1 - t) * 14); o.g.rotation.z = T * 5; if (t >= 1) { t = 0; if (d < 3.6) { ding(3 + n * 2); X.thud(0.3); n++; q.busy = `별똥별 ${n} / 3`; if (n >= 3) { it.at.copy(pos).setY(pos.y + 3); return true; } } else q.busy = '괜찮아요. 별똥별은 또 떨어져요.'; nextSpot(); } }};
    },
    song(q, it) { // 빛나는 징검돌을 차례로 밟으면 노래가 됨
      const tune = [4, 5, 7, 5, 4, 2, 4], pads = tune.map((_, k) => { const p = safe(q.isle, spots[q.isle].home + 0.5 + k * 0.72, 0.17 + (k % 2) * 0.05, 1.9), g = new THREE.Mesh(cyl(1.25, 1.35, 0.3, 28), mats.stone), r = new THREE.Mesh(new THREE.RingGeometry(0.75, 1.1, 40).rotateX(-Math.PI / 2), ringMat.clone()); g.position.copy(p).setY(p.y + 0.02); r.position.copy(p).setY(p.y + 0.2); g.receiveShadow = true; root.add(g, r); g.visible = r.visible = false; return {p, g, r}; }), goal = V(), l = orb(q.tint, 1.1); let n = 0;
      return {goal, reset() { n = 0; for (const o of pads) o.g.visible = o.r.visible = true; l.show(true); }, off() { for (const o of pads) o.g.visible = o.r.visible = false; l.show(false); }, tick(dt, T) { pads.forEach((o, k) => { o.r.material.opacity = k === n ? 0.65 + 0.35 * Math.sin(T * 4) : k < n ? 0.35 : 0.08; }); const o = pads[n]; goal.copy(o.p); l.at.copy(o.p).setY(o.p.y + 1.9 + Math.sin(T * 3) * 0.2); l.g.rotation.y = T * 2; if (Math.hypot(pos.x - o.p.x, pos.z - o.p.z) < 1.8 && pos.y - o.p.y < 3) { tone(SCALE[tune[n]], 0, 0.11, 1.6, 'triangle', 0.01); tone(SCALE[tune[n]] * 2, 0, 0.03, 2); n++; q.busy = `노래 ${n} / 7`; if (n === 7) { tune.forEach((s, k) => tone(SCALE[s], 0.5 + k * 0.22, 0.06, 1.4)); it.at.copy(pos).setY(pos.y + 3); return true; } } }};
    },
    dig(q, it) { // 보리가 냄새를 맡고 세 군데를 파 봄
      const c = X.hosts[q.isle], way = [0.8, 2.6, 4.4].map((a, k) => safe(q.isle, a, 0.36 + k * 0.08, 2)), heaps = way.map(p => { const m = new THREE.Mesh(ball(0.9, 14).scale(1, 0.35, 1), mats.mud); m.position.copy(p); m.visible = false; m.receiveShadow = true; root.add(m); return m; }), at = V(); let n = 0, t = 0, go = false;
      return {goal: at, reset() { n = t = 0; go = false; c.x = way[0].x + 9; c.z = way[0].z + 5; c.lock = true; c.mood = 'glad'; c.away = true; for (const m of heaps) m.visible = false; }, off() { c.lock = false; for (const m of heaps) m.visible = false; }, tick(dt, T) { at.copy(c.m.root.position).setY(c.m.root.position.y + 1); if (!go) { dogAt(c, T, false); if (Math.hypot(c.x - pos.x, c.z - pos.z) < 7) { go = true; q.busy = '보리가 코를 킁킁거리며 앞장서요.'; tone(523, 0, 0.05, 0.15, 'triangle'); } return; } const there = lead(c, way[n], 12, dt); dogAt(c, T, !there); if (there && Math.hypot(c.x - pos.x, c.z - pos.z) < 7) { heaps[n].visible = true; t += dt; heaps[n].scale.setScalar(Math.min(1, 0.3 + t * 0.6)); c.m.root.position.y += Math.abs(Math.sin(T * 16)) * 0.12; if (t > 1.5) { t = 0; X.thud(0.25); if (++n === 3) { it.at.copy(way[2]).setY(way[2].y + 1.8); it.g.visible = true; return true; } q.busy = ['', '여긴 아니래요. 다음 자리로!', '이번에는 진짜 같대요.'][n]; ding(n * 2); } } }};
    },
    hide(q, it) { // 낙엽 더미 숨바꼭질: 들썩이는 더미를 찾음
      const piles = [0.4, 1.7, 2.9, 4.1, 5.3].map((a, k) => { const p = safe(q.isle, a, 0.26 + (k % 2) * 0.12, 2), g = new THREE.Group(), m = new THREE.Mesh(new THREE.ConeGeometry(1.7, 1.25, 18, 3).translate(0, 0.55, 0), mats.leaves ??= mats.tint6); m.castShadow = m.receiveShadow = true; g.add(m); for (let j = 0; j < 16; j++) { const f = new THREE.Mesh(new THREE.CircleGeometry(0.2, 5), mats.ochre), b = j * 2.4, r = 0.4 + (j % 5) * 0.33; f.position.set(Math.cos(b) * r, 1.22 - r * 0.72, Math.sin(b) * r); f.rotation.set(-1.1 + (j % 3) * 0.3, b, 0); g.add(f); } g.position.copy(p); g.visible = false; root.add(g); return g; }), goal = V(); let n = 0, k = 2, was = -1, purr = 0;
      return {goal, spot: () => piles[k].position, reset() { n = 0; k = 2; was = -1; for (const g of piles) g.visible = true; }, off() { for (const g of piles) g.visible = false; }, tick(dt, T) { goal.copy(isles[q.isle]); goal.y = floorAt(goal.x, goal.z); purr -= dt; const shy = Math.sin(T * 1.6) > 0.2; piles.forEach((g, j) => { const on = j === k && shy; g.rotation.z = on ? Math.sin(T * 22) * 0.09 : 0; g.scale.y = on ? 1 + Math.abs(Math.sin(T * 11)) * 0.12 : 1; }); if (shy && purr < 0) { purr = 2; const d = piles[k].position.distanceTo(pos); if (d < 40) tone(784, 0, 0.05 * (1 - d / 50), 0.25, 'triangle'); } const j = piles.findIndex(g => Math.hypot(g.position.x - pos.x, g.position.z - pos.z) < 2.3 && Math.abs(g.position.y - pos.y) < 3); if (j >= 0 && j !== was) { if (j === k) { n++; ding(n * 3); if (n === 2) { it.at.copy(piles[j].position).setY(piles[j].position.y + 2); it.g.visible = true; return true; } k = (k + 2) % 5; q.busy = '찾았다! 그런데 다른 더미로 또 숨었어요.'; } else q.busy = '여기는 낙엽뿐이에요. 들썩이는 더미를 찾아봐요.'; } was = j; }};
    },
  };
  const pillars = list.map(q => { const m = new THREE.Mesh(new THREE.CylinderGeometry(1.5, 1.5, 150, 20, 1, true).translate(0, 75, 0), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: {...U, uC: {value: new THREE.Color(q.tint)}, uF: {value: 1}}, vertexShader: 'varying float h; varying vec3 n; void main(){ h = position.y/150.0; n = normalMatrix*normal; vec4 p = modelViewMatrix*vec4(position,1.0); p.x += position.x*clamp(-p.z/240.0-0.2,0.0,4.0); gl_Position = projectionMatrix*p; }', fragmentShader: 'uniform float uT,uF; uniform vec3 uC; varying float h; varying vec3 n; void main(){ float e = pow(abs(normalize(n).z),2.0); gl_FragColor = vec4(uC*e*pow(1.0-h,1.4)*(0.42+0.10*sin(uT*2.4))*uF,1.0); }'})); m.renderOrder = 5; m.visible = false; m.frustumCulled = false; scene.add(m); return m; });
  const runs = list.map(q => ({q, it: item(q.key), k: null, state: 0})); let shown = false, here = null;
  root.visible = false;
  return {
    runs, get: key => runs.find(r => r.q.key === key), left: () => runs.filter(r => r.state === 0),
    start(got) { shown = root.visible = true; here = null; for (const r of runs) { r.k ??= KIND[r.q.kind](r.q, r.it); r.q.busy = ''; r.state = got.includes(r.q.key) ? 1 : 0; r.k.off?.(); if (!r.state) r.k.reset?.(); r.it.g.visible = false; } },
    stop() { shown = root.visible = false; for (const r of runs) { r.k?.off?.(); r.it.g.visible = false; } for (const m of pillars) m.visible = false; },
    here: () => here, nearest: () => runs.reduce((b, r) => { if (r.state) return b; const d = r.k.goal.distanceTo(pos); return !b || d < b.d ? {r, d} : b; }, null)?.r,
    update(dt, T, free) { // free: 플레이어가 움직일 수 있을 때만 놀이가 진행됨
      if (!shown) return; let best = null; runs.forEach((r, i) => { const m = pillars[i]; m.visible = !r.state; if (r.state) return; const done = r.k.tick(free ? dt : 0, T); m.position.copy(r.k.goal); m.position.y -= 1; if (['petals', 'sky', 'shards', 'fall'].includes(r.q.kind) && isleAt(pos.x, pos.z) === r.q.isle) m.visible = r.q.kind === 'shards'; r.it.g.rotation.y = T * 0.8; const d = Math.hypot(r.k.goal.x - pos.x, r.k.goal.z - pos.z); m.material.uniforms.uF.value = smoothstep(d, 9, 34);  if (isleAt(pos.x, pos.z) === r.q.isle && (!best || d < best.d) && pos.y < 118) best = {r, d}; if (done && free) { r.state = 1; r.k.off?.(); m.visible = false; r.it.g.visible = false; r.q.busy = ''; [5, 7, 8, 9].forEach((s, j) => tone(SCALE[s], j * 0.1, 0.07, 2.4)); found(r.q, r.it); } });
      here = best?.r.state === 0 ? best.r : null;
    },
  };
}
