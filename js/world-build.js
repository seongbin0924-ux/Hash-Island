// 건물: 섬마다 다른 집과 상징 건물, 하늘 우체국. 도형과 질감은 전부 코드로 만들고 섬·재질별로 합쳐서 그린다.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {B, HUB, U, H, isles, spots, angle, env, canvasTex, rnd} from './world-map.js';
import {TINT, tube} from './world-flora.js';
import {PHOTO, GRAIN, rub} from './world-photo.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;

// ---------- 질감 ----------
const speck = (g, n, k, c, a = 0.16) => { for (let i = 0; i < k; i++) { g.fillStyle = `rgba(${c},${rnd() * a})`; g.beginPath(); g.ellipse(rnd() * n, rnd() * n, 2 + rnd() * 16, 1 + rnd() * 7, rnd() * 3, 0, 7); g.fill(); } };
// 256으로 그린 무늬를 두 배로 키우고 그 위에 사진 결을 얹음
const skin = (draw, k, a, size) => canvasTex(512, (g, n) => { const c = document.createElement('canvas'); c.width = c.height = 256; draw(c.getContext('2d'), 256); g.drawImage(c, 0, 0, n, n); rub(g, n, k, a, size); });
export const TEX = {
  wall: skin((g, n) => { g.fillStyle = '#f6eee2'; g.fillRect(0, 0, n, n); g.globalAlpha = 0.35; speck(g, n, 120, '150,120,90'); speck(g, n, 90, '255,255,255'); }, GRAIN.sand, 0.55, 512),
  adobe: skin((g, n) => { g.fillStyle = '#efe0cd'; g.fillRect(0, 0, n, n); speck(g, n, 260, '150,100,60', 0.14); speck(g, n, 160, '255,245,225', 0.2); for (let i = 0; i < 220; i++) { g.fillStyle = `rgba(120,80,40,${rnd() * 0.4})`; g.fillRect(rnd() * n, rnd() * n, 2 + rnd() * 6, 1); } }, GRAIN.sand, 0.8, 512),
  tile: skin((g, n) => { g.fillStyle = '#5c5c5c'; g.fillRect(0, 0, n, n); for (let y = 0; y < 8; y++) for (let x = -1; x < 8; x++) { const l = 175 + rnd() * 80; g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.roundRect(x * 36 + (y % 2) * 18 + 1, y * 32 - 8, 33, 38, [0, 0, 13, 13]); g.fill(); g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(x * 36 + (y % 2) * 18, y * 32 - 1, 36, 4); } }, GRAIN.rock, 0.75, 256),
  giwa: skin((g, n) => { g.fillStyle = '#4a4a4e'; g.fillRect(0, 0, n, n); for (let x = 0; x < 6; x++) { const X = x * n / 6, w = n / 6, q = g.createLinearGradient(X, 0, X + w, 0); q.addColorStop(0, '#55555a'); q.addColorStop(0.22, '#8e8e94'); q.addColorStop(0.5, '#f2f2f4'); q.addColorStop(0.78, '#8a8a90'); q.addColorStop(1, '#505056'); g.fillStyle = q; g.fillRect(X, 0, w, n); } for (let y = 0; y < 8; y++) { g.fillStyle = 'rgba(20,20,30,.42)'; g.fillRect(0, y * 32, n, 3); g.fillStyle = 'rgba(255,255,255,.16)'; g.fillRect(0, y * 32 + 3, n, 3); } speck(g, n, 60, '40,50,40'); }, GRAIN.rock, 0.6, 256),
  wood: PHOTO.plank, board: PHOTO.floor,
  straw: skin((g, n) => { g.fillStyle = '#c9b184'; g.fillRect(0, 0, n, n); for (let i = 0; i < 1500; i++) { const l = 130 + rnd() * 125; g.strokeStyle = `rgba(${l},${l * 0.86},${l * 0.6},.7)`; g.lineWidth = 1 + rnd() * 1.6; const x = rnd() * n, y = rnd() * n; g.beginPath(); g.moveTo(x, y); g.lineTo(x + rnd() * 10 - 5, y + 24 + rnd() * 34); g.stroke(); } for (let y = 0; y < 4; y++) { g.fillStyle = 'rgba(70,45,20,.28)'; g.fillRect(0, y * 64, n, 5); } }, GRAIN.soil, 0.7, 256),
  stone: skin((g, n) => { g.fillStyle = '#776d66'; g.fillRect(0, 0, n, n); for (let y = 0; y < 6; y++) for (let x = -1; x < 5; x++) { const l = rnd() * 45, w = 50 + rnd() * 8; g.fillStyle = `rgb(${165 + l},${157 + l},${146 + l})`; g.beginPath(); g.roundRect(x * 58 + (y % 2) * 28 + 3, y * 42.7 + 3, w, 37, 10); g.fill(); } speck(g, n, 120, '60,55,50'); }, GRAIN.rock, 0.95, 256),
};

// ---------- 재질 ----------
export const mats = {};
export const mat = (key, tex, color, o = {}) => (mats[key] ??= env(new THREE.MeshStandardMaterial({color, map: tex, bumpMap: tex, bumpScale: 2.4, roughness: 0.92, ...o}), 'b' + !!tex + !!o.vertexColors, null, true));
mat('wall', TEX.wall, '#c4b7a6'); mat('wood', TEX.wood, '#c99a6c'); mat('dark', TEX.board, '#8d7360'); mat('log', TEX.board, '#c2a184'); mat('stone', TEX.stone, '#d6cdc2'); mat('marble', TEX.wall, '#d8d2cc', {roughness: 0.45}); mat('white', null, '#e3dacf'); mat('curb', TEX.adobe, '#b5aaa2'); mat('snow', null, '#dfe6f2', {roughness: 0.8});
mat('metal', null, '#46504e', {roughness: 0.5, metalness: 0.4}); mat('leaf', null, '#5c9440'); mat('brass', null, '#ffc94d', {roughness: 0.35, metalness: 0.5}); mat('rope', null, '#c9a878'); mat('red', null, '#d2473a'); mat('ink', null, '#33303a'); mat('cloth', null, '#fff0dc', {side: THREE.DoubleSide});
mat('adobe', TEX.adobe, '#cf9a72'); mat('adobe2', TEX.adobe, '#d8ae88'); mat('mud', TEX.adobe, '#d99a70'); mat('straw', TEX.straw, '#e3c184'); mat('reed', TEX.straw, '#a8a05e'); mat('giwa', TEX.giwa, '#5f6573', {roughness: 0.7}); mat('dan', TEX.board, '#a8543a'); mat('paper', null, '#fff3da', {emissive: '#ffb765', emissiveIntensity: 0});
['#74889f', '#b9707f', '#94523a', '#ad7a47', '#ad6a50', '#6d8657', '#ad8c46', '#787498'].forEach((c, i) => mat('roof' + i, TEX.tile, c)); [...TINT, '#c8b6ff'].forEach((c, i) => mat('tint' + i, null, c));
mats.lamp = env(new THREE.MeshStandardMaterial({color: '#fff0c4', emissive: '#ffb054', roughness: 0.4}), 'b0');
mats.glass = env(new THREE.MeshStandardMaterial({color: '#b9cfdc', emissive: '#ffae55', roughness: 0.15}), 'b0');
mats.pane = env(new THREE.MeshStandardMaterial({color: '#dff3ee', roughness: 0.08, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false}), 'b0');

// ---------- 도형 모으기 ----------
const bins = Array.from({length: 8}, () => ({})), M4 = new THREE.Matrix4(), E = new THREE.Euler(); let here = 0;
function add(g, key, frame, x = 0, y = 0, z = 0, r = [0, 0, 0], uv = 0) { // uv: 질감 한 칸 크기(m). 0이면 도형의 원래 uv
  g = g.index ? g.toNonIndexed() : g.clone();
  if (uv) { const n = g.attributes.normal, p = g.attributes.position, t = g.attributes.uv; for (let i = 0; i < p.count; i++) { const ax = Math.abs(n.getX(i)), ay = Math.abs(n.getY(i)), az = Math.abs(n.getZ(i)); if (ay > ax && ay > az) t.setXY(i, p.getX(i) / uv, p.getZ(i) / uv); else if (ax > az) t.setXY(i, p.getZ(i) / uv, p.getY(i) / uv); else t.setXY(i, p.getX(i) / uv, p.getY(i) / uv); } }
  g.applyMatrix4(M4.makeRotationFromEuler(E.set(...r)).setPosition(x, y, z)).applyMatrix4(frame);
  for (const k of Object.keys(g.attributes)) if (!['position', 'normal', 'uv'].includes(k)) g.deleteAttribute(k);
  (bins[here][key] ??= []).push(g);
}
export const box = (w, h, d, r = 0.05) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1)), cyl = (a, b, h, n = 16) => new THREE.CylinderGeometry(a, b, h, n), ball = (r, n = 12) => new THREE.SphereGeometry(r, n, n * 0.7 | 0), cone = (r, h, n = 16) => new THREE.ConeGeometry(r, h, n);
const slab = (w, h, d) => new THREE.BoxGeometry(w, h, d);
const frameAt = (x, z, ry, y = H(x, z)) => new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z);
const inner = (f, x, y, z, ry = 0) => f.clone().multiply(new THREE.Matrix4().makeRotationY(ry).setPosition(x, y, z));
const ID = new THREE.Matrix4(), spin = [];

// ---------- 집에 두루 쓰는 부품 ----------
function win(f, x, y, z, ry, {w = 0.84, h = 0.94, frame = 'dark', bloom = true, arch = false} = {}) {
  const q = inner(f, x, y, z, ry); add(box(w + 0.22, h + 0.22, 0.14), frame, q, 0, 0, 0, undefined, 1.4); add(box(w, h, 0.18, 0.03), 'glass', q, 0, 0, 0.01); add(slab(0.07, h, 0.2), frame, q, 0, 0, 0.03); add(slab(w, 0.07, 0.2), frame, q, 0, 0, 0.03);
  if (arch) add(cyl(w / 2 + 0.11, w / 2 + 0.11, 0.14, 20).rotateX(PI / 2), frame, q, 0, h / 2 + 0.05, 0);
  if (bloom) { add(box(w + 0.32, 0.26, 0.34), 'wood', q, 0, -h / 2 - 0.27, 0.2, undefined, 1.2); for (let i = 0; i < 5; i++) { add(ball(0.13, 7), 'leaf', q, -0.44 + i * 0.22, -h / 2 - 0.08, 0.22 + (i % 2) * 0.06); add(ball(0.085, 7), 'tint' + ((i * 3 + (x > 0 ? 1 : 0)) % B), q, -0.42 + i * 0.21, -h / 2 + 0.04, 0.28); } }
}
function door(f, z, y = 0.55, skin = 'wood', frame = 'dark') { add(box(1.25, 2.15, 0.16, 0.08), frame, f, 0, y + 1.05, z + 0.03, undefined, 1.4); add(box(1.02, 1.95, 0.2, 0.08), skin, f, 0, y + 1.0, z + 0.05, undefined, 1.2); add(ball(0.06, 8), 'brass', f, 0.36, y + 1.0, z + 0.19); }
const steps = (f, z, y = 0.62, w = 1.9, m = 'stone') => { for (let i = 0; i < 3; i++) add(box(w + i * 0.25, 0.2, 0.5), m, f, 0, y - 0.1 - i * 0.2, z + 0.25 + i * 0.42, undefined, 1.8); };
function lantern(f, x, z, tint) { add(cyl(0.05, 0.08, 2.6, 8), 'metal', f, x, 1.3, z); add(box(0.6, 0.06, 0.06), 'metal', f, x + 0.25, 2.55, z); add(box(0.26, 0.36, 0.26, 0.05), 'lamp', f, x + 0.48, 2.3, z); add(cone(0.25, 0.18, 4), tint ?? 'metal', f, x + 0.48, 2.56, z, [0, PI / 4, 0]); }
function gable(f, roof, w, d, y, pitch, over = 0.65, thick = 0.2) { // 박공지붕
  const run = w / 2 + over, len = Math.hypot(run, pitch + 0.35), an = Math.atan2(pitch + 0.35, run);
  for (const s of [-1, 1]) { add(box(len, thick, d + over * 2, 0.06), roof, f, s * run / 2, y + (pitch - 0.35) / 2 + 0.12, 0, [0, 0, -s * an], 2.2); for (const z of [-1, 1]) add(box(len, thick + 0.08, 0.16), 'dark', f, s * run / 2, y + (pitch - 0.35) / 2 + 0.1, z * (d / 2 + over - 0.03), [0, 0, -s * an], 1.5); }
}
const wedge = (f, m, w, d, y, pitch) => add(new THREE.ExtrudeGeometry(new THREE.Shape([[-w / 2, 0], [w / 2, 0], [0, pitch]].map(p => new THREE.Vector2(...p))), {depth: d, bevelEnabled: false}), m, f, 0, y, -d / 2, undefined, 3);
function chimney(f, x, y, z) { add(box(0.7, 2.2, 0.7, 0.05), 'stone', f, x, y, z, undefined, 2); add(box(0.86, 0.18, 0.86), 'stone', f, x, y + 1.15, z, undefined, 2); }
function thatch(f, m, r, y, h, n = 26) { // 겹겹이 덮은 둥근 이엉지붕
  for (let i = 0; i < 4; i++) { const t = i / 4, g = cone(r * (1 - t) + 0.12, h * (1 - t) * 0.72 + 0.4, n, 1), p = g.attributes.position; for (let k = 0; k < p.count; k++) if (p.getY(k) < 0) p.setY(k, p.getY(k) - 0.10 * Math.abs(Math.sin(k * 2.7))); g.computeVertexNormals(); add(g, m, f, 0, y + h * t * 0.86 + (h * (1 - t) * 0.72 + 0.4) / 2, 0); }
}
function curved(L, D, rise, lift) { // 처마 끝이 들린 기와지붕 한 채 (용마루가 x 방향)
  const P = [], T = [], I = [], X = 26, Z = 9;
  for (const s of [-1, 1]) for (const under of [0, 1]) { const at = P.length / 3; for (let j = 0; j <= Z; j++) for (let i = 0; i <= X; i++) { const u = i / X * 2 - 1, v = j / Z, e = Math.abs(u) ** 3; P.push(u * (L / 2 + v * v * 0.35 * Math.abs(u)), rise * (1 - v) ** 1.45 + lift * e * v * v + lift * 0.45 * e * (1 - v) - under * 0.24, s * v * D / 2 * (1 + e * 0.05)); T.push(u * L / 2.6, v * D / 5.0); if (i < X && j < Z) { const q = at + j * (X + 1) + i; (s > 0) !== !!under ? I.push(q, q + X + 1, q + 1, q + 1, q + X + 1, q + X + 2) : I.push(q, q + 1, q + X + 1, q + 1, q + X + 2, q + X + 1); } } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); g.computeVertexNormals(); return g;
}
function giwa(f, w, d, y, {rise = 1.7, lift = 0.55, over = 1.15} = {}) { // 한옥 지붕: 기와면, 용마루, 처마 서까래, 박공벽
  const L = w + over * 1.5, D = d + over * 2.2; add(curved(L, D, rise, lift), 'giwa', f, 0, y, 0);
  const top = []; for (let i = 0; i <= 8; i++) { const u = i / 4 - 1; top.push(V(u * L / 2, rise + 0.12 + lift * 0.45 * Math.abs(u) ** 3, 0)); } add(tube(top, 0.2, 0.2, 14, 0, 7), 'ink', f, 0, y, 0); for (const s of [-1, 1]) { add(box(0.24, 0.5, 0.34), 'ink', f, s * L / 2, y + rise + lift * 0.45 + 0.2, 0); const n = Math.round(L / 0.55); for (let i = 1; i < n; i++) add(cyl(0.06, 0.06, 0.9, 6).rotateX(PI / 2 + s * 0.12), 'dan', f, -L / 2 + i * L / n, y - 0.13 + lift * Math.abs(i / n * 2 - 1) ** 3 * 0.8, s * (D / 2 - 0.42)); }
  wedge(inner(f, 0, 0, 0, PI / 2), 'wall', d * 0.98, w * 0.94, y - 0.1, rise * 0.86);
}

// ---------- 섬마다 다른 집 ----------
const HOUSE = [
  (f, i) => { // 0 눈꽃 섬: 통나무집, 가파른 지붕에 눈
    const w = 4.8, d = 4.4, h = 2.9; add(box(w + 0.5, 1.2, d + 0.5, 0.12), 'stone', f, 0, 0.05, 0, undefined, 2.4); add(slab(w - 0.2, h, d - 0.2), 'dark', f, 0, 0.6 + h / 2, 0, undefined, 2);
    for (let k = 0; k < 9; k++) { const y = 0.78 + k * 0.32; for (const s of [-1, 1]) { add(cyl(0.18, 0.18, w + 0.7, 9).rotateZ(PI / 2), 'log', f, 0, y, s * d / 2); add(cyl(0.18, 0.18, d + 0.7, 9).rotateX(PI / 2), 'log', f, s * w / 2, y + 0.12, 0); } }
    const p = 3.1; wedge(f, 'log', w, d, 0.6 + h, p); gable(f, 'dark', w, d, 0.6 + h, p, 0.8); const run = w / 2 + 0.8, len = Math.hypot(run, p + 0.35), an = Math.atan2(p + 0.35, run);
    for (const s of [-1, 1]) add(box(len * 0.98, 0.34, d + 1.75, 0.16), 'snow', f, s * run / 2 * 0.99, 0.6 + h + (p - 0.35) / 2 + 0.36, 0, [0, 0, -s * an]);
    chimney(f, 1.3, h + 2.9, -1); add(box(0.98, 0.26, 0.98, 0.12), 'snow', f, 1.3, h + 4.2, -1); door(f, d / 2 + 0.16, 0.55, i % 2 ? 'tint0' : 'red'); steps(f, d / 2 + 0.2); for (const s of [-1, 1]) win(f, s * w * 0.33, 2.1, d / 2 + 0.17, 0, {bloom: false, frame: 'white'}); win(f, 0, h + 1.7, d / 2 + 0.05, 0, {w: 0.7, h: 0.7, bloom: false, frame: 'white'}); for (const s of [-1, 1]) win(f, s * (w / 2 + 0.17), 2.1, 0, s * PI / 2, {bloom: false, frame: 'white'});
    for (let k = 0; k < 7; k++) add(cyl(0.16, 0.16, 1, 8).rotateX(PI / 2), 'log', f, -w / 2 - 0.6 - (k % 4) * 0.33 + (k > 3 ? 0.16 : 0), 0.18 + (k > 3 ? 0.28 : 0), 0.6);
  },
  (f, i) => { // 1 벚꽃 섬: 회벽에 나무 골조, 분홍 기와
    const w = 5, h = 3.1, d = 4.4, up = i % 3 === 1; add(box(w + 0.5, 1.3, d + 0.5, 0.12), 'stone', f, 0, 0.1, 0, undefined, 2.4); add(box(w, h, d, 0.06), 'wall', f, 0, 0.6 + h / 2, 0, undefined, 3);
    let top = 0.6 + h, W = w, D = d, y0 = 0.6; if (up) { W += 0.5; D += 0.5; y0 = top; add(box(W, h * 0.75, D, 0.06), 'wall', f, 0, top + h * 0.375, 0, undefined, 3); for (let k = -2; k <= 2; k++) add(slab(0.2, 0.2, D + 0.4), 'dark', f, k * w * 0.22, top, 0, undefined, 1.5); top += h * 0.75; }
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { add(slab(0.24, top - y0, 0.24), 'dark', f, sx * W / 2, (y0 + top) / 2, sz * D / 2, undefined, 1.5); if (up) add(slab(0.24, h, 0.24), 'dark', f, sx * w / 2, 0.6 + h / 2, sz * d / 2, undefined, 1.5); }
    for (const sz of [-1, 1]) { add(slab(W, 0.2, 0.14), 'dark', f, 0, top - 0.1, sz * (D / 2 + 0.03), undefined, 1.5); for (const sx of [-1, 1]) add(slab(0.15, (top - y0) * 1.05, 0.12), 'dark', f, sx * W * 0.36, (y0 + top) / 2, sz * (D / 2 + 0.03), [0, 0, sx * 0.42], 1.5); }
    const p = W * 0.46; wedge(f, 'wall', W, D - 0.1, top, p); gable(f, i % 2 ? 'roof7' : 'roof1', W, D, top, p); add(cyl(0.14, 0.14, D + 1.5, 8), i % 2 ? 'roof7' : 'roof1', f, 0, top + p + 0.24, 0, [PI / 2, 0, 0]); chimney(f, W * 0.27, top + p * 0.75, -D * 0.22);
    door(f, d / 2, 0.55, 'tint1'); steps(f, d / 2); for (const s of [-1, 1]) { win(f, s * w * 0.32, 2.05, d / 2 + 0.03, 0); win(f, s * (w / 2 + 0.03), 2.05, 0, s * PI / 2); if (up) win(f, s * w * 0.25, 0.6 + h * 1.36, D / 2 + 0.03, 0); }
  },
  (f, i) => { // 2 단풍 섬: 땅까지 내려오는 세모 지붕 산장
    const w = 6.2, d = 5, p = 5.6; add(box(w + 0.4, 1.0, d + 1.0, 0.1), 'stone', f, 0, 0.05, 0.1, undefined, 2.4); wedge(f, 'wood', w - 0.5, d, 0.55, p - 0.35); gable(f, i % 2 ? 'roof2' : 'dark', w, d, 0.5, p, 0.45, 0.26);
    for (const z of [d / 2 + 0.03]) { for (const y of [2.7]) add(slab(w * 0.5, 0.2, 0.16), 'dark', f, 0, y + 0.1, z, undefined, 1.5); add(slab(0.18, 2.6, 0.16), 'dark', f, 0, 4.2, z, undefined, 1.5); }
    door(f, d / 2, 0.5, 'dark', 'log'); for (const s of [-1, 1]) { win(f, s * 1.45, 1.75, d / 2 + 0.03, 0, {w: 0.7, h: 0.8}); win(f, s * 0.6, 3.55, d / 2 + 0.05, 0, {w: 0.72, h: 0.8, bloom: false}); }
    add(box(w - 0.6, 0.16, 1.9), 'wood', f, 0, 0.62, d / 2 + 1.1, undefined, 1.4); for (const s of [-1, 1]) { add(cyl(0.09, 0.1, 1.0, 8), 'dark', f, s * (w / 2 - 0.45), 1.1, d / 2 + 1.9); add(slab(1.7, 0.09, 0.09), 'dark', f, s * 1.75, 1.55, d / 2 + 1.9); } steps(f, d / 2 + 2, 0.6, 1.4, 'wood'); chimney(f, 1.5, 5.0, -1.2);
    for (let k = 0; k < 3; k++) add(ball(0.32 - k * 0.05, 14), 'tint2', f, -2.2 + k * 0.62, 0.9, d / 2 + 1.55);
  },
  (f, i) => { // 3 바오밥 섬: 둥근 흙집, 짚 지붕, 무늬 띠
    const r = 2.3 + (i % 3) * 0.25; add(cyl(r + 0.35, r + 0.5, 0.5, 26), 'stone', f, 0, 0.12, 0, undefined, 2.2); add(cyl(r * 0.96, r, 2.7, 30), 'mud', f, 0, 1.7, 0, undefined, 3); thatch(f, 'straw', r + 1.15, 2.7, 2.9); add(ball(0.24), 'dark', f, 0, 5.75, 0);
    for (let k = 0; k < 18; k++) { const a = k / 18 * 2 * PI; if (Math.abs(Math.sin(a) - 1) < 0.12) continue; add(cone(0.24, 0.42, 3), k % 2 ? 'white' : 'tint' + (i % 2 ? 3 : 2), f, Math.cos(a) * r * 0.985, 1.05, Math.sin(a) * r * 0.985, [0, -a + PI / 2, k % 2 ? 0 : PI]); }
    for (let k = 0; k < 10; k++) { const a = k / 10 * 2 * PI + 0.3; add(cyl(0.07, 0.08, 2.9, 7), 'dark', f, Math.cos(a) * (r + 0.85), 1.45, Math.sin(a) * (r + 0.85)); }
    door(f, r - 0.05, 0.3, 'tint3', 'dark'); for (const s of [-1, 1]) win(f, Math.sin(s * 0.95) * r, 1.9, Math.cos(0.95) * r, s * 0.95, {w: 0.6, h: 0.65, bloom: false});
    for (let k = 0; k < 3; k++) { add(ball(0.36 - k * 0.06, 14).scale(1, 1.15, 1), 'mud', f, -r - 0.9 + k * 0.4, 0.38 - k * 0.05, 1.5 + k * 0.5); }
  },
  (f, i) => { // 4 별빛 사막 섬: 층층이 쌓은 흙벽돌 집, 둥근 지붕과 천막
    const w = 5.2, d = 4.6, m = i % 2 ? 'adobe' : 'adobe2'; add(box(w, 3.2, d, 0.28), m, f, 0, 1.6, 0, undefined, 3); add(box(w + 0.12, 0.34, d + 0.12, 0.14), m, f, 0, 3.3, 0, undefined, 3); add(slab(w - 0.5, 0.1, d - 0.5), 'wood', f, 0, 3.28, 0, undefined, 2);
    if (i % 2) { add(box(w * 0.55, 2.4, d * 0.62, 0.24), 'adobe2', f, -w * 0.2, 4.4, -0.5, undefined, 3); add(new THREE.SphereGeometry(1.35, 26, 14, 0, 6.29, 0, PI / 2), 'tint0', f, -w * 0.2, 5.55, -0.5); add(cone(0.1, 0.7, 8), 'brass', f, -w * 0.2, 7.1, -0.5); win(f, -w * 0.2, 4.5, d * 0.31 - 0.47, 0, {w: 0.55, h: 0.8, bloom: false, frame: 'tint0', arch: true}); }
    else { for (const s of [-1, 1]) for (const z of [-1, 1]) add(cyl(0.06, 0.06, 2.1, 7), 'dark', f, s * 1.7 - 0.2, 4.3, z * 1.2 - 0.2); const c = new THREE.PlaneGeometry(4.2, 3.2, 10, 8).rotateX(-PI / 2), p = c.attributes.position; for (let k = 0; k < p.count; k++) p.setY(k, -0.35 * (1 - (p.getX(k) / 2.1) ** 2) * (1 - (p.getZ(k) / 1.6) ** 2)); c.computeVertexNormals(); add(c, i % 4 ? 'cloth' : 'tint4', f, -0.2, 5.35, -0.2); }
    for (let k = 0; k < 6; k++) add(cyl(0.09, 0.09, 0.7, 8).rotateX(PI / 2), 'dark', f, -w / 2 + 0.5 + k * (w - 1) / 5, 2.85, d / 2 + 0.25);
    add(cyl(0.72, 0.72, 0.2, 22).rotateX(PI / 2), 'tint0', f, 0, 1.75, d / 2 + 0.02); add(box(1.44, 1.75, 0.2), 'tint0', f, 0, 0.88, d / 2 + 0.02); add(cyl(0.55, 0.55, 0.24, 22).rotateX(PI / 2), 'wood', f, 0, 1.75, d / 2 + 0.04, undefined, 1.2); add(box(1.1, 1.75, 0.24), 'wood', f, 0, 0.88, d / 2 + 0.04, undefined, 1.2);
    for (const s of [-1, 1]) win(f, s * w * 0.33, 1.95, d / 2 + 0.02, 0, {w: 0.5, h: 0.75, bloom: false, frame: 'tint0', arch: true}); for (let k = 0; k < 12; k++) add(cyl(0.16, 0.16, 0.55, 5), 'adobe', f, w / 2 + 0.55, 0.12, -1.2 + k * 0.01, [k, 0, 0]);
    for (let k = 0; k < 3; k++) add(ball(0.34, 14).scale(1, 1.25, 1), ['adobe', 'tint0', 'adobe2'][k], f, w / 2 + 0.6, 0.4, 0.3 + k * 0.72);
  },
  (f, i) => { // 5 밀림 섬: 기둥 위에 올린 풀지붕 집, 사다리와 등불
    const w = 4.8, d = 4.2, y = 2.3; for (const sx of [-1, 0, 1]) for (const sz of [-1, 1]) add(cyl(0.15, 0.2, y + 1.2, 8), 'dark', f, sx * w * 0.52, y / 2 - 0.4, sz * d * 0.56, undefined);
    add(box(w + 2, 0.2, d + 2.4), 'wood', f, 0, y, 0.3, undefined, 1.4); add(box(w - 0.4, 2.5, d - 0.4), 'log', f, 0, y + 1.35, 0, undefined, 1.6); for (let k = 0; k < 13; k++) add(cyl(0.09, 0.09, 2.5, 7), 'reed', f, -w / 2 + 0.2 + k * (w - 0.4) / 12, y + 1.35, d / 2 - 0.2);
    const p = 2.7; wedge(f, 'reed', w, d, y + 2.55, p); for (let k = 0; k < 3; k++) { const s2 = 1 - k * 0.26; for (const s of [-1, 1]) { const run = (w / 2 + 1.1) * s2, ps = (p + 0.95) * s2, len = Math.hypot(run, ps), an = Math.atan2(ps, run); add(box(len, 0.34, d + 2.2 - k * 0.15, 0.12), k % 2 ? 'straw' : 'reed', f, s * run / 2, y + 2.55 + p - ps / 2 + 0.12 + k * 0.10, 0, [0, 0, -s * an], 1.8); } }
    const q = inner(f, 0, y - 0.45, 0); door(q, d / 2 - 0.2, 0.5, 'tint5'); for (const s of [-1, 1]) { win(f, s * w * 0.32, y + 1.5, d / 2 - 0.12, 0, {w: 0.7, h: 0.75, bloom: true}); for (let k = 0; k < 5; k++) add(cyl(0.05, 0.05, 0.9, 6), 'dark', f, s * (0.85 + k * 0.62), y + 0.5, d / 2 + 1.4); add(cyl(0.05, 0.05, 2.7, 6).rotateZ(PI / 2), 'dark', f, s * 2.1, y + 0.95, d / 2 + 1.4); add(ball(0.2, 10), 'lamp', f, s * 2.6, y + 1.9, d / 2 + 0.9); add(cyl(0.015, 0.015, 0.6, 4), 'rope', f, s * 2.6, y + 2.3, d / 2 + 0.9); }
    for (const s of [-1, 1]) add(cyl(0.06, 0.06, 2.9, 6), 'dark', f, s * 0.5, y / 2 - 0.1, d / 2 + 1.95, [-0.42, 0, 0]); for (let k = 0; k < 6; k++) add(cyl(0.05, 0.05, 1, 6).rotateZ(PI / 2), 'wood', f, 0, 0.2 + k * 0.4, d / 2 + 2.42 - k * 0.18);
  },
  (f, i) => { // 6 은행나무 섬: 한옥. 돌 기단, 붉은 기둥, 창호문, 툇마루
    const w = i % 2 ? 6.4 : 5.4, d = 3.8, h = 2.6; add(box(w + 1.8, 0.7, d + 2.4, 0.06), 'stone', f, 0, 0.1, 0.1, undefined, 2.2); add(box(w + 0.7, 0.16, d + 1.5), 'wood', f, 0, 0.82, 0.3, undefined, 1.6); add(slab(w, h, d), 'wall', f, 0, 0.85 + h / 2, -0.15, undefined, 3);
    const n = i % 2 ? 4 : 3; for (let k = 0; k <= n; k++) { const x = -w / 2 + k * w / n; add(cyl(0.13, 0.14, h + 0.1, 12), 'dan', f, x, 0.85 + h / 2, d / 2 - 0.1); add(cyl(0.13, 0.14, h, 12), 'dan', f, x, 0.85 + h / 2, -d / 2 - 0.15); add(cyl(0.11, 0.12, h + 0.1, 10), 'dan', f, x, 0.85 + h / 2, d / 2 + 0.75); add(cyl(0.22, 0.26, 0.24, 10), 'stone', f, x, 0.52, d / 2 + 0.75); }
    for (const z of [d / 2 - 0.1, d / 2 + 0.75]) add(slab(w + 0.3, 0.24, 0.2), 'dan', f, 0, 0.85 + h - 0.08, z, undefined, 1.5);
    for (let k = 0; k < n; k++) { const x = -w / 2 + (k + 0.5) * w / n, W = w / n - 0.42; add(box(W, 1.75, 0.1), 'dan', f, x, 1.8, d / 2 - 0.1, undefined, 1.4); add(slab(W - 0.14, 1.6, 0.12), 'paper', f, x, 1.8, d / 2 - 0.09); for (let m = 1; m < 5; m++) add(slab(0.035, 1.6, 0.14), 'dan', f, x - W / 2 + m * W / 5, 1.8, d / 2 - 0.085); for (let m = 0; m < 6; m++) add(slab(W - 0.12, 0.035, 0.14), 'dan', f, x, 1.12 + m * 0.27, d / 2 - 0.085); }
    const g = inner(f, 0, 0, 0.12); giwa(g, w, d, 0.85 + h + 0.12); add(box(1.3, 0.24, 0.5), 'stone', f, 0, 0.58, d / 2 + 1.5, undefined, 1.8);
    for (let k = 0; k < 5; k++) add(ball(0.34 - (k % 2) * 0.07, 14).scale(1, 1.12, 1), 'ink', f, -w / 2 - 0.55 + (k % 3) * 0.6 - 0.4, 0.42, -d / 2 + 0.2 + (k > 2 ? 0.7 : 0));
  },
];

// ---------- 섬마다 하나씩 있는 상징 건물 ----------
const LANDMARK = [
  f => { // 눈꽃: 옛 우체국 시계탑
    add(box(3.4, 1.4, 3.4), 'stone', f, 0, 0.6, 0, undefined, 2.4); add(box(2.8, 11, 2.8), 'wall', f, 0, 6.2, 0, undefined, 3); for (const x of [-1, 1]) for (const z of [-1, 1]) add(box(0.36, 11, 0.36), 'log', f, x * 1.4, 6.2, z * 1.4, undefined, 1.5); for (const y of [4.2, 8.4]) add(box(3.1, 0.3, 3.1), 'log', f, 0, y, 0, undefined, 1.5); add(box(3.7, 0.4, 3.7), 'log', f, 0, 11.8, 0, undefined, 1.5);
    add(cone(2.9, 4.6, 4), 'dark', f, 0, 14.2, 0, [0, PI / 4, 0], 2); add(cone(2.95, 3.4, 4), 'snow', f, 0, 15.0, 0, [0, PI / 4, 0]); add(ball(0.3), 'brass', f, 0, 16.9, 0); for (let i = 0; i < 4; i++) { const q = inner(f, 0, 10.1, 0, i * PI / 2); add(cyl(1.05, 1.05, 0.16, 32).rotateX(PI / 2), 'lamp', q, 0, 0, 1.42); add(new THREE.TorusGeometry(1.08, 0.09, 8, 32), 'brass', q, 0, 0, 1.5); add(slab(0.1, 0.76, 0.08), 'ink', q, 0, 0.32, 1.54); add(slab(0.5, 0.1, 0.08), 'ink', q, 0.2, 0, 1.54); } door(f, 1.65, 0.5, 'tint0');
  },
  (f, g) => { // 벚꽃: 풍차
    add(cyl(1.9, 2.9, 8, 16), 'wall', f, 0, 4, 0, undefined, 3); add(cyl(2.95, 3.1, 1.4, 16), 'stone', f, 0, 0.6, 0, undefined, 2.4); add(cyl(2.3, 2.1, 0.35, 16), 'dark', f, 0, 7.9, 0); add(cone(2.35, 2.9, 16), 'roof1', f, 0, 9.5, 0); door(f, 2.65, 0.3, 'tint1'); win(f, 0, 5.2, 2.25, 0, {});
    const w = new THREE.Group(); for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.z = i * PI / 2; const s = new THREE.Mesh(box(0.2, 6.2, 0.16), mats.dark), c = new THREE.Mesh(box(1.35, 4.6, 0.05, 0.02), mats.cloth); s.position.y = 3.1; c.position.set(0.7, 3.7, 0); for (let k = 0; k < 5; k++) { const b = new THREE.Mesh(slab(1.4, 0.07, 0.12), mats.dark); b.position.set(0.7, 1.6 + k * 1.05, 0.02); a.add(b); } s.castShadow = c.castShadow = true; a.add(s, c); w.add(a); } w.position.set(0, 8, 2.6); g.add(w); spin.push([w, 'z', 0.6]);
  },
  (f, g) => { // 단풍: 물레방아 방앗간
    add(box(5.4, 1.4, 4.6), 'stone', f, 0, 0.5, 0, undefined, 2.4); add(box(5, 3.6, 4.2), 'wood', f, 0, 3, 0, undefined, 2); for (const x of [-1, 1]) for (const z of [-1, 1]) add(box(0.32, 3.7, 0.32), 'dark', f, x * 2.5, 3, z * 2.1, undefined, 1.5); wedge(f, 'wood', 5, 4.2, 4.8, 2.6); gable(f, 'roof2', 5, 4.2, 4.8, 2.6, 0.7); door(f, 2.12, 1.0, 'dark', 'log'); steps(f, 2.2, 1.1); for (const s of [-1, 1]) win(f, s * 1.6, 3.2, 2.15, 0, {});
    const w = new THREE.Group(); for (const z of [-0.5, 0.5]) { const r = new THREE.Mesh(new THREE.TorusGeometry(2.5, 0.13, 8, 36), mats.dark); r.position.z = z; w.add(r); } for (let i = 0; i < 12; i++) { const a = i * PI / 6, b = new THREE.Mesh(box(0.7, 0.1, 1.2), mats.wood); b.position.set(Math.cos(a) * 2.45, Math.sin(a) * 2.45, 0); b.rotation.z = a; if (i < 6) for (const z of [-0.5, 0.5]) { const s = new THREE.Mesh(slab(4.9, 0.12, 0.1), mats.dark); s.rotation.z = a; s.position.z = z; w.add(s); } w.add(b); } w.traverse(m => { m.castShadow = true; }); const ax = new THREE.Group(); ax.rotation.y = PI / 2; ax.position.set(3.4, 2.5, 0); ax.add(w); g.add(ax); spin.push([w, 'z', -0.5]);
  },
  f => { // 바오밥: 초원을 내려다보는 망루
    for (const x of [-1, 1]) for (const z of [-1, 1]) add(tube([V(x * 2.1, -0.3, z * 2.1), V(x * 1.6, 4, z * 1.6), V(x * 1.3, 8, z * 1.3)], 0.2, 0.16, 6), 'dark', f); for (const y of [2.6, 5.2]) for (const s of [-1, 1]) { add(slab(4.2, 0.12, 0.12), 'rope', f, 0, y, s * (2.0 - y * 0.1), [0, 0, 0.5]); add(slab(0.12, 0.12, 4.2), 'rope', f, s * (2.0 - y * 0.1), y, 0, [0.5, 0, 0]); }
    add(cyl(2.4, 2.4, 0.26, 24), 'wood', f, 0, 8, 0, undefined, 1.6); for (let i = 0; i < 16; i++) { const a = i / 16 * 2 * PI; add(cyl(0.05, 0.05, 1, 6), 'dark', f, Math.cos(a) * 2.2, 8.6, Math.sin(a) * 2.2); if (i % 4 === 2) add(cyl(0.08, 0.08, 2.6, 6), 'dark', f, Math.cos(a) * 2.0, 9.3, Math.sin(a) * 2.0); } add(new THREE.TorusGeometry(2.2, 0.06, 6, 30).rotateX(PI / 2), 'rope', f, 0, 9.1, 0); thatch(f, 'straw', 3.1, 10.4, 2.6); add(ball(0.24, 10), 'lamp', f, 0, 10.0, 0);
    for (const s of [-1, 1]) add(cyl(0.06, 0.06, 8.6, 6), 'dark', f, s * 0.4, 4, 2.5, [-0.13, 0, 0]); for (let i = 0; i < 16; i++) add(cyl(0.045, 0.045, 0.85, 6).rotateZ(PI / 2), 'wood', f, 0, 0.4 + i * 0.5, 3.0 - i * 0.065);
  },
  f => { // 별빛 사막: 천문대
    add(cyl(3.4, 3.7, 1.2, 28), 'adobe', f, 0, 0.5, 0, undefined, 2.4); add(cyl(3, 3.2, 5, 28), 'adobe2', f, 0, 3.4, 0, undefined, 3); add(cyl(3.3, 3.3, 0.4, 28), 'tint0', f, 0, 6, 0); add(new THREE.SphereGeometry(3.05, 30, 16, 0, 5.7, 0, PI / 2).rotateY(-1.28), 'tint0', f, 0, 6.15, 0); add(cyl(0.5, 0.68, 4.8, 18), 'brass', f, 0, 8.6, 2.0, [0.75, 0, 0]); add(cyl(0.74, 0.74, 0.3, 18), 'ink', f, 0, 10.35, 3.63, [0.75, 0, 0]);
    for (let i = 0; i < 8; i++) { const a = i * PI / 4 + PI / 8; win(f, Math.sin(a) * 3.05, 4, Math.cos(a) * 3.05, a, {w: 0.55, h: 1.0, bloom: false, frame: 'tint0', arch: true}); } door(f, 3.1, 0.6, 'wood', 'tint0'); steps(f, 3.4, 1.0, 2, 'adobe2'); for (let i = 0; i < 14; i++) { const a = i / 14 * 2 * PI; add(cone(0.12, 0.3, 4), 'brass', f, Math.cos(a) * 3.2, 6.34, Math.sin(a) * 3.2); }
  },
  f => { // 밀림: 난초 온실
    add(box(8, 0.8, 5), 'stone', f, 0, 0.3, 0, undefined, 2.4); add(cyl(2.4, 2.4, 7.4, 28).rotateZ(PI / 2), 'pane', f, 0, 0.7, 0); for (let i = 0; i < 8; i++) add(new THREE.TorusGeometry(2.43, 0.07, 6, 28, PI), 'white', f, -3.7 + i * 1.057, 0.7, 0, [0, PI / 2, 0]); for (const a of [0.5, 1.05, 1.57, 2.1, 2.64]) add(slab(7.5, 0.07, 0.07), 'white', f, 0, 0.7 + Math.sin(a) * 2.43, Math.cos(a) * 2.43);
    for (let i = 0; i < 12; i++) { const x = -3.1 + i * 0.56, z = i % 2 ? 0.8 : -0.8; add(ball(0.38 + (i % 3) * 0.1, 9), 'leaf', f, x, 1.05, z); for (let k = 0; k < 3; k++) add(ball(0.12, 7).scale(1.4, 0.7, 1), k % 2 ? 'white' : 'tint1', f, x + (k - 1) * 0.2, 1.5 + k * 0.12, z); } add(ball(0.2), 'lamp', f, 0, 2.6, 0);
  },
  f => { // 은행나무: 종이 걸린 정자
    add(box(6.4, 0.8, 6.4, 0.06), 'stone', f, 0, 0.1, 0, undefined, 2.2); add(box(5.6, 0.2, 5.6), 'wood', f, 0, 1.2, 0, undefined, 1.6); for (const x of [-1, 1]) for (const z of [-1, 1]) { add(cyl(0.19, 0.2, 4.2, 14), 'dan', f, x * 2.4, 2.9, z * 2.4); add(cyl(0.32, 0.36, 0.7, 12), 'stone', f, x * 2.4, 0.75, z * 2.4); }
    for (const s of [-1, 1]) { add(slab(5.2, 0.3, 0.24), 'dan', f, 0, 4.85, s * 2.4, undefined, 1.5); add(slab(0.24, 0.3, 5.2), 'dan', f, s * 2.4, 4.85, 0, undefined, 1.5); if (s < 0) for (let k = 0; k < 9; k++) add(cyl(0.04, 0.04, 0.6, 6), 'dan', f, -2.2 + k * 0.55, 1.6, s * 2.4); add(slab(0.1, 0.1, 4.8), 'dan', f, s * 2.4, 1.95, 0); } giwa(f, 5.0, 5.0, 5.1, {rise: 2.4, lift: 0.8});
    add(cyl(0.04, 0.04, 0.8, 6), 'rope', f, 0, 4.4, 0); add(new THREE.LatheGeometry([[0, 1.5], [0.35, 1.45], [0.5, 1.1], [0.58, 0.5], [0.72, 0.05], [0.66, 0]].map(p => new THREE.Vector2(...p)), 24), 'brass', f, 0, 2.6, 0); steps(f, 2.9, 1.3, 1.8);
  },
];
const YARD = [ // 마당 꾸밈: 섬 느낌을 더하는 소품
  f => { for (const [r, y] of [[0.75, 0.6], [0.55, 1.55], [0.4, 2.25]]) add(ball(r, 18), 'snow', f, 0, y, 0); add(cone(0.08, 0.4, 8).rotateX(PI / 2), 'tint2', f, 0, 2.27, 0.5); for (const s of [-1, 1]) { add(ball(0.05, 8), 'ink', f, s * 0.14, 2.38, 0.36); add(cyl(0.03, 0.02, 0.9, 5), 'dark', f, s * 0.85, 1.75, 0, [0, 0, -s * 1.0]); } add(new THREE.TorusGeometry(0.4, 0.1, 8, 20).rotateX(PI / 2), 'red', f, 0, 1.95, 0); },
  f => { add(box(2.4, 0.12, 0.7), 'wood', f, 0, 0.55, 0, undefined, 1.2); for (const s of [-1, 1]) { add(slab(0.12, 0.55, 0.6), 'dark', f, s * 1, 0.27, 0); add(cyl(0.07, 0.08, 3, 8), 'dark', f, s * 1.5, 1.5, -0.3); } add(box(2.4, 0.5, 0.1), 'wood', f, 0, 1.0, -0.34, undefined, 1.2); for (let k = 0; k < 9; k++) { const x = -1.4 + k * 0.35; add(ball(0.09, 8), k % 2 ? 'lamp' : 'tint1', f, x, 2.85 - 0.35 * (1 - (x / 1.4) ** 2), -0.3); } },
  f => { for (let k = 0; k < 9; k++) add(cyl(0.17, 0.17, 1.3, 9).rotateX(PI / 2), 'log', f, -0.7 + (k % 4) * 0.36 + (k > 3 ? 0.18 : 0) + (k > 6 ? 0.2 : 0), 0.18 + (k > 3 ? 0.3 : 0) + (k > 6 ? 0.3 : 0), 0); for (let k = 0; k < 6; k++) { const a = k * PI / 3; add(ball(0.2, 8), 'stone', f, 2 + Math.cos(a) * 0.6, 0.1, Math.sin(a) * 0.6); } add(cone(0.24, 0.7, 7), 'lamp', f, 2, 0.4, 0); },
  f => { for (const s of [-1, 1]) { add(cyl(0.08, 0.1, 2.2, 8), 'dark', f, s * 1.6, 1.1, 0); add(cone(0.3, 0.4, 8), 'straw', f, s * 1.6, 2.35, 0); } for (let k = 0; k < 7; k++) { const x = -1.35 + k * 0.45; add(new THREE.CircleGeometry(0.2, 3), k % 2 ? 'tint2' : 'tint3', f, x, 1.95 - 0.3 * (1 - (x / 1.6) ** 2), 0, [0, 0, -PI / 2]); add(new THREE.CircleGeometry(0.2, 3), k % 2 ? 'tint2' : 'tint3', f, x, 1.95 - 0.3 * (1 - (x / 1.6) ** 2), -0.01, [0, PI, PI / 2]); } add(ball(0.22, 14), 'red', f, 0.6, 0.22, 0.9); add(new THREE.TorusGeometry(0.4, 0.1, 8, 18).rotateX(PI / 2), 'wood', f, -0.7, 0.12, 0.9); },
  f => { const c = new THREE.PlaneGeometry(3, 2, 8, 4).rotateX(-PI / 2); add(c, 'tint4', f, 0, 0.14, 0); add(new THREE.PlaneGeometry(2.5, 1.5).rotateX(-PI / 2), 'cloth', f, 0, 0.155, 0); for (const s of [-1, 1]) add(box(0.7, 0.26, 0.6, 0.12), s > 0 ? 'tint0' : 'tint1', f, s * 0.8, 0.3, -0.3); add(cyl(0.3, 0.3, 0.3, 16), 'brass', f, 0, 0.32, 0.4); add(cyl(0.07, 0.07, 1.5, 8), 'brass', f, 1.9, 1.35, 0.2, [0.9, 0, 0.2]); for (const a of [0, 2.1, 4.2]) add(cyl(0.03, 0.03, 1.4, 5), 'dark', f, 1.9 + Math.cos(a) * 0.35, 0.65, 0.2 + Math.sin(a) * 0.35, [Math.sin(a) * 0.45, 0, -Math.cos(a) * -0.45]); },
  f => { add(box(1.6, 0.9, 0.7), 'wood', f, 0, 0.45, 0, undefined, 1.2); for (let k = 0; k < 6; k++) { add(cyl(0.13, 0.1, 0.24, 10), 'mud', f, -0.6 + k * 0.24, 1.02, 0); add(ball(0.13, 8), 'leaf', f, -0.6 + k * 0.24, 1.22, 0); add(ball(0.08, 7), k % 2 ? 'white' : 'tint1', f, -0.6 + k * 0.24, 1.38, 0.05); } for (const s of [-1, 1]) add(cyl(0.05, 0.05, 2.2, 7), 'dark', f, s * 0.8, 1.1, -0.3); add(ball(0.17, 10), 'lamp', f, 0.8, 2.3, -0.3); },
  f => { for (let k = 0; k < 7; k++) add(ball(0.42, 16).scale(1, 1.15, 1), 'ink', f, (k % 4) * 0.85 - 1.2, 0.46, k > 3 ? 0.8 : 0); for (let k = 0; k < 7; k++) add(cyl(0.3, 0.3, 0.1, 14), 'ink', f, (k % 4) * 0.85 - 1.2, 0.95, k > 3 ? 0.8 : 0); },
];

// 이웃이 늘 때 생기는 꾸밈 건물. 원점이 가운데이고 +z가 마을 쪽
const TREAT = {
  fountain: (f, i) => { // 분수: 물은 world-grow.js가 얹음
    add(cyl(8.6, 8.9, 0.4, 56), i === 4 ? 'adobe2' : 'stone', f, 0, -0.05, 0, undefined, 3.2); add(new THREE.TorusGeometry(3.3, 0.34, 12, 56).rotateX(PI / 2).scale(1, 1.5, 1), 'marble', f, 0, 0.42, 0); add(cyl(3.2, 3.2, 0.3, 48), 'marble', f, 0, 0.2, 0); add(new THREE.LatheGeometry([[0.72, 0.2], [0.42, 0.6], [0.3, 1.2], [0.42, 1.65], [1.5, 1.95], [1.62, 2.15], [1.45, 2.08], [0.3, 1.9], [0.2, 2.5], [0.26, 2.75], [0.78, 2.95], [0.84, 3.08], [0.7, 3.02], [0, 2.95]].map(p => new THREE.Vector2(...p)), 40), 'marble', f);
    for (let k = 0; k < 4; k++) { const q = inner(f, 0, 0, 0, k * PI / 2 + PI / 4); add(box(2.2, 0.13, 0.62), 'wood', q, 0, 0.62, 6.6, undefined, 1.2); add(box(2.2, 0.5, 0.1), 'wood', q, 0, 1.08, 6.94, [0.14, 0, 0], 1.2); for (const s of [-1, 1]) add(slab(0.12, 0.6, 0.56), 'metal', q, s * 0.9, 0.36, 6.62); }
    for (let k = 0; k < 4; k++) { const a = k * PI / 2; lantern(inner(f, Math.sin(a) * 7.9, 0, Math.cos(a) * 7.9, a), 0, 0, 'tint' + i); }
  },
  pavilion: (f, i) => { // 음악 정자: 여덟 기둥과 둥근 지붕
    add(cyl(8.6, 8.9, 0.4, 56), 'stone', f, 0, -0.05, 0, undefined, 3.2); add(cyl(3.9, 4.1, 0.7, 40), 'stone', f, 0, 0.35, 0, undefined, 2.4); add(cyl(3.7, 3.7, 0.12, 40), 'wood', f, 0, 0.74, 0, undefined, 1.6); for (let k = 0; k < 8; k++) { const a = k * PI / 4 + PI / 8; add(cyl(0.13, 0.17, 3.4, 14), 'marble', f, Math.sin(a) * 3.3, 2.45, Math.cos(a) * 3.3); add(box(0.4, 0.2, 0.4), 'marble', f, Math.sin(a) * 3.3, 4.2, Math.cos(a) * 3.3); if (k !== 7 && k !== 3) for (let m = 1; m < 7; m++) { const b = a + m * PI / 28; add(cyl(0.035, 0.035, 0.75, 6), 'white', f, Math.sin(b) * 3.28, 1.18, Math.cos(b) * 3.28); } }
    add(new THREE.TorusGeometry(3.35, 0.15, 10, 48).rotateX(PI / 2), 'marble', f, 0, 4.4, 0); add(new THREE.LatheGeometry([[4.15, 4.35], [4.1, 4.55], [3.2, 5.3], [2.0, 6.1], [0.9, 6.7], [0.5, 7.2], [0.12, 7.7], [0, 7.75]].map(p => new THREE.Vector2(...p)), 40), 'roof' + i, f); add(ball(0.2), 'brass', f, 0, 7.95, 0); add(ball(0.24), 'lamp', f, 0, 3.7, 0); steps(f, 3.8, 0.75, 1.8);
    for (let k = 0; k < 4; k++) { const a = k * PI / 2 + PI / 4; lantern(inner(f, Math.sin(a) * 7.7, 0, Math.cos(a) * 7.7, a), 0, 0, 'tint' + i); add(cyl(0.55, 0.4, 0.6, 18), 'mud', f, Math.sin(a + 0.5) * 6.6, 0.45, Math.cos(a + 0.5) * 6.6); }
  },
};
export const treatAt = (i, kind) => houseAt(i, 0, new THREE.Matrix4(), TREAT[kind]);
export function houseAt(i, k, frame, make) { // 집 한 채만 따로 (부속 섬에 짓는 집)
  const was = here, own = bins[8] = {}; here = 8; make ? make(frame, i) : HOUSE[i](frame, k); here = was; bins.length = 8; const g = new THREE.Group();
  for (const [key, list] of Object.entries(own)) { const m = new THREE.Mesh(mergeGeometries(list), mats[key]); m.castShadow = key !== 'pane'; m.receiveShadow = true; g.add(m); } return g;
}
export function buildVillages(scene, solids) {
  const put = (x, z, r, h = 7) => solids.push({x, z, r, y: H(x, z), h});
  for (let i = 0; i < B; i++) {
    here = i; const s = isles[i], y = H(s.x, s.z), a0 = spots[i].home + PI; // a0: 우체국 반대쪽. 우체국 쪽은 트여 있음
    add(cyl(8.6, 9, 0.5, 48), i === 4 || i === 3 ? 'adobe2' : 'stone', ID, s.x, y - 0.12, s.z, undefined, 3.2); add(new THREE.TorusGeometry(i === 3 ? 4.2 : 2.6, 0.32, 8, 40).rotateX(PI / 2), 'curb', ID, s.x, y + 0.2, s.z);
    const ring = (da, r) => { const b = a0 + da, x = s.x + Math.cos(b) * r, z = s.z + Math.sin(b) * r; return [x, z, Math.atan2(s.x - x, s.z - z)]; }; // 앞문이 광장을 봄
    [[-1.32, 16.5], [-0.62, 17.5], [0.66, 17.5], [1.36, 16.5], [2.08, 18.5]].forEach(([da, r], k) => { const [x, z, ry] = ring(da, r); HOUSE[i](frameAt(x, z, ry), k); put(x, z, 3.2); });
    { const [x, z, ry] = ring(0.02, 21), g = new THREE.Group(); g.position.set(x, H(x, z), z); g.rotation.y = ry; scene.add(g); LANDMARK[i](frameAt(x, z, ry), g); put(x, z, 3.5, 14); }
    for (const da of [-0.35, 0.35, -1.15, 1.15, -1.95, 1.95]) { const [x, z, ry] = ring(da, 9.7); lantern(frameAt(x, z, ry), 0, 0, 'tint' + i); }
    { const [x, z, ry] = ring(-2.2, 14.5); YARD[i](frameAt(x, z, ry)); put(x, z, 1.3, 2); } { const [x, z, ry] = ring(-1.0, 12); YARD[i](frameAt(x, z, ry + 0.6)); put(x, z, 1.2, 2); }
    // 편지함
    { const [x, z, ry] = ring(PI - 0.62, 7.2), f = frameAt(x, z, ry + PI, y + 0.1); add(cyl(0.09, 0.11, 1.2, 10), 'dark', f, 0, 0.6, 0); add(box(0.7, 0.56, 0.5, 0.16), 'tint' + i, f, 0, 1.4, 0); add(slab(0.42, 0.05, 0.04), 'ink', f, 0, 1.5, 0.25); add(slab(0.05, 0.4, 0.05), 'brass', f, 0.4, 1.6, -0.05); }
    // 우체국 쪽 절벽의 착륙장: 등불 문
    { const q = spots[i].gate, f = frameAt(q.x, q.z, Math.atan2(s.x - q.x, s.z - q.z)); add(cyl(4.4, 4.7, 0.4, 36), 'stone', f, 0, -0.05, 0, undefined, 3); for (const k of [-1, 1]) { add(cyl(0.16, 0.2, 4.6, 10), i === 6 ? 'dan' : 'dark', f, k * 2.6, 2.3, 3.2); add(ball(0.32, 12), 'lamp', f, k * 2.6, 3.4, 3.55); } add(box(6.6, 0.28, 0.36), i === 6 ? 'dan' : 'dark', f, 0, 4.5, 3.2, undefined, 1.5); add(box(2.6, 0.9, 0.2), 'tint' + i, f, 0, 3.95, 3.2); }
    // 바깥 전망대: 긴 의자와 등불
    { const q = spots[i].view, ry = Math.atan2(q.x - s.x, q.z - s.z), f = frameAt(q.x, q.z, ry); add(box(2.6, 0.14, 0.8), 'wood', f, 0, 0.6, 0, undefined, 1.2); add(box(2.6, 0.6, 0.12), 'wood', f, 0, 1.1, -0.42, undefined, 1.2); for (const k of [-1, 1]) add(slab(0.14, 0.6, 0.7), 'dark', f, k * 1.1, 0.3, 0); lantern(f, 2, -0.2, 'tint' + i); }
  }
  // ---------- 하늘 우체국 ----------
  here = HUB; const h = isles[HUB], y = H(0, 0);
  add(cyl(10, 10.6, 0.6, 64), 'marble', ID, 0, y - 0.12, 0, undefined, 4); add(new THREE.TorusGeometry(8.6, 0.12, 6, 64).rotateX(PI / 2), 'brass', ID, 0, y + 0.2, 0);
  const P = frameAt(-3, -21, 0, H(-3, -21)); put(-3, -21, 7.6, 20); put(-9.5, -20, 4.5, 20); put(4, -20, 4.5, 20);
  add(box(16, 1.2, 10, 0.1), 'marble', P, 0, 0.2, 0, undefined, 4); for (let k = 0; k < 4; k++) add(box(9 + k * 0.6, 0.22, 0.7), 'marble', P, 0, 0.68 - k * 0.2, 5.2 + k * 0.5, undefined, 3); add(box(13.6, 6, 7.6, 0.08), 'wall', P, 0, 3.8, -0.4, undefined, 4);
  for (let k = 0; k < 6; k++) { const x = -6 + k * 2.4; add(cyl(0.32, 0.38, 5.4, 20), 'marble', P, x, 3.5, 4.3); add(box(0.95, 0.3, 0.95), 'marble', P, x, 0.95, 4.3); add(box(0.95, 0.34, 0.95), 'marble', P, x, 6.3, 4.3); }
  add(box(14.6, 0.7, 10, 0.08), 'marble', P, 0, 6.9, 0.2, undefined, 4); const front = inner(P, 0, 0, 0.2); wedge(front, 'wall', 13.8, 9.2, 7.2, 3); gable(front, 'roof7', 13.8, 9.2, 7.2, 3, 0.7, 0.3);
  { const q = inner(P, 0, 8.35, 5.0); add(box(2.6, 1.7, 0.24, 0.06), 'white', q); add(new THREE.ConeGeometry(1.0, 0.8, 3).rotateX(PI).scale(1.4, 1, 0.12), 'tint1', q, 0, 0.42, 0.13); add(ball(0.24, 14), 'red', q, 0, 0.05, 0.14); for (let k = 0; k < 8; k++) for (const s of [-1, 1]) add(slab(0.2, 0.1, 0.05), k % 2 ? 'red' : 'tint0', q, -1.12 + k * 0.32, s * 0.78, 0.12); }
  door(inner(P, 0, 0.3, 0), 3.4, 0.55, 'tint7', 'brass'); for (const s of [-1, 1]) for (const k of [1, 2]) { win(P, s * k * 2.4, 3.2, 3.42, 0, {w: 0.9, h: 1.7, frame: 'white', arch: true, bloom: false}); win(P, s * 6.82, 3.2, -2.2 + k * 1.3 - 1, s * PI / 2, {w: 0.9, h: 1.7, frame: 'white', arch: true, bloom: false}); }
  { const q = inner(P, -8.6, 0, -1); add(cyl(1.9, 2.2, 13, 24), 'wall', q, 0, 6.5, 0, undefined, 3); add(cyl(2.35, 2.1, 0.4, 24), 'marble', q, 0, 13.1, 0); for (let k = 0; k < 8; k++) { const a = k * PI / 4; add(cyl(0.12, 0.12, 2.6, 8), 'marble', q, Math.cos(a) * 1.7, 14.6, Math.sin(a) * 1.7); } add(cyl(2.3, 2.3, 0.3, 24), 'marble', q, 0, 16, 0); add(cone(2.5, 4.2, 24), 'roof7', q, 0, 18.2, 0); add(ball(0.34), 'brass', q, 0, 20.4, 0); add(ball(0.75, 18), 'lamp', q, 0, 14.6, 0); for (let k = 0; k < 3; k++) win(q, 0, 3.4 + k * 3.4, 2.05 - k * 0.08, 0, {w: 0.7, h: 1.2, frame: 'white', arch: true, bloom: false}); }
  // 하늘길을 향한 둥근 문과 기둥
  for (let k = 0; k < 7; k++) { const a = angle(k), x = Math.cos(a) * 14.5, z = Math.sin(a) * 14.5; if (z < -11 && Math.abs(x + 3) < 12) continue; const f = frameAt(x, z, -a + PI / 2); add(cyl(0.34, 0.42, 3.4, 18), 'marble', f, 0, 1.7, 0); add(ball(0.42, 16), 'tint' + k, f, 0, 3.9, 0); add(cyl(0.6, 0.7, 0.4, 18), 'marble', f, 0, 0.2, 0); put(x, z, 0.5, 4); }
  { const q = spots[HUB].gate, f = frameAt(q.x, q.z, Math.atan2(-q.x, -q.z)); add(cyl(5, 5.4, 0.5, 40), 'marble', f, 0, -0.05, 0, undefined, 3); add(new THREE.TorusGeometry(4, 0.3, 12, 48, PI), 'marble', f, 0, 0, 1.6); add(new THREE.TorusGeometry(4, 0.1, 8, 48, PI), 'brass', f, 0, 0, 1.95); for (let k = 0; k < 7; k++) { const a = PI * (k + 0.5) / 7; add(ball(0.22, 10), 'lamp', f, Math.cos(a) * 3.55, Math.sin(a) * 3.55, 1.6); } }
  for (const a of [0.15, 0.7, 2.44, 2.99]) { const f = frameAt(Math.cos(a) * 12.5, Math.sin(a) * 12.5, -a); lantern(f, 0, 0, 'tint7'); }
  { const f = frameAt(9, -9.5, -0.7); for (let k = 0; k < 9; k++) add(box(0.9, 0.55, 0.6, 0.08), k % 3 ? 'wood' : 'log', f, (k % 3) * 1.0, 0.3 + Math.floor(k / 3) * 0.56 * (k % 3 ? 1 : 0.9), (k % 2) * 0.12, [0, (k % 4) * 0.1, 0], 1); put(10, -10, 1.6, 2); }
  bins.forEach((b, i) => { for (const [k, list] of Object.entries(b)) { const m = new THREE.Mesh(mergeGeometries(list), mats[k]); m.castShadow = k !== 'pane'; m.receiveShadow = true; scene.add(m); } });
  return dt => { mats.lamp.emissiveIntensity = 0.5 + U.uGlow.value * 3.4; mats.glass.emissiveIntensity = U.uGlow.value * 1.5; mats.paper.emissiveIntensity = U.uGlow.value * 0.9; for (const [w, ax, v] of spin) w.rotation[ax] += dt * v; };
}
