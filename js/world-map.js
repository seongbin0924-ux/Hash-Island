// 하늘 군도의 지도: 섬 모양과 높이, 길, 연못, 그리고 모든 재질이 함께 쓰는 값(시간·해·하늘색)
// 섬 0~6 = 해시 테이블의 버킷, 섬 7 = 가운데 하늘 우체국
import * as THREE from 'three';
import {photoTex, photoNormal} from './world-photo.js';

const {lerp, smoothstep, clamp} = THREE.MathUtils;
let seed = 11, seed2 = 23;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // 늘 같은 세상이 나오도록 고정 난수
// 잎과 풀처럼 양이 바뀔 수 있는 것은 rnd2로 뽑음. rnd를 쓰는 횟수가 달라지면 나무·집·별의 자리가 모두 바뀌므로, 예전에 rnd를 쓰던 만큼은 skip으로 넘김
export const rnd2 = () => (seed2 = (seed2 * 16807) % 2147483647) / 2147483647, skip = n => { while (n-- > 0) rnd(); };

// ---------- 섬 ----------
export const B = 7, HUB = 7, W = 1560, N = 1536; // 마을 수, 우체국 섬 번호, 지도 한 변(m), 지도 칸 수
export const angle = i => -Math.PI / 2 + i * Math.PI * 2 / B; // 0번이 북쪽, 시계 방향
const SHAPE = [ // [가운데에서 거리, 반지름, 높이]
  [505, 132, 46], [455, 118, 10], [490, 124, 26], [470, 130, -2], [508, 128, 16], [448, 122, 34], [480, 120, 14], [0, 92, 30],
];
export const isles = SHAPE.map(([d, R, y], i) => ({i, R, y, x: i === HUB ? 0 : Math.cos(angle(i)) * d, z: i === HUB ? 0 : Math.sin(angle(i)) * d}));
export const CLOUD = -62; // 구름바다 높이
export const sector = (x, z) => Math.hypot(x, z) < 240 ? HUB : ((Math.round((Math.atan2(z, x) + Math.PI / 2) / (Math.PI * 2 / B)) % B) + B) % B;
export const coast = (k, a) => isles[k].R * (1 + 0.09 * Math.sin(3 * a + k) + 0.055 * Math.sin(5 * a + 2 * k) + 0.03 * Math.sin(9 * a + 3 * k) + 0.012 * Math.sin(23 * a));
// 섬 가장자리까지 남은 거리. 0보다 작으면 섬 밖(하늘)
// 공사로 넓어지는 땅(둘째 날): 섬 i의 a 방향 해안이 바깥으로 부풀어 오름. on: 지금 넓어져 있는지
export const REACH = 38, SPREAD = 0.46, lobes = [];
export const swell = (q, a) => { const d = Math.abs(Math.atan2(Math.sin(a - q.a), Math.cos(a - q.a))) / SPREAD; return d < 1 ? REACH * (1 - d * d) ** 1.6 * (1 + 0.10 * Math.sin(a * 17 + q.i)) : 0; };
const coastNow = (k, a) => { let r = coast(k, a); for (const q of lobes) if (q.on && q.i === k) r += swell(q, a); return r; };
export function edge(x, z) { const k = sector(x, z), s = isles[k]; return coastNow(k, Math.atan2(z - s.z, x - s.x)) - Math.hypot(x - s.x, z - s.z); }
export const lifeAt = (x, z) => { const k = sector(x, z); return Math.hypot(x - isles[k].x, z - isles[k].z) < U.uLife.value[k] - 10; }; // 셰이더 alive()와 같은 기준
export const isleAt = (x, z) => edge(x, z) > 0 ? sector(x, z) : -1;

// ---------- 잡음 ----------
const perm = Array.from({length: 256}, (_, i) => i);
for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
export function noise(x, y, wrap = 256) { // 0~1 값 잡음, wrap 칸마다 이어짐
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi;
  const u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const m = n => ((n % wrap) + wrap) % wrap, h = (a, b) => perm[(perm[m(a) & 255] + m(b)) & 255] / 255;
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
export function fbm(x, y, oct = 5) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x + i * 17.3, y + i * 9.1); n += a; a *= 0.5; x *= 2.03; y *= 2.03; } return s / n; }
export function ridge(x, y, oct = 6) { let s = 0, a = 0.5, w = 1; for (let i = 0; i < oct; i++) { let n = 1 - Math.abs(noise(x + i * 7.7, y + i * 3.1) * 2 - 1); n *= n * w; w = clamp(n * 2, 0, 1); s += n * a; a *= 0.5; x *= 2.1; y *= 2.1; } return s; }

// ---------- 연못과 폭포: a(방향), d(섬 가운데에서 거리), r(반지름), fall(섬 끝으로 떨어지는 폭포) ----------
const POND = {0: [1.9, 68, 13, false], 1: [angle(1) + 1.25, 62, 15, true], 2: [angle(2) - 1.3, 60, 13, true], 4: [angle(4) + 1.9, 48, 15, false], 5: [angle(5) + 0.9, 60, 17, true], 6: [angle(6) - 1.1, 64, 15, true], 7: [2.2, 50, 11, true]};
export const ponds = Object.entries(POND).map(([k, [a, d, r, fall]]) => { const s = isles[k]; return {k: +k, a, d, r, fall, cx: Math.cos(a), cz: Math.sin(a), x: s.x + Math.cos(a) * d, z: s.z + Math.sin(a) * d, y: s.y - 1.1}; });
const bend = t => Math.sin(t * 0.07) * 3.2; // 물길이 살짝 굽음
export const stream = (p, along) => { const o = bend(along) * smoothstep(along, p.d, p.d + 14); return [isles[p.k].x + p.cx * along + p.cz * o, isles[p.k].z + p.cz * along - p.cx * o]; };

// ---------- 섬마다 다른 땅 모양 ----------
const RELIEF = [
  (x, z, s) => { const c = Math.cos(angle(0)), d = Math.hypot(x - s.x - c * 60, z - s.z - Math.sin(angle(0)) * 60); return fbm(x / 46, z / 46) * 13 + (1 - smoothstep(d, 8, 66)) * (16 + ridge(x / 58 + 3, z / 58 + 8) * 74); }, // 눈 덮인 봉우리
  (x, z) => (fbm(x / 62 + 40, z / 62 + 4) - 0.18) * 24, // 둥근 언덕
  (x, z) => (fbm(x / 50 + 9, z / 50 + 31) - 0.22) * 34 + ridge(x / 70, z / 70, 4) * 9, // 가을 산
  (x, z) => fbm(x / 80 + 5, z / 80) * 5 + Math.max(0, fbm(x / 26 + 60, z / 26 + 7, 3) - 0.66) * 60, // 너른 들과 바위 언덕
  (x, z) => { const w = fbm(x / 70 + 11, z / 70 + 2, 3) * 9; return (1 - Math.abs(Math.sin(x * 0.045 + z * 0.02 + w * 0.55))) ** 1.6 * 10 + w * 0.6; }, // 모래 언덕
  (x, z) => { const h = (fbm(x / 54 + 71, z / 54 + 12) - 0.2) * 5.6, f = Math.floor(h), t = h - f; return (f + smoothstep(t, 0.62, 0.98)) * 7.5 + fbm(x / 12, z / 12, 2) * 1.6; }, // 층층이 솟은 밀림
  (x, z) => (fbm(x / 66 + 22, z / 66 + 50) - 0.2) * 19,
  (x, z) => fbm(x / 60 + 3, z / 60 + 3) * 8,
];
function shape(k, x, z, e) {
  const s = isles[k], lx = x - s.x, lz = z - s.z, r = Math.hypot(lx, lz);
  let h = Math.max(-1, RELIEF[k](x, z, s)) * smoothstep(e, 3, 36) * smoothstep(r, 25, 54), lip = 5.5;
  const p = ponds.find(q => q.k === k);
  if (p) {
    const along = lx * p.cx + lz * p.cz, across = Math.abs(lx * p.cz - lz * p.cx - bend(along) * smoothstep(along, p.d, p.d + 14)), d = Math.hypot(x - p.x, z - p.z) + Math.sin(Math.atan2(z - p.z, x - p.x) * 3) * 1.6;
    if (p.fall && along > p.d) { h = lerp(-2.7, h, smoothstep(across, 1.5, 10)); lip *= smoothstep(across, 7, 22); }
    h = lerp(-4.2, h, smoothstep(d, p.r * 0.45, p.r + 9));
  }
  return s.y + h - (1 - smoothstep(e, 0, 13)) ** 2 * lip;
}
const grid = new Float32Array(N * N).fill(-40), mask = new Float32Array(N * N).fill(-99);
export const grass = new Float32Array(N * N), dirt = new Float32Array(N * N), shade = new Float32Array(N * N).fill(1);
const px = i => (i / (N - 1) - 0.5) * W, ix = x => (x / W + 0.5) * (N - 1);
const span = f => isles.forEach(s => { const R = s.R * 1.25; for (let j = Math.max(1, Math.floor(ix(s.z - R))); j <= Math.min(N - 2, ix(s.z + R)); j++) for (let i = Math.max(1, Math.floor(ix(s.x - R))); i <= Math.min(N - 2, ix(s.x + R)); i++) f(j * N + i, px(i), px(j), s); });
span((q, x, z, s) => { const e = coast(s.i, Math.atan2(z - s.z, x - s.x)) - Math.hypot(x - s.x, z - s.z); if (e < -6) return; mask[q] = e; grid[q] = shape(s.i, x, z, Math.max(e, 0)); });
export function H(x, z) { // 땅 높이. 섬 위에서만 뜻이 있음
  const u = clamp(ix(x), 0, N - 1.001), v = clamp(ix(z), 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
  return (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + N] * (1 - a) + grid[k + N + 1] * a) * b;
}
export const slope = (x, z) => Math.hypot(H(x + 1.2, z) - H(x - 1.2, z), H(x, z + 1.2) - H(x, z - 1.2)) / 2.4;
export function stamp(map, x, z, r, f) { // 지도에 둥근 자국 남기기 (길, 그늘)
  const cx = ix(x), cz = ix(z), R = r * (N - 1) / W;
  for (let j = Math.max(0, Math.ceil(cz - R)); j <= Math.min(N - 1, cz + R); j++) for (let i = Math.max(0, Math.ceil(cx - R)); i <= Math.min(N - 1, cx + R); i++) { const q = j * N + i; map[q] = f(map[q], Math.min(1, Math.hypot(i - cx, j - cz) / R)); }
}

// ---------- 길: 광장에서 우체국 쪽 절벽, 바깥 전망대, 연못으로 ----------
const roadPts = [];
// 부속 섬 자리(둘째 날): 섬 i의 우체국 반대쪽 절벽에서 다리를 건너면 있다. at: 다리가 시작되는 곳, x·z: 부속 섬 가운데
export const annexSite = i => { const s = isles[i], a = angle(i) + 0.33, c = Math.cos(a), d = Math.sin(a), r = 15, e = coast(i, a) - 5, L = 27; return {i, n: 0, a, c, d, r, L, at: {x: s.x + c * e, z: s.z + d * e}, x: s.x + c * (e + L + r - 2), z: s.z + d * (e + L + r - 2)}; };
// 부속 섬 뒤에 또 이어지는 부속 섬. n: 체인에서 몇 번째 부속 섬인지. 집을 피해 옆으로 꺾어서 놓음
const annexNext = p => { const a = p.a + 0.78, c = Math.cos(a), d = Math.sin(a), r = 15, e = 11.5, L = 25; return {i: p.i, n: p.n + 1, a, c, d, r, L, at: {x: p.x + c * e, z: p.z + d * e}, x: p.x + c * (e + L + r - 2), z: p.z + d * (e + L + r - 2)}; };
export const ANNEX = [1].flatMap(i => { const one = annexSite(i); return [one, annexNext(one)]; }); // 1번 섬에는 1, 8, 15번이 살아서 부속 섬이 둘 필요함
export const spots = isles.map(s => { // 섬마다 이름 붙은 자리
  const home = s.i === HUB ? 1.2 : angle(s.i) + Math.PI, at = (a, k) => { const r = coast(s.i, a) * k; return {x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r}; };
  const p = ponds.find(q => q.k === s.i), far = home + (s.i % 2 ? 2.5 : -2.4);
  return {x: s.x, z: s.z, y: s.y, home, gate: at(home, 0.86), view: at(far, 0.8), pond: p && {x: p.x - p.cx * (p.r + 5), z: p.z - p.cz * (p.r + 5)}};
});
spots.forEach((s, i) => [s.gate, s.view, s.pond].filter(Boolean).forEach((q, n) => {
  const dx = q.x - s.x, dz = q.z - s.z, L = Math.hypot(dx, dz), m = Math.ceil(L);
  for (let k = 0; k <= m; k++) { const u = k / m, o = Math.sin(u * Math.PI * 2 + i + n) * 7 * Math.sin(u * Math.PI), x = s.x + dx * u - dz / L * o, z = s.z + dz * u + dx / L * o; roadPts.push([x, z]); stamp(dirt, x, z, 3.1, (v, t) => Math.max(v, 1 - smoothstep(t, 0.35, 1))); }
}));
for (const q of ANNEX) { if (q.n) continue; const s = isles[q.i], L = Math.hypot(q.at.x - s.x, q.at.z - s.z); for (let k = 8; k < L; k++) { const x = s.x + q.c * k, z = s.z + q.d * k; roadPts.push([x, z]); stamp(dirt, x, z, 2.7, (v, t) => Math.max(v, 1 - smoothstep(t, 0.35, 1))); } }
// 섬에 서 있는 집 두 채의 방향(world-build.js의 집 자리)과 그 앞마당. 풀이 사람을 가리지 않게 흙으로 둠
export const DOOR = [-0.62, 0.66];
for (let i = 0; i < 7; i++) for (const da of DOOR) { const s = spots[i], c = Math.cos(angle(i) + da), d = Math.sin(angle(i) + da); for (const [r, t] of [[11.6, -2.4], [11.8, 0], [11.6, 1.6]]) stamp(dirt, s.x + c * r - d * t, s.z + d * r + c * t, 2.8, (v, q) => Math.max(v, 1 - smoothstep(q, 0.45, 1))); }
// 넓어질 자리: 길·연못·전망대·부속 섬에서 가장 먼 방향.
for (const [i, n] of [[1, 2], [3, 1], [4, 1], [5, 1], [6, 1]]) for (let k = 0; k < n; k++) {
  const s = isles[i], p = spots[i], far = [p.gate, p.view, p.pond].filter(Boolean).map(q => Math.atan2(q.z - s.z, q.x - s.x)).concat(ANNEX.filter(q => q.i === i).map(q => q.a), lobes.filter(q => q.i === i).map(q => q.a));
  let best = null; for (let t = 0; t < 63; t++) { const a = t * 0.1, R = coast(i, a) - 14, h = H(s.x + Math.cos(a) * R, s.z + Math.sin(a) * R) - s.y, gap = Math.min(...far.map(b => Math.abs(Math.atan2(Math.sin(a - b), Math.cos(a - b))))), v = Math.min(gap, 0.9) - Math.abs(h) * 0.02; if (!best || v > best.v) best = {v, a}; }
  const a = best.a, c = Math.cos(a), d = Math.sin(a), R = coast(i, a); lobes.push({i, n: k, a, c, d, on: false, x: s.x + c * (R + 13), z: s.z + d * (R + 13)});
  for (let r = 20; r < R - 1; r++) { const o = Math.sin((r - 20) / (R - 20) * Math.PI * 2) * 4, x = s.x + c * r - d * o, z = s.z + d * r + c * o; roadPts.push([x, z]); stamp(dirt, x, z, 2.7, (v, t) => Math.max(v, 1 - smoothstep(t, 0.35, 1))); }
}
export const roadGap = (x, z) => { let d = 1e9; for (const p of roadPts) d = Math.min(d, (x - p[0]) ** 2 + (z - p[1]) ** 2); return Math.sqrt(d); };
const LUSH = [0.34, 1, 0.95, 0.96, 0.10, 1, 0.95, 1]; // 섬마다 풀이 나는 정도
const greens = (q, s) => {
  if (mask[q] < 0.8) return 0;
  const st = Math.hypot(grid[q + 1] - grid[q - 1], grid[q + N] - grid[q - N]) / (2 * W / (N - 1)), h = grid[q] - s.y;
  return LUSH[s.i] * (1 - smoothstep(st, 0.6, 1.0)) * smoothstep(h, -1.2, -0.5) * smoothstep(mask[q], 0.8, 3) * (1 - smoothstep(dirt[q], 0.15, 0.6)) * (s.i === 0 ? 1 - smoothstep(h, 12, 26) : 1);
};
span((q, x, z, s) => { grass[q] = greens(q, s); });
spots.forEach(s => stamp(grass, s.x, s.z, 9.6, (v, t) => t > 0.92 ? v : 0));

// ---------- 모든 재질이 함께 쓰는 값 ----------
const noiseTex = (() => {
  const n = 256, d = new Uint8Array(n * n * 4);
  const f = (x, y, base, o) => { let s = 0, a = 0.5, t = 0, k = base; for (let i = 0; i < o; i++) { s += a * noise(x / n * k + i * k * 3, y / n * k, k); t += a; a *= 0.52; k *= 2; } return clamp((s / t - 0.5) * 1.75 + 0.5, 0, 1); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set([f(x, y, 4, 6) * 255, f(x + 90, y + 40, 8, 4) * 255, f(x, y, 64, 2) * 255, f(x + 30, y, 16, 4) * 255], (y * n + x) * 4);
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
const land = new Uint16Array(N * N * 4), landTex = new THREE.DataTexture(land, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
landTex.minFilter = landTex.magFilter = THREE.LinearFilter;
export function bakeLand() { // 높이·풀·길·그늘을 그림 한 장으로 묶어 셰이더에 넘김
  const h = THREE.DataUtils.toHalfFloat, one = h(1), low = h(-40);
  for (let q = 0; q < N * N; q++) { const on = mask[q] > -6; land[q * 4] = on ? h(grid[q]) : low; land[q * 4 + 1] = on ? h(grass[q]) : 0; land[q * 4 + 2] = on ? h(dirt[q]) : 0; land[q * 4 + 3] = on ? h(shade[q]) : one; }
  landTex.needsUpdate = true;
}
// 땅 넓히기: 그 자리의 높이·풀·길을 새로 계산해 지도와 셰이더용 그림에 써 넣음. 되돌릴 수 있게 원래 값을 간직함
const setLand = (q, g) => { const h = THREE.DataUtils.toHalfFloat, on = mask[q] > -6; land[q * 4] = h(on ? grid[q] : -40); land[q * 4 + 1] = h(on ? grass[q] * g : 0); land[q * 4 + 2] = h(on ? dirt[q] : 0); land[q * 4 + 3] = h(on ? shade[q] : 1); };
export function buildLobe(q) {
  const s = isles[q.i], R = coast(q.i, q.a), far = R + REACH * 1.15 + 8, box = [1e9, 1e9, -1e9, -1e9], cells = [];
  for (let a = -SPREAD; a <= SPREAD; a += 0.02) for (const r of [R * 0.6, far]) { const u = ix(s.x + Math.cos(q.a + a) * r), v = ix(s.z + Math.sin(q.a + a) * r); box[0] = Math.min(box[0], u); box[1] = Math.min(box[1], v); box[2] = Math.max(box[2], u); box[3] = Math.max(box[3], v); }
  const x0 = Math.max(0, Math.floor(box[0])), y0 = Math.max(0, Math.floor(box[1])), w = Math.min(N - 1, Math.ceil(box[2])) - x0 + 1, hgt = Math.min(N - 1, Math.ceil(box[3])) - y0 + 1;
  for (let j = y0; j < y0 + hgt; j++) for (let i = x0; i < x0 + w; i++) {
    const x = px(i), z = px(j), a = Math.atan2(z - s.z, x - s.x), add = swell(q, a); if (!add) continue; const r = Math.hypot(x - s.x, z - s.z), e0 = coast(q.i, a) - r, e = e0 + add; if (e < -6 || e0 > 26) continue; const k = j * N + i, was = [grid[k], mask[k], grass[k], dirt[k], shade[k]];
    const h = shape(q.i, x, z, Math.max(e, 0)), low = s.y + 0.4 + (h - s.y) * 0.45, up = lerp(h, low, smoothstep(-e0, -10, 14)); cells.push({k, was, now: [e0 > 0 ? Math.max(was[0], lerp(was[0], up, 1 - smoothstep(e0, 4, 26))) : up, e, 0, e0 > 0 ? was[3] : 0, e0 > 0 ? was[4] : 1]});
  }
  // 광장 자리는 평평하게
  const mid = cells.reduce((b, c) => { const d = Math.hypot(px(c.k % N) - q.x, px(c.k / N | 0) - q.z); return d < b.d ? {d, h: c.now[0]} : b; }, {d: 1e9}).h;
  for (const c of cells) c.now[0] = lerp(mid, c.now[0], smoothstep(Math.hypot(px(c.k % N) - q.x, px(c.k / N | 0) - q.z), 10, 20));
  const write = f => { for (const c of cells) [grid[c.k], mask[c.k], grass[c.k], dirt[c.k], shade[c.k]] = c[f]; };
  // 새 땅의 길과 광장, 풀
  write('now'); stamp(dirt, q.x, q.z, 10.5, (v, t) => Math.max(v, 1 - smoothstep(t, 0.72, 1))); for (let r = R - 6; r < R + 8; r++) stamp(dirt, s.x + q.c * r, s.z + q.d * r, 2.7, (v, t) => Math.max(v, 1 - smoothstep(t, 0.35, 1)));
  for (const c of cells) { c.now[3] = dirt[c.k]; grass[c.k] = c.now[2] = greens(c.k, s); } const top = (x, z) => H(x, z); q.y = top(q.x, q.z); q.H = (() => { const m = new Map(cells.map(c => [c.k, c.now[0]])), v = k => m.get(k) ?? grid[k]; return (x, z) => { const u = ix(x), t = ix(z), i = u | 0, j = t | 0, a = u - i, b = t - j, k = j * N + i; return (v(k) * (1 - a) + v(k + 1) * a) * (1 - b) + (v(k + N) * (1 - a) + v(k + N + 1) * a) * b; }; })(); write('was');
  const patch = new Uint16Array(w * hgt * 4), tex = new THREE.DataTexture(patch, w, hgt, THREE.RGBAFormat, THREE.HalfFloatType), to = new THREE.Vector2(x0, y0);
  q.shadeAt = (x, z, r, f) => { write('now'); stamp(shade, x, z, r, f); for (const c of cells) c.now[4] = shade[c.k]; write('was'); };
  // on: 새 땅을 씀. g 0→1: 풀이 돋은 정도 (원래 있던 풀은 그대로)
  q.write = (renderer, on, g = 1) => {
    if (q.on !== on) { write(on ? 'now' : 'was'); q.on = on; } for (const c of cells) setLand(c.k, on ? Math.max(g, c.was[2] > 0.3 ? 0.6 : 0) : 1);
    for (let j = 0; j < hgt; j++) { const k = ((y0 + j) * N + x0) * 4; patch.set(land.subarray(k, k + w * 4), j * w * 4); } tex.needsUpdate = true; renderer.copyTextureToTexture(tex, landTex, null, to);
  };
}
const C = (r, g, b) => new THREE.Color(r, g, b), V4 = (...a) => new THREE.Vector4(...a);
// 섬마다 땅 색: 어두운 풀, 밝은 풀, 얼룩(낙엽·꽃잎), 바위
const SOIL = [
  [C(0.58, 0.65, 0.78), C(0.86, 0.89, 0.95), C(0.68, 0.76, 0.90), C(0.30, 0.31, 0.36)], // 눈꽃
  [C(0.085, 0.150, 0.040), C(0.225, 0.290, 0.085), C(0.62, 0.34, 0.38), C(0.34, 0.31, 0.29)], // 벚꽃
  [C(0.150, 0.125, 0.035), C(0.330, 0.240, 0.070), C(0.46, 0.15, 0.05), C(0.33, 0.28, 0.25)], // 단풍
  [C(0.270, 0.195, 0.070), C(0.510, 0.385, 0.160), C(0.42, 0.25, 0.12), C(0.44, 0.29, 0.21)], // 바오밥
  [C(0.56, 0.37, 0.22), C(0.76, 0.55, 0.36), C(0.62, 0.37, 0.25), C(0.47, 0.30, 0.21)], // 별빛 사막
  [C(0.032, 0.090, 0.028), C(0.105, 0.200, 0.055), C(0.17, 0.24, 0.06), C(0.21, 0.23, 0.20)], // 밀림
  [C(0.150, 0.165, 0.045), C(0.320, 0.300, 0.085), C(0.66, 0.47, 0.08), C(0.34, 0.31, 0.27)], // 은행
  [C(0.095, 0.170, 0.065), C(0.245, 0.310, 0.125), C(0.58, 0.52, 0.60), C(0.40, 0.37, 0.37)], // 우체국
];
// [풀 키, 눈, 모래, 얼룩 정도]
const FEEL = [V4(0.5, 1, 0, 0.3), V4(1, 0, 0, 0.55), V4(0.9, 0, 0, 0.8), V4(1.25, 0, 0.2, 0.4), V4(0.7, 0, 1, 0.3), V4(1.35, 0, 0, 0.5), V4(0.85, 0, 0, 0.85), V4(0.9, 0, 0, 0.3)];
export const U = {
  uT: {value: 0}, uSun: {value: new THREE.Vector3(0, 1, 0)}, uSunC: {value: new THREE.Color()}, uZen: {value: new THREE.Color()}, uMid: {value: new THREE.Color()}, uHor: {value: new THREE.Color()},
  uH: {value: landTex}, uN: {value: noiseTex}, uPh: {value: photoTex}, uPn: {value: photoNormal}, uHero: {value: new THREE.Vector3(0, -99, 0)}, uPulse: {value: new THREE.Vector4()}, uGlow: {value: 0}, uStar: {value: 0},
  uFarT: {value: null}, uFarM: {value: new THREE.Matrix4()}, uFarOn: {value: 0}, uMirT: {value: null}, uMirM: {value: new THREE.Matrix4()}, uMirOn: {value: 0}, uMirY: {value: 0}, uCA: {value: null}, uCB: {value: null}, uCK: {value: 1}, // 먼 그늘, 물에 비친 풍경, 구운 구름
  uLife: {value: Array(8).fill(999)}, uIso: {value: isles.map(s => new THREE.Vector2(s.x, s.z))}, // 섬마다 살아난 반지름(m)과 섬 가운데
  uGA: {value: SOIL.map(s => s[0])}, uGB: {value: SOIL.map(s => s[1])}, uGC: {value: SOIL.map(s => s[2])}, uGR: {value: SOIL.map(s => s[3])}, uGP: {value: FEEL},
};
export const COMMON = `
uniform float uT,uGlow,uStar; uniform vec3 uSun,uSunC,uZen,uMid,uHor,uHero; uniform sampler2D uH,uN; uniform highp sampler2DArray uPh,uPn; uniform vec4 uPulse;
uniform vec3 uGA[8],uGB[8],uGC[8],uGR[8]; uniform vec4 uGP[8]; uniform float uLife[8]; uniform vec2 uIso[8];
int isle(vec2 p){ if(length(p)<240.0) return 7; return int(mod(floor((atan(p.y,p.x)+1.5707963)/0.8975979+0.5)+7.0,7.0)); }
// 살아난 정도: 0 = 편지가 끊겨 색을 잃은 땅, 1 = 살아난 땅
float alive(vec2 p){ int k = isle(p); float r = uLife[k]; if(r>900.0) return 1.0; return 1.0-smoothstep(r-12.0,r,distance(p,uIso[k])+texture2D(uN,p/40.0).g*9.0); }
vec3 skyCol(vec3 d){
  float y = max(d.y,0.0), s = max(dot(d,uSun),0.0);
  vec3 c = mix(uHor,uMid,smoothstep(0.0,0.26,y)); c = mix(c,uZen,smoothstep(0.14,0.85,y));
  return c + uSunC*(pow(s,4.0)*0.05 + pow(s,24.0)*0.10 + pow(s,120.0)*0.14);
}
vec3 airCol(vec3 d){ return skyCol(normalize(vec3(d.x,max(d.y,0.0)*0.6+0.045,d.z))); }
float airAmt(float d){ return 1.0-exp(-pow(d/1080.0,1.55)); }
vec4 landAt(vec2 p){ return texture2D(uH,((p/${W}.0+0.5)*${N - 1}.0+0.5)/${N}.0); }
float cloudShade(vec2 p){ return mix(0.70,1.0,smoothstep(0.62,0.42,texture2D(uN,p/620.0+uT*0.0016).r)); }
vec3 ground(vec2 p, vec4 l, float up){
  int k = isle(p); vec4 q = uGP[k];
  float n = texture2D(uN,p/170.0).r, m = texture2D(uN,p/23.0).g, f = texture2D(uN,p/5.0).a, t = texture2D(uN,p/2.3).b;
  vec3 g = mix(uGA[k],uGB[k],smoothstep(0.25,0.75,n*0.7+m*0.3));
  g = mix(g,uGC[k],smoothstep(0.52,0.78,m*0.55+f*0.45)*q.w*0.75);
  g *= mix(1.0,0.8+t*0.4,1.0-q.y*0.7);
  g = mix(g,g*(0.86+0.24*sin((p.x*0.8+p.y*0.45)*1.7+n*26.0)),q.z*smoothstep(0.75,0.95,up));
  float ry = l.r + (n-0.5)*9.0; vec2 rq = vec2((p.x+p.y)*0.6,ry*1.3);
  float rf = texture2D(uN,rq/13.0).a*0.5 + texture2D(uN,vec2(rq.x*0.5,ry*1.1)/26.0).g*0.5; rf = mix(texture2D(uN,p/11.0).a*0.6+texture2D(uN,p/29.0).g*0.4,rf,smoothstep(0.78,0.45,up));
  vec3 rock = uGR[k]*mix(0.72,1.18,smoothstep(0.2,0.8,rf));
  vec3 c = mix(rock,g,smoothstep(0.66,0.82,up+(m-0.5)*0.14+q.y*0.10+q.z*0.12));
  vec3 path = mix(mix(vec3(0.40,0.28,0.18),vec3(0.62,0.48,0.33),f),uGB[k]*0.86,max(q.y,q.z)*0.75);
  return mix(c,path,l.b*0.88);
}
// 사진 질감. k는 world-photo.js의 GRAIN 번호, s는 사진 한 장이 덮는 크기(m). 반복이 보이지 않게 크기가 다른 두 겹을 섞음
vec3 shot(float k, vec2 q){ vec3 c = texture(uPh,vec3(q,k)).rgb; return c*c*2.0; }
vec3 photo(float k, vec2 p, float s){ return mix(shot(k,p/s),shot(k,vec2(p.y,-p.x)/(s*2.63)+0.37),0.2+0.55*smoothstep(0.35,0.65,texture2D(uN,p/41.0).r)); }
vec2 dent(float k, vec2 p, float s){ return texture(uPn,vec3(p/s,k)).xy*2.0-1.0; }
float rockOf(int k){ return k==3||k==4 ? 3.0 : k==5||k==1||k==7 ? 2.0 : 1.0; }
// 바위: 보는 면에 맞춰 사진을 입히고, 결을 따라 면을 울퉁불퉁하게 함
vec3 rockSkin(vec3 p, int k, float s, inout vec3 n){
  float r = rockOf(k); vec3 w = pow(abs(n),vec3(5.0)); w /= w.x+w.y+w.z; vec3 c = photo(r,p.zy,s)*w.x+photo(r,p.xz,s)*w.y+photo(r,p.xy,s)*w.z;
  vec2 a = dent(r,p.zy,s), b = dent(r,p.xz,s), d = dent(r,p.xy,s); n = normalize(n+(vec3(0.0,a.y,a.x)*w.x+vec3(b.x,0.0,b.y)*w.y+vec3(d.x,d.y,0.0)*w.z)*1.1); return c;
}
vec3 surface(vec3 P, vec4 l, inout vec3 n){
  int k = isle(P.xz); vec4 q = uGP[k]; vec2 p = P.xz; float up = n.y, m = texture2D(uN,p/23.0).g, soil = smoothstep(0.66,0.82,up+(m-0.5)*0.14+q.y*0.10+q.z*0.12);
  vec3 c = ground(p,l,up), rn = n, d = vec3(1.0); float nr = 1.0-smoothstep(7.0,30.0,distance(P,cameraPosition)); // 가까이서 볼 때만 더 잔 결을 겹침
  if(soil>0.0){ float g = q.y>0.5 ? 4.0 : q.z>0.5 ? 3.0 : 0.0, s = g>2.5 ? 4.6 : 2.4; d = photo(g,p,s); if(l.b>0.05&&g<0.5) d = mix(d,photo(1.0,p,1.9),l.b*0.6); vec2 e = dent(g,p,s); n = normalize(n+vec3(e.x,0.0,e.y)*(0.55+q.z*0.4));
    if(nr>0.0){ vec2 u = vec2(p.y,-p.x)+7.0; d *= mix(vec3(1.0),clamp(shot(g,u/(s*0.31))*1.05,0.45,1.7),nr*0.55); e = dent(g,u,s*0.31); n = normalize(n+vec3(-e.y,0.0,e.x)*0.38*nr); } }
  if(soil<1.0){ vec3 r = rockSkin(P,k,6.5,rn); if(nr>0.0) r *= mix(vec3(1.0),clamp(rockSkin(P+3.0,k,1.7,rn)*1.1,0.45,1.7),nr*0.6); d = mix(r,d,soil); n = normalize(mix(rn,n,soil)); }
  return c*d;
}
float pulseAt(vec2 p){ float d = (distance(p,uPulse.xy)-uPulse.z)/3.0; return uPulse.w*exp(-d*d); }
`;
// 재질에 공용 값과 "먼 곳은 하늘빛으로 물드는" 공기 원근을 넣음. edit(s)로 셰이더를 더 고칠 수 있음.
// 살아나지 않은 섬 위에서는 잿빛으로 바랜다. 등장인물처럼 늘 제 색인 것은 defines에 SOUL을 넣는다
// ground: true면 땅에 닿는 쪽이 살짝 어두워져서 물건이 떠 보이지 않음
// 해 그림자: 가까운 그림자 지도 밖에서는 섬 전체를 덮는 먼 그림자 지도(js/world-shade.js)를 씀. gSun = 그늘까지 셈한 햇빛. 잎과 풀이 빛을 통과시킬 때 씀
const LIGHTS = (() => {
  let s = THREE.ShaderChunk.lights_fragment_begin; const at = s.indexOf('#if ( NUM_DIR_LIGHTS > 0 )'), head = s.slice(0, at); s = s.slice(at); const line = s.match(/directLight\.color \*= \( directLight\.visible && receiveShadow \) \? getShadow\( directionalShadowMap[^\n]*\n/)[0];
  s = s.replace(line, line + `#if UNROLLED_LOOP_INDEX == 0 && NUM_DIR_LIGHT_SHADOWS > 1
      { vec2 nq = abs(vDirectionalShadowCoord[ 0 ].xy-0.5); float nw = smoothstep(0.42,0.49,max(nq.x,nq.y)); if(nw>0.0&&receiveShadow) directLight.color *= mix(1.0,getShadow( directionalShadowMap[ 1 ], directionalLightShadows[ 1 ].shadowMapSize, 1.0, directionalLightShadows[ 1 ].shadowBias, directionalLightShadows[ 1 ].shadowRadius, vDirectionalShadowCoord[ 1 ] ),nw); }
    #endif\n`).replace(/RE_Direct\( directLight[^\n]*\n/, m => `#if UNROLLED_LOOP_INDEX == 0\n gSun = directLight.color; ${m}#endif\n`); return head + s;
})();
export function env(mat, key = '', edit, contact = false) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON + 'varying vec3 vRay;').replace('#include <fog_vertex>', 'vRay = (vec4(mvPosition.xyz,0.0)*viewMatrix).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + 'varying vec3 vRay; vec3 gSun = vec3(0.0);').replace('#include <lights_fragment_begin>', LIGHTS).replace('#include <fog_fragment>', `
      ${contact ? 'vec3 wq = cameraPosition+vRay; float hq = wq.y-landAt(wq.xz).r, gr = texture2D(uN,vec2(wq.x+wq.z,wq.y*0.35)/7.0).g; gl_FragColor.rgb *= mix(vec3(0.50,0.46,0.40),vec3(1.0),smoothstep(-0.2,1.3,hq+(gr-0.5)*1.6))*(0.80+0.38*gr);' : ''}
      #ifndef SOUL
      { float lf = alive(cameraPosition.xz+vRay.xz), lu = dot(gl_FragColor.rgb,vec3(0.30,0.59,0.11)); gl_FragColor.rgb = mix(mix(lu*vec3(0.90,0.83,0.82),gl_FragColor.rgb,0.12)*0.66,gl_FragColor.rgb,lf); }
      #endif
      float fd = length(vRay); vec3 fr = vRay/fd;
      gl_FragColor.rgb = mix(gl_FragColor.rgb, airCol(fr), airAmt(fd));
      gl_FragColor.rgb = any(isnan(gl_FragColor.rgb)) ? vec3(0.2) : clamp(gl_FragColor.rgb,0.0,14.0);`);
    edit?.(s);
  };
  mat.customProgramCacheKey = () => 'env' + key + contact;
  return mat;
}
export const canvasTex = (n, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
