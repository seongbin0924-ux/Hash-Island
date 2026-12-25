// 하늘 군도의 지도: 섬 모양과 높이, 길, 연못, 그리고 모든 재질이 함께 쓰는 값(시간·해·하늘색)
// 섬 0~6 = 해시 테이블의 버킷, 섬 7 = 가운데 하늘 우체국
import * as THREE from 'three';

const {lerp, smoothstep, clamp} = THREE.MathUtils;
let seed = 11;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // 늘 같은 세상이 나오도록 고정 난수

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
export function edge(x, z) { const k = sector(x, z), s = isles[k]; return coast(k, Math.atan2(z - s.z, x - s.x)) - Math.hypot(x - s.x, z - s.z); }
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
export const annexSite = i => { const s = isles[i], a = angle(i) + 0.33, c = Math.cos(a), d = Math.sin(a), r = 15, e = coast(i, a) - 5, L = 27; return {i, a, c, d, r, L, at: {x: s.x + c * e, z: s.z + d * e}, x: s.x + c * (e + L + r - 2), z: s.z + d * (e + L + r - 2)}; };
export const ANNEX = [1].map(annexSite);
export const spots = isles.map(s => { // 섬마다 이름 붙은 자리
  const home = s.i === HUB ? 1.2 : angle(s.i) + Math.PI, at = (a, k) => { const r = coast(s.i, a) * k; return {x: s.x + Math.cos(a) * r, z: s.z + Math.sin(a) * r}; };
  const p = ponds.find(q => q.k === s.i), far = home + (s.i % 2 ? 2.5 : -2.4);
  return {x: s.x, z: s.z, y: s.y, home, gate: at(home, 0.86), view: at(far, 0.8), pond: p && {x: p.x - p.cx * (p.r + 5), z: p.z - p.cz * (p.r + 5)}};
});
spots.forEach((s, i) => [s.gate, s.view, s.pond].filter(Boolean).forEach((q, n) => {
  const dx = q.x - s.x, dz = q.z - s.z, L = Math.hypot(dx, dz), m = Math.ceil(L);
  for (let k = 0; k <= m; k++) { const u = k / m, o = Math.sin(u * Math.PI * 2 + i + n) * 7 * Math.sin(u * Math.PI), x = s.x + dx * u - dz / L * o, z = s.z + dz * u + dx / L * o; roadPts.push([x, z]); stamp(dirt, x, z, 3.1, (v, t) => Math.max(v, 1 - smoothstep(t, 0.35, 1))); }
}));
for (const q of ANNEX) { const s = isles[q.i], L = Math.hypot(q.at.x - s.x, q.at.z - s.z); for (let k = 8; k < L; k++) { const x = s.x + q.c * k, z = s.z + q.d * k; roadPts.push([x, z]); stamp(dirt, x, z, 2.7, (v, t) => Math.max(v, 1 - smoothstep(t, 0.35, 1))); } }
// 새 이웃이 들어오는 집 두 채의 방향(world-build.js의 집 자리)과 그 앞마당. 풀이 사람을 가리지 않게 흙으로 둠
export const DOOR = [-0.62, 0.66];
for (let i = 0; i < 7; i++) for (const da of DOOR) { const s = spots[i], c = Math.cos(angle(i) + da), d = Math.sin(angle(i) + da); for (const [r, t] of [[11.6, -2.4], [11.8, 0], [11.6, 1.6]]) stamp(dirt, s.x + c * r - d * t, s.z + d * r + c * t, 2.8, (v, q) => Math.max(v, 1 - smoothstep(q, 0.45, 1))); }
export const roadGap = (x, z) => { let d = 1e9; for (const p of roadPts) d = Math.min(d, (x - p[0]) ** 2 + (z - p[1]) ** 2); return Math.sqrt(d); };
const LUSH = [0.34, 1, 0.95, 0.96, 0.10, 1, 0.95, 1]; // 섬마다 풀이 나는 정도
span((q, x, z, s) => {
  if (mask[q] < 0.8) return;
  const st = Math.hypot(grid[q + 1] - grid[q - 1], grid[q + N] - grid[q - N]) / (2 * W / (N - 1)), h = grid[q] - s.y;
  grass[q] = LUSH[s.i] * (1 - smoothstep(st, 0.6, 1.0)) * smoothstep(h, -1.2, -0.5) * smoothstep(mask[q], 0.8, 3) * (1 - smoothstep(dirt[q], 0.15, 0.6)) * (s.i === 0 ? 1 - smoothstep(h, 12, 26) : 1);
});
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
const C = (r, g, b) => new THREE.Color(r, g, b), V4 = (...a) => new THREE.Vector4(...a);
// 섬마다 땅 색: 어두운 풀, 밝은 풀, 얼룩(낙엽·꽃잎), 바위
const SOIL = [
  [C(0.60, 0.68, 0.84), C(0.93, 0.95, 1.00), C(0.72, 0.80, 0.95), C(0.36, 0.38, 0.47)], // 눈꽃
  [C(0.10, 0.23, 0.05), C(0.31, 0.43, 0.10), C(0.86, 0.47, 0.56), C(0.45, 0.39, 0.39)], // 벚꽃
  [C(0.20, 0.17, 0.03), C(0.45, 0.31, 0.06), C(0.66, 0.17, 0.04), C(0.42, 0.34, 0.31)], // 단풍
  [C(0.36, 0.25, 0.06), C(0.68, 0.50, 0.16), C(0.55, 0.30, 0.12), C(0.52, 0.33, 0.24)], // 바오밥
  [C(0.72, 0.45, 0.26), C(0.90, 0.64, 0.41), C(0.80, 0.44, 0.31), C(0.58, 0.35, 0.26)], // 별빛 사막
  [C(0.03, 0.13, 0.04), C(0.12, 0.31, 0.06), C(0.24, 0.38, 0.05), C(0.24, 0.28, 0.25)], // 밀림
  [C(0.19, 0.22, 0.04), C(0.43, 0.41, 0.08), C(0.88, 0.62, 0.05), C(0.43, 0.39, 0.35)], // 은행
  [C(0.12, 0.25, 0.09), C(0.34, 0.45, 0.17), C(0.80, 0.72, 0.86), C(0.50, 0.45, 0.48)], // 우체국
];
// [풀 키, 눈, 모래, 얼룩 정도]
const FEEL = [V4(0.5, 1, 0, 0.3), V4(1, 0, 0, 0.55), V4(0.9, 0, 0, 0.8), V4(1.25, 0, 0.2, 0.4), V4(0.7, 0, 1, 0.3), V4(1.35, 0, 0, 0.5), V4(0.85, 0, 0, 0.85), V4(0.9, 0, 0, 0.3)];
export const U = {
  uT: {value: 0}, uSun: {value: new THREE.Vector3(0, 1, 0)}, uSunC: {value: new THREE.Color()}, uZen: {value: new THREE.Color()}, uMid: {value: new THREE.Color()}, uHor: {value: new THREE.Color()},
  uH: {value: landTex}, uN: {value: noiseTex}, uHero: {value: new THREE.Vector3(0, -99, 0)}, uPulse: {value: new THREE.Vector4()}, uGlow: {value: 0}, uStar: {value: 0},
  uLife: {value: Array(8).fill(999)}, uIso: {value: isles.map(s => new THREE.Vector2(s.x, s.z))}, // 섬마다 살아난 반지름(m)과 섬 가운데
  uGA: {value: SOIL.map(s => s[0])}, uGB: {value: SOIL.map(s => s[1])}, uGC: {value: SOIL.map(s => s[2])}, uGR: {value: SOIL.map(s => s[3])}, uGP: {value: FEEL},
};
export const COMMON = `
uniform float uT,uGlow,uStar; uniform vec3 uSun,uSunC,uZen,uMid,uHor,uHero; uniform sampler2D uH,uN; uniform vec4 uPulse;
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
  vec3 rock = uGR[k]*mix(0.42,1.22,smoothstep(0.2,0.8,rf));
  vec3 c = mix(rock,g,smoothstep(0.66,0.82,up+(m-0.5)*0.14+q.y*0.10+q.z*0.12));
  vec3 path = mix(mix(vec3(0.40,0.28,0.18),vec3(0.62,0.48,0.33),f),uGB[k]*0.86,max(q.y,q.z)*0.75);
  return mix(c,path,l.b*0.88);
}
float pulseAt(vec2 p){ float d = (distance(p,uPulse.xy)-uPulse.z)/3.0; return uPulse.w*exp(-d*d); }
`;
// 재질에 공용 값과 "먼 곳은 하늘빛으로 물드는" 공기 원근을 넣음. edit(s)로 셰이더를 더 고칠 수 있음.
// 살아나지 않은 섬 위에서는 잿빛으로 바랜다. 등장인물처럼 늘 제 색인 것은 defines에 SOUL을 넣는다
// ground: true면 땅에 닿는 쪽이 살짝 어두워져서 물건이 떠 보이지 않음
export function env(mat, key = '', edit, contact = false) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON + 'varying vec3 vRay;').replace('#include <fog_vertex>', 'vRay = (vec4(mvPosition.xyz,0.0)*viewMatrix).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + 'varying vec3 vRay;').replace('#include <fog_fragment>', `
      ${contact ? 'vec3 wq = cameraPosition+vRay; gl_FragColor.rgb *= mix(0.62,1.0,smoothstep(-0.2,1.5,wq.y-landAt(wq.xz).r));' : ''}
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
export const canvasTex = (n, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
