// 너구리 해시섬 3D 시제품 (1일차: 첫 배달)
// 흐름: 섬을 걸어 다니며 택배 줍기 → 플레이어가 집 번호를 고름(k % 7) → 너구리가 알아서 걸어가 배달
// 그림은 전부 코드로 만든 도형(로우폴리 + 툰 셰이딩). 특정 게임의 캐릭터·UI를 따라 하지 않는다.
import * as THREE from 'three';

// ---------- 1일차 설정 (index.html의 1일차와 같은 키·규칙) ----------
const DAY = {
  label: '1일차', name: '첫 배달', b: 7, keys: [17, 12, 22, 27, 10], who: '우체국장 펭귄',
  intro: '어서 와요, 새내기 배달부! 섬 곳곳에 택배가 떨어져 있어요. 주워 오면 배송 규칙대로 배달해 줘요: 택배 번호 % 7 = 집 번호. 집마다 택배는 하나만 둘 수 있어요.',
};
const ROOF = ['#f2a3a0', '#f6c177', '#9fd3a8', '#8fc6e8', '#c7a8e6', '#f2b6d3', '#e8d27a'];
const COL = {paper: '#fffaf0', ink: '#3a2f27', coral: '#e8604c', box: '#d9a066', tape: '#f3dcae',
  grass: '#a8d98a', sand: '#f5e6bd', sky: '#cdeff0', fur: '#9c8775', furDark: '#7d6a5a', cream: '#efe3d2'};
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);

// ---------- 렌더러·카메라·빛 ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({canvas, antialias: true});
renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
const scene = new THREE.Scene();
scene.background = new THREE.Color(COL.sky);
const camera = new THREE.PerspectiveCamera(42, 1, 0.1, 400);

scene.add(new THREE.HemisphereLight('#ffffff', '#9cc48a', 1.9));
const sun = new THREE.DirectionalLight('#fff1d6', 2.0);
sun.position.set(-14, 24, 12);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left: -20, right: 20, top: 20, bottom: -20, near: 1, far: 70});
sun.shadow.bias = -0.0006;
sun.shadow.normalBias = 0.02;
scene.add(sun);

// 툰 셰이딩: 3단계 명암
const grad = new THREE.DataTexture(new Uint8Array([150, 150, 150, 255, 210, 210, 210, 255, 255, 255, 255, 255]), 3, 1);
grad.minFilter = grad.magFilter = THREE.NearestFilter;
grad.needsUpdate = true;
const toon = color => new THREE.MeshToonMaterial({color, gradientMap: grad});

function mk(geo, color, o = {}) {
  const m = new THREE.Mesh(geo, color instanceof THREE.Material ? color : toon(color));
  m.position.set(o.x || 0, o.y || 0, o.z || 0);
  if (o.s) m.scale.set(...o.s);
  if (o.r) m.rotation.set(...o.r);
  m.castShadow = o.cast !== false;
  m.receiveShadow = true;
  (o.to || scene).add(m);
  return m;
}

// 글자 라벨(스프라이트)
function label(text, {bg = COL.paper, fg = COL.ink, border = '#e4d5b7', w = 256, h = 128, size = 64} = {}) {
  const c = document.createElement('canvas');
  c.width = w; c.height = h;
  const g = c.getContext('2d');
  g.fillStyle = bg; g.strokeStyle = border; g.lineWidth = 10;
  g.beginPath(); g.roundRect(6, 6, w - 12, h - 12, 34); g.fill(); g.stroke();
  g.fillStyle = fg; g.font = `${size}px Jua, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, w / 2, h / 2 + 4);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({map: tex}));
  s.scale.set(w / h * 0.6, 0.6, 1);
  return s;
}

// ---------- 섬과 바다 ----------
const R_GRASS = 14, R_WALK = 15.6;
const grass = mk(new THREE.CylinderGeometry(R_GRASS, R_GRASS + 0.3, 1, 72), COL.grass, {y: -0.5, cast: false});
const sand = mk(new THREE.CylinderGeometry(16.6, 17.4, 1, 72), COL.sand, {y: -0.75, cast: false});
const groundY = r => r < R_GRASS - 0.3 ? 0 : r > R_GRASS + 0.3 ? -0.25 : -0.25 * (r - (R_GRASS - 0.3)) / 0.6;

const waterU = {
  uTime: {value: 0}, uAmp: {value: reduceMotion ? 0.25 : 1},
  uDeep: {value: new THREE.Color('#3aa2b6')}, uShallow: {value: new THREE.Color('#8fe3dc')},
  uFoam: {value: new THREE.Color('#ffffff')}, uSky: {value: new THREE.Color(COL.sky)},
};
const waterGeo = new THREE.PlaneGeometry(280, 280, 200, 200);
waterGeo.rotateX(-Math.PI / 2);
const water = new THREE.Mesh(waterGeo, new THREE.ShaderMaterial({
  uniforms: waterU,
  vertexShader: `
    uniform float uTime, uAmp; varying float vH; varying vec2 vXZ;
    void main(){
      vec3 p = position;
      float h = sin(p.x*0.22 + uTime*1.1)*0.20 + sin(p.z*0.29 + uTime*0.85)*0.16 + sin((p.x+p.z)*0.55 + uTime*1.8)*0.07;
      h *= uAmp * smoothstep(16.0, 22.0, length(p.xz)) * 0.8 + uAmp * 0.2;
      p.y += h; vH = h; vXZ = p.xz;
      gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0);
    }`,
  fragmentShader: `
    uniform float uTime, uAmp; uniform vec3 uDeep, uShallow, uFoam, uSky; varying float vH; varying vec2 vXZ;
    void main(){
      float r = length(vXZ);
      vec3 c = mix(uDeep, uShallow, smoothstep(30.0, 17.0, r));
      c += vH * 0.45;
      float t = uTime * uAmp;
      float f1 = 1.0 - smoothstep(0.0, 0.42, abs(r - (17.5 + sin(t*1.3)*0.35)));
      float f2 = (1.0 - smoothstep(0.0, 0.28, abs(r - (19.0 + sin(t*1.3 + 1.6)*0.55)))) * 0.55;
      float sparkle = smoothstep(0.24, 0.32, vH) * 0.6;
      c = mix(c, uFoam, max(max(f1, f2), sparkle));
      c = mix(c, uSky, smoothstep(55.0, 130.0, r));
      gl_FragColor = vec4(c, 1.0);
      #include <colorspace_fragment>
    }`,
}));
water.position.y = -0.6;
scene.add(water);

// ---------- 장식: 나무, 바위, 꽃 ----------
const obstacles = []; // {x, z, r} 걸어서 통과 못 하는 것
function tree(x, z, s = 1) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.scale.setScalar(s); scene.add(g);
  mk(new THREE.CylinderGeometry(0.16, 0.24, 1.3, 7), '#9a6b4a', {y: 0.65, to: g});
  mk(new THREE.IcosahedronGeometry(1.05, 0), '#7cc47f', {y: 1.9, s: [1, 0.9, 1], to: g});
  mk(new THREE.IcosahedronGeometry(0.7, 0), '#93d48c', {y: 2.6, x: 0.15, to: g});
  obstacles.push({x, z, r: 0.55 * s});
}
function rock(x, z, s = 1) {
  mk(new THREE.DodecahedronGeometry(0.45 * s, 0), '#c9c3b6', {x, y: groundY(Math.hypot(x, z)) + 0.15 * s, z, s: [1, 0.65, 1]});
}
function flower(x, z, c) {
  mk(new THREE.CylinderGeometry(0.03, 0.03, 0.3, 4), '#5f9e52', {x, y: 0.15, z, cast: false});
  mk(new THREE.SphereGeometry(0.11, 8, 6), c, {x, y: 0.32, z, cast: false});
}
[[-12.2, -1.5, 1.1], [12.3, -1.2, 1.05], [-10.5, 5.5, 0.9], [10.8, 5.2, 0.95], [-4.5, -12.6, 1], [4.8, -12.8, 1.1],
 [0, -13, 0.85], [-12.6, -6.5, 0.9], [12.5, -6.8, 0.9], [-7.5, 10.5, 0.8], [7.8, 10.4, 0.85]].forEach(t => tree(...t));
[[-14.9, 3], [15.2, 2.2], [-6, 14.6], [3.2, 15.6], [9.8, 12.4]].forEach(([x, z], i) => rock(x, z, 1 + (i % 3) * 0.25));
for (let i = 0; i < 26; i++) {
  const a = i * 2.39996, r = 3 + (i * 7.3 % 9);
  const x = Math.cos(a) * r, z = Math.sin(a) * r;
  if (z < -4.5 || Math.hypot(x + 2.6, z - 3.4) < 2) continue; // 집 앞 길, 우체통 주변은 비움
  flower(x, z, ROOF[i % ROOF.length]);
}

// ---------- 집 7채 (버킷) ----------
const houses = [];
for (let i = 0; i < DAY.b; i++) {
  const a = THREE.MathUtils.degToRad(-160 + i * (140 / (DAY.b - 1)));
  const pos = new THREE.Vector3(Math.cos(a) * 9.6, 0, Math.sin(a) * 9.6);
  const dir = new THREE.Vector3(-pos.x, 0, -pos.z).normalize(); // 집 → 섬 가운데(문이 향하는 쪽)
  const g = new THREE.Group(); g.position.copy(pos); scene.add(g);
  g.lookAt(0, 0, 0); // +z(문)가 가운데를 보게
  const bodyMat = toon(COL.paper);
  const body = mk(new THREE.BoxGeometry(2.3, 1.7, 2.1), bodyMat, {y: 0.85, to: g});
  mk(new THREE.ConeGeometry(1.95, 1.35, 4), ROOF[i], {y: 2.35, r: [0, Math.PI / 4, 0], to: g});
  const doorCol = new THREE.Color(ROOF[i]).multiplyScalar(0.78);
  mk(new THREE.BoxGeometry(0.62, 1.0, 0.08), doorCol, {y: 0.5, z: 1.06, to: g});
  mk(new THREE.SphereGeometry(0.05, 6, 4), '#ffd36e', {x: 0.18, y: 0.5, z: 1.12, to: g});
  mk(new THREE.BoxGeometry(0.5, 0.42, 0.06), '#bfe6f2', {x: -0.72, y: 1.05, z: 1.06, to: g});
  mk(new THREE.BoxGeometry(0.5, 0.42, 0.06), '#bfe6f2', {x: 0.72, y: 1.05, z: 1.06, to: g});
  mk(new THREE.BoxGeometry(1.2, 0.06, 0.7), '#d8c7a3', {y: 0.03, z: 1.4, to: g, cast: false}); // 현관 발판
  const sign = label(`${i}번`, {bg: ROOF[i], border: '#ffffff'});
  sign.position.set(0, 3.55, 0); sign.scale.multiplyScalar(1.7); g.add(sign);
  g.traverse(o => { o.userData.house = i; });
  houses.push({i, g, pos, dir, bodyMat, door: pos.clone().addScaledVector(dir, 2.5), porch: pos.clone().addScaledVector(dir, 1.45)});
  obstacles.push({x: pos.x, z: pos.z, r: 1.7});
}

// ---------- 우체통과 우체국장 펭귄 ----------
{
  const pb = new THREE.Group(); pb.position.set(-2.6, 0, 3.4); scene.add(pb);
  mk(new THREE.CylinderGeometry(0.08, 0.08, 0.6, 6), '#6b5a4c', {y: 0.3, to: pb});
  mk(new THREE.BoxGeometry(0.7, 0.55, 0.5), COL.coral, {y: 0.85, to: pb});
  mk(new THREE.CylinderGeometry(0.35, 0.35, 0.5, 12, 1, false, 0, Math.PI), COL.coral, {y: 1.12, r: [0, 0, Math.PI / 2], to: pb});
  mk(new THREE.BoxGeometry(0.4, 0.06, 0.02), COL.ink, {y: 0.95, z: 0.26, to: pb});
  obstacles.push({x: -2.6, z: 3.4, r: 0.5});
}
const penguin = new THREE.Group(); penguin.position.set(-3.9, 0, 2.7); scene.add(penguin);
{
  const p = penguin;
  mk(new THREE.SphereGeometry(0.5, 16, 12), '#34465c', {y: 0.62, s: [1, 1.25, 0.95], to: p});
  mk(new THREE.SphereGeometry(0.38, 16, 12), '#ffffff', {y: 0.58, z: 0.22, s: [1, 1.2, 0.7], to: p});
  mk(new THREE.SphereGeometry(0.36, 16, 12), '#34465c', {y: 1.32, to: p});
  mk(new THREE.SphereGeometry(0.22, 12, 10), '#ffffff', {y: 1.3, z: 0.18, s: [1.2, 0.9, 0.7], to: p});
  for (const sx of [-1, 1]) {
    mk(new THREE.SphereGeometry(0.05, 8, 6), '#1b1b1b', {x: 0.1 * sx, y: 1.38, z: 0.32, to: p});
    mk(new THREE.SphereGeometry(0.16, 10, 8), '#34465c', {x: 0.48 * sx, y: 0.7, s: [0.35, 1, 0.7], r: [0, 0, -0.3 * sx], to: p});
    mk(new THREE.SphereGeometry(0.12, 8, 6), '#f6a54a', {x: 0.17 * sx, y: 0.06, z: 0.12, s: [1, 0.4, 1.4], to: p});
  }
  mk(new THREE.ConeGeometry(0.08, 0.2, 8), '#f6a54a', {y: 1.27, z: 0.4, r: [Math.PI / 2, 0, 0], to: p});
  mk(new THREE.CylinderGeometry(0.27, 0.3, 0.2, 16), '#2b3f7a', {y: 1.66, to: p}); // 우체국장 모자
  mk(new THREE.CylinderGeometry(0.31, 0.31, 0.05, 16), '#ffd36e', {y: 1.58, to: p});
  p.lookAt(-1, 0, 9); // 섬 남쪽(카메라·너구리 쪽)을 보게
  obstacles.push({x: -3.9, z: 2.7, r: 0.55});
}

// ---------- 배달부 너구리 (우리만의 디자인: 파란 우체부 모자 + 빨간 배달 가방) ----------
const rac = new THREE.Group(); scene.add(rac);
const racParts = {};
{
  const r = rac;
  mk(new THREE.SphereGeometry(0.55, 20, 16), COL.fur, {y: 0.78, s: [1, 1.05, 0.9], to: r});
  mk(new THREE.SphereGeometry(0.4, 16, 12), COL.cream, {y: 0.72, z: 0.27, s: [1, 1.1, 0.6], to: r});
  racParts.legs = [-1, 1].map(sx => {
    const pivot = new THREE.Group(); pivot.position.set(0.22 * sx, 0.4, 0); r.add(pivot);
    mk(new THREE.CylinderGeometry(0.12, 0.13, 0.36, 10), '#5a4a3e', {y: -0.17, to: pivot});
    mk(new THREE.SphereGeometry(0.15, 10, 8), '#5a4a3e', {y: -0.34, z: 0.05, s: [1, 0.6, 1.3], to: pivot});
    return pivot;
  });
  racParts.arms = [-1, 1].map(sx => {
    const pivot = new THREE.Group(); pivot.position.set(0.5 * sx, 1.0, 0.05); r.add(pivot);
    mk(new THREE.SphereGeometry(0.15, 10, 8), COL.furDark, {y: -0.12, s: [0.9, 1.4, 0.9], to: pivot});
    return pivot;
  });
  const head = new THREE.Group(); head.position.y = 1.55; r.add(head); racParts.head = head;
  mk(new THREE.SphereGeometry(0.52, 22, 18), COL.fur, {to: head});
  mk(new THREE.SphereGeometry(0.3, 16, 12), COL.ink, {y: 0.04, z: 0.33, s: [1.6, 0.55, 0.65], to: head}); // 눈가 마스크
  mk(new THREE.SphereGeometry(0.21, 14, 10), COL.cream, {y: -0.17, z: 0.42, s: [1.05, 0.8, 0.85], to: head});
  mk(new THREE.SphereGeometry(0.075, 10, 8), '#241c17', {y: -0.08, z: 0.62, to: head});
  for (const sx of [-1, 1]) {
    mk(new THREE.SphereGeometry(0.1, 10, 8), '#ffffff', {x: 0.17 * sx, y: 0.06, z: 0.47, to: head});
    mk(new THREE.SphereGeometry(0.055, 8, 6), '#111111', {x: 0.17 * sx, y: 0.06, z: 0.55, to: head});
    mk(new THREE.ConeGeometry(0.17, 0.32, 8), COL.furDark, {x: 0.4 * sx, y: 0.38, r: [0, 0, -0.55 * sx], to: head});
    mk(new THREE.SphereGeometry(0.09, 8, 6), '#f2b6b0', {x: 0.3 * sx, y: -0.16, z: 0.4, s: [1, 0.6, 0.5], to: head, cast: false});
  }
  mk(new THREE.CylinderGeometry(0.4, 0.45, 0.24, 24), '#3e7cc4', {y: 0.46, to: head}); // 우체부 모자
  mk(new THREE.BoxGeometry(0.62, 0.05, 0.32), '#2f5f99', {y: 0.36, z: 0.42, to: head});
  mk(new THREE.SphereGeometry(0.08, 10, 8), '#ffd36e', {y: 0.5, z: 0.42, s: [1, 1, 0.5], to: head});
  const strap = new THREE.Group(); strap.position.y = 0.85; strap.rotation.z = 0.75; r.add(strap);
  mk(new THREE.TorusGeometry(0.6, 0.04, 6, 28), COL.coral, {r: [Math.PI / 2, 0, 0], s: [1, 0.82, 1], to: strap});
  mk(new THREE.BoxGeometry(0.2, 0.38, 0.4), COL.coral, {x: 0.58, y: 0.55, z: 0.05, to: r}); // 배달 가방
  mk(new THREE.BoxGeometry(0.22, 0.14, 0.42), '#f08a77', {x: 0.59, y: 0.68, z: 0.05, to: r});
  const tail = new THREE.Group(); tail.position.set(0, 0.62, -0.45); tail.rotation.x = 0.55; r.add(tail); racParts.tail = tail;
  for (let i = 0; i < 5; i++) mk(new THREE.SphereGeometry(0.2 - i * 0.015, 12, 10), i % 2 ? COL.ink : COL.fur, {z: -0.2 * i, s: [1, 1, 1.1], to: tail});
}

// ---------- 택배 ----------
const PARCEL_SPOTS = [[25, 15.0], [62, 11.2], [96, 15.2], [128, 11.6], [158, 14.8]]; // [각도°, 반지름] 섬 남쪽
let parcels = [];
function makeParcel(k) {
  const g = new THREE.Group();
  const box = new THREE.Group(); g.add(box);
  mk(new THREE.BoxGeometry(0.7, 0.55, 0.7), COL.box, {y: 0.28, to: box});
  mk(new THREE.BoxGeometry(0.16, 0.57, 0.72), COL.tape, {y: 0.28, to: box});
  mk(new THREE.BoxGeometry(0.72, 0.57, 0.16), COL.tape, {y: 0.28, to: box});
  const tag = label(String(k), {bg: COL.box, fg: '#3a2a17', border: '#fff4dd', size: 76});
  tag.position.y = 1.05; tag.scale.multiplyScalar(1.25); g.add(tag);
  return {g, box, tag};
}
function spawnParcels() {
  parcels = DAY.keys.map((k, n) => {
    const [deg, r] = PARCEL_SPOTS[n], a = THREE.MathUtils.degToRad(deg);
    const p = {k, ...makeParcel(k), state: 'ground', seed: n * 1.7};
    p.g.position.set(Math.cos(a) * r, groundY(r), Math.sin(a) * r);
    p.g.rotation.y = n * 0.9;
    scene.add(p.g);
    return p;
  });
}

// ---------- 말풍선 (HTML을 3D 위치에 띄움) ----------
const bubbles = [];
function bubble(anchor, text, ms = 2200) {
  const el = document.createElement('div');
  el.className = 'bubble'; el.textContent = text;
  $('#bubbles').append(el);
  const b = {el, anchor: anchor.clone(), until: performance.now() + ms};
  bubbles.push(b);
  return b;
}
const tmpV = new THREE.Vector3();
function updateBubbles(now) {
  for (let n = bubbles.length - 1; n >= 0; n--) {
    const b = bubbles[n];
    if (now > b.until) { b.el.remove(); bubbles.splice(n, 1); continue; }
    tmpV.copy(b.anchor).project(camera);
    b.el.style.left = `${(tmpV.x * 0.5 + 0.5) * innerWidth}px`;
    b.el.style.top = `${(-tmpV.y * 0.5 + 0.5) * innerHeight}px`;
  }
}

// ---------- 축하 꽃가루 ----------
const bits = [];
function confetti(at) {
  if (reduceMotion) return;
  for (let n = 0; n < 28; n++) {
    const m = mk(new THREE.BoxGeometry(0.12, 0.12, 0.03), ROOF[n % ROOF.length], {cast: false});
    m.position.copy(at);
    const a = Math.random() * Math.PI * 2, s = 2 + Math.random() * 2.5;
    bits.push({m, v: new THREE.Vector3(Math.cos(a) * s * 0.5, 5 + Math.random() * 3, Math.sin(a) * s * 0.5), life: 1.4});
  }
}

// ---------- 게임 상태 ----------
// state: intro → roam(돌아다니기) → choose(집 고르기) → auto(자동 배달) → result(대화) → roam … → clear | dead
const G = {state: 'intro', hp: 3, steps: 0, done: 0, T: Array(DAY.b).fill(null), carry: null, wrong: 0, target: -1, fast: false};
const porchParcels = [];

function hud() {
  $('#prog').textContent = G.state === 'clear' ? `${DAY.label} 완료` : `${DAY.label} · 택배 ${G.done}/${DAY.keys.length}`;
  $('#steps').textContent = G.steps;
  $('#hp').innerHTML = '기운' + [0, 1, 2].map(n => `<i class="${n < G.hp ? '' : 'off'}"></i>`).join('');
}

function talk(who, html, buttons) {
  $('#who').textContent = who;
  $('#say').innerHTML = html;
  $('#tbtns').innerHTML = '';
  buttons.forEach(([text, fn, alt]) => {
    const b = document.createElement('button');
    b.className = 'nb' + (alt ? ' alt' : ''); b.textContent = text;
    b.onclick = () => { $('#talk').hidden = true; fn(); };
    $('#tbtns').append(b);
  });
  $('#talk').hidden = false;
  $('#tbtns button')?.focus({preventScroll: true});
}

$('#nums').innerHTML = ROOF.map((c, i) => `<button style="--r:${c}" data-n="${i}" aria-label="${i}번 집">${i}</button>`).join('');
$('#nums').addEventListener('click', e => { const b = e.target.closest('[data-n]'); if (b) choose(+b.dataset.n); });

function showAsk() {
  $('#askK').textContent = G.carry.k;
  $('#hint').textContent = hintText();
  $('#ask').hidden = false;
  $('#help').hidden = true;
}
function hintText() {
  const k = G.carry.k;
  if (G.wrong === 0) return '';
  if (G.wrong === 1) return `${k}을(를) 7로 나눈 나머지를 구해봐요.`;
  return `${k} = 7 × ${Math.floor(k / 7)} + ? → 남는 수가 집 번호예요.`;
}

function pick(p) {
  p.state = 'carried';
  G.carry = p; G.wrong = 0; G.state = 'choose';
  rac.add(p.g);
  p.g.position.set(0, 2.25, 0.05);
  p.g.rotation.set(0, 0, 0);
  p.tag.position.y = 1.2;
  moveTarget = null;
  showAsk();
}

function choose(i) {
  if (G.state !== 'choose') return;
  $('#ask').hidden = true;
  G.target = i; G.state = 'auto';
  setHover(-1);
  autoPath = [houses[i].door.clone()];
  $('#ff').hidden = false;
}

function arrive() {
  $('#ff').hidden = true;
  G.fast = false; $('#ff').textContent = '빨리감기 ▶▶';
  const H = houses[G.target], k = G.carry.k, h = k % DAY.b, top = H.pos.clone().setY(4.6);
  faceTo(H.pos);
  if (G.target !== h) {
    G.hp--; G.wrong++;
    bubble(top, '우리 집 택배가 아니에요!', 3500);
    hud();
    if (G.hp <= 0) {
      G.state = 'dead';
      talk(DAY.who, '기운이 다 떨어졌어요. 집에서 한숨 자고 다시 해봐요!', [['다시 하기', resetDay]]);
      return;
    }
    G.state = 'result';
    talk(DAY.who, `${G.target}번 집이 아니었어요. ${hintText()}`, [['다시 고르기', () => { G.state = 'choose'; showAsk(); }]]);
    return;
  }
  const p = G.carry; G.carry = null;
  G.done++;
  if (G.T[h] == null) {
    G.T[h] = k; G.steps++;
    rac.remove(p.g); scene.add(p.g);
    p.g.position.copy(H.porch).setY(0.02); p.g.rotation.set(0, Math.atan2(H.dir.x, H.dir.z), 0);
    p.tag.position.y = 1.05; p.state = 'porch'; porchParcels.push(p);
    confetti(H.porch.clone().setY(1));
    bubble(top, '고마워요!', 3000);
    G.state = 'result';
    talk(DAY.who, `정답! <span class="mono">${k} % 7 = ${h}</span> → ${h}번 집 배달 완료.`, [[next(), afterDelivery]]);
  } else {
    rac.remove(p.g); p.state = 'gone';
    bubble(top, `벌써 ${G.T[h]}번 택배가 있어요`, 3500);
    G.state = 'result';
    talk(DAY.who, `정답! 그런데 <span class="mono">${k} % 7 = ${h}</span>인데 ${h}번 집엔 이미 ${G.T[h]}번 택배가 있어요. <b>충돌!</b> 이 택배는 우체국에 맡겨 둘게요. 내일은 옆집에 맡기는 법을 배워요.`, [[next(), afterDelivery]]);
  }
  hud();
}
const next = () => G.done >= DAY.keys.length ? '오늘 배달 마무리 ▶' : '계속 배달하기 ▶';
function afterDelivery() {
  if (G.done < DAY.keys.length) { G.state = 'roam'; $('#help').hidden = false; return; }
  G.state = 'clear'; hud();
  talk(DAY.who, `${DAY.label} 배달 끝! 오늘 걸음 <b>${G.steps}</b>걸음, 남은 기운 <b>${G.hp}</b>. 2일차(옆집 맡기기)는 3D로 준비 중이에요.`,
    [['다시 하기', resetDay], ['2D 버전으로', () => { location.href = 'index.html'; }, true]]);
}

function resetDay() {
  for (const p of parcels) p.g.removeFromParent();
  porchParcels.length = 0;
  for (const b of bubbles) b.el.remove();
  bubbles.length = 0;
  Object.assign(G, {state: 'roam', hp: 3, steps: 0, done: 0, T: Array(DAY.b).fill(null), carry: null, wrong: 0, target: -1, fast: false});
  rac.position.set(0, 0, 4.5); rac.rotation.y = 0; moveTarget = null; autoPath = [];
  $('#ask').hidden = $('#talk').hidden = $('#ff').hidden = true; $('#help').hidden = false;
  spawnParcels(); hud();
}

$('#ff').addEventListener('click', () => {
  G.fast = !G.fast;
  $('#ff').textContent = G.fast ? '보통 속도 ▶' : '빨리감기 ▶▶';
});

// ---------- 입력 ----------
const keys = new Set();
addEventListener('keydown', e => {
  if (!$('#talk').hidden && (e.key === 'Enter' || e.key === ' ') && document.activeElement?.tagName !== 'BUTTON') {
    $('#tbtns button')?.click(); e.preventDefault(); return;
  }
  if (G.state === 'choose' && /^[0-6]$/.test(e.key)) { choose(+e.key); return; }
  keys.add(e.key.toLowerCase());
  if (e.key.startsWith('Arrow')) e.preventDefault();
});
addEventListener('keyup', e => keys.delete(e.key.toLowerCase()));
addEventListener('blur', () => keys.clear());

const ray = new THREE.Raycaster(), ndc = new THREE.Vector2();
let moveTarget = null, autoPath = [], downAt = null;
const houseMeshes = () => houses.map(h => h.g);
function cast(e, objs) {
  ndc.set(e.clientX / innerWidth * 2 - 1, -(e.clientY / innerHeight) * 2 + 1);
  ray.setFromCamera(ndc, camera);
  return ray.intersectObjects(objs, true);
}
let hover = -1;
function setHover(i) {
  if (hover === i) return;
  if (hover >= 0) houses[hover].bodyMat.emissive.setHex(0x000000);
  hover = i;
  if (i >= 0) houses[i].bodyMat.emissive.set('#5a3a10');
  canvas.style.cursor = i >= 0 ? 'pointer' : '';
}
canvas.addEventListener('pointerdown', e => { downAt = {x: e.clientX, y: e.clientY}; });
canvas.addEventListener('pointermove', e => {
  if (G.state !== 'choose' || e.pointerType === 'touch') return;
  const hit = cast(e, houseMeshes())[0];
  setHover(hit ? hit.object.userData.house : -1);
});
canvas.addEventListener('pointerup', e => {
  if (!downAt || Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y) > 12) return;
  downAt = null;
  if (G.state === 'choose') {
    const hit = cast(e, houseMeshes())[0];
    if (hit) choose(hit.object.userData.house);
    return;
  }
  if (G.state !== 'roam') return;
  const p = parcels.find(p => p.state === 'ground' && cast(e, [p.g]).length);
  if (p) { moveTarget = p.g.position.clone(); return; }
  const hit = cast(e, [grass, sand])[0];
  if (hit) moveTarget = hit.point.clone();
});

// ---------- 이동·충돌 ----------
function collide(p) {
  for (const o of obstacles) {
    const dx = p.x - o.x, dz = p.z - o.z, d = Math.hypot(dx, dz), min = o.r + 0.42;
    if (d < min && d > 1e-4) { p.x = o.x + dx / d * min; p.z = o.z + dz / d * min; }
  }
  const r = Math.hypot(p.x, p.z);
  if (r > R_WALK) { p.x *= R_WALK / r; p.z *= R_WALK / r; }
}
function faceTo(v) { racYaw = Math.atan2(v.x - rac.position.x, v.z - rac.position.z); }
let racYaw = 0, walkPhase = 0;

function step(dt, t) {
  let move = new THREE.Vector3();
  let speed = 0;
  if (G.state === 'roam') {
    const kx = (keys.has('d') || keys.has('arrowright') ? 1 : 0) - (keys.has('a') || keys.has('arrowleft') ? 1 : 0);
    const kz = (keys.has('s') || keys.has('arrowdown') ? 1 : 0) - (keys.has('w') || keys.has('arrowup') ? 1 : 0);
    if (kx || kz) { move.set(kx, 0, kz).normalize(); moveTarget = null; }
    else if (moveTarget) {
      move.subVectors(moveTarget, rac.position).setY(0);
      if (move.length() < 0.15) { moveTarget = null; move.set(0, 0, 0); } else move.normalize();
    }
    speed = move.lengthSq() ? 5 : 0;
  } else if (G.state === 'auto' && autoPath.length) {
    move.subVectors(autoPath[0], rac.position).setY(0);
    const d = move.length(), sp = 7 * (G.fast ? 2.5 : 1); // 자동 배달은 직접 걷기보다 빠르게
    if (d < sp * dt) { rac.position.x = autoPath[0].x; rac.position.z = autoPath[0].z; autoPath.shift(); move.set(0, 0, 0); if (!autoPath.length) arrive(); }
    else { move.normalize(); speed = sp; }
  }
  if (speed) {
    rac.position.addScaledVector(move, speed * dt);
    if (G.state === 'roam') collide(rac.position);
    racYaw = Math.atan2(move.x, move.z);
    walkPhase += dt * speed * 2.2;
  }
  rac.position.y = groundY(Math.hypot(rac.position.x, rac.position.z));
  // 몸 돌리기(가장 가까운 방향으로)
  let dy = racYaw - rac.rotation.y;
  dy = Math.atan2(Math.sin(dy), Math.cos(dy));
  rac.rotation.y += dy * Math.min(1, dt * 12);
  // 걷기·숨쉬기 애니메이션
  const walking = speed > 0;
  const sw = walking ? Math.sin(walkPhase) : 0;
  racParts.legs[0].rotation.x = sw * 0.7; racParts.legs[1].rotation.x = -sw * 0.7;
  const carrying = !!G.carry;
  racParts.arms.forEach((a, n) => { a.rotation.x = carrying ? -2.6 : (n ? sw : -sw) * 0.5; a.rotation.z = carrying ? (n ? 0.35 : -0.35) : 0; });
  rac.children[0].position.y = 0.78 + (walking ? Math.abs(Math.sin(walkPhase)) * 0.07 : Math.sin(t * 2) * 0.015);
  racParts.head.position.y = 1.55 + (walking ? Math.abs(Math.sin(walkPhase)) * 0.07 : Math.sin(t * 2) * 0.02);
  racParts.tail.rotation.y = Math.sin(t * (walking ? 9 : 2.5)) * (walking ? 0.35 : 0.18);

  // 줍기
  if (G.state === 'roam') {
    for (const p of parcels) {
      if (p.state === 'ground' && rac.position.distanceTo(p.g.position) < 1.05) { pick(p); break; }
    }
  }
}

// ---------- 카메라 ----------
const camPos = new THREE.Vector3(0, 14, 18), camLook = new THREE.Vector3(0, 0, 0);
function updateCamera(dt) {
  // 집 고를 때만 집 7채를 한눈에, 자동 배달·결과는 너구리를 따라감
  const overview = G.state === 'choose';
  // 세로 화면(폰)에서는 좌우가 좁으니 더 멀리서 봄. 한눈에 볼 때는 집 7채가 다 들어오게
  const portrait = Math.max(1, overview ? Math.min(2.9, 1.3 / camera.aspect) : Math.min(1.8, 1.15 / camera.aspect));
  const look = overview ? new THREE.Vector3(0, 0, -3.2) : rac.position.clone().add(new THREE.Vector3(0, 1, 0));
  const pos = overview ? new THREE.Vector3(0, 21 * portrait, 9 + 6 * portrait) : look.clone().add(new THREE.Vector3(0, 13.5 * portrait, 14.5 * portrait));
  const k = 1 - Math.exp(-dt * (overview ? 2.5 : 4));
  camPos.lerp(pos, k); camLook.lerp(look, k);
  camera.position.copy(camPos); camera.lookAt(camLook);
}

function resize() {
  renderer.setSize(innerWidth, innerHeight, false);
  camera.aspect = innerWidth / innerHeight;
  camera.updateProjectionMatrix();
}
addEventListener('resize', resize);

// ---------- 시작 ----------
const clock = new THREE.Clock();
function loop() {
  const dt = Math.min(clock.getDelta(), 0.05), t = clock.elapsedTime, now = performance.now();
  waterU.uTime.value = t;
  step(dt, t);
  for (const p of parcels) if (p.state === 'ground') {
    p.box.position.y = 0.05 + Math.abs(Math.sin(t * 2 + p.seed)) * (reduceMotion ? 0 : 0.18);
    p.box.rotation.y = t * 0.6 + p.seed;
  }
  for (let n = bits.length - 1; n >= 0; n--) {
    const b = bits[n];
    b.life -= dt; b.v.y -= 14 * dt;
    b.m.position.addScaledVector(b.v, dt); b.m.rotation.x += dt * 8; b.m.rotation.z += dt * 6;
    if (b.life <= 0) { b.m.removeFromParent(); b.m.geometry.dispose(); bits.splice(n, 1); }
  }
  penguin.position.y = Math.abs(Math.sin(t * 1.6)) * 0.05;
  updateCamera(dt);
  renderer.render(scene, camera);
  updateBubbles(now);
  requestAnimationFrame(loop);
}

async function start() {
  try { await Promise.race([document.fonts.load('64px Jua'), new Promise(r => setTimeout(r, 2500))]); } catch {}
  resize();
  rac.position.set(0, 0, 4.5);
  spawnParcels();
  hud();
  updateCamera(1);
  $('#loading').hidden = true;
  window.__island = true;
  loop();
  talk(DAY.who, DAY.intro, [['좋아요, 배달하러 가요!', () => {
    G.state = 'roam';
    bubble(penguin.position.clone().setY(2.6), '택배를 주워 와요!', 2200);
  }]]);
}
start();

// 브라우저 확인·디버깅용 (게임 진행에는 쓰지 않음)
window.__game = {G, houses, parcels: () => parcels, rac};
