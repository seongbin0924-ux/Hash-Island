// 생기의 섬 (오픈월드 시제품): 너구리가 넓은 섬을 여행하며 씨앗을 마을에 심으면 마을마다 큰 나무가 자란다.
// 해싱: h(k) = k % 7, 마을이 차 있으면 다음 번호 마을로(선형 탐사). 정답은 js/hashing.js의 probe()로만 구한다.
// 그림은 전부 코드로 만든다. 장르의 느낌만 참고하고 특정 게임의 그림·캐릭터·UI는 따라 하지 않는다.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {probe} from './hashing.js';
import {B, U, H, slope, spots, angle, env, rnd, buildLand, canvasTex} from './world-land.js';
import {buildLife} from './world-life.js';
import {buildGiants, buildRite} from './world-trees.js';

const KEYS = [1, 4, 5, 8, 15, 10]; // 강의자료 선형 탐사 예제 (b = 7)
const TINT = ['#ff8a7a', '#ffb648', '#7fdc8c', '#62c6ff', '#b79bff', '#ff9ccb', '#ffe05c']; // 마을 색
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s), {lerp, smoothstep, clamp} = THREE.MathUtils;
const V3 = (x, y, z) => new THREE.Vector3(x, y, z);

const canvas = $('#c'), renderer = new THREE.WebGLRenderer({canvas, powerPreference: 'high-performance'});
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.22;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, 0.3, 6000);
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1), sun = new THREE.DirectionalLight('#ffffff', 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 420}); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12; sun.shadow.radius = 2.5;
scene.add(hemi, sun, sun.target);
const solids = [];

// ---------- 하루의 빛: 심은 씨앗 수에 따라 아침 → 낮 → 노을로 천천히 흐름 ----------
const C = (r, g, b) => new THREE.Color(r, g, b);
const LIGHT = [ // [해 높이°, 해 방위°, 햇빛, 천정, 지평선, 그늘빛, 땅빛, 밤 불빛]
  [17, 118, C(3.7, 2.7, 1.7), C(0.08, 0.27, 0.66), C(0.74, 0.70, 0.62), C(0.62, 0.72, 0.95), C(0.34, 0.33, 0.20), 0.1],
  [40, 70, C(3.6, 3.1, 2.4), C(0.07, 0.24, 0.62), C(0.50, 0.68, 0.84), C(0.62, 0.78, 1.0), C(0.34, 0.36, 0.20), 0],
  [38, 20, C(3.6, 3.05, 2.3), C(0.07, 0.24, 0.60), C(0.52, 0.68, 0.82), C(0.62, 0.78, 1.0), C(0.34, 0.36, 0.20), 0],
  [24, -20, C(3.6, 2.6, 1.55), C(0.09, 0.25, 0.56), C(0.72, 0.68, 0.60), C(0.64, 0.72, 0.95), C(0.36, 0.33, 0.2), 0.1],
  [13, -48, C(3.6, 1.95, 0.85), C(0.13, 0.24, 0.50), C(0.95, 0.58, 0.30), C(0.66, 0.62, 0.85), C(0.38, 0.28, 0.18), 0.35],
  [8, -66, C(3.7, 1.75, 0.72), C(0.10, 0.17, 0.44), C(0.98, 0.50, 0.27), C(0.56, 0.50, 0.80), C(0.30, 0.22, 0.2), 0.7],
  [4.5, -80, C(3.0, 1.25, 0.55), C(0.07, 0.11, 0.34), C(0.86, 0.42, 0.28), C(0.40, 0.42, 0.78), C(0.18, 0.16, 0.22), 1],
];
let hour = 0, hush = 0; const NIGHT = C(0.012, 0.022, 0.075), DUSK = C(0.10, 0.11, 0.24), DUST = C(0.60, 0.49, 0.37), sunDir = U.uSun.value;
function light(h) {
  const i = Math.min(LIGHT.length - 2, Math.floor(h)), f = h - i, a = LIGHT[i], b = LIGHT[i + 1], el = lerp(a[0], b[0], f) * Math.PI / 180, az = lerp(a[1], b[1], f) * Math.PI / 180;
  sunDir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el) * -1).normalize();
  U.uSunC.value.copy(a[2]).lerp(b[2], f).multiplyScalar(0.33); U.uZen.value.copy(a[3]).lerp(b[3], f); U.uHor.value.copy(a[4]).lerp(b[4], f); U.uGlow.value = lerp(a[7], b[7], f);
  const dust = 1 - Math.min(1, h / 5); U.uHor.value.lerp(DUST, dust * 0.5); U.uZen.value.lerp(DUST, dust * 0.34); // 황폐할수록 먼지 낀 하늘
  if (hush) { U.uZen.value.lerp(NIGHT, hush * 0.9); U.uHor.value.lerp(DUSK, hush * 0.86); U.uSunC.value.multiplyScalar(1 - hush * 0.9); } // 나무가 솟는 동안은 잠깐 밤처럼 고요해짐
  sun.color.copy(a[2]).lerp(b[2], f); sun.intensity = 1.45 * (1 - 0.85 * hush); hemi.color.copy(a[5]).lerp(b[5], f); hemi.groundColor.copy(a[6]).lerp(b[6], f); hemi.intensity = 1.55 * (1 - 0.55 * hush); U.uGlow.value = Math.max(U.uGlow.value, hush);
}
light(0);
const world = buildLand(scene, solids);

// ---------- 질감 ----------
const speck = (g, n, k, c) => { for (let i = 0; i < k; i++) { g.fillStyle = `rgba(${c},${rnd() * 0.16})`; g.beginPath(); g.ellipse(rnd() * n, rnd() * n, 2 + rnd() * 16, 1 + rnd() * 7, rnd() * 3, 0, 7); g.fill(); } };
const TEX = {
  wall: canvasTex(256, (g, n) => { g.fillStyle = '#f6ecd9'; g.fillRect(0, 0, n, n); g.globalAlpha = 0.35; speck(g, n, 120, '150,120,80'); speck(g, n, 90, '255,255,255'); }),
  tile: canvasTex(256, (g, n) => { g.fillStyle = '#5c5c5c'; g.fillRect(0, 0, n, n); for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { const l = 175 + rnd() * 80; g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.roundRect(x * 36 + (y % 2) * 18 + 1, y * 32 - 8, 33, 38, [0, 0, 13, 13]); g.fill(); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x * 36 + (y % 2) * 18, y * 32 - 1, 36, 4); } }),
  wood: canvasTex(256, (g, n) => { for (let x = 0; x < 4; x++) { const l = rnd() * 25; g.fillStyle = `rgb(${168 + l},${122 + l},${82 + l})`; g.fillRect(x * 64, 0, 62, n); g.fillStyle = '#4a3020'; g.fillRect(x * 64 + 61, 0, 3, n); } for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(70,40,20,${rnd() * 0.3})`; g.beginPath(); const x = rnd() * n; g.moveTo(x, 0); g.bezierCurveTo(x + 5, n / 3, x - 5, n / 1.5, x, n); g.stroke(); } }),
  stone: canvasTex(256, (g, n) => { g.fillStyle = '#776d60'; g.fillRect(0, 0, n, n); for (let y = 0; y < 6; y++) for (let x = -1; x < 5; x++) { const l = rnd() * 45, w = 50 + rnd() * 8; g.fillStyle = `rgb(${165 + l},${155 + l},${138 + l})`; g.beginPath(); g.roundRect(x * 58 + (y % 2) * 28 + 3, y * 42.7 + 3, w, 37, 10); g.fill(); } speck(g, n, 120, '60,55,40'); }),
};
// 건물 재질: 황폐한 마을은 빛바랜 색에 불이 꺼져 있고, 살아나면 제 색과 불빛이 돌아옴
const town = (m, key) => env(m, 't' + key, s => {
  s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvW = (modelMatrix*vec4(transformed,1.0)).xz;');
  s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vW;').replace('#include <color_fragment>', '#include <color_fragment>\nfloat al = alive(vW); diffuseColor.rgb = mix((vec3(dot(diffuseColor.rgb,vec3(0.3,0.6,0.1)))*0.85+diffuseColor.rgb*0.15)*vec3(0.74,0.63,0.51)*(0.7+0.5*texture2D(uN,vW/6.0).a),diffuseColor.rgb,al);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= al;');
});
const mats = {}, bins = {}; // 건물은 재질별로 한 덩어리로 합쳐 그림
const mat = (key, tex, color, o = {}) => (mats[key] ??= town(new THREE.MeshStandardMaterial({color, map: tex, bumpMap: tex, bumpScale: 2.2, roughness: 0.92, ...o}), !!tex));
mat('wall', TEX.wall, '#fff4e2'); mat('wood', TEX.wood, '#c99a6c'); mat('dark', TEX.wood, '#9a6b48'); mat('stone', TEX.stone, '#efe4d0'); mat('white', null, '#fff7ea'); mat('metal', null, '#46504e', {roughness: 0.5, metalness: 0.4}); mat('leaf', null, '#4f8a35'); mat('brass', null, '#ffc94d', {roughness: 0.35, metalness: 0.5});
TINT.forEach((c, i) => { const q = new THREE.Color(c); q.offsetHSL(0, -0.42, -0.2); mat('roof' + i, TEX.tile, q); mat('tint' + i, null, c); });
const lampMat = mats.lamp = town(new THREE.MeshStandardMaterial({color: '#fff0c4', emissive: '#ffb54a', roughness: 0.4}), false);
const M4 = new THREE.Matrix4();
function add(g, key, frame, x = 0, y = 0, z = 0, r = [0, 0, 0], uv = 0) {
  if (g.index) g = g.toNonIndexed(); else g = g.clone();
  if (uv) { const n = g.attributes.normal, p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay > ax && ay > az) t.setXY(i, p.getX(i) / uv, p.getZ(i) / uv); else if (ax > az) t.setXY(i, p.getZ(i) / uv, p.getY(i) / uv); else t.setXY(i, p.getX(i) / uv, p.getY(i) / uv); } }
  g.applyMatrix4(M4.makeRotationFromEuler(new THREE.Euler(...r)).setPosition(x, y, z)).applyMatrix4(frame);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  (bins[key] ??= []).push(g);
}
const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 12) => new THREE.SphereGeometry(r, n, n * 0.7 | 0);
const frameAt = (x, z, ry, y = H(x, z)) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
const inner = (f, x, y, z, ry = 0) => f.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));

// 돌 기단 + 회벽 + 나무 골조 + 기와 지붕 집
function house(f, roof, w = 5, h = 3.2, d = 4.4, upper = false) {
  add(box(w + 0.5, 1.3, d + 0.5, 0.12), 'stone', f, 0, 0.15, 0, undefined, 2.4);
  add(box(w, h, d, 0.06), 'wall', f, 0, 0.6 + h / 2, 0, undefined, 3);
  let top = 0.6 + h;
  if (upper) { add(box(w + 0.5, h * 0.75, d + 0.5, 0.06), 'wall', f, 0, top + h * 0.375, 0, undefined, 3); for (let i = -2; i <= 2; i++) add(box(0.2, 0.2, d + 0.9), 'dark', f, i * w * 0.22, top, 0, undefined, 1.5); }
  const W2 = upper ? w + 0.5 : w, D2 = upper ? d + 0.5 : d, y0 = upper ? top : 0.6, y1 = upper ? top + h * 0.75 : top; top = y1;
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) { add(box(0.24, y1 - y0, 0.24), 'dark', f, sx * W2 / 2, (y0 + y1) / 2, sz * D2 / 2, undefined, 1.5); if (upper) add(box(0.24, h, 0.24), 'dark', f, sx * w / 2, 0.6 + h / 2, sz * d / 2, undefined, 1.5); }
  for (const sz of [-1, 1]) { add(box(W2, 0.2, 0.14), 'dark', f, 0, y1 - 0.1, sz * (D2 / 2 + 0.03), undefined, 1.5); for (const sx of [-1, 1]) add(box(0.15, (y1 - y0) * 1.05, 0.12), 'dark', f, sx * W2 * 0.36, (y0 + y1) / 2, sz * (D2 / 2 + 0.03), [0, 0, sx * 0.42], 1.5); }
  // 지붕: 처마가 살짝 들린 박공
  const pitch = W2 * 0.46, run = W2 / 2 + 0.65, len = Math.hypot(run, pitch + 0.35), an = Math.atan2(pitch + 0.35, run);
  const gable = new THREE.ExtrudeGeometry(new THREE.Shape([[-W2 / 2, 0], [W2 / 2, 0], [0, pitch]].map(p => new THREE.Vector2(...p))), {depth: D2 - 0.1, bevelEnabled: false}); add(gable, 'wall', f, 0, top, -D2 / 2 + 0.05, undefined, 3);
  for (const s of [-1, 1]) { add(box(len, 0.2, D2 + 1.3, 0.06), roof, f, s * run / 2, top + (pitch - 0.35) / 2 + 0.12, 0, [0, 0, -s * an], 2.2); for (const z of [-1, 1]) add(box(len, 0.28, 0.16), 'dark', f, s * run / 2, top + (pitch - 0.35) / 2 + 0.1, z * (D2 / 2 + 0.62), [0, 0, -s * an], 1.5); }
  add(cyl(0.14, 0.14, D2 + 1.5, 8), roof, f, 0, top + pitch + 0.24, 0, [Math.PI / 2, 0, 0]);
  add(box(0.7, 2.2, 0.7, 0.05), 'stone', f, W2 * 0.27, top + pitch * 0.75, -D2 * 0.22, undefined, 2); add(box(0.86, 0.18, 0.86), 'stone', f, W2 * 0.27, top + pitch * 0.75 + 1.15, -D2 * 0.22, undefined, 2);
  // 문과 창
  const front = d / 2; add(box(1.25, 2.15, 0.16, 0.08), 'dark', f, 0, 1.6, front + 0.03, undefined, 1.4); add(box(1.02, 1.95, 0.2, 0.08), 'wood', f, 0, 1.55, front + 0.05, undefined, 1.2); add(ball(0.06, 8), 'brass', f, 0.36, 1.55, front + 0.19); add(box(1.8, 0.18, 1.0), 'stone', f, 0, 0.62, front + 0.45, undefined, 1.8); add(box(2.1, 0.18, 1.5), 'stone', f, 0, 0.36, front + 0.75, undefined, 1.8);
  const win = (x, y, z, ry) => { const q = inner(f, x, y, z, ry); add(box(1.06, 1.16, 0.14), 'dark', q, 0, 0, 0, undefined, 1.4); add(box(0.84, 0.94, 0.18, 0.03), 'glass', q, 0, 0, 0.01); add(box(0.07, 0.96, 0.2, 0.02), 'dark', q, 0, 0, 0.03); add(box(0.86, 0.07, 0.2, 0.02), 'dark', q, 0, 0, 0.03); add(box(1.16, 0.26, 0.34), 'wood', q, 0, -0.74, 0.2, undefined, 1.2); for (let i = 0; i < 5; i++) { add(ball(0.13, 7), 'leaf', q, -0.44 + i * 0.22, -0.55, 0.22 + (i % 2) * 0.06); add(ball(0.085, 7), 'tint' + ((i * 3 + (x > 0 ? 1 : 0)) % B), q, -0.42 + i * 0.21, -0.43, 0.28); } };
  for (const s of [-1, 1]) { win(s * w * 0.32, 2.05, front + 0.03, 0); win(s * (w / 2 + 0.03), 2.05, 0, s * Math.PI / 2); if (upper) win(s * w * 0.25, 0.6 + h * 1.36, D2 / 2 + 0.03, 0); }
}
mats.glass = town(new THREE.MeshStandardMaterial({color: '#9fc4cc', emissive: '#ffae45', roughness: 0.15}), false);
const spin = [];
function lantern(f, x, z) { add(cyl(0.05, 0.08, 2.6, 8), 'metal', f, x, 1.3, z); add(box(0.6, 0.06, 0.06), 'metal', f, x + 0.25, 2.55, z); add(box(0.26, 0.36, 0.26, 0.05), 'lamp', f, x + 0.48, 2.3, z); add(new THREE.ConeGeometry(0.25, 0.18, 4), 'metal', f, x + 0.48, 2.56, z, [0, Math.PI / 4, 0]); }
const LANDMARK = [
  (f, r) => { for (let i = 0; i < 6; i++) add(cyl(1.75 - i * 0.14, 1.9 - i * 0.14, 2.2, 24), i % 2 ? r : 'wall', f, 0, 1.1 + i * 2.2, 0, undefined, 3); add(cyl(1.7, 1.4, 0.4, 24), 'stone', f, 0, 13.3, 0); add(cyl(0.72, 0.72, 1.5, 12), 'lamp', f, 0, 14.2, 0); for (let i = 0; i < 8; i++) add(cyl(0.05, 0.05, 1.6, 6), 'metal', f, Math.cos(i * 0.785) * 0.95, 14.2, Math.sin(i * 0.785) * 0.95); add(new THREE.ConeGeometry(1.35, 1.5, 20), r, f, 0, 15.7, 0); }, // 등대
  (f, r, g) => { add(cyl(1.9, 2.9, 8, 12), 'wall', f, 0, 4, 0, undefined, 3); add(cyl(2.95, 3.1, 1.4, 12), 'stone', f, 0, 0.6, 0, undefined, 2.4); add(cyl(2.3, 2.1, 0.35, 12), 'dark', f, 0, 7.9, 0); add(new THREE.ConeGeometry(2.35, 2.9, 12), r, f, 0, 9.5, 0); add(box(1.2, 2.2, 0.3), 'wood', f, 0, 1.9, 2.75, undefined, 1.2);
    const w = new THREE.Group(); for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.z = i * Math.PI / 2; const s = new THREE.Mesh(box(0.2, 6.2, 0.16), mats.dark), c = new THREE.Mesh(box(1.35, 4.6, 0.05, 0.02), mats.white); s.position.y = 3.1; c.position.set(0.7, 3.7, 0); s.castShadow = c.castShadow = true; a.add(s, c); w.add(a); } w.position.set(0, 8, 2.6); g.add(w); spin.push(w); }, // 풍차
  (f) => { add(box(8, 0.8, 5), 'stone', f, 0, 0.3, 0, undefined, 2.4); add(cyl(2.4, 2.4, 7.4, 28).rotateZ(Math.PI / 2), 'pane', f, 0, 0.7, 0); for (let i = 0; i < 8; i++) add(new THREE.TorusGeometry(2.43, 0.07, 6, 28, Math.PI), 'white', f, -3.7 + i * 1.057, 0.7, 0, [0, Math.PI / 2, 0]); for (const a of [0.5, 1.05, 1.57, 2.1, 2.64]) add(box(7.5, 0.07, 0.07), 'white', f, 0, 0.7 + Math.sin(a) * 2.43, Math.cos(a) * 2.43); for (let i = 0; i < 12; i++) add(ball(0.4 + (i % 3) * 0.12, 9), i % 3 ? 'leaf' : 'tint' + (i % B), f, -3.1 + i * 0.56, 1.35, i % 2 ? 0.8 : -0.8); }, // 온실
  (f, r) => { add(box(3.2, 1.4, 3.2), 'stone', f, 0, 0.6, 0, undefined, 2.4); add(box(2.7, 10, 2.7), 'wall', f, 0, 5.8, 0, undefined, 3); for (const x of [-1, 1]) for (const z of [-1, 1]) add(box(0.34, 10, 0.34), 'dark', f, x * 1.35, 5.8, z * 1.35, undefined, 1.5); add(box(3.5, 0.4, 3.5), 'dark', f, 0, 10.8, 0, undefined, 1.5); add(new THREE.ConeGeometry(2.7, 4, 4), r, f, 0, 12.9, 0, [0, Math.PI / 4, 0]); for (let i = 0; i < 4; i++) { const q = inner(f, 0, 9, 0, i * Math.PI / 2); add(cyl(1, 1, 0.16, 32).rotateX(Math.PI / 2), 'white', q, 0, 0, 1.4); add(box(0.1, 0.72, 0.08), 'metal', q, 0, 0.3, 1.52); add(box(0.5, 0.1, 0.08), 'metal', q, 0.2, 0, 1.52); } }, // 시계탑
  (f) => { [-1, 0, 1].forEach((k, i) => { const q = inner(f, k * 3.4, 0, Math.abs(k) * -0.8, k * -0.25); add(box(2.6, 1.0, 1.2), 'wood', q, 0, 0.6, 0, undefined, 1.4); for (const x of [-1, 1]) for (const z of [-0.6, 0.9]) add(cyl(0.07, 0.07, 3, 6), 'dark', q, x * 1.35, 1.5, z); for (let s = 0; s < 6; s++) add(box(0.5, 0.07, 2.2), s % 2 ? 'white' : 'tint' + [4, 1, 5][i], q, -1.25 + s * 0.5, 3.05, 0.15, [0.24, 0, 0]); for (let j = 0; j < 14; j++) add(ball(0.16, 8), 'tint' + [0, 6, 1, 2][j % 4], q, -1.05 + (j % 7) * 0.35, 1.22, j < 7 ? 0.1 : 0.4); }); }, // 시장
  (f, r) => { add(cyl(3, 3.2, 1.2, 28), 'stone', f, 0, 0.5, 0, undefined, 2.4); add(cyl(2.7, 2.7, 4.6, 28), 'wall', f, 0, 3.2, 0, undefined, 3); add(cyl(3, 3, 0.35, 28), 'dark', f, 0, 5.6, 0); add(new THREE.SphereGeometry(2.8, 28, 14, 0, 6.29, 0, Math.PI / 2), r, f, 0, 5.7, 0); add(cyl(0.42, 0.55, 4, 16), 'metal', f, 0, 8.3, 2, [0.8, 0, 0]); add(box(1.3, 2.3, 0.3), 'wood', f, 0, 2.0, 2.65, undefined, 1.2); }, // 천문대
  (f, r) => { for (let i = 0; i < 8; i++) { const a = i * 0.785; add(cyl(0.16, 0.2, 3.6, 10), 'white', f, Math.cos(a) * 2.7, 2, Math.sin(a) * 2.7); } add(cyl(3.3, 3.5, 0.5, 24), 'stone', f, 0, 0.15, 0, undefined, 2.4); add(cyl(3.1, 3.1, 0.3, 24), 'dark', f, 0, 3.9, 0); add(new THREE.ConeGeometry(3.6, 2.5, 16), r, f, 0, 5.3, 0); add(ball(0.3), 'brass', f, 0, 6.7, 0); }, // 정자
];
mats.pane = env(new THREE.MeshStandardMaterial({color: '#cdeee4', roughness: 0.08, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false}), 'b0');
function fence(f, pts) { for (let i = 0; i < pts.length - 1; i++) { const [a, b] = [pts[i], pts[i + 1]], d = Math.hypot(b[0] - a[0], b[1] - a[1]), ry = Math.atan2(-(b[1] - a[1]), b[0] - a[0]); for (const y of [0.45, 0.85]) add(box(d, 0.1, 0.07), 'wood', f, (a[0] + b[0]) / 2, y, (a[1] + b[1]) / 2, [0, ry, 0], 1.2); add(box(0.15, 1.15, 0.15), 'dark', f, a[0], 0.5, a[1], undefined, 1.2); } }
const ID = new THREE.Matrix4();
spots.forEach((s, i) => {
  const a = angle(i), y = H(s.x, s.y);
  add(cyl(8.6, 9, 0.5, 48), 'stone', ID, s.x, y - 0.12, s.y, undefined, 3.2); add(new THREE.TorusGeometry(2.6, 0.32, 8, 32).rotateX(Math.PI / 2), 'stone', ID, s.x, y + 0.2, s.y, undefined, 1.5);
  const ring = (da, r) => { const b = a + da, x = s.x + Math.cos(b) * r, z = s.y + Math.sin(b) * r; return [x, z, Math.atan2(s.x - x, s.y - z)]; }; // 문이 광장을 봄
  [[-1.25, 15.5, 5, 3, 4.4], [-0.58, 16.5, 5.4, 3.2, 4.6, 1], [0.62, 16.5, 5, 3.1, 4.4], [1.28, 15.5, 4.6, 2.9, 4.2, i % 2], [2.0, 17.5, 4.6, 2.9, 4.2]].forEach(([da, r, w, h, d, up], k) => { const [x, z, ry] = ring(da, r); house(frameAt(x, z, ry), 'roof' + (k % 2 ? (i + 2) % B : i), w, h, d, !!up); solids.push({x, z, r: 3.3}); });
  { const [x, z, ry] = ring(0.02, 19.5), g = new THREE.Group(); g.position.set(x, H(x, z), z); g.rotation.y = ry; scene.add(g); LANDMARK[i](frameAt(x, z, ry), 'roof' + i, g); solids.push({x, z, r: 3.4}); }
  for (let k = 0; k < 6; k++) { const [x, z, ry] = ring(k * 1.047 + 0.3, 9.6); lantern(frameAt(x, z, ry), 0, 0); }
  { const [x, z, ry] = ring(2.75, 12); const f = frameAt(x, z, ry); for (let k = 0; k < 5; k++) { add(box(0.9, 0.8, 0.9), 'wood', f, (k % 3) * 1.0 - 1, 0.4 + (k > 2 ? 0.8 : 0), k > 2 ? 0.1 : 0, [0, k * 0.2, 0], 1); } add(cyl(0.45, 0.4, 1.1, 14), 'dark', f, 2.3, 0.5, 0.2, undefined, 1); }
  fence(ID.clone().makeRotationY(-a).setPosition(s.x, y, s.y), [[-6, 21], [-2, 22], [2.5, 22.3], [7, 21.5]]);
});
{ // 우체국 언덕
  add(cyl(5, 5.5, 0.5, 48), 'stone', ID, 0, H(0, 0) - 0.12, 0, undefined, 3.2);
  const f = frameAt(11, 7, Math.atan2(-11, -7), H(0, 0)); house(f, 'roof0', 7.2, 3.8, 5.6, true); solids.push({x: 11, z: 7, r: 4.3});
  add(box(3.4, 1.0, 0.25), 'wood', f, 0, 4.7, 3.35, undefined, 1.4); add(box(1.1, 0.72, 0.3, 0.04), 'white', f, 0, 4.7, 3.42); add(new THREE.ConeGeometry(0.42, 0.32, 3).rotateX(Math.PI).scale(1.3, 1, 0.3), 'tint0', f, 0, 4.86, 3.6);
  add(cyl(0.09, 0.13, 9, 8), 'dark', f, -5.4, 4.5, 2); add(box(2.2, 1.3, 0.05), 'tint3', f, -4.2, 8.2, 2);
  lantern(frameAt(-5.6, 1.5, 0), 0, 0); lantern(frameAt(4.6, -4.4, 2), 0, 0);
}
for (const [k, list] of Object.entries(bins)) { const m = new THREE.Mesh(mergeGeometries(list), mats[k]); m.castShadow = k !== 'pane'; m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }

// ---------- 마을마다 자라는 큰 나무: 어느 마을이 찼는지 멀리서도 보임 ----------
const giants = buildGiants(scene, spots, TINT, H), rite = buildRite(scene, U);

// ---------- 배달부 너구리 (파란 우체부 모자, 빨간 가방, 줄무늬 꼬리). 털은 얇은 껍질을 겹쳐 표현 ----------
const hero = new THREE.Group(), body = new THREE.Group(), headG = new THREE.Group(), tailG = new THREE.Group(), cargo = new THREE.Group(), glider = new THREE.Group(), legs = [], arms = [];
const SM = (c, o) => env(new THREE.MeshStandardMaterial({color: c, roughness: 0.8, ...o}), 'b0');
function part(geo, c, to, p = [0, 0, 0], s = [1, 1, 1], fur = 0, r = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, c.isMaterial ? c : SM(c)); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); m.castShadow = true; m.receiveShadow = true; to.add(m);
  if (fur) for (let i = 1; i <= 9; i++) { const k = i / 9, f = new THREE.Mesh(geo, env(new THREE.MeshLambertMaterial({color: c}), 'fur' + i, q => {
    q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <begin_vertex>', `vec3 transformed = position + normal*${(k * fur).toFixed(4)} + vec3(0.0,${(-k * k * fur * 0.45).toFixed(4)},0.0); vF = uv;`);
    q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <color_fragment>', `if(texture2D(uN,vF*vec2(2.6,1.5)).b < ${(0.22 + k * 0.62).toFixed(3)}) discard; diffuseColor.rgb *= ${(0.72 + k * 0.5).toFixed(3)};`);
  })); f.receiveShadow = true; m.add(f); }
  return m;
}
function seedBox(to) { part(box(0.6, 0.46, 0.56, 0.05), env(new THREE.MeshStandardMaterial({map: TEX.wood, color: '#e8b684'}), 'b1'), to, [0, 0.23, 0]); part(box(0.14, 0.47, 0.57, 0.01), '#f3dcae', to, [0, 0.23, 0]); for (const s of [-1, 1]) part(ball(0.15), '#7ed957', to, [s * 0.13, 0.62, 0], [1.2, 0.3, 0.7], 0, [0, 0, s * 0.55]); part(cyl(0.02, 0.03, 0.2, 6), '#5fae3c', to, [0, 0.54, 0]); }
{
  scene.add(hero); hero.add(body); const S = ball(1, 28);
  part(S, '#7f6f63', body, [0, 0.62, 0], [0.4, 0.45, 0.36], 0.11); part(S, '#eadcc8', body, [0, 0.56, 0.15], [0.28, 0.34, 0.25], 0.08);
  headG.position.y = 1.22; body.add(headG);
  part(S, '#8d7c6f', headG, [0, 0, 0], [0.45, 0.39, 0.4], 0.1); part(S, '#2c2421', headG, [0, 0.01, 0.2], [0.37, 0.13, 0.22], 0.05); part(S, '#f2e8da', headG, [0, -0.12, 0.3], [0.19, 0.14, 0.17], 0.05); part(S, '#1b1412', headG, [0, -0.05, 0.475], [0.06, 0.045, 0.04]);
  part(S, '#f2e8da', headG, [0, 0.16, 0.29], [0.3, 0.06, 0.12], 0.05);
  for (const s of [-1, 1]) {
    part(S, '#fff', headG, [s * 0.145, 0.02, 0.375], [0.078, 0.085, 0.05]); part(S, '#0c0a0a', headG, [s * 0.14, 0.02, 0.412], [0.05, 0.06, 0.03]); part(S, new THREE.MeshBasicMaterial({color: '#fff'}), headG, [s * 0.125, 0.045, 0.44], [0.016, 0.016, 0.01]);
    part(S, '#5b4d44', headG, [s * 0.33, 0.32, -0.02], [0.15, 0.17, 0.07], 0.06); part(S, '#e8b9ac', headG, [s * 0.33, 0.31, 0.045], [0.085, 0.1, 0.03]);
    const leg = new THREE.Group(); leg.position.set(s * 0.19, 0.34, 0); body.add(leg); legs.push(leg); part(S, '#4a3d36', leg, [0, -0.12, 0], [0.13, 0.2, 0.14], 0.05); part(S, '#3a2f2a', leg, [0, -0.28, 0.07], [0.12, 0.065, 0.18]);
    const arm = new THREE.Group(); arm.position.set(s * 0.37, 0.86, 0.03); body.add(arm); arms.push(arm); part(S, '#5b4d44', arm, [0, -0.17, 0], [0.105, 0.23, 0.11], 0.05); part(S, '#3a2f2a', arm, [0, -0.38, 0.01], [0.09, 0.08, 0.09]);
  }
  part(cyl(0.36, 0.41, 0.2, 32), '#2f69b3', headG, [0, 0.4, -0.02]); part(cyl(0.38, 0.36, 0.06, 32), '#3f7fd0', headG, [0, 0.51, -0.02]); part(cyl(0.415, 0.415, 0.05, 32), '#f0bb4a', headG, [0, 0.33, -0.02]); part(S, '#224f8a', headG, [0, 0.31, 0.33], [0.3, 0.03, 0.18]); part(S, SM('#ffd36e', {metalness: 0.5, roughness: 0.3}), headG, [0, 0.42, 0.37], [0.065, 0.065, 0.03]);
  part(new THREE.TorusGeometry(0.435, 0.04, 8, 40), '#c8402f', body, [0, 0.68, 0.01], [0.98, 0.9, 1], 0, [Math.PI / 2, 0.72, 0]); part(box(0.2, 0.42, 0.46, 0.06), '#c8402f', body, [0.5, 0.48, -0.03]); part(box(0.22, 0.2, 0.48, 0.05), '#e05a45', body, [0.505, 0.6, -0.03]); part(box(0.04, 0.08, 0.1, 0.01), '#ffd36e', body, [0.62, 0.52, -0.03]);
  part(new THREE.TorusGeometry(0.33, 0.105, 12, 32), '#f0bb4a', body, [0, 0.95, 0.02], [1, 0.95, 0.85], 0, [Math.PI / 2, 0, 0]);
  tailG.position.set(0, 0.42, -0.3); body.add(tailG); for (let i = 0; i < 7; i++) part(S, i % 2 ? '#2c2421' : '#8d7c6f', tailG, [0, i * 0.085 + 0.012 * i * i, -i * 0.13], [0.17 + Math.sin(i * 0.5) * 0.05, 0.17 + Math.sin(i * 0.5) * 0.05, 0.13], 0.09);
  cargo.position.set(0, 1.86, 0); body.add(cargo); seedBox(cargo);
  // 우편 우산: 높은 곳에서 펼쳐 천천히 내려옴
  const top = new THREE.SphereGeometry(1.7, 40, 10, 0, Math.PI * 2, 0, 1.05), col = new Float32Array(top.attributes.position.count * 3), q = new THREE.Color(); for (let i = 0; i < top.attributes.position.count; i++) { const a = Math.atan2(top.attributes.position.getZ(i), top.attributes.position.getX(i)); q.set(Math.floor((a / Math.PI + 1) * 5 + 0.001) % 2 ? '#d9533f' : '#fff4e2').toArray(col, i * 3); } top.setAttribute('color', new THREE.BufferAttribute(col, 3));
  part(top, SM('#fff', {vertexColors: true, side: THREE.DoubleSide}), glider, [0, 1.55, 0]); part(cyl(0.035, 0.035, 2, 8), '#6e4a33', glider, [0, 2.15, 0]); glider.visible = false; body.add(glider);
}
const drop = new THREE.Group(); scene.add(drop); { const g = new THREE.Group(); g.scale.setScalar(1.5); drop.add(g); seedBox(g); }
const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 0.9, 60, 24, 1, true).translate(0, 30, 0), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'varying float h; varying vec3 n; void main(){ h = position.y/60.0; n = normalMatrix*normal; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }', fragmentShader: 'uniform float uT; varying float h; varying vec3 n; void main(){ float e = pow(abs(normalize(n).z),2.0); gl_FragColor = vec4(vec3(1.0,0.78,0.32)*e*pow(1.0-h,1.6)*(0.55+0.12*sin(uT*3.0)),1.0); }'})); scene.add(beam);

// ---------- 살아 있는 것들: 양, 새, 꽃가루 ----------
const sheep = [];
{ const wool = crownless(), dark = SM('#3b322e'); for (let i = 0; i < 16; i++) { let x, z, t = 0; do { const c = spots[i % B], a = rnd() * 6.3, r = 34 + rnd() * 24; x = c.x * 0.8 + Math.cos(a) * r; z = c.y * 0.8 + Math.sin(a) * r; } while ((H(x, z) < 4 || slope(x, z) > 0.4) && ++t < 40);
  const g = new THREE.Group(), w = new THREE.Mesh(wool, SM('#fff6ea', {roughness: 1})); w.position.y = 0.95; w.castShadow = w.receiveShadow = true; g.add(w); const h = new THREE.Group(); h.position.set(0, 1.2, 0.85); g.add(h); part(ball(0.27), dark, h, [0, 0, 0], [0.8, 1, 1.15]); for (const s of [-1, 1]) { part(ball(0.13), dark, h, [s * 0.25, 0.08, -0.05], [1.2, 0.5, 0.7]); for (const q of [-1, 1]) part(cyl(0.08, 0.07, 0.6, 7), dark, g, [s * 0.28, 0.3, q * 0.4]); } g.scale.setScalar(0.9 + rnd() * 0.3); scene.add(g); sheep.push({g, h, x, z, a: rnd() * 6.3, t: rnd() * 5, go: false}); } }
function crownless() { const g = new THREE.IcosahedronGeometry(0.72, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const v = V3(p.getX(i), p.getY(i), p.getZ(i)), k = 1 + 0.1 * Math.abs(Math.sin(v.x * 9 + 1) * Math.sin(v.y * 9) * Math.sin(v.z * 9 + 2)) * 2; p.setXYZ(i, v.x * k * 0.92, v.y * k * 0.88, v.z * k * 1.25); } g.computeVertexNormals(); return g; }
const birds = []; { const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, 0, 0, 0.45, 1.7, 0.05, -0.25], 3)); w.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); const m = SM('#fdfdfd', {side: THREE.DoubleSide}); for (let i = 0; i < 22; i++) { const g = new THREE.Group(), l = new THREE.Mesh(w, m), r = new THREE.Mesh(w, m); r.scale.x = -1; g.add(l, r); scene.add(g); birds.push({g, l, r, f: i % 3, o: V3((i % 7 - 3) * 4 + rnd() * 2, rnd() * 5, Math.abs(i % 7 - 3) * 3.4 + rnd() * 3), p: rnd() * 6}); } }
const PN = 420, pollen = (() => { const p = new Float32Array(PN * 3).map(() => rnd()), g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); const m = new THREE.Points(g, new THREE.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
  vertexShader: 'uniform float uT,uGlow; uniform vec3 uHero; varying float a; void main(){ vec3 q = position*vec3(46.0,11.0,46.0) + vec3(uT*0.7,sin(uT*0.4+position.x*40.0)*0.8,uT*0.4+sin(uT*0.6+position.z*30.0)); vec3 c = uHero+vec3(0.0,4.2,0.0), S = vec3(46.0,11.0,46.0); q = c + (fract((q-c)/S)-0.5)*S; vec4 v = viewMatrix*vec4(q,1.0); a = (0.35+uGlow)*(0.5+0.5*sin(uT*1.4+position.y*60.0))*smoothstep(1.0,4.0,-v.z); gl_PointSize = clamp((38.0+uGlow*30.0)/-v.z,1.0,12.0); gl_Position = projectionMatrix*v; }',
  fragmentShader: 'uniform vec3 uSunC; varying float a; void main(){ float d = length(gl_PointCoord-0.5); gl_FragColor = vec4(vec3(1.0,0.86,0.48)*smoothstep(0.5,0.0,d)*a,1.0); }'})); m.frustumCulled = false; scene.add(m); return m; })();

// ---------- 살아나는 마을과 주민 ----------
const life = buildLife({scene, camera, spots, TINT, H, env, U, calm, rnd, host: $('#tags')});

// ---------- 소리: 바람과 잔잔한 종소리 (코드로 만듦) ----------
let ac = null, bus = null, muted = false, plink = 3;
function audio() { if (ac) return; try { ac = new AudioContext(); bus = ac.createGain(); bus.gain.value = muted ? 0 : 1; bus.connect(ac.destination); const n = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), k = ac.createGain(); s.buffer = n; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0.05; o.frequency.value = 0.11; k.gain.value = 0.025; o.connect(k).connect(g.gain); s.connect(f).connect(g).connect(bus); s.start(); o.start(); } catch { ac = null; } }
function tone(f, t = 0, v = 0.1, len = 1.6) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + t; o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0, a); g.gain.linearRampToValueAtTime(v, a + 0.02); g.gain.exponentialRampToValueAtTime(0.0004, a + len); o.connect(g).connect(bus); o.start(a); o.stop(a + len); }
// 나무가 솟는 소리: 낮은 울림이 차오르다가, 잎이 필 때 화음과 종소리가 퍼짐
function swell(f, t, v, up, len, type = 'sine') { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(), a = ac.currentTime + t; o.type = type; o.frequency.value = f; l.type = 'lowpass'; l.frequency.setValueAtTime(180, a); l.frequency.linearRampToValueAtTime(1400, a + up); g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(v, a + up); g.gain.exponentialRampToValueAtTime(0.0003, a + up + len); o.connect(l).connect(g).connect(bus); o.start(a); o.stop(a + up + len); }
function anthem(peak) {
  if (peak) { [65.4, 98, 130.8, 131.6].forEach((f, i) => swell(f, 0.3, [0.16, 0.09, 0.05, 0.05][i], peak - 0.4, 3.5, i > 1 ? 'sawtooth' : 'sine')); for (let i = 0; i < 14; i++) tone(SCALE[i % 10] * (i > 9 ? 2 : 1), 1.6 + (peak - 1.8) * (1 - (1 - i / 14) ** 1.6), 0.03 + i * 0.002, 1.6); }
  [130.8, 196, 261.6, 329.6, 392, 523.3].forEach((f, i) => swell(f, peak, 0.055, 0.25, 4.5, i < 3 ? 'triangle' : 'sine')); [784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(f, peak + 0.1 + i * 0.13, 0.05, 3.5));
}
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880];
$('#mute').onclick = e => { audio(); muted = !muted; if (bus) bus.gain.value = muted ? 0 : 1; e.currentTarget.textContent = muted ? '소리 켜기' : '소리 끄기'; };

// ---------- 게임 ----------
// state: seek(씨앗 주우러) → carry(마을 찾기) → bloom(큰 나무가 자라는 장면) → seek … → over
const G = {state: 'seek', T: Array(B).fill(null), n: 0, at: -1, path: [], pos: 0, steps: 0, wrong: 0, run: 0};
const tweens = [], tween = (s, f) => new Promise(done => { tweens.push({t: 0, s: calm ? Math.min(s, 0.6) : s, f, done}); f(0); });
const pos = V3(0, 0, 0), vel = V3(0, 0, 0); let inside = -1, grounded = true, gliding = false, heading = Math.PI, show = null, T = 0;
function say(a, b, no) { $('#ask').textContent = a; $('#sub').textContent = b; $('#sub').className = no ? 'no' : ''; const d = $('#dock'); d.classList.remove('in'); void d.offsetWidth; d.classList.add('in'); }
function hud() { $('#seed').textContent = KEYS[Math.min(G.state === 'bloom' ? G.n - 1 : G.n, KEYS.length - 1)]; $('#queue').innerHTML = KEYS.map((k, i) => `<i class="${i < G.n ? 'ok' : i === G.n ? 'on' : ''}">${k}</i>`).join(''); $('#steps').textContent = G.steps; tags.forEach((t, i) => { const h = `<b>${i}번 마을</b>` + (G.T[i] != null ? `<em style="background:${TINT[i]}">${G.T[i]}</em>` : ''); t.el.innerHTML = h + '<small></small>'; ticks[i].innerHTML = i + (G.T[i] != null ? `<u style="background:${TINT[i]}"></u>` : ''); ticks[i].classList.toggle('full', G.T[i] != null); }); }
const tags = spots.map(() => { const el = document.createElement('div'); el.className = 'tag'; $('#tags').append(el); return {el}; });
const ticks = [...spots, 0].map((_, i) => { const e = document.createElement('span'); if (i === B) e.className = 'goal'; $('#compass').append(e); return e; });
function offer(x, z) { G.state = 'seek'; drop.position.set(x, H(x, z), z); beam.position.copy(drop.position); drop.visible = beam.visible = true; cargo.visible = false; hud(); say(G.n ? '다음 씨앗이 나타났어요' : '빛기둥 아래 씨앗을 주워요', G.n ? '빛기둥을 따라가요.' : MOBILE ? '왼쪽을 밀면 걷고, 오른쪽을 밀면 둘러봐요.' : 'WASD나 방향키로 걷고, 마우스를 움직여 둘러봐요. Shift 달리기, Space 뛰기·활공, 클릭하면 커서 숨김(Esc로 해제)'); }
function take() { const k = KEYS[G.n]; G.state = 'carry'; G.path = probe(G.T, k, B, 'lin').path; G.pos = G.wrong = 0; G.at = -1; drop.visible = beam.visible = false; cargo.visible = true; [5, 7, 9].forEach((s, i) => tone(SCALE[s], i * 0.09)); say(`${k}번 씨앗은 몇 번 마을에 심을까요?`, `${k} % ${B} = 마을 번호. 위쪽 나침반에서 마을 방향을 볼 수 있어요.`); }
function hint() { const k = KEYS[G.n]; return G.pos ? `${G.at}번이 찼으니 바로 다음 번호로 가요. ${G.at} 다음은?` : G.wrong < 2 ? `${k}을(를) ${B}로 나눈 나머지를 구해 봐요.` : `${k} = ${B} × ${Math.floor(k / B)} + ? 남는 수가 마을 번호예요.`; }
async function visit(i) {
  const run = G.run, k = KEYS[G.n]; if (i === G.at) return;
  if (i !== G.path[G.pos]) { G.wrong++; tone(196, 0, 0.1, 0.5); tone(165, 0.14, 0.1, 0.6); say(`${i}번 마을 씨앗이 아니에요`, hint(), true); return; }
  G.steps++; G.at = i;
  if (G.T[i] != null) { G.pos++; hud(); tone(220, 0, 0.12, 0.5); tone(233, 0.02, 0.1, 0.5); say(`충돌! ${i}번 마을엔 ${G.T[i]}번 나무가 있어요`, '이미 찼으니 바로 다음 번호 마을로 가요. 몇 번일까요?'); return; }
  G.T[i] = k; G.n++; G.state = 'bloom'; cargo.visible = false; hud();
  say(`${i}번 마을이 살아나요`, G.pos ? `${k} % ${B} = ${G.path[0]}이지만 차 있어서 ${G.path.length}번째로 들른 마을에 심었어요.` : `${k} % ${B} = ${i}, 한 번에 찾았어요.`);
  if (G.n > 1) $('#sub').textContent += MOBILE ? '' : ' (Space를 누르고 있으면 빨리 넘어가요)';
  anthem(calm ? 0 : 5.6); show = {i, t: 0, p: 0, yaw: Math.atan2(-spots[i].x, -spots[i].y) + 0.05};
  const p = U.uPulse.value; p.set(spots[i].x, spots[i].y, 0, 0);
  const h0 = hour; giants[i].g.visible = true; life.wake(i);
  const y0 = H(spots[i].x, spots[i].y); rite.start(spots[i].x, y0, spots[i].y, giants[i].h, TINT[i]);
  await tween(10.5, t => { // 고요해짐 → 빛이 모임 → 줄기가 솟음 → 잎이 터지듯 핌(0.56) → 마을이 살아남
    const x = clamp((t - 0.16) / 0.62, 0, 1), w = clamp((t - 0.52) / 0.48, 0, 1); giants[i].size = 0.55 * x + 0.45 * x * x * (3 - 2 * x); rite.set(t); if (show) show.p = t;
    hush = smoothstep(t, 0, 0.12) * (1 - smoothstep(t, 0.5, 0.62)); renderer.toneMappingExposure = 1.22 * (1 - 0.08 * hush) + 0.4 * Math.exp(-(((t - 0.57) / 0.04) ** 2));
    p.z = w * 100; p.w = Math.sin(Math.min(1, w * 1.05) * Math.PI) ** 0.6; life.grow(i, w, G.n); hour = lerp(h0, G.n, t);
  }); if (run !== G.run) return;
  p.w = 0; show = null; quiet();
  if (G.n < KEYS.length) { const s = spots[i], a = angle(i); offer(s.x - Math.cos(a) * 30, s.y - Math.sin(a) * 30); return; }
  life.finale(); // 여섯 그루가 다 자라면 섬 끝까지 살아남
  G.state = 'over'; if (locked()) document.exitPointerLock(); $('#dock').hidden = true; $('#end').hidden = false;
  $('#result').textContent = `씨앗 6개를 심으며 마을 ${G.steps}곳을 들렀어요. 1, 4, 5번은 한 번에 심었지만 마지막 10번은 네 곳이나 들렀죠? 1번부터 6번까지 한 덩어리로 뭉쳤기 때문이에요. 이것이 선형 탐사의 클러스터링이에요.`;
}
function quiet() { hush = 0; renderer.toneMappingExposure = 1.22; rite.stop(); }
function reset() { G.run++; quiet(); tweens.length = 0; Object.assign(G, {T: Array(B).fill(null), n: 0, steps: 0, at: -1}); giants.forEach(g => { g.size = 0; g.g.visible = false; }); hour = 0; show = null; U.uPulse.value.w = 0; life.reset(); pos.set(0, H(0, 2), 2); vel.set(0, 0, 0); heading = Math.PI; yaw = 0; pitch = 0.16; inside = -1; intro = calm ? 1 : 0; $('#end').hidden = true; $('#dock').hidden = false; offer(-6, -26); }
$('#again').onclick = reset; $('#stay').onclick = () => { $('#end').hidden = true; };

// ---------- 입력 ----------
const MOBILE = matchMedia('(pointer: coarse)').matches; if (MOBILE) document.body.classList.add('touch');
const keys = new Set(), held = (...c) => c.some(k => keys.has(k)) ? 1 : 0; let yaw = 0, pitch = 0.16, zoom = 7.2, intro = 0, idleLook = 0, stick = null, lookP = null, hop = false;
canvas.addEventListener('pointerdown', e => { audio(); if (e.pointerType !== 'mouse') try { canvas.setPointerCapture(e.pointerId); } catch { /* 합성 이벤트 */ } if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && !stick) { stick = {id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0}; $('#stick').style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; } else if (e.pointerType === 'mouse') { edge = 0; if (intro >= 1 && $('#end').hidden) try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* 잠금을 막은 브라우저 */ } } else lookP = {id: e.pointerId, x: e.clientX, y: e.clientY}; });
// 마우스: 누르지 않고 움직이기만 해도 시선이 돎. 클릭하면 커서를 숨겨 끝없이 돌 수 있고(Esc로 해제), 숨기지 않았을 때는 화면 가장자리에서 계속 돎
const LOOK = 0.0024; let edge = 0; const locked = () => document.pointerLockElement === canvas;
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') { if (intro < 1 || show || !$('#end').hidden) { edge = 0; return; } yaw -= clamp(e.movementX, -120, 120) * LOOK; pitch = clamp(pitch + clamp(e.movementY, -120, 120) * LOOK * 0.7, -0.32, 1.1); const q = e.clientX / innerWidth * 2 - 1; edge = locked() ? 0 : Math.sign(q) * smoothstep(Math.abs(q), 0.78, 1); return; }
  if (stick?.id === e.pointerId) { const dx = e.clientX - stick.x, dy = e.clientY - stick.y, d = Math.max(1, Math.hypot(dx, dy) / 52); stick.dx = dx / d / 52; stick.dy = dy / d / 52; $('#stick i').style.transform = `translate(${stick.dx * 34}px,${stick.dy * 34}px)`; }
  else if (lookP?.id === e.pointerId) { yaw -= (e.clientX - lookP.x) * 0.0052; pitch = clamp(pitch + (e.clientY - lookP.y) * 0.0036, -0.32, 1.1); lookP.x = e.clientX; lookP.y = e.clientY; idleLook = 0; }
});
canvas.addEventListener('pointerleave', () => { edge = 0; }); document.addEventListener('pointerlockchange', () => { edge = 0; });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { if (stick?.id === e.pointerId) { stick = null; $('#stick').style.display = 'none'; } if (lookP?.id === e.pointerId) lookP = null; });
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * (1 + e.deltaY * 0.0009), 3.6, 17); }, {passive: false});
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey || e.altKey) return; if (document.activeElement?.tagName === 'BUTTON' && e.code === 'Space') document.activeElement.blur(); audio(); if (e.code === 'KeyM' && !e.repeat) $('#mute').click(); if (e.code === 'Space' && !e.repeat) hop = true; keys.add(e.code); if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code)); addEventListener('blur', () => { keys.clear(); stick = lookP = null; edge = 0; });
const jb = $('#jump'); jb.addEventListener('pointerdown', e => { e.preventDefault(); audio(); hop = true; keys.add('Space'); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) jb.addEventListener(t, () => keys.delete('Space'));

// ---------- 걷기, 달리기, 헤엄, 활공 ----------
const want = V3(0, 0, 0); let auto = null, phase = 0, blink = 0;
function walk(dt) {
  const free = G.state !== 'bloom' && intro >= 1;
  let x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'), z = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'), run = held('ShiftLeft', 'ShiftRight');
  if (stick) { x = stick.dx; z = stick.dy; run = Math.hypot(x, z) > 0.86; }
  want.set(x * Math.cos(yaw) + z * Math.sin(yaw), 0, -x * Math.sin(yaw) + z * Math.cos(yaw)); if (want.length() > 1) want.normalize();
  if (auto) { want.set(auto.x - pos.x, 0, auto.z - pos.z); if (want.length() < 1) { auto = null; want.set(0, 0, 0); } else want.normalize(); run = 1; }
  if (!free) want.set(0, 0, 0);
  const floor = Math.max(H(pos.x, pos.z), -0.62), swim = floor < -0.6 && pos.y < 0.1;
  want.multiplyScalar(swim ? 6.5 : gliding ? 15 : run ? 13 : 6.5);
  const k = 1 - Math.exp(-dt * (grounded ? 5.5 : 2.4)); vel.x = lerp(vel.x, want.x, k); vel.z = lerp(vel.z, want.z, k);
  const ox = pos.x, oz = pos.z; pos.x += vel.x * dt; pos.z += vel.z * dt;
  if (H(pos.x, pos.z) > 2 && slope(pos.x, pos.z) > 1.25 && H(pos.x, pos.z) > H(ox, oz) && grounded) { pos.x = ox; pos.z = oz; vel.x *= 0.5; vel.z *= 0.5; } // 절벽은 못 오름
  for (const o of solids) { const dx = pos.x - o.x, dz = pos.z - o.z, m = o.r + 0.45; if (Math.abs(dx) > m || Math.abs(dz) > m) continue; const d = Math.hypot(dx, dz); if (d < m && d > 1e-4) { const s = Math.sign(dx * vel.z - dz * vel.x) || 1, q = Math.hypot(vel.x, vel.z) * dt * 0.6; pos.x = o.x + dx / d * m - dz / d * q * s; pos.z = o.z + dz / d * m + dx / d * q * s; } }
  const r = Math.hypot(pos.x, pos.z); if (r > 345) { pos.x *= 345 / r; pos.z *= 345 / r; }
  const gy = Math.max(H(pos.x, pos.z), -0.62) + (Math.hypot(pos.x, pos.z) < 5.2 || spots.some(s => Math.hypot(pos.x - s.x, pos.z - s.y) < 8.8) ? 0.13 : 0);
  if (hop && free) { if (grounded) { vel.y = 8.6; grounded = false; tone(330, 0, 0.04, 0.2); } } hop = false;
  if (!grounded) { vel.y -= 21 * dt; gliding = !!keys.has('Space') && vel.y < 0.5 && pos.y - gy > 1.1; if (gliding) vel.y = Math.max(vel.y, -2.1); pos.y += vel.y * dt; if (pos.y <= gy) { pos.y = gy; vel.y = 0; grounded = true; gliding = false; } }
  else if (pos.y - gy > 0.55) { grounded = false; vel.y = 0; } else pos.y = lerp(pos.y, gy, 1 - Math.exp(-dt * 22));
  if (free) {
    if (G.state === 'seek' && Math.hypot(pos.x - drop.position.x, pos.z - drop.position.z) < 1.9 && pos.y - gy < 2.5) take();
    const now = spots.findIndex(s => Math.hypot(pos.x - s.x, pos.z - s.y) < 8.6); if (now !== inside) { inside = now; if (now >= 0 && G.state === 'carry') visit(now); }
    if (inside >= 0 && giants[inside].size > 0.3) { const s = spots[inside], d = Math.hypot(pos.x - s.x, pos.z - s.y); if (d < 2.2 && d > 0.01) { pos.x = s.x + (pos.x - s.x) / d * 2.2; pos.z = s.y + (pos.z - s.y) / d * 2.2; } }
  }
  const v = Math.hypot(vel.x, vel.z), gait = Math.min(1, v / 8); if (v > 0.4) heading = Math.atan2(vel.x, vel.z);
  hero.position.copy(pos); U.uHero.value.copy(pos); const dy = Math.atan2(Math.sin(heading - hero.rotation.y), Math.cos(heading - hero.rotation.y)); hero.rotation.y += dy * Math.min(1, dt * 7);
  phase += dt * (5 + v * 0.85); const sw = grounded ? Math.sin(phase) * gait : 0, cheer = G.state === 'bloom', lift = cargo.visible || gliding || cheer;
  legs[0].rotation.x = grounded ? sw * 0.95 : gliding ? 0.5 : -0.5; legs[1].rotation.x = grounded ? -sw * 0.95 : gliding ? 0.35 : 0.6;
  arms.forEach((a, i) => { a.rotation.x = lerp(a.rotation.x, lift ? -2.95 : (i ? sw : -sw) * 0.9, 0.3); a.rotation.z = (i ? 1 : -1) * (lift ? -0.2 : 0.14); });
  glider.visible = gliding; cargo.position.y = gliding ? 4.05 : 1.86;
  body.position.y = Math.abs(Math.cos(phase)) * 0.09 * gait * grounded + (cheer && !calm ? Math.abs(Math.sin(T * 5)) * 0.4 : 0); body.rotation.x = gait * (v > 10 ? 0.24 : 0.1) * (gliding ? -0.3 : 1); body.rotation.z = clamp(-dy * 0.35, -0.3, 0.3); body.scale.y = 1 + Math.sin(T * 2.2) * 0.012;
  tailG.rotation.set(-0.25 + Math.sin(phase * 0.5) * 0.12, Math.sin(phase * 0.5) * (0.2 + gait * 0.25), 0); headG.rotation.y = clamp(dy * 0.5, -0.5, 0.5) + Math.sin(T * 0.6) * 0.12 * (1 - gait); headG.rotation.x = -gait * 0.08;
}

// ---------- 화면 ----------
const target = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, samples: 4}), composer = new EffectComposer(renderer, target); composer.addPass(new RenderPass(scene, camera));
// 계산이 깨진 점(NaN·무한대)이 빛 번짐으로 퍼지지 않게 거름
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.0,1.0); }';
composer.addPass(new ShaderPass({uniforms: {tDiffuse: {value: null}}, vertexShader: VS, fragmentShader: 'uniform sampler2D tDiffuse; varying vec2 v; bool bad(vec3 c){ return any(isnan(c))||any(isinf(c)); } void main(){ vec3 c = texture2D(tDiffuse,v).rgb; if(bad(c)) c = texture2D(tDiffuse,v+vec2(0.004,0.003)).rgb; if(bad(c)) c = vec3(0.2); gl_FragColor = vec4(clamp(c,0.0,14.0),1.0); }'}));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.3, 0.75, 0.95); composer.addPass(bloom);
// 해가 보일 때 빛줄기, 그리고 가장자리 어둡게
const rays = new ShaderPass({uniforms: {tDiffuse: {value: null}, uS: {value: new THREE.Vector3()}, uA: {value: 1}}, vertexShader: VS, fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 uS; uniform float uA; varying vec2 v;
  void main(){ vec4 c = texture2D(tDiffuse,v); if(uS.z>0.01){ vec2 d = (uS.xy-v)/26.0, p = v + d*fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5); vec3 g = vec3(0.0); float w = 1.0; for(int i=0;i<24;i++){ p += d; if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0) break; vec3 s = min(texture2D(tDiffuse,p).rgb,vec3(3.0)); g += max(s-1.05,0.0)*w; w *= 0.95; } c.rgb += min(g*0.024,vec3(0.30))*uS.z; }
  float l = dot(c.rgb,vec3(0.25,0.65,0.1)); c.rgb = max(mix(vec3(l),c.rgb,1.14),0.0); vec2 q = v-0.5; c.rgb *= 1.0-dot(q,q)*0.42; gl_FragColor = c; }`}); composer.addPass(rays); composer.addPass(new OutputPass());
let ratio = Math.min(devicePixelRatio, 1.5), slow = 0.016, frames = 0, level = 0;
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(ratio); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.fov = camera.aspect < 1 ? 66 : 52; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
const eye = V3(0, 60, 120), look = V3(0, 20, 0), eyeTo = V3(0, 0, 0), lookTo = V3(0, 0, 0), v3 = V3(0, 0, 0);
function moveCamera(dt, snap) {
  if (intro < 1 && G.state !== 'bloom') { // 시작: 섬 전체를 훑고 너구리에게 내려옴
    intro = Math.min(1, intro + dt / 7); const e = intro * intro * (3 - 2 * intro), a = 2.5 * (1 - e), d = lerp(185, zoom, e); lookTo.set(0, lerp(26, pos.y + 1.6, e), lerp(-20, pos.z, e)); eyeTo.set(Math.sin(a) * d, lerp(86, pos.y + 1.6 + Math.sin(pitch) * zoom, e), Math.cos(a) * d + pos.z * e); eye.copy(eyeTo); look.copy(lookTo);
  } else if (show || G.state === 'over' && !$('#end').hidden) {
    // 나무 장면: 뿌리 앞에서 올려다보다가(줄기 끝을 따라 시선이 올라감), 잎이 필 때 크게 물러나며 떠오름
    const over = !show, c = over ? {x: 0, y: 0} : spots[show.i], back = over ? 0 : smoothstep(show.p, 0.4, 0.92), top = over ? 0 : giants[show.i].h, a = over ? T * 0.05 + 2.6 : show.yaw + show.p * 0.6, d = over ? 215 : lerp(13.5, 54, back), y0 = over ? 14 : H(c.x, c.y);
    lookTo.set(c.x, y0 + (over ? 0 : lerp(lerp(1.6, top * 0.62, smoothstep(show.p, 0.14, 0.5)), top * 0.44, back)), c.y); eyeTo.set(c.x + Math.sin(a) * d, y0 + (over ? 82 : lerp(2.1, 17, back)), c.y + Math.cos(a) * d);
    if (show && !calm) { const q = smoothstep(show.p, 0.14, 0.3) * (1 - smoothstep(show.p, 0.5, 0.62)) * 0.1; lookTo.x += Math.sin(T * 31) * q; lookTo.y += Math.sin(T * 37 + 1) * q; } // 땅울림
    eyeTo.y = Math.max(eyeTo.y, H(eyeTo.x, eyeTo.z) + 2); const k = 1 - Math.exp(-dt * 2); eye.lerp(eyeTo, k); look.lerp(lookTo, k);
  } else {
    idleLook += dt; const v = Math.hypot(vel.x, vel.z);
    if (MOBILE && v > 3 && idleLook > 1.6 && !lookP) { const d = Math.atan2(Math.sin(heading + Math.PI - yaw), Math.cos(heading + Math.PI - yaw)); if (Math.abs(d) < 2.4) yaw += d * dt * 0.9; } // 터치 화면에서만 걷는 쪽으로 천천히 따라 돎
    yaw -= edge * dt * 1.1; let d = zoom + v * 0.12;
    const cx = Math.sin(yaw), cz = Math.cos(yaw); // 나무나 집이 가리면 그 앞까지 다가감
    for (const o of solids) { const ox = o.x - pos.x, oz = o.z - pos.z, t = ox * cx + oz * cz; if (t < 0.8 || t > d + o.r) continue; const s = Math.abs(ox * cz - oz * cx), r = o.r + 0.25; if (s < r) d = Math.min(d, Math.max(2.4, (t - Math.sqrt(r * r - s * s)) / Math.cos(pitch))); } lookTo.set(pos.x, pos.y + 1.75, pos.z); eyeTo.set(pos.x + Math.sin(yaw) * Math.cos(pitch) * d, pos.y + 1.75 + Math.sin(pitch) * d, pos.z + Math.cos(yaw) * Math.cos(pitch) * d);
    eyeTo.y = Math.max(eyeTo.y, H(eyeTo.x, eyeTo.z) + 0.7, 0.5); const k = snap ? 1 : 1 - Math.exp(-dt * 9); eye.lerp(eyeTo, k); look.lerp(lookTo, snap ? 1 : 1 - Math.exp(-dt * 14));
  }
  camera.position.copy(eye); camera.lookAt(look); camera.updateMatrixWorld();
}
function overlay() {
  const w = innerWidth, h = innerHeight, on = intro >= 1 && !show; camera.getWorldDirection(v3); const face = Math.atan2(v3.x, -v3.z), half = $('#compass').clientWidth / 2;
  const mark = (e, x, z, vis) => { let a = Math.atan2(x - pos.x, -(z - pos.z)) - face; a = Math.atan2(Math.sin(a), Math.cos(a)); const p = a / 1.75; e.style.opacity = vis && Math.abs(p) < 1 ? Math.min(1, (1 - Math.abs(p)) * 3) : 0; e.style.transform = `translateX(${(p * half).toFixed(1)}px) translateX(-50%)`; };
  spots.forEach((s, i) => mark(ticks[i], s.x, s.y, on)); mark(ticks[B], drop.position.x, drop.position.z, on && drop.visible); $('#compass').style.opacity = on ? 1 : 0; $('#dock').style.opacity = intro >= 1 ? '' : 0;
  tags.forEach((t, i) => { const s = spots[i], d = Math.hypot(pos.x - s.x, pos.z - s.y); v3.set(s.x, H(s.x, s.y) + lerp(12, giants[i].h + 2, Math.min(1, giants[i].size)), s.y).project(camera); const ok = (on || G.state === 'over') && v3.z < 1 && Math.abs(v3.x) < 1.05 && d > 14; t.el.style.opacity = ok ? 1 : 0; if (ok) { t.el.style.transform = `translate(${((v3.x * 0.5 + 0.5) * w).toFixed(1)}px,${Math.max(96, (0.5 - v3.y * 0.5) * h).toFixed(1)}px) translate(-50%,-100%)`; const m = Math.round(d / 10) * 10 + 'm', q = t.el.lastChild; if (q.textContent !== m) q.textContent = m; } });
}
function step(dt, snap) {
  T += dt; U.uT.value = T; const skip = G.state === 'bloom' && G.n > 1 && keys.has('Space') ? 5 : 1; for (const w of [...tweens]) { w.t = Math.min(1, w.t + dt * skip / w.s); w.f(w.t); if (w.t >= 1) { tweens.splice(tweens.indexOf(w), 1); w.done(); } }
  light(Math.min(hour, 5.6)); walk(dt); moveCamera(dt, snap);
  const c = show ? v3.set(spots[show.i].x, H(spots[show.i].x, spots[show.i].y), spots[show.i].y) : v3.copy(pos), q = 124 / 2048 * 4; sun.target.position.set(Math.round(c.x / q) * q, Math.round(c.y), Math.round(c.z / q) * q); sun.position.copy(sun.target.position).addScaledVector(sunDir, 200); sun.target.updateMatrixWorld();
  camera.getWorldDirection(v3); for (const m of world.meadow) { const o = intro < 1 || show ? eye : pos; m.uC.value.set(o.x + v3.x * m.S * 0.3, o.z + v3.z * m.S * 0.3); }
  giants.forEach((g, i) => { g.u.value = g.size; if (g.size) { g.g.rotation.z = Math.sin(T * 0.7 + i) * 0.004; g.l.intensity = g.size * (12 + U.uGlow.value * 90) + (show?.i === i ? hush * 120 : 0); } });
  mats.lamp.emissiveIntensity = 0.4 + U.uGlow.value * 4; mats.glass.emissiveIntensity = 0.35 + U.uGlow.value * 1.5; for (const w of spin) w.rotation.z += dt * 0.7 * life.size[1]; // 풍차는 1번 마을이 살아나야 돎
  if (drop.visible) { drop.children[0].position.y = 0.7 + Math.sin(T * 2) * 0.18; drop.children[0].rotation.y = T * 0.9; }
  for (const s of sheep) { s.k = lerp(s.k ?? 0, life.at(s.x, s.z) ? 1 : 0, Math.min(1, dt * 1.5)); s.g.visible = s.k > 0.02; s.s ??= s.g.scale.x; s.g.scale.setScalar(s.k * s.s); s.t -= dt; // 양은 풀이 돌아온 곳에 나타남
    if (s.t < 0) { s.go = !s.go; s.t = 2 + Math.random() * 5; if (s.go) s.a += (Math.random() - 0.5) * 2.4; } if (s.go) { const nx = s.x + Math.sin(s.a) * dt * 0.9, nz = s.z + Math.cos(s.a) * dt * 0.9; if (H(nx, nz) > 3 && slope(nx, nz) < 0.5) { s.x = nx; s.z = nz; } else s.a += 2; } s.g.position.set(s.x, H(s.x, s.z) + (s.go ? Math.abs(Math.sin(T * 7 + s.a)) * 0.05 : 0), s.z); s.g.rotation.y = s.a; s.h.rotation.x = lerp(s.h.rotation.x, s.go ? 0 : 0.8, dt * 2); s.h.position.y = lerp(s.h.position.y, s.go ? 1.2 : 0.72, dt * 2); }
  birds.forEach(b => { const a = T * 0.055 + b.f * 2.1, r = 120 + b.f * 34; b.g.position.set(Math.cos(a) * r, 58 + b.f * 9, Math.sin(a) * r).add(v3.copy(b.o).applyAxisAngle(camera.up, -a)); b.g.rotation.y = -a; const f = Math.sin(T * 7 + b.p) * (Math.sin(T * 0.6 + b.p) > -0.2 ? 0.55 : 0.08); b.l.rotation.z = f; b.r.rotation.z = -f; });
  if (ac && !muted && (plink -= dt) < 0) { plink = 1.6 + Math.random() * 3.4; const n = Math.floor(Math.random() * 5); tone([392, 440, 523, 587, 659][n], 0, 0.028, 3.2); if (Math.random() < 0.4) tone([392, 440, 523, 587, 659][n] / 2, 0.1, 0.03, 4); }
  v3.copy(camera.position).addScaledVector(sunDir, 1000).project(camera); const out = Math.max(Math.abs(v3.x), Math.abs(v3.y)); rays.uniforms.uS.value.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5, v3.z < 1 ? 1 - smoothstep(out, 1, 1.7) : 0);
  life.step(dt, T, pos, G.state === 'bloom' || intro < 1 || !$('#end').hidden);
  overlay();
}
const clock = new THREE.Clock();
function loop() {
  requestAnimationFrame(loop); const raw = clock.getDelta(); step(Math.min(raw, 0.05)); composer.render();
  // 느린 기기: 해상도 → 풀 양 → 그림자·빛 번짐 순서로 줄임
  if (++frames > 50 && document.visibilityState === 'visible') { slow = lerp(slow, Math.min(raw, 0.2), 0.05); if (slow > 0.027 && level < 5) { level++; if (level === 1 || level === 3) { ratio *= 0.75; resize(); } else if (level === 5) { bloom.enabled = false; sun.shadow.mapSize.set(1024, 1024); sun.shadow.map?.dispose(); sun.shadow.map = null; } else for (const m of world.meadow) m.g.instanceCount = Math.floor(m.count * (level === 2 ? 0.55 : 0.3)); frames = 0; slow = 0.016; } }
}
resize(); reset(); step(0.001, true); window.__ready = true; $('#loading').classList.add('gone'); setTimeout(() => { $('#loading').hidden = true; }, 900);
window.__world = {G, step, pos, spots, drop, world, H, slope, render: () => composer.render(), go: (x, z) => { auto = {x, z}; }, set: o => { if ('yaw' in o) yaw = o.yaw; if ('pitch' in o) pitch = o.pitch; if ('zoom' in o) zoom = o.zoom; if ('hour' in o) hour = o.hour; if ('intro' in o) intro = o.intro; idleLook = -99; }, giants, life, rite, view: () => ({yaw, pitch, locked: locked(), edge}), info: () => renderer.info.render, state: () => ({level, ratio, slow, gliding, grounded})}; // 브라우저 확인·디버깅용
if (!/[?&]manual/.test(location.search)) loop();
