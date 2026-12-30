// 지붕: 집 위에 내려앉고 걸어 다닐 수 있게, 집마다 지붕의 높이를 식으로 적어 둔다.
// 모양은 world-build.js의 HOUSE·LANDMARK와 같은 치수를 쓰므로, 그쪽 지붕을 고치면 여기도 고쳐야 한다. 좌표는 집 기준(x 옆, z 앞, y 바닥에서의 높이)
const NO = -Infinity, abs = Math.abs;
const gable = (w, d, y, p, over = 0.65, top = 0.24) => (x, z) => { const run = w / 2 + over; return abs(x) <= run && abs(z) <= d / 2 + over ? y + p + top - abs(x) * (p + 0.35) / run : NO; };
const cone = (r, y, h, cx = 0, cz = 0) => (x, z) => { const q = Math.hypot(x - cx, z - cz); return q < r ? y + h * (1 - q / r) : NO; };
const dome = (r, y, cx = 0, cz = 0) => (x, z) => { const q = r * r - (x - cx) ** 2 - (z - cz) ** 2; return q > 0 ? y + Math.sqrt(q) : NO; };
const flat = (w, d, y, cx = 0, cz = 0) => (x, z) => abs(x - cx) <= w / 2 && abs(z - cz) <= d / 2 ? y : NO;
const disc = (r, y) => (x, z) => Math.hypot(x, z) < r ? y : NO;
const giwa = (w, d, y, {rise = 1.7, lift = 0.55, over = 1.15, dz = 0} = {}) => (x, z) => { const L = w + over * 1.5, D = d + over * 2.2, u = abs(x) / (L / 2), v = abs(z - dz) / (D / 2), e = u ** 3; return u <= 1 && v <= 1 ? y + rise * (1 - v) ** 1.45 + lift * e * v * v + lift * 0.45 * e * (1 - v) + (v < 0.08 ? 0.28 : 0.04) : NO; };

const HOUSE = [
  () => [gable(4.8, 4.4, 3.5, 3.1, 0.8, 0.62)],
  k => { const up = k % 3 === 1, w = up ? 5.5 : 5, d = up ? 4.9 : 4.4; return [gable(w, d, up ? 6.03 : 3.7, w * 0.46)]; },
  () => [gable(6.2, 5, 0.5, 5.6, 0.45, 0.3)],
  k => { const r = 3.45 + (k % 3) * 0.25; return [cone(r + 0.12, 2.8, 3.0)]; },
  k => k % 2 ? [flat(5.3, 4.7, 3.47), flat(2.9, 2.9, 5.6, -1.04, -0.5), dome(1.35, 5.55, -1.04, -0.5)] : [flat(5.3, 4.7, 3.47), flat(4.2, 3.2, 5.2, -0.2, -0.2)],
  () => [gable(4.8, 4.2, 4.85, 2.7, 1.1, 0.45)],
  k => [giwa(k % 2 ? 6.4 : 5.4, 3.8, 3.57, {dz: 0.12})],
];
const LANDMARK = [
  [flat(3.7, 3.7, 12), (x, z) => { const q = Math.max(abs(x), abs(z)) / 2.08; return q < 1 ? 11.9 + 4.8 * (1 - q) : NO; }], [cone(2.4, 8.05, 2.95)], [gable(5, 4.2, 4.8, 2.6, 0.7)],
  [disc(2.4, 8.15), cone(3.2, 10.4, 2.6)], [disc(3.3, 6.2), dome(3.05, 6.15)], [(x, z) => abs(x) < 3.75 && abs(z) < 2.43 ? 0.7 + Math.sqrt(2.43 * 2.43 - z * z) + 0.05 : NO], [giwa(5, 5, 5.1, {rise: 2.4, lift: 0.8})],
];
const POST = [gable(13.8, 9.2, 7.2, 3, 0.7, 0.32), (x, z) => { const q = Math.hypot(x + 8.6, z + 1); return q < 2.5 ? 16.15 + 4.2 * (1 - q / 2.5) : NO; }];

export const roofs = []; // {x, z, y, c, s, r, tops, on}
export function addRoof(kind, i, k, x, y, z, ry, on = null) { const o = {kind, x, y, z, c: Math.cos(ry), s: Math.sin(ry), r: kind === 'post' ? 13 : 5.6, tops: kind === 'house' ? HOUSE[i](k) : kind === 'mark' ? LANDMARK[i] : POST, on}; roofs.push(o); return o; }
// 발밑의 지붕 높이. 지붕보다 아래(처마 밑, 벽 앞)에 있으면 -Infinity. pad: 이만큼 아래에 있어도 올라선 것으로 봄
export function roofAt(x, z, y, pad = 1.1) {
  let f = NO; for (const o of roofs) { const dx = x - o.x, dz = z - o.z; if (dx > o.r || dx < -o.r || dz > o.r || dz < -o.r || o.on && !o.on()) continue; const lx = dx * o.c - dz * o.s, lz = dx * o.s + dz * o.c; for (const t of o.tops) { const h = o.y + t(lx, lz); if (y > h - pad) f = Math.max(f, h); } } return f;
}
