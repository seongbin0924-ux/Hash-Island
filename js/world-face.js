// 주민들의 표정, 체형, 손에 든 물건, 옷감. 옷 색과 머리 모양은 js/world-cast.js의 LOOK에 있다.
// 표정은 MOOD 한 줄로 정하고 face.set()이 부드럽게 이어 준다. 언제 어떤 표정인지는 js/world.js의 people()에서 고른다.
import * as THREE from 'three';
import {canvasTex, rnd} from './world-map.js';

const PI = Math.PI, {lerp} = THREE.MathUtils;
const cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 14) => new THREE.SphereGeometry(r, n, n * 0.7 | 0), slab = (w, h, d) => new THREE.BoxGeometry(w, h, d), rod = (r, l) => new THREE.CapsuleGeometry(r, l, 4, 10), ring = (r, t, arc = PI * 2) => new THREE.TorusGeometry(r, t, 8, 28, arc);

// h 키, w 몸집, stoop 굽은 등, prop 손에 든 물건 (편지와 대사에 나오는 것)
export const SHAPE = {
  mom: {h: 1.05, w: 0.94, prop: 'petal'}, wife: {h: 0.88, w: 1.08, stoop: 0.10, prop: 'star'}, father: {h: 1.12, w: 1.02, prop: 'orchid'}, brother: {h: 1.12, w: 1.04, prop: 'dumpling'},
  soldier: {h: 1.04, w: 0.90, prop: 'satchel'}, soldierB: {h: 0.95, w: 1.04, prop: 'satchel'}, kidB: {h: 0.92, w: 1.14, prop: 'carrot'}, ski: {h: 1.18, w: 1.0, prop: 'poles'},
  painter: {h: 1.04, w: 0.86, prop: 'brush'}, baker: {h: 0.94, w: 1.32, prop: 'bread'}, hiker: {h: 0.98, w: 1.18, prop: 'staff'}, student: {h: 1.02, w: 0.84, prop: 'book'},
  farmer: {h: 1.06, w: 1.14, prop: 'cat'}, runner: {h: 1.22, w: 0.86, prop: 'medal'}, astro: {h: 1.12, w: 0.84, prop: 'telescope'}, merchant: {h: 0.98, w: 1.28, prop: 'carpet'},
  ranger: {h: 1.0, w: 1.0, prop: 'parrot'}, gardener: {h: 0.92, w: 1.16, stoop: 0.12, prop: 'water'}, scholar: {h: 1.12, w: 0.92, prop: 'fan'},
  hayun: {h: 0.96, w: 0.96, stoop: 0.05, prop: 'petal'}, manho: {h: 1.04, w: 1.06, stoop: 0.07, prop: 'staff'}, seojin: {h: 0.98, w: 0.98, prop: 'orchid'}, minjae: {h: 1.04, w: 1.08, prop: 'dumpling'}, jiwoo: {h: 1.0, w: 0.96, prop: 'leash'}, suni: {h: 0.86, w: 0.98, stoop: 0.12, prop: 'ginkgo'}, // 둘째 날의 새 이웃
};

// curve 입꼬리, brow 눈썹 안쪽이 올라간 정도, lift 눈썹 높이, joy 벌어진 입, tear 눈물, eye 눈 크기, down 고개 숙임
const MOOD = {
  sad: {curve: -0.62, brow: 0.42, lift: 0, joy: 0, tear: 0, eye: 0.80, down: 0.17},
  moved: {curve: -0.30, brow: 0.50, lift: 0.012, joy: 0, tear: 1, eye: 0.55, down: 0.24},
  warm: {curve: 0.95, brow: 0.32, lift: 0.012, joy: 0, tear: 0.75, eye: 0.72, down: 0.02},
  glad: {curve: 1.05, brow: 0.04, lift: 0.024, joy: 1, tear: 0, eye: 1.05, down: -0.05},
};
export const headDown = mood => MOOD[mood].down;

// ---------- 옷감 ----------
const knit = canvasTex(128, (g, n) => { g.fillStyle = '#b9b9b9'; g.fillRect(0, 0, n, n); g.lineCap = 'round'; g.lineWidth = 6; for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { const l = 222 + rnd() * 33; g.strokeStyle = `rgb(${l},${l},${l})`; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(x * 16 + 8 + s * 6, y * 16 + 1); g.lineTo(x * 16 + 8 + s * 1.5, y * 16 + 13); g.stroke(); } } });
const weave = canvasTex(128, (g, n) => { g.fillStyle = '#e6e6e6'; g.fillRect(0, 0, n, n); for (let y = 0; y < 32; y++) for (let x = 0; x < 32; x++) { const l = ((x + y) % 2 ? 240 : 222) + rnd() * 14; g.fillStyle = `rgb(${l},${l},${l})`; g.fillRect(x * 4, y * 4, 4, 4); } });
const strand = canvasTex(128, (g, n) => { g.fillStyle = '#c8c8c8'; g.fillRect(0, 0, n, n); for (let i = 0; i < 150; i++) { const l = 150 + rnd() * 105, x = rnd() * n; g.strokeStyle = `rgba(${l},${l},${l},.8)`; g.lineWidth = 1 + rnd() * 2.5; g.beginPath(); g.moveTo(x, 0); g.bezierCurveTo(x + 4, n / 3, x - 4, n / 1.5, x, n); g.stroke(); } });
knit.repeat.set(7, 3.5); weave.repeat.set(6, 4); strand.repeat.set(3, 1);
const TEX = {knit: [knit, 4], weave: [weave, 0.8], strand: [strand, 2.5]};

// world-cast.js의 도구(env, part, SM)를 받아 만든다
export function kit(env, part, SM) {
  const cloth = (color, kind = 'weave', o) => color?.isMaterial ? color : env(new THREE.MeshStandardMaterial({color, map: TEX[kind][0], bumpMap: TEX[kind][0], bumpScale: TEX[kind][1], roughness: 1, ...o}), 'felt' + (o ? 2 : 1), q => { // 가장자리에 보풀처럼 빛이 맺힘
    q.fragmentShader = q.fragmentShader.replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb*(uSunC*0.5+uMid*0.35)*pow(1.0-abs(dot(normalize(vRay),normalize((vec4(vNormal,0.0)*viewMatrix).xyz))),2.6)*0.75;');
  });
  const bright = c => SM(c, {emissive: c, emissiveIntensity: 0.35});

  function face(headG, o) {
    const at = (x, y, z, ry = 0) => { const g = new THREE.Group(); g.position.set(x, y, z); g.rotation.y = ry; headG.add(g); return g; };
    const brows = [-1, 1].map(s => { const g = at(s * 0.115, 0.092, 0.288, s * 0.32); part(rod(0.0105, 0.055).rotateZ(PI / 2), o.hairC, g); return g; });
    const mouth = at(0, -0.118, 0.292); mouth.rotation.x = 0.28; const line = part(ring(0.046, 0.0095, PI).rotateZ(PI), '#a24a42', mouth), open = at(0, -0.108, 0.283); open.rotation.x = 0.28;
    part(new THREE.SphereGeometry(1, 18, 10, 0, PI * 2, PI / 2, PI / 2), '#8c3a38', open, [0, 0, 0], [0.05, 0.05, 0.022]); part(ball(1), '#e98b80', open, [0, -0.031, 0.010], [0.026, 0.014, 0.014]);
    const wink = [-1, 1].map(s => { const g = at(s * 0.115, -0.008, 0.296, s * 0.3); part(ring(0.030, 0.0085, PI), '#2a1d1a', g, [0, 0, 0], [1, 0.8, 1]); return g; }); // 활짝 웃을 때의 눈
    const wet = SM('#d9f1ff', {roughness: 0.05, transparent: true, opacity: 0.9, emissive: '#8fc6ea', emissiveIntensity: 0.4}), drops = [-1, 1].flatMap(s => [0, 0.5].map(p => ({s, p, m: part(ball(1), wet, headG)})));
    const cur = {...MOOD.glad}, seed = rnd() * 6;
    return {set(mood, dt, T) { // 눈 크기를 돌려줌
      const to = MOOD[mood], k = 1 - Math.exp(-dt * 3.2); for (const q in cur) cur[q] = lerp(cur[q], to[q], k);
      brows.forEach((g, i) => { g.rotation.z = -(i ? 1 : -1) * cur.brow; g.position.y = 0.092 + cur.lift; }); line.scale.y = Math.abs(cur.curve) < 0.05 ? 0.05 : cur.curve * 0.72; line.position.y = 0.016 * cur.curve; line.visible = cur.joy < 0.5; open.visible = !line.visible; open.scale.setScalar(Math.max(0.01, cur.joy));
      const laugh = cur.joy > 0.8 && (T + seed) % 5.5 < 1.7; for (const g of wink) g.visible = laugh;
      for (const {s, p, m} of drops) { const t = (T * 0.34 + p + (s > 0 ? 0.23 : 0)) % 1, y = -0.045 - t * 0.17; m.visible = cur.tear > 0.25; m.position.set(s * (0.125 + t * 0.03), y, 0.30 - t * t * 0.055); const r = 0.0125 * cur.tear * Math.min(1, t * 5) * Math.min(1, (1 - t) * 4); m.scale.set(r, r * 1.35, r * 0.8); }
      return laugh ? 0 : cur.eye;
    }};
  }

  // 손에 든 물건. both: 두 손으로 앞에 듦, hand(i): 한 손(0 왼손, 1 오른손)에 듦
  function prop(name, {trunk, body, headG, arms, h, w}) {
    const items = [], hold = [0, 0], group = (to, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); to.add(g); return g; };
    const both = () => { hold[0] = hold[1] = -1.12; arms.forEach((a, i) => { a.rotation.z = (i ? -1 : 1) * 0.30; }); const g = group(body, 0, 0.70 * h, 0.30 * w + 0.17); items.push(g); return g; };
    const hand = (i, x = -0.75) => { hold[i] = x; const g = group(arms[i], 0, -0.42, 0); g.rotation.set(-x, 0, (i ? -1 : 1) * 0.24, 'ZXY'); items.push(g); return g; };
    ({
      petal() { const g = hand(1, -1.25); for (let i = 0; i < 5; i++) part(ball(1), bright('#ffb3c8'), g, [Math.sin(i * 1.257) * 0.055, 0.07, Math.cos(i * 1.257) * 0.055], [0.045, 0.018, 0.045]); part(ball(0.022), bright('#ffd86b'), g, [0, 0.085, 0]); },
      ginkgo() { const g = hand(1, -1.2); for (let i = 0; i < 5; i++) { const a = (i - 2) * 0.42; part(new THREE.CylinderGeometry(0.075, 0.075, 0.008, 12, 1, false, -0.8, 1.6), bright('#ffcf33'), g, [Math.sin(a) * 0.10, 0.10 + Math.cos(a) * 0.08, 0.01 * i], [1, 1, 1], 0, [PI / 2, 0, -a]); part(cyl(0.006, 0.006, 0.12, 5), '#c9a02a', g, [Math.sin(a) * 0.05, 0.05 + Math.cos(a) * 0.03, 0.01 * i], [1, 1, 1], 0, [0, 0, -a]); } },
      leash() { const g = hand(1, -0.5); part(ring(0.085, 0.013), '#e2574a', g, [0, 0.03, 0]); part(cyl(0.011, 0.011, 0.34, 6), '#e2574a', g, [0, -0.2, 0]); part(ball(0.026), SM('#ffd36e', {metalness: 0.5, roughness: 0.3}), g, [0, -0.38, 0]); },
      star() { const g = hand(1, -0.9); part(cyl(0.014, 0.014, 0.62, 8), '#8a6a4a', g, [0, 0.16, 0]); part(new THREE.OctahedronGeometry(0.1), SM('#ffe08a', {emissive: '#ffc04a', emissiveIntensity: 1.3}), g, [0, 0.55, 0], [1, 1.25, 1]); part(new THREE.OctahedronGeometry(0.1), SM('#ffe08a', {emissive: '#ffc04a', emissiveIntensity: 1.3}), g, [0, 0.55, 0], [1.25, 0.8, 0.8], 0, [0, 0.8, 0]); },
      orchid() { const g = both(); g.position.y -= 0.12; part(cyl(0.12, 0.085, 0.16, 20), '#c9775a', g, [0, 0, 0]); part(cyl(0.13, 0.13, 0.035, 20), '#d98a6a', g, [0, 0.085, 0]); part(cyl(0.11, 0.11, 0.02, 16), '#5a4232', g, [0, 0.1, 0]); for (const s of [-1, 1]) part(ball(1), '#5f9a4a', g, [s * 0.09, 0.16, 0], [0.11, 0.018, 0.04], 0, [0, 0, s * 0.55]); part(cyl(0.008, 0.01, 0.34, 6), '#6fa556', g, [0, 0.26, 0], [1, 0.85, 1], 0, [0, 0, 0.12]); for (const [x, y] of [[-0.03, 0.39], [0.06, 0.32], [-0.08, 0.29]]) { for (let i = 0; i < 5; i++) part(ball(1), bright('#fff9ff'), g, [x + Math.sin(i * 1.257) * 0.035, y + Math.cos(i * 1.257) * 0.035, 0.03], [0.026, 0.026, 0.01]); part(ball(0.014), '#e6b0d8', g, [x, y, 0.042]); } },
      dumpling() { const g = both(); part(cyl(0.21, 0.21, 0.11, 28), cloth('#d9b27a'), g); part(ring(0.21, 0.014).rotateX(PI / 2), '#b98a52', g, [0, 0.055, 0]); for (let i = 0; i < 4; i++) { const a = i * 1.571 + 0.4, r = i === 3 ? 0 : 0.1; part(ball(1), '#fff6e8', g, [Math.sin(a) * 0.1, 0.085, Math.cos(a) * 0.1], [0.075, 0.055, 0.075]); part(ball(0.018), '#f3e2c8', g, [Math.sin(a) * 0.1, 0.145, Math.cos(a) * 0.1]); } },
      satchel() { part(ring(0.31, 0.022).rotateX(PI / 2), '#8a6f4a', trunk, [0, 0.72, 0], [1, 1, 1], 0, [0, 0, 0.72]); part(new THREE.BoxGeometry(0.12, 0.24, 0.28), cloth('#a3875c'), trunk, [0.33, 0.44, 0.02]); part(slab(0.13, 0.11, 0.29), cloth('#8f744c'), trunk, [0.335, 0.52, 0.02]); },
      carrot() { const g = hand(1, -1.1); part(new THREE.ConeGeometry(0.05, 0.26, 12), '#f08a3a', g, [0, 0.12, 0]); for (const s of [-1, 0, 1]) part(ball(1), '#6fa84a', g, [s * 0.03, -0.04, 0], [0.016, 0.05, 0.016], 0, [0, 0, s * 0.5]); },
      poles() { for (const i of [0, 1]) { const g = hand(i, -0.55); part(cyl(0.012, 0.012, 1.0, 8), '#d2dbe6', g, [0, -0.16, 0]); part(cyl(0.022, 0.022, 0.14, 8), '#e2574a', g, [0, 0.30, 0]); part(ring(0.055, 0.01).rotateX(PI / 2), '#3a4458', g, [0, -0.58, 0]); } },
      brush() { const g = hand(1, -1.15); part(cyl(0.012, 0.008, 0.34, 8), '#c98a52', g, [0, 0.08, 0]); part(new THREE.ConeGeometry(0.024, 0.08, 10), bright('#ff8fb0'), g, [0, 0.29, 0]); const p = hand(0, -1.2); part(cyl(0.17, 0.17, 0.022, 28), '#d9a970', p, [0, 0.05, 0.05], [1, 1, 0.8]); ['#ff9dbd', '#ffd36e', '#7fb0e8', '#8fc46a'].forEach((c, i) => part(ball(1), bright(c), p, [Math.cos(i * 1.2) * 0.1, 0.068, 0.05 + Math.sin(i * 1.2) * 0.08], [0.032, 0.013, 0.028])); },
      bread() { const g = both(); part(slab(0.52, 0.025, 0.30), '#b98a5a', g, [0, 0, 0.02]); for (const [x, z] of [[-0.15, 0], [0.01, 0.06], [0.16, 0]]) { part(ball(1), '#d99548', g, [x, 0.055, z], [0.085, 0.055, 0.075]); part(ball(1), '#f0c27a', g, [x, 0.085, z], [0.05, 0.03, 0.045]); } },
      staff() { const g = hand(1, -0.7); part(cyl(0.02, 0.026, 1.15, 9), '#8a6238', g, [0, -0.06, 0]); part(ball(0.036), '#a5784a', g, [0, 0.52, 0]); },
      book() { const g = both(); g.rotation.x = 0.45; for (const s of [-1, 1]) { part(slab(0.19, 0.018, 0.25), '#a8402f', g, [s * 0.095, 0, 0], [1, 1, 1], 0, [0, 0, s * 0.16]); part(slab(0.175, 0.02, 0.23), '#fff6e2', g, [s * 0.092, 0.017, 0], [1, 1, 1], 0, [0, 0, s * 0.16]); } part(ball(1), '#f0722a', g, [0.09, 0.05, 0.02], [0.035, 0.006, 0.05]); },
      cat() { const g = group(body, -0.56 * w, 0, 0.12); part(ball(1, 20), '#e6a158', g, [0, 0.17, 0], [0.14, 0.17, 0.16], 0.035); part(ball(1, 20), '#e6a158', g, [0, 0.40, 0.05], [0.13, 0.115, 0.115], 0.03); part(ball(1), '#fff3e2', g, [0, 0.365, 0.145], [0.055, 0.04, 0.035]); part(ball(0.013), '#d9776a', g, [0, 0.383, 0.182]); for (const s of [-1, 1]) { part(new THREE.ConeGeometry(0.045, 0.09, 4), '#d98f45', g, [s * 0.075, 0.51, 0.04], [1, 1, 0.6], 0, [0, 0, -s * 0.2]); part(ball(0.016), '#241a17', g, [s * 0.05, 0.415, 0.155]); part(ball(1), '#fff3e2', g, [s * 0.06, 0.03, 0.13], [0.04, 0.03, 0.05]); } for (let i = 0; i < 5; i++) part(ball(0.036), i % 2 ? '#cf8238' : '#e6a158', g, [0.10 + i * 0.03, 0.06 + i * i * 0.013, -0.12 + i * 0.012]); },
      medal() { part(ring(0.335, 0.026).rotateX(PI / 2), cloth('#e2574a', 'knit'), headG, [0, 0.13, -0.015], [1, 1, 0.95], 0, [-0.12, 0, 0]); for (const s of [-1, 1]) part(slab(0.03, 0.26, 0.008), '#4f7fc4', trunk, [s * 0.055, 0.84, 0.262], [1, 1, 1], 0, [-0.28, 0, s * 0.38]); part(cyl(0.062, 0.062, 0.018, 24).rotateX(PI / 2), SM('#ffd36e', {metalness: 0.5, roughness: 0.3}), trunk, [0, 0.69, 0.305]); },
      telescope() { const g = hand(1, -1.0); g.rotation.x += 0.9; part(cyl(0.038, 0.038, 0.24, 16), SM('#d9a94a', {metalness: 0.5, roughness: 0.35}), g, [0, 0.10, 0]); part(cyl(0.052, 0.046, 0.2, 16), SM('#3b4a86', {roughness: 0.5}), g, [0, 0.30, 0]); part(cyl(0.056, 0.056, 0.025, 16), SM('#ffd36e', {metalness: 0.5, roughness: 0.3}), g, [0, 0.4, 0]); },
      carpet() { const g = both(); for (let i = 0; i < 7; i++) part(cyl(0.095, 0.095, 0.105, 20).rotateZ(PI / 2), cloth(['#b8433a', '#f0c46a', '#2f6a8a'][i % 3], 'knit'), g, [(i - 3) * 0.105, 0, 0]); for (const s of [-1, 1]) part(cyl(0.05, 0.05, 0.02, 14).rotateZ(PI / 2), '#f6e6c8', g, [s * 0.37, 0, 0]); },
      parrot() { const g = group(body, -0.40 * w, 0.95 * h, 0.06); g.scale.setScalar(1.35); part(ball(1, 18), '#3fa85a', g, [0, 0.10, 0], [0.075, 0.115, 0.08], 0.018); part(ball(1, 18), '#e2574a', g, [0, 0.235, 0.02], [0.062, 0.06, 0.062], 0.014); part(new THREE.ConeGeometry(0.024, 0.06, 8), '#f5cf6a', g, [0, 0.225, 0.095], [1, 1, 1], 0, [PI / 2 + 0.6, 0, 0]); for (const s of [-1, 1]) { part(ball(0.012), '#1b1412', g, [s * 0.04, 0.255, 0.066]); part(ball(1), '#3f7fd0', g, [s * 0.07, 0.10, -0.02], [0.02, 0.09, 0.06]); } part(slab(0.045, 0.2, 0.014), '#e8a03a', g, [0, -0.04, -0.09], [1, 1, 1], 0, [0.4, 0, 0]); },
      water() { const g = hand(1, -0.6); part(cyl(0.085, 0.1, 0.16, 20), '#7fb0c9', g, [0, -0.10, 0.02]); part(cyl(0.014, 0.022, 0.24, 8), '#7fb0c9', g, [0, -0.06, 0.18], [1, 1, 1], 0, [0.95, 0, 0]); part(cyl(0.045, 0.02, 0.03, 12), '#6a9ab5', g, [0, 0.015, 0.275], [1, 1, 1], 0, [0.95, 0, 0]); part(ring(0.075, 0.011, PI), '#6a9ab5', g, [0, -0.02, 0.02], [1, 1, 1], 0, [0, PI / 2, 0]); },
      fan() { const g = hand(1, -1.15); for (let i = 0; i < 9; i++) { const a = (i - 4) * 0.23; part(slab(0.062, 0.25, 0.006), i % 2 ? '#fffaf0' : '#f2e6d0', g, [Math.sin(a) * 0.17, Math.cos(a) * 0.17, i * 0.002], [1, 1, 1], 0, [0, 0, -a]); } part(ball(0.02), '#7a4a34', g, [0, 0, 0.02]); },
    })[name]?.();
    return {items, hold};
  }

  // 편지를 읽을 때 두 손에 드는 편지지
  function sheet(body, h, w) { const g = new THREE.Group(); g.position.set(0, 0.80 * h, 0.36 * w + 0.13); g.rotation.x = -0.62; body.add(g); part(slab(0.34, 0.42, 0.008), '#d8c8ae', g); for (let i = 0; i < 6; i++) part(slab(0.25 - (i === 5 ? 0.1 : 0), 0.009, 0.002), '#8a7a86', g, [i === 5 ? -0.05 : 0, 0.13 - i * 0.05, -0.006]); g.visible = false; return g; }
  return {cloth, face, prop, sheet};
}
