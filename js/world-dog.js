// 보리(15번 강아지)의 동작과 살림살이. 글에 적힌 행동을 보리가 실제로 하게 만든다.
// 동작은 life.act(이름)으로 고른다. 이름과 자세는 ACT에 있고, 정하지 않으면 스스로 쉬고 논다(idle).
// 달리는 길은 life.run(점들, 빠르기), 살림(강아지 집, 뼈다귀, 밥그릇, 공)은 life.camp(자리)로 옮긴다.
import * as THREE from 'three';
import {mats, houseAt, add, box, slab, cyl, ball, gable, wedge} from './world-build.js';

const {clamp, lerp} = THREE.MathUtils, PI = Math.PI, TAU = PI * 2, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

// 자세. y: 몸 높이, z: 앞뒤, p: 몸 기울기(+면 앞이 낮아짐), f·b: 앞다리·뒷다리, hy·hz·hx·hr: 머리 높이·앞뒤·끄덕임·갸웃, t: 꼬리 눕힘, w·s: 꼬리 흔드는 크기·빠르기
const POSE = {
  stand: {y: 0, z: 0, p: 0, f: 0, b: 0, hy: 0, hz: 0, hx: 0, hr: 0, t: 0, w: 0.5, s: 7},
  sit: {y: -0.07, z: 0.22, p: -0.55, f: 0.55, b: -0.98, hy: 0.02, hz: 0.05, hx: 0.5, hr: 0, t: -1.25, w: 0.45, s: 6},
  lie: {y: -0.25, z: 0, p: 0, f: -1.42, b: -1.3, hy: -0.04, hz: 0.06, hx: 0, hr: 0, t: -1.5, w: 0.3, s: 4},
  chin: {y: -0.25, z: 0, p: 0, f: -1.42, b: -1.3, hy: -0.33, hz: 0.14, hx: 0.05, hr: 0, t: -1.6, w: 0.25, s: 3},
  sniff: {y: -0.02, z: 0, p: 0.14, f: -0.14, b: -0.14, hy: -0.40, hz: 0.14, hx: 0.5, hr: 0, t: -0.2, w: 0.4, s: 9},
  bow: {y: -0.10, z: -0.06, p: 0.36, f: -1.25, b: -0.36, hy: 0.02, hz: 0.04, hx: -0.5, hr: 0, t: 0.2, w: 0.75, s: 15},
  droop: {y: -0.02, z: 0, p: 0, f: 0, b: 0, hy: -0.14, hz: 0.03, hx: 0.38, hr: 0, t: -2.55, w: 0, s: 1},
  dig: {y: -0.08, z: -0.05, p: 0.30, f: -0.5, b: -0.30, hy: -0.22, hz: 0.10, hx: 0.35, hr: 0, t: 0.1, w: 0.6, s: 13},
};
// 동작 하나: [자세, {더할 것}]. thump: 꼬리로 바닥을 탁탁, toy: 입이나 발 앞에 둔 것, bark: 짖는 때(초), trot: 제자리 종종걸음
const ACT = {
  wait: ['sit', {look: -0.42, slow: true}], // 하늘 쪽을 보며 꼬리를 천천히
  leash: ['sit', {thump: true, toy: 'leash'}],
  bark: ['stand', {bark: [0.1, 0.55], fast: true, next: 'happy'}],
  woof: ['stand', {bark: [0.1, 0.5, 0.75, 1.0], fast: true, hop: true, next: 'happy'}],
  happy: ['stand', {fast: true, trot: true}],
  smell: ['sniff', {thump: true, low: true, toy: 'paper', sniff: true}], // 앉아서 편지 냄새를 맡음
  keep: ['chin', {thump: true, toy: 'paper'}],
  proud: ['stand', {fast: true, trot: true, look: -0.18, toy: 'letter'}],
  droop: ['droop', {}],
  sniff: ['sniff', {sniff: true}],
  guard: ['lie', {scan: true, thump: true, lazy: true}], // 다리 쪽을 지켜봄
  chin: ['chin', {thump: true, lazy: true}],
  lap: ['chin', {thump: true}],
  thump: ['sit', {thump: true, tilt: true}],
  bow: ['bow', {hop: true}],
  dig: ['dig', {dig: true}],
  nudge: ['sniff', {toy: 'ball', push: true}],
  ride: ['sit', {fast: true, look: -0.1}],
  sit: ['sit', {tilt: true}],
  gnaw: ['chin', {toy: 'bone', gnaw: true, up: 0.13}],
  scratch: ['sit', {scratch: true}],
  spin: ['stand', {fast: true, spin: true}], // 꼬리잡기
  shake: ['stand', {shake: true}],
};
const DAY = [['happy', 4], ['sit', 5], ['spin', 2.6], ['shake', 1.2], ['gnaw', 8], ['scratch', 2.6], ['chin', 9], ['bow', 2.4], ['sniff', 4]]; // 할 일이 없을 때 하는 일과

export function dogLife(X, c) { // c: 보리(cast의 한 명). X: {scene, solids, floorAt, tone, pos}
  const {scene, solids, floorAt, tone, pos} = X, m = c.m, q = {...POSE.stand}, now = V(), was = V(NaN); let kind = null, t = 0, path = null, phase = 0, v = 0, beat = 0, barks = 0, day = 0, dayT = 0, home = null, step = 0;
  const near = () => (c.d ?? 99) < 16, thud = () => near() && tone(140, 0, 0.05, 0.12, 'triangle', 0.005), yap = () => { if (!near()) return; tone(523, 0, 0.06, 0.18, 'triangle'); tone(440, 0.05, 0.05, 0.14, 'triangle'); };
  const life = {
    act(k) { if (k !== kind) { kind = k; t = 0; barks = 0; } return life; }, get kind() { return kind; },
    // 점을 차례로 지나 달려감. 끝나면 이어서 할 동작 then. 돌려주는 약속은 도착하거나 멈추면 끝남
    run(list, speed = 9, then = null) { life.stop(); return new Promise(done => { path = {list: list.slice(), speed, then, done}; }); },
    hurry() { if (path) { path.list = path.list.slice(-1); path.speed = 26; } }, stop() { const p = path; path = null; p?.done(); }, get running() { return !!path; },
    rest(k) { home = {x: c.x, z: c.z, ry: c.ry, k}; life.stop(); life.act(k); }, reset() { home = null; c.fond = c.carry = null; c.race = false; life.stop(); life.act(null); was.set(NaN, 0, 0); },
    go(dt) { // 달리기와, 놀이가 끝난 뒤 제집으로 돌아가기
      if (path) { let left = path.speed * dt; while (left > 0 && path.list.length) { const p = path.list[0], dx = p.x - c.x, dz = p.z - c.z, d = Math.hypot(dx, dz); if (d <= left) { c.x = p.x; c.z = p.z; left -= d; path.list.shift(); } else { c.x += dx / d * left; c.z += dz / d * left; left = 0; } if (d > 0.02) c.ry += wrap(Math.atan2(dx, dz) - c.ry) * Math.min(1, dt * 12); } m.root.position.set(c.x, floorAt(c.x, c.z), c.z); if (!path.list.length) { const p = path; path = null; if (p.then) life.act(p.then); p.done(); } }
      else if (home && !c.lock && Math.hypot(c.x - home.x, c.z - home.z) > 3 && Math.hypot(c.x - pos.x, c.z - pos.z) > 60) { c.x = home.x; c.z = home.z; c.ry = home.ry; m.root.position.set(c.x, floorAt(c.x, c.z), c.z); life.act(home.k); }
    },
    pose(dt, T, close, mood) { // 매 순간 몸을 움직임. world.js의 people()이 기본 움직임을 넣은 뒤에 부름
      dt = Math.min(dt, 0.1); now.copy(m.root.position); const step1 = dt > 0 && was.x === was.x ? Math.hypot(now.x - was.x, now.z - was.z) / dt : 0; was.copy(now); v = lerp(v, step1 > 40 ? 0 : step1, Math.min(1, dt * 12)); t += dt;
      let k = kind; if (!k) { if (mood === 'sad' || mood === 'moved') k = 'wait'; else if (close) k = c.fond ?? 'happy'; else { dayT += dt; if (dayT > DAY[day][1]) { dayT = 0; day = (day + 1) % DAY.length; } k = DAY[day][0]; } }
      const [name, o] = ACT[k], go = clamp((v - 0.5) / 1.2, 0, 1) * (o.dig ? 0 : 1), P = POSE[go > 0.5 && name !== 'sniff' ? 'stand' : name], e = 1 - Math.exp(-dt * (o.slow || name === 'droop' ? 3 : 7)); for (const i in q) q[i] += (P[i] - q[i]) * e;
      const fast = Math.min(1, v / 9), still = 1 - go; phase += dt * (4 + v * 1.5); const a = Math.sin(phase * 1.6) * 0.75 * go, b = Math.sin(phase * 1.6 + lerp(PI, 0.9, fast)) * 0.75 * go; // 느리면 엇갈려 걷고, 빠르면 앞뒤로 모아 뜀
      let y = q.y + Math.abs(Math.sin(T * 1.3 + c.t)) * 0.012 + Math.abs(Math.sin(phase * 1.6)) * 0.13 * go * (0.3 + fast), p = q.p + Math.sin(phase * 1.6 + 0.6) * 0.13 * go * fast, yaw = 0, roll = 0, hx = q.hx, hy = q.hy, hr = q.hr, hw = m.headG.rotation.y * (name === 'sniff' ? 0.2 : 1), tx = q.t, tz = Math.sin(T * (o.fast ? 15 : q.s)) * q.w * (o.fast ? 1.35 : 1), ear = go * fast * 0.5;
      const L = [q.b + a, q.f + b, q.b + lerp(-a, a * 0.8, fast), q.f + lerp(-b, b * 0.8, fast)]; // 뒤왼, 앞왼, 뒤오, 앞오
      if (o.look) hx += o.look * still; if (o.up) hy += o.up; if (c.race && v > 3) { tx = -0.9 + Math.cos(T * 26) * 0.7; tz = Math.sin(T * 26) * 0.7; } // 신나면 꼬리가 프로펠러
      if (o.fast && still > 0.5) yaw = Math.sin(T * 15 - 0.8) * 0.10;
      if (o.trot && still > 0.5) for (let i = 0; i < 4; i++) { const s = Math.max(0, Math.sin(T * 9 + (i === 0 || i === 3 ? 0 : PI))); L[i] -= s * 0.45; y += s * 0.012; }
      if (o.thump && still > 0.5) { const T2 = o.lazy ? t % 4.5 : t % 2.6, on = T2 < 1.4, u = T2 / 0.28; if (on) { tx = lerp(-1.15, -2.15, Math.abs(Math.sin(u * PI))); tz *= 0.25; const n = Math.floor(u + 0.5); if (n !== beat && n > 0) thud(); beat = n; } else { beat = 0; tz *= 0.4; } }
      if (o.scan) { hw = Math.sin(t * 0.55) * 0.55; hx -= 0.08; }
      if (o.tilt) hr += Math.sin(t * 0.9) > 0.35 ? 0.34 : Math.sin(t * 0.9) < -0.75 ? -0.3 : 0;
      if (o.sniff) { hy += Math.sin(T * 17) * 0.018; hx += Math.sin(T * 17) * 0.05; hw = Math.sin(t * 1.6) * 0.4 * (o.toy ? 0.3 : 1); if (step < T) { step = T + 0.42; if (near()) tone(900, 0, 0.006, 0.05, 'triangle', 0.01); } }
      if (o.low) { y -= 0.02; }
      if (o.gnaw) { hx += Math.sin(T * 7) * 0.09; hr += Math.sin(T * 3.1) * 0.22; }
      if (o.scratch) { L[2] = -1.5 + Math.sin(T * 32) * 0.35; hr += 0.42; hx += 0.1; roll = 0.12; }
      if (o.shake) { const g = Math.sin(Math.min(1, t % 3 / 1.1) * PI); roll = Math.sin(T * 34) * 0.30 * g; hr -= Math.sin(T * 34 + 1) * 0.4 * g; ear += g; }
      if (o.spin && still > 0.4) { yaw = -t * 6.4; hw = -0.85; tx = -1.2; tz = 0.9; for (let i = 0; i < 4; i++) L[i] = Math.sin(T * 17 + (i === 0 || i === 3 ? 0 : PI)) * 0.55; y += Math.abs(Math.sin(T * 17)) * 0.03; }
      if (o.dig) { L[1] = q.f + Math.sin(T * 20) * 0.75; L[3] = q.f - Math.sin(T * 20) * 0.75; y += Math.abs(Math.sin(T * 20)) * 0.03; p += Math.sin(T * 10) * 0.03; dirt(dt); }
      if (o.hop) y += Math.max(0, Math.sin(t * 7)) * 0.16 * (o.bark ? (t < 1.3 ? 1 : 0) : t % 2.4 < 0.9 ? 1 : 0);
      if (o.push) { const u = Math.min(1, t / 1.1), n = u * (2 - u); m.toys.ball.position.z = 0.86 + n * 0.55; m.toys.ball.rotation.x = n * 5; hz1 = Math.sin(Math.min(1, t / 0.5) * PI) * 0.12; if (t > 1.6) { hy += 0.36; hx -= 0.45; hr += 0.3; } } else hz1 = 0;
      let open = 0; if (o.bark) { const n = o.bark.filter(s => t > s).length; if (n > barks) { barks = n; yap(); } for (const s of o.bark) if (t > s && t < s + 0.2) { const g = Math.sin((t - s) / 0.2 * PI); hx -= g * 0.42; y += g * 0.05; open = g; } if (o.next && t > o.bark.at(-1) + 0.7) { kind = o.next; t = 0; } }
      m.root.rotation.y = c.ry + (name === 'chin' || name === 'lie' ? 0 : c.turn * 0.8) + (o.spin ? yaw : 0); m.body.position.set(0, y, q.z); m.body.rotation.set(p, o.spin ? 0 : yaw, roll);
      m.headG.position.set(0, 0.84 + hy, 0.4 + q.hz + hz1); m.headG.rotation.set(hx, clamp(hw, -0.9, 0.9), hr); m.legs.forEach((l, i) => { l.rotation.x = L[i]; }); m.tail.rotation.set(tx, 0, tz); m.ears.forEach((r, i) => { const s = i ? 1 : -1; r.rotation.z = s * (0.35 + ear * (0.8 + Math.sin(T * 22) * 0.5)); }); m.tongue.scale.y = 0.05 * (1 + open * 0.6 + (o.fast || go > 0.5 ? 0.35 : 0));
      for (const [n, g] of Object.entries(m.toys)) g.visible = n === o.toy || n === c.carry && !o.toy; if (dust) dust.visible = dustT > 0 && (dustT -= dt) > 0;
    },
    camp(place) { // 살림을 둘 자리 {x, z, ry}. 없으면 치움. grow(1)이 될 때까지 통통 튀며 나타남
      camp = place; for (const it of goods) { it.g.visible = !!place; if (!place) continue; const s = Math.sin(place.ry), k = Math.cos(place.ry), x = place.x + k * it.x + s * it.z, z = place.z - s * it.x + k * it.z; it.g.position.set(x, floorAt(x, z) + it.y, z); it.g.rotation.y = place.ry + it.ry; if (it.r) Object.assign(solid, {x, z, y: floorAt(x, z)}); } solid.r = place ? 0.95 : -9; life.grow(1);
    },
    grow(t) { goods.forEach((it, i) => { const u = clamp(t * 1.7 - i * 0.09, 0, 1), s = u >= 1 ? 1 : Math.max(0.001, 1 + 2.7 * (u - 1) ** 3 + 1.7 * (u - 1) ** 2); it.g.scale.setScalar(s * it.s); }); },
    get spot() { return camp; }, goods: () => goods,
  };
  let hz1 = 0, camp = null, dust = null, dustT = 0; const motes = [];
  function dirt(dt) { // 뒷발 뒤로 튀는 흙
    if (!dust) { dust = new THREE.InstancedMesh(new THREE.IcosahedronGeometry(0.07, 0), mats.mud, 22); dust.frustumCulled = false; dust.castShadow = true; scene.add(dust); for (let i = 0; i < 22; i++) motes.push({a: i / 22, s: (i * 37 % 11) / 11 - 0.5}); }
    dustT = 0.3; dust.visible = true; const M = new THREE.Matrix4(), s = Math.sin(c.ry), k = Math.cos(c.ry); motes.forEach((o, i) => { o.a = (o.a + dt * 1.7) % 1; const back = 0.3 - o.a * 2.2, side = o.s * (0.4 + o.a), h = o.a * 2.6 - o.a * o.a * 3.0; M.makeTranslation(m.root.position.x + s * back + k * side, m.root.position.y + Math.max(0, h), m.root.position.z + k * back - s * side); dust.setMatrixAt(i, M); }); dust.instanceMatrix.needsUpdate = true;
  }

  // ---------- 살림살이: 강아지 집, 밥그릇과 물그릇, 뼈다귀, 공 ----------
  const bone = (f, x, y, z, r = 0) => { add(cyl(0.045, 0.045, 0.34, 10).rotateZ(PI / 2), 'white', f, x, y, z, [0, r, 0]); for (const s of [-1, 1]) for (const n of [-1, 1]) { const u = s * 0.18, w = n * 0.05; add(ball(0.07, 10), 'white', f, x + Math.cos(r) * u + Math.sin(r) * w, y, z - Math.sin(r) * u + Math.cos(r) * w); } };
  const make = f => houseAt(0, 0, new THREE.Matrix4(), f), solid = {x: 0, z: 0, r: -9, y: 0, h: 1.6}, goods = []; solids.push(solid);
  const put = (g, x, z, ry = 0, y = 0, s = 1, r = 0) => { g.visible = false; scene.add(g); goods.push({g, x, z, ry, y, s, r}); return g; };
  const kennel = put(make(f => { // 빨간 지붕 강아지 집. 앞은 +z
    add(box(1.62, 0.16, 1.82, 0.04), 'dark', f, 0, 0.06, 0, undefined, 1.2); for (const s of [-1, 1]) add(slab(0.1, 0.95, 1.5), 'wood', f, s * 0.66, 0.6, 0, undefined, 1.1); add(slab(1.32, 0.95, 0.1), 'wood', f, 0, 0.6, -0.7, undefined, 1.1);
    for (const s of [-1, 1]) add(slab(0.32, 0.95, 0.1), 'wood', f, s * 0.5, 0.6, 0.7, undefined, 1.1); add(slab(0.7, 0.2, 0.1), 'wood', f, 0, 0.98, 0.7, undefined, 1.1); add(slab(1.2, 0.9, 0.04), 'ink', f, 0, 0.6, -0.6); wedge(f, 'wood', 1.4, 1.5, 1.06, 0.62); gable(f, 'red', 1.4, 1.5, 1.06, 0.62, 0.2, 0.09);
    add(box(1.0, 0.14, 1.1, 0.06), 'cloth', f, 0, 0.17, 0.05); bone(f, 0, 1.62, 0.83); add(cyl(0.03, 0.03, 0.12, 6).rotateX(PI / 2), 'brass', f, 0, 1.62, 0.79);
  }), 0, 0, 0, 0, 1, 1);
  { const n = document.createElement('canvas'); n.width = 256; n.height = 96; const tex = new THREE.CanvasTexture(n); tex.colorSpace = THREE.SRGBColorSpace; const face = mats.cloth.clone(); face.map = tex; face.color.set('#ffffff'); face.defines = {...mats.cloth.defines}; face.onBeforeCompile = mats.cloth.onBeforeCompile; face.customProgramCacheKey = () => 'boriname';
    const draw = () => { const g = n.getContext('2d'); g.fillStyle = '#fff3dc'; g.fillRect(0, 0, 256, 96); g.strokeStyle = '#c8573f'; g.lineWidth = 10; g.strokeRect(5, 5, 246, 86); g.fillStyle = '#50343f'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '700 60px "Gowun Batang", serif'; g.fillText('보리', 128, 52); tex.needsUpdate = true; }; draw(); document.fonts?.ready.then(draw);
    const p = new THREE.Mesh(new THREE.PlaneGeometry(0.62, 0.23), face); p.position.set(0, 1.28, 0.80); kennel.add(p); }
  const bowl = (key, fill) => make(f => { add(cyl(0.27, 0.33, 0.16, 26), key, f, 0, 0.09, 0); add(cyl(0.23, 0.23, 0.03, 22), fill, f, 0, 0.165, 0); if (fill === 'dark') for (let i = 0; i < 11; i++) { const a = i * 2.4, r = 0.055 * Math.sqrt(i); add(ball(0.05, 7), 'mud', f, Math.cos(a) * r, 0.19, Math.sin(a) * r); } });
  put(bowl('red', 'dark'), 0.45, 1.6); put(bowl('tint0', 'glass'), 1.15, 1.45);
  put(make(f => bone(f, 0, 0.07, 0, 0.5)), 1.75, 2.35); put(make(f => bone(f, 0, 0.07, 0, -0.9)), -0.5, 2.0); put(make(f => { add(ball(0.42, 14).scale(1, 0.34, 1), 'mud', f, 0, 0, 0); add(cyl(0.05, 0.05, 0.34, 10), 'white', f, 0.03, 0.24, 0, [0.5, 0, 0.3]); for (const s of [-1, 1]) add(ball(0.075, 10), 'white', f, -0.03 + s * 0.055, 0.41, 0.09); }), -1.6, 0.4); // 반쯤 묻어 둔 뼈다귀
  put(make(f => { add(ball(0.17, 18), 'red', f, 0, 0.16, 0); add(new THREE.TorusGeometry(0.168, 0.02, 8, 26), 'white', f, 0, 0.16, 0, [0.5, 0.4, 0]); }), 2.1, 1.75);
  c.life = life; return life;
}
