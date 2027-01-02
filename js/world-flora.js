// 땅과 식물: 섬 몸통, 물과 폭포, 풀, 들꽃, 섬마다 다른 나무, 바위, 배달하면 자라는 큰 나무
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {HUB, U, COMMON, H, isles, ponds, stream, spots, coast, edge, sector, isleAt, slope, roadGap, stamp, shade, bakeLand, ANNEX, lobes, env, canvasTex, noise, fbm, ridge, rnd, rnd2, skip} from './world-map.js';
import {PHOTO} from './world-photo.js';
import {sproutWood, sproutLeaf, growHead, growBody, growDepth} from './world-bloom.js';
import {FAR} from './world-shade.js';

const {lerp, smoothstep, clamp} = THREE.MathUtils;
const V = (x, y, z) => new THREE.Vector3(x, y, z);
const pick = a => a[Math.floor(rnd() * a.length)];

// ---------- 잎 그림: 가까이서 봐도 어떤 나무인지 알 수 있게 잎 모양을 다르게 ----------
const LEAF = {
  broad: (g, l) => { g.beginPath(); g.ellipse(0, 0, 17, 8, 0, 0, 7); g.fill(); },
  blossom: (g, l) => { for (let i = 0; i < 5; i++) { g.rotate(1.2566); g.beginPath(); g.ellipse(0, -7, 5, 7, 0, 0, 7); g.fill(); } g.fillStyle = `rgb(255,${l * 0.62},${l * 0.55})`; g.beginPath(); g.arc(0, 0, 2.6, 0, 7); g.fill(); },
  maple: g => { g.beginPath(); for (let i = 0; i <= 40; i++) { const t = i / 40 * 6.283, r = 5 + 13 * Math.abs(Math.cos(t * 2.5)) ** 1.3 * (0.65 + 0.35 * Math.cos(t)); g.lineTo(Math.sin(t) * r, -Math.cos(t) * r); } g.fill(); g.fillRect(-1, 4, 2, 13); },
  ginkgo: g => { g.beginPath(); g.moveTo(0, 9); g.arc(0, 4, 14, -2.75, -1.72); g.lineTo(0, -3); g.arc(0, 4, 14, -1.42, -0.39); g.closePath(); g.fill(); g.fillRect(-1, 6, 2, 11); },
  needle: g => { for (let i = -5; i <= 5; i++) { g.save(); g.rotate(i * 0.17); g.fillRect(-1.1, -19, 2.2, 21); g.restore(); } },
};
// 잎 그림은 512로 그리고, 멀어져도 나무가 듬성해지지 않도록 작은 그림일수록 짙기를 올려 줌
const leafSheet = draw => { const N = 512, c = document.createElement('canvas'); c.width = c.height = N; const g = c.getContext('2d', {willReadFrequently: true}); g.scale(N / 256, N / 256); draw(g, 256); let w = N, d = g.getImageData(0, 0, N, N).data, base = 0; const maps = [], cover = (p, k) => { let s = 0; for (let i = 3; i < p.length; i += 4) s += p[i] * k > 128; return s / (p.length / 4); };
  for (let i = 0; i < d.length; i += 4) if (!d[i + 3]) d[i] = d[i + 1] = d[i + 2] = 150; base = cover(d, 1); maps.push({data: new Uint8Array(d), width: w, height: w});
  while (w > 1) { const h = w >> 1, e = new Uint8Array(h * h * 4); for (let y = 0; y < h; y++) for (let x = 0; x < h; x++) for (let k = 0; k < 4; k++) { const o = (y * 2 * w + x * 2) * 4 + k; e[(y * h + x) * 4 + k] = (d[o] + d[o + 4] + d[o + w * 4] + d[o + w * 4 + 4]) / 4; } d = e; w = h; const out = new Uint8Array(e); let lo = 1, hi = 6; for (let i = 0; i < 9; i++) { const m = (lo + hi) / 2; if (cover(e, m) < base) lo = m; else hi = m; } for (let i = 3; i < out.length; i += 4) out[i] = Math.min(255, e[i] * lo); maps.push({data: out, width: w, height: w}); }
  const t = new THREE.DataTexture(maps[0].data, N, N); t.mipmaps = maps; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = false; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.needsUpdate = true; return t; };
const leafTex = Object.fromEntries(Object.entries(LEAF).map(([k, f]) => [k, leafSheet((g, n) => { const m = k === 'blossom' ? 150 : k === 'needle' ? 95 : 105; for (let i = 0; i < m; i++) {
  const a = rnd() * 6.3, r = Math.sqrt(rnd()) * n * 0.41, l = 112 + (i / m) * 78 + rnd() * 65; g.save(); g.translate(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r); g.rotate(rnd() * 6.3); // 뒤에 깔린 잎은 어둡고 앞에 놓인 잎은 밝음
  g.shadowColor = 'rgba(0,0,0,.55)'; g.shadowBlur = 5; const q = g.createLinearGradient(0, -16, 0, 14); q.addColorStop(0, `rgb(${Math.min(255, l * 1.14)},${Math.min(255, l * 1.14)},${Math.min(255, l * 1.14)})`); q.addColorStop(1, `rgb(${l * 0.8},${l * 0.8},${l * 0.8})`); g.fillStyle = q; f(g, l); g.shadowColor = 'transparent';
  if (k !== 'needle' && k !== 'blossom') { g.strokeStyle = `rgba(255,255,255,.30)`; g.lineWidth = 0.9; g.beginPath(); if (k === 'broad') { g.moveTo(-16, 0); g.lineTo(16, 0); for (const x of [-8, -2, 4]) { g.moveTo(x, 0); g.lineTo(x + 5, -5); g.moveTo(x, 0); g.lineTo(x + 5, 5); } } else for (const t of k === 'maple' ? [-1.25, -0.62, 0, 0.62, 1.25] : [-1, -0.6, -0.2, 0.2, 0.6, 1]) { g.moveTo(0, 7); g.lineTo(Math.sin(t) * 13, 4 - Math.cos(t) * 13); } g.stroke(); }
  g.restore(); } })]));
leafTex.frond = canvasTex(256, (g, n) => { // 야자·바나나·고사리 잎줄기 (위가 끝)
  for (let i = 0; i < 46; i++) { const y = n - 8 - i * 5.3, w = n * 0.47 * Math.sin(Math.min(1, (i + 5) / 22) * 1.57) * (1 - (i / 46) ** 2.4 * 0.85); for (const s of [-1, 1]) { const l = 150 + rnd() * 105; g.strokeStyle = `rgb(${l},${l},${l})`; g.lineWidth = 4.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(n / 2, y); g.quadraticCurveTo(n / 2 + s * w * 0.6, y - 12, n / 2 + s * w, y + 10 + rnd() * 8); g.stroke(); } }
  g.strokeStyle = '#dcdcdc'; g.lineWidth = 6; g.beginPath(); g.moveTo(n / 2, n); g.lineTo(n / 2, 16); g.stroke();
});
const depthOf = {}; // 그림자도 잎 모양대로
const CARD = /^(broad|blossom|maple|ginkgo|needle)$/;
// 색을 잃은 섬의 나무: 잎 카드 대부분이 떨어져 있고(살아나면 한 장씩 돋음), 야자·고사리 잎은 축 처짐
const wither = k => CARD.test(k) ? `if(fract(sin(float(gl_VertexID/4)*12.9898+instanceMatrix[3].x)*43758.5453) > ${k === 'needle' ? '0.42' : '0.13'}+alive(instanceMatrix[3].xz)) transformed = vec3(0.0);`
  : k === 'frond' ? '{ float df = 1.0-alive(instanceMatrix[3].xz), dr = length(transformed.xz); transformed.y -= df*dr*0.75; transformed.xz *= 1.0-df*0.42; }' : '';
const leafDepth = k => depthOf[k] ??= (() => {
  const m = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: leafTex[k], alphaTest: 0.5, side: THREE.DoubleSide});
  m.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON).replace('#include <begin_vertex>', '#include <begin_vertex>\n#ifdef USE_INSTANCING\n' + wither(k) + '\n#endif'); };
  m.customProgramCacheKey = () => 'leafdepth' + k; return m;
})();
export function leafMat(kind, color = '#fff', {glow = 0, snow = 0, sway = 1, grow = null} = {}) { // grow: 자라는 큰 나무의 uGrow
  return env(new THREE.MeshLambertMaterial({color, map: leafTex[kind], alphaTest: 0.42, alphaToCoverage: true, side: THREE.DoubleSide}), `leaf${glow}|${snow}|${sway}|${!!grow}|${kind === 'needle' ? 2 : kind === 'frond' ? 1 : 0}`, s => {
    if (grow) s.uniforms.uGrow = grow;
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD; varying float vD,vUp;' + (grow ? growHead + 'attribute vec4 aC;' : '')).replace('#include <begin_vertex>', `#include <begin_vertex>
      vD = aD; vUp = normal.y;
      #ifdef USE_INSTANCING
      transformed.xz += vec2(0.86,0.5)*sin(uT*1.6+transformed.y*0.5+transformed.x*0.8+instanceMatrix[3].x*0.2)*${(0.035 * sway).toFixed(3)}*transformed.y*smoothstep(0.6,4.0,transformed.y);
      ${sway ? wither(kind) : ''}
      #else
      transformed.xz += vec2(0.86,0.5)*sin(uT*1.1+transformed.y*0.4+transformed.x*0.6)*0.06*smoothstep(3.0,9.0,transformed.y);
      #endif
      ${grow ? growBody(false, kind === 'frond') : ''}`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD,vUp;' + (grow ? 'varying float vNew;' : '')).replace('#include <normal_fragment_begin>', 'vec3 leafy = texture2D(map,vMapUv).rgb; vec3 normal = normalize(vNormal+(leafy.r-0.42)*vec3(0.7,0.9,0.3)); vec3 nonPerturbedNormal = normal;')
      // 햇빛이 잎을 지나감: 해를 마주 볼 때는 뒤에서 비친 잎이 환해지고, 그늘진 쪽도 까맣게 죽지 않음
      .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
        { vec3 rd = normalize(vRay); float fw = max(dot(rd,uSun),0.0), nl = dot(normal,normalize((viewMatrix*vec4(uSun,0.0)).xyz)); vec3 thin = pow(diffuseColor.rgb,vec3(0.72));
          reflectedLight.directDiffuse += gSun*RECIPROCAL_PI*(diffuseColor.rgb*0.34*clamp(0.75-nl,0.0,1.0)+thin*(0.10+0.80*fw*fw*fw)*(0.35+0.65*vD)); reflectedLight.indirectDiffuse += thin*diffuseColor.rgb*(uSunC*0.16+uMid*0.12)*(0.35+0.65*vD); }`)
      .replace('#include <emissivemap_fragment>', `diffuseColor.rgb = mix(vec3(dot(diffuseColor.rgb,vec3(0.3,0.59,0.11))),diffuseColor.rgb,0.93)*mix(0.40,1.05,vD)*mix(0.80,1.18,smoothstep(0.2,0.8,texture2D(uN,(cameraPosition.xz+vRay.xz)/7.0+vRay.y*0.05).g)); diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.90,0.94,1.0),smoothstep(0.15,0.7,vUp+vD*0.25)*${snow.toFixed(2)}${grow ? '*(1.0-vNew)' : ''});${grow ? ' // 어린잎은 연둣빛이고, 활짝 필 때 제 빛깔로 물듦\n        diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.40,0.56,0.16)*(0.30+0.80*leafy.r)*mix(0.34,1.16,vD),vNew*vNew*(3.0-2.0*vNew)*0.92); diffuseColor.rgb *= 1.0+vNew*(1.0-vNew)*2.6; // 물드는 순간 밝게 피어남' : ''}
        totalEmissiveRadiance = diffuseColor.rgb*${glow.toFixed(2)}*(0.30+uGlow);`);
  });
}
export const crowns = [];
// 잎 뭉치: 구 표면에 잎 카드를 흩뿌리고, 법선은 구 바깥쪽으로 둬서 폭신하게 보이게 함. balls: [x, y, z, 반지름, 납작함]
export function crownGeo(balls, per, size) {
  const old = balls.length * Math.ceil(per); skip(old * 5); const rnd = rnd2, rich = per < 100 ? 2.1 : 1.6; per = Math.round(per * rich); size *= rich ** -0.36; // 잔잎을 늘리고 한 장은 작게
  const P = [], Nn = [], T = [], D = [], I = [], q = new THREE.Quaternion(), n = V(), c = V(), v = V(), e = new THREE.Euler();
  const cy = balls.reduce((s, b) => s + b[1], 0) / balls.length, top = Math.max(...balls.map(b => b[1] + b[3] * (b[4] ?? 1))), low = Math.min(...balls.map(b => b[1] - b[3] * (b[4] ?? 1)));
  for (const [bx, by, bz, br, fl = 1] of balls) for (let i = 0; i < per; i++) {
    const y = 1 - 2 * (i + 0.5) / per, r = Math.sqrt(1 - y * y), a = i * 2.39996 + bx; n.set(Math.cos(a) * r, y, Math.sin(a) * r);
    const k = br * (0.68 + rnd() * 0.32); c.set(bx + n.x * k, by + n.y * k * fl, bz + n.z * k);
    q.setFromEuler(e.set(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3)); const s = size * (0.75 + rnd() * 0.5) / 2, at = P.length / 3;
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) {
      v.set(x * s, z * s, 0).applyQuaternion(q).add(c); P.push(v.x, v.y, v.z);
      const m = V(v.x - bx, (v.y - by) / fl, v.z - bz).normalize().add(V(bx, by - cy, bz).multiplyScalar(0.12)).normalize(); Nn.push(m.x, m.y, m.z);
      T.push((x + 1) / 2, (z + 1) / 2); D.push(clamp((v.y - low) / (top - low) * 0.75 + (n.y + 1) * 0.16, 0, 1));
    }
    I.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  // 앞에서부터 일부만 그려도 고르게 성겨지도록 순서를 섞음(단계가 낮을 때 js/world.js가 잎 양을 줄임)
  for (let i = I.length / 6 - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); for (let k = 0; k < 6; k++) { const t = I[i * 6 + k]; I[i * 6 + k] = I[j * 6 + k]; I[j * 6 + k] = t; } }
  const out = pack(P, Nn, T, D, I); out.userData.old = old; crowns.push(out); return out;
}
function pack(P, Nn, T, D, I) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 1)); g.setIndex(I); return g; }
// 야자 잎: 줄기 끝에서 뻗어 휘어지는 띠. o = [x, y, z]에서 시작
export function frondGeo(n, len, width, up, droop, [ox, oy, oz] = [0, 0, 0], tilt = 0) {
  const P = [], Nn = [], T = [], D = [], I = [], S = 7;
  for (let k = 0; k < n; k++) {
    const a = k / n * 6.283 + k * 0.37 + tilt, el = up * (0.55 + rnd() * 0.7), L = len * (0.8 + rnd() * 0.35), ca = Math.cos(a), sa = Math.sin(a), at = P.length / 3;
    for (let i = 0; i <= S; i++) {
      const t = i / S, d = L * t * Math.cos(el * (1 - t * 0.4)), y = L * t * Math.sin(el) - droop * L * t * t, w = width / 2;
      for (const s of [-1, 0, 1]) { P.push(ox + ca * d - sa * s * w, oy + y - Math.abs(s) * w * 0.42, oz + sa * d + ca * s * w); const m = V(ca * t * 0.8 - sa * s * 0.5, 0.8, sa * t * 0.8 + ca * s * 0.5).normalize(); Nn.push(m.x, m.y, m.z); T.push((s + 1) / 2, t); D.push(0.5 + t * 0.35 + Math.abs(s) * 0.12); }
      if (i < S) for (const j of [0, 1]) { const q = at + i * 3 + j; I.push(q, q + 1, q + 3, q + 1, q + 4, q + 3); }
    }
  }
  return pack(P, Nn, T, D, I);
}

// ---------- 줄기 ----------
export const BARK = PHOTO.bark;
export const barkMat = color => env(new THREE.MeshStandardMaterial({color, roughness: 1, map: BARK, bumpMap: BARK, bumpScale: 5}), 'std', null, true);
export function tube(pts, r0, r1, seg = 8, bulge = 0, sides = 9, s0 = null) { // s0: 뿌리에서 이 가지가 시작하는 곳까지의 길이('base'는 판뿌리, 'ground'는 땅 위의 뿌리). 주면 자라는 연출에 쓰는 aS를 적어 둠(world-bloom.js)
  const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, 1, sides), p = g.attributes.position, w = sides + 1, A = [], L = s0 == null ? 0 : c.getLength();
  for (let i = 0; i <= seg; i++) { const t = i / seg, o = c.getPointAt(t), k = lerp(r0, r1, t ** 0.6) * (1 + bulge * Math.sin(Math.min(1, t * 1.5) * Math.PI)); for (let j = 0; j <= sides; j++) { const q = i * w + j; if (s0 != null) A.push(o.x, o.y, o.z, s0 === 'base' ? -0.01 - t : s0 === 'ground' ? -10 - t : s0 + t * L); p.setXYZ(q, o.x + (p.getX(q) - o.x) * k, o.y + (p.getY(q) - o.y) * k, o.z + (p.getZ(q) - o.z) * k); } }
  if (s0 != null) g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 4)); g.computeVertexNormals(); return g;
}
export function trunkGeo(h, r, spread = 1) { // 뿌리가 벌어지고 가지가 갈라지는 줄기
  const parts = [tube([V(0, -0.5, 0), V(h * 0.04, h * 0.35, 0), V(-h * 0.03, h * 0.7, h * 0.03), V(0, h * 1.08, 0)], r * 1.25, r * 0.4, 14, 0, 11, 0)];
  for (let i = 0; i < 5; i++) { const a = i * 1.7 + 0.4, y = h * (0.46 + i * 0.08); parts.push(tube([V(0, y, 0), V(Math.cos(a) * h * 0.15 * spread, y + h * 0.12, Math.sin(a) * h * 0.15 * spread), V(Math.cos(a) * h * 0.36 * spread, y + h * 0.24, Math.sin(a) * h * 0.36 * spread)], r * 0.5, r * 0.13, 6, 0, 9, y)); }
  for (let i = 0; i < 5; i++) { const a = i * 1.257; parts.push(tube([V(0, r * 1.8, 0), V(Math.cos(a) * r * 1.4, r * 0.5, Math.sin(a) * r * 1.4), V(Math.cos(a) * r * 3, -r * 0.6, Math.sin(a) * r * 3)], r * 0.65, r * 0.18, 4, 0, 9, 'base')); }
  return mergeGeometries(parts);
}
// 광장의 큰 나무 줄기: 굽은 가지마다 잔가지가 갈라져 하늘을 감싸듯 벌어짐
function bigTrunk(h, r, spread = 1, tall = 1.02) {
  const parts = [tube([V(0, -0.5, 0), V(h * 0.045, h * 0.3, h * 0.02), V(-h * 0.04, h * 0.64, h * 0.03), V(h * 0.02, h * 1.0, -h * 0.01), V(0, h * tall * 1.32, 0)], r * 1.3, r * 0.10, 30, 0, 16, 0)];
  for (let i = 0; i < 12; i++) {
    const a = i * 2.4 + 0.3, y = h * (0.42 + i * 0.052), L = h * (0.66 - i * 0.022) * spread * 0.75, up = 0.5 + (i % 3) * 0.14, w = r * (0.46 - i * 0.018), at = t => V(Math.cos(a + t * 0.35) * L * t, y + L * up * t ** 0.8 + Math.sin(t * 5 + i) * 0.03 * L, Math.sin(a + t * 0.35) * L * t);
    parts.push(tube([V(0, y - h * 0.03, 0), at(0.25), at(0.6), at(1)], w, w * 0.12, 14, 0, 9, y));
    for (let k = 0; k < 4; k++) { const t = 0.34 + k * 0.17, o = at(t), b = a + (k % 2 ? 0.75 : -0.7), l = L * (0.52 - k * 0.07); parts.push(tube([o, V(o.x + Math.cos(b) * l * 0.5, o.y + l * 0.28, o.z + Math.sin(b) * l * 0.5), V(o.x + Math.cos(b * 1.05) * l, o.y + l * 0.75, o.z + Math.sin(b * 1.05) * l)], w * (0.5 - k * 0.07), 0.02, 7, 0, 6, y + L * t * 1.15)); }
  }
  for (let i = 0; i < 7; i++) { const a = i * 0.9; parts.push(tube([V(0, r * 2.2, 0), V(Math.cos(a) * r * 1.3, r * 0.7, Math.sin(a) * r * 1.3), V(Math.cos(a) * r * 2.7, -r * 0.5, Math.sin(a) * r * 2.7)], r * 0.6, r * 0.16, 6, 0, 9, 'base')); }
  return mergeGeometries(parts);
}
function baobabTrunk(h, r) { // 배불뚝이 줄기 위로 짧은 가지가 뿌리처럼 벌어짐
  const parts = [tube([V(0, -0.6, 0), V(0.1 * r, h * 0.3, 0), V(-0.05 * r, h * 0.7, 0.08 * r), V(0, h, 0)], r * 1.12, r * 0.60, 14, 0.24, 16, 0)];
  for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.2, l = h * (0.34 + (i % 3) * 0.06); parts.push(tube([V(Math.cos(a) * r * 0.25, h * 0.88, Math.sin(a) * r * 0.25), V(Math.cos(a) * l * 0.55, h * 1.02 + (i % 2) * h * 0.06, Math.sin(a) * l * 0.55), V(Math.cos(a) * l, h * 1.22 + (i % 2) * h * 0.08, Math.sin(a) * l)], r * 0.34, r * 0.07, 6, 0, 9, h * 0.88)); }
  for (let i = 0; i < 7; i++) { const a = i * 0.9; parts.push(tube([V(Math.cos(a) * r * 0.6, h * 0.22, Math.sin(a) * r * 0.6), V(Math.cos(a) * r * 1.25, h * 0.05, Math.sin(a) * r * 1.25), V(Math.cos(a) * r * 1.9, -0.5, Math.sin(a) * r * 1.9)], r * 0.34, r * 0.12, 4, 0, 9, 'base')); }
  return mergeGeometries(parts);
}
const baobabCrown = (h, per, size) => crownGeo(Array.from({length: 9}, (_, i) => { const a = i * 0.785 + 0.2, l = i === 8 ? 0 : h * (0.36 + (i % 3) * 0.06); return [Math.cos(a) * l, h * 1.26 + (i % 2) * h * 0.09, Math.sin(a) * l, h * 0.19, 0.55]; }), per, size);
const palmTrunk = (h, r) => mergeGeometries([tube([V(0, -0.5, 0), V(h * 0.07, h * 0.35, 0), V(h * 0.10, h * 0.7, 0.03 * h), V(h * 0.05, h, 0.05 * h)], r * 1.3, r * 0.75, 12, 0, 9, 0), ...Array.from({length: 14}, (_, i) => { const g = new THREE.CylinderGeometry(r * 1.12, r * 0.85, h * 0.035, 9), x = h * 0.09 * Math.sin(Math.min(1, i / 9) * 1.5), y = h * (0.1 + i * 0.062), z = h * 0.0036 * i; g.translate(x, y, z).setAttribute('aS', new THREE.Float32BufferAttribute(Array.from({length: g.attributes.position.count}, () => [x, y, z, y]).flat(), 4)); return g; })].map(g => (g.index ? g.toNonIndexed() : g)));
// 큰 야자 한 그루를 제자리에 세움. 야자는 처음부터 꼭대기에 잎을 달고 자라므로 길이를 줄여 적어 줄기가 늘 꼭대기까지 있게 함
function palmWood(h, a, x, z) { const g = palmTrunk(h, 0.5), A = g.attributes.aS, M = new THREE.Matrix4().makeRotationY(a).setPosition(x, 0, z), v = V(); sproutWood(g, x, z); g.applyMatrix4(M); for (let i = 0; i < A.count; i++) { v.set(A.getX(i), A.getY(i), A.getZ(i)).applyMatrix4(M); A.setXYZW(i, v.x, v.y, v.z, Math.max(0, A.getW(i)) * 0.2); } return g; }
// 큰 전나무: 층층이 돌려난 가지가 끝에서 살짝 들려 올라감
function firTrunk(h, r) {
  const parts = [tube([V(0, -0.8, 0), V(0.3, h * 0.3, 0), V(-0.2, h * 0.65, 0.2), V(0, h, 0)], r, r * 0.15, 26, 0, 12, 0)];
  for (let i = 0; i < 54; i++) {
    const f = i / 54, y = h * (0.2 + f * 0.75), a = i * 2.4, L = h * 0.27 * (1 - f * 0.86), w = r * 0.2 * (1 - f * 0.7), c = Math.cos(a), s = Math.sin(a), at = (t, d) => V(c * L * t, y + d * L, s * L * t);
    parts.push(tube([at(0, 0.02), at(0.4, -0.02), at(0.75, -0.07), at(1, 0.05)], w, w * 0.15, 7, 0, 6, y));
    for (const [t, b] of [[0.45, 0.8], [0.62, -0.8]]) { const o = at(t, -0.04), l = L * 0.38; parts.push(tube([o, V(o.x + Math.cos(a + b) * l * 0.5, o.y - l * 0.05, o.z + Math.sin(a + b) * l * 0.5), V(o.x + Math.cos(a + b) * l, o.y + l * 0.12, o.z + Math.sin(a + b) * l)], w * 0.5, 0.015, 4, 0, 5, y + L * t)); }
  }
  return mergeGeometries(parts);
}
// 큰 반얀나무에서 땅까지 내려온 뿌리 기둥
function hangRoots(h, r) {
  const parts = [];
  for (let i = 0; i < 10; i++) for (const t of i % 2 ? [0.34] : [0.3, 0.56]) { // bigTrunk의 가지 위에서 시작해야 공중에 뜨지 않음
    const a = i * 2.4 + 0.3 + t * 0.35, L = h * (0.66 - i * 0.022) * 0.84, R = L * t, y = h * (0.42 + i * 0.052) + L * (0.5 + (i % 3) * 0.14) * t ** 0.8, w = 0.1 + (i % 3) * 0.05;
    parts.push(tube([V(Math.cos(a) * R, y, Math.sin(a) * R), V(Math.cos(a + 0.1) * R * 1.03, y * 0.5, Math.sin(a + 0.1) * R * 1.03), V(Math.cos(a) * R * 1.08, -0.4, Math.sin(a) * R * 1.08)], w, w * 1.7, 10, 0, 7, y));
  }
  return mergeGeometries(parts);
}
function banyanTrunk(h, r) { // 가지에서 뿌리가 땅까지 내려온 밀림의 나무
  const parts = [trunkGeo(h, r, 1.25)];
  for (let i = 0; i < 9; i++) { const a = i * 0.7 + 0.3, d = r * (1.0 + (i % 3) * 0.55); parts.push(tube([V(Math.cos(a) * d * 0.5, h * 0.62, Math.sin(a) * d * 0.5), V(Math.cos(a) * d, h * 0.34, Math.sin(a) * d), V(Math.cos(a) * d * 1.15, -0.5, Math.sin(a) * d * 1.15)], r * 0.16, r * 0.24, 5, 0, 6, h * 0.7)); }
  return mergeGeometries(parts);
}
function firBalls(h, w, layers) { const b = []; for (let i = 0; i < layers; i++) { const t = i / layers, y = h * (0.2 + t * 0.78), r = w * (1 - t) + w * 0.06, n = Math.max(1, Math.round(r / w * 7)); for (let k = 0; k < n; k++) { const a = k / n * 6.283 + i; b.push([Math.cos(a) * r * 0.62, y - r * 0.14, Math.sin(a) * r * 0.62, w * 0.16 + r * 0.16, 0.7]); } } return b; }

// 나무 종류: [줄기, 줄기색, 잎, 잎 재질, 잎 색들, 부딪히는 반지름]
const KIND = () => ({
  cherry: [trunkGeo(4.6, 0.36, 1.35), '#6a4a45', crownGeo([[0, 5.7, 0, 2.3, 0.72], [2.2, 4.9, 0.7, 1.9, 0.65], [-2.0, 5.1, 1.1, 1.9, 0.65], [0.3, 4.7, -2.2, 1.9, 0.65], [-0.7, 5.0, 2.4, 1.5, 0.6]], 30, 2.1), leafMat('blossom'), ['#ff9fbd', '#ffb8cc', '#ffd0da', '#f78db0'], 0.5],
  maple: [trunkGeo(4.8, 0.38, 1.1), '#5e4335', crownGeo([[0, 6.2, 0, 2.2], [1.8, 5.0, 0.6, 1.7], [-1.6, 5.2, 1, 1.8], [0.2, 4.8, -1.8, 1.7], [0.4, 7.6, 0.2, 1.4]], 28, 2.0), leafMat('maple'), ['#d8321a', '#ee5a1c', '#f58a22', '#c0241c', '#f2a93b'], 0.5],
  ginkgo: [trunkGeo(6.4, 0.42, 0.8), '#75604c', crownGeo([[0, 5.2, 0, 2.3], [1.2, 6.6, 0.4, 1.8], [-1.1, 6.9, -0.4, 1.8], [0.1, 8.6, 0.2, 1.7], [0, 10.2, 0, 1.15]], 30, 1.9), leafMat('ginkgo'), ['#ffc414', '#ffd53a', '#f7b10c', '#ffe066'], 0.5],
  baobab: [baobabTrunk(7.6, 1.45), '#b58a6e', baobabCrown(7.6, 22, 1.9), leafMat('broad'), ['#8f9c3a', '#a8a83e', '#7d8f36'], 1.7],
  acacia: [trunkGeo(4.6, 0.28, 1.5), '#8a6547', crownGeo([[0, 5.6, 0, 2.6, 0.28], [2.3, 5.2, 0.8, 1.9, 0.28], [-2.1, 5.3, 0.6, 2.0, 0.28], [0.2, 5.1, -2.3, 1.9, 0.28]], 24, 1.6), leafMat('broad'), ['#9aa03a', '#b3a746'], 0.4],
  palm: [palmTrunk(8, 0.26), '#a77f5b', frondGeo(12, 4.4, 1.5, 0.75, 0.85, [0.4, 8, 0.4]), leafMat('frond'), ['#6f9f3c', '#86ab45', '#5d8f3a'], 0.4],
  jungle: [banyanTrunk(8.2, 0.6), '#5a4a3a', crownGeo([[0, 10, 0, 3.0, 0.7], [3.2, 8.6, 1, 2.3, 0.7], [-3.0, 8.9, 1.6, 2.4, 0.7], [0.4, 8.4, -3.2, 2.3, 0.7], [1.4, 11.6, -0.6, 1.9, 0.75]], 32, 2.6), leafMat('broad'), ['#2f7a2c', '#3f8f33', '#27692f', '#5aa03a'], 1.0],
  banana: [tube([V(0, -0.3, 0), V(0.05, 1, 0), V(0, 2.1, 0)], 0.24, 0.15, 5), '#7d9a4d', frondGeo(8, 2.9, 1.15, 1.05, 0.95, [0, 2, 0]), leafMat('frond'), ['#54a03a', '#6fb545'], 0.3],
  fir: [new THREE.CylinderGeometry(0.09, 0.3, 9, 8).translate(0, 4, 0), '#5a4638', crownGeo(firBalls(9.2, 2.6, 9), 6, 1.5), leafMat('needle', '#fff', {snow: 0.92}), ['#3d6a66', '#48766a', '#345d61'], 0.45],
  frost: [trunkGeo(4.6, 0.26, 1.2), '#d9d4d4', crownGeo([[0, 5.6, 0, 2.0], [1.7, 4.8, 0.5, 1.5], [-1.5, 5, 0.9, 1.5], [0.2, 4.7, -1.7, 1.5]], 22, 1.7), leafMat('blossom'), ['#dfeaff', '#cfdcff', '#f2f0ff'], 0.4],
  lilac: [trunkGeo(4.4, 0.32, 1.2), '#7a6256', crownGeo([[0, 5.5, 0, 2.2, 0.85], [1.8, 4.7, 0.6, 1.7, 0.85], [-1.6, 4.9, 0.9, 1.7, 0.85], [0.2, 4.6, -1.8, 1.7, 0.85]], 28, 2.0), leafMat('blossom'), ['#d9c0f2', '#f3d4ea', '#ffe9ef'], 0.5],
  green: [trunkGeo(4.8, 0.36), '#6b4a34', crownGeo([[0, 5.6, 0, 2.3], [1.7, 4.7, 0.6, 1.7], [-1.5, 4.9, 0.9, 1.8], [0.2, 4.6, -1.7, 1.8]], 26, 2.0), leafMat('broad'), ['#6d9a35', '#82a83f', '#5a8a33'], 0.5],
});
const FOREST = [ // 섬마다 자라는 나무: [종류, 비율], 그루 수
  [[['fir', 0.78], ['frost', 0.22]], 170], [[['cherry', 0.78], ['green', 0.22]], 150], [[['maple', 0.92], ['green', 0.08]], 190], [[['baobab', 0.34], ['acacia', 0.66]], 74],
  [[['palm', 1]], 46], [[['jungle', 0.55], ['palm', 0.12], ['banana', 0.33]], 230], [[['ginkgo', 0.9], ['green', 0.1]], 150], [[['lilac', 0.6], ['green', 0.4]], 66],
];

export function buildFlora(scene, solids, islets) {
  const add = (m, cull = true) => { m.frustumCulled = cull; scene.add(m); return m; };
  const plaza = (x, z) => { const s = isles[sector(x, z)]; return Math.hypot(x - s.x, z - s.z); };

  // ---------- 나무·바위 자리 잡기 ----------
  const trees = {}, all = [], rocks = [], bush = [], cactus = [];
  FOREST.forEach(([mix, want], k) => {
    const s = isles[k], mine = [], pond = ponds.find(p => p.k === k);
    for (let t = 0; t < 9000 && mine.length < want; t++) {
      const a = rnd() * 6.283, x = s.x + Math.cos(a) * Math.sqrt(rnd()) * s.R * 1.1, z = s.z + Math.sin(a) * Math.sqrt(rnd()) * s.R * 1.1, e = edge(x, z);
      if (e < 5 || plaza(x, z) < 31) continue; const h = H(x, z), f = fbm(x / 38 + 70, z / 38 + 20, 3);
      if (h < s.y - 0.7 || k === 0 && h > s.y + 42 || slope(x, z) > 0.8 || f < 0.48 && rnd() > 0.12 || roadGap(x, z) < 5) continue;
      if (k === 4 && Math.hypot(x - pond.x, z - pond.z) > pond.r + 24 && rnd() > 0.05) continue;
      let u = rnd(), kind = mix[mix.length - 1][0]; for (const [n, w] of mix) { if (u < w) { kind = n; break; } u -= w; }
      const gap = kind === 'baobab' ? 11 : kind === 'jungle' ? 6.5 : 4.3; if (mine.some(p => Math.hypot(p.x - x, p.z - z) < gap)) continue;
      mine.push({x, z, h, k, kind, s: 0.75 + rnd() * 0.6, a: rnd() * 6.3});
    }
    for (const t of mine) { ((trees[k + t.kind] ??= [])).push(t); all.push(t); }
    for (let t = 0; t < 500 && rocks.filter(r => r.k === k).length < 40; t++) {
      const a = rnd() * 6.283, d = Math.sqrt(rnd()) * s.R * 1.1, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (edge(x, z) < 2 || plaza(x, z) < 30 || roadGap(x, z) < 4 || slope(x, z) < 0.3 && rnd() > 0.35) continue;
      const q = 0.35 + rnd() ** 3 * 3.6; rocks.push({x, z, h: H(x, z), k, s: q, a: rnd() * 6.3}); solids.push({x, z, r: q * 0.95});
    }
    for (let t = 0; t < 700 && k !== 4 && bush.filter(r => r.k === k).length < (k === 5 ? 130 : 55); t++) { const b = pick(mine), a = rnd() * 6.3, r = 2.4 + rnd() * 6, x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r; if (edge(x, z) > 2.5 && H(x, z) > s.y - 0.6 && plaza(x, z) > 27 && roadGap(x, z) > 3.4) bush.push({x, z, h: H(x, z), k, s: 0.35 + rnd() * 0.42, a}); }
    for (let t = 0; t < 400 && k === 4 && cactus.length < 46; t++) { const a = rnd() * 6.283, d = Math.sqrt(rnd()) * s.R, x = s.x + Math.cos(a) * d, z = s.z + Math.sin(a) * d; if (edge(x, z) > 5 && plaza(x, z) > 30 && roadGap(x, z) > 4 && H(x, z) > s.y - 0.6) { cactus.push({x, z, h: H(x, z), k, s: 0.6 + rnd() * 0.7, a: rnd() * 6.3}); solids.push({x, z, r: 0.5}); } }
  });
  const kinds = KIND();
  all.forEach(t => { solids.push({x: t.x, z: t.z, r: kinds[t.kind][5] * t.s}); stamp(shade, t.x, t.z, 5.4 * t.s, (v, d) => Math.min(v, 0.45 + 0.55 * smoothstep(d, 0.1, 1))); });
  rocks.forEach(r => stamp(shade, r.x, r.z, r.s * 2, (v, d) => Math.min(v, 0.5 + 0.5 * d)));
  bakeLand();

  // ---------- 섬 몸통: 윗면 + 아래로 뾰족한 바위 ----------
  const top = env(new THREE.MeshStandardMaterial({roughness: 1}), 'ground', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP;')
      .replace('#include <color_fragment>', `vec4 ld = landAt(vP.xz); float hx = landAt(vP.xz+vec2(1.0,0.0)).r-landAt(vP.xz-vec2(1.0,0.0)).r, hz = landAt(vP.xz+vec2(0.0,1.0)).r-landAt(vP.xz-vec2(0.0,1.0)).r; vec3 gn = abs(hx)+abs(hz)>16.0 ? vec3(0.0,1.0,0.0) : normalize(vec3(-hx*0.5,1.0,-hz*0.5));
        vec3 g0 = gn, fn = gn; diffuseColor.rgb = surface(vP,ld,fn)*ld.a*cloudShade(vP.xz)*mix(1.0,0.70,ld.g*step(uGP[isle(vP.xz)].y+uGP[isle(vP.xz)].z,0.5));
        diffuseColor.rgb *= 1.0-0.42*(1.0-alive(vP.xz))*smoothstep(0.90,1.0,1.0-abs(texture2D(uN,vP.xz/21.0).g*2.0-1.0))*smoothstep(0.75,0.95,gn.y); // 메마른 땅의 금`)
      .replace('#include <normal_fragment_begin>', `vec3 vv = normalize(vViewPosition);
        { float k = 0.40*smoothstep(0.55,0.85,gn.y); vec2 q = mix(vec2((vP.x+vP.z)*0.6,vP.y*1.2)/16.0,vP.xz/14.0,smoothstep(0.55,0.85,gn.y)); float e = 0.006;
          float a0 = texture2D(uN,q).r+texture2D(uN,q*3.1).a*0.4, ax = texture2D(uN,q+vec2(e,0.0)).r+texture2D(uN,(q+vec2(e,0.0))*3.1).a*0.4, az = texture2D(uN,q+vec2(0.0,e)).r+texture2D(uN,(q+vec2(0.0,e))*3.1).a*0.4;
          gn = normalize(gn+vec3((a0-ax)*k*3.2,0.0,(a0-az)*k*3.2)); }
        gn = normalize(gn+fn-g0); vec3 normal = normalize((viewMatrix*vec4(gn,0.0)).xyz); vec3 nonPerturbedNormal = normal;`)
      .replace('#include <emissivemap_fragment>', `int kk = isle(vP.xz); totalEmissiveRadiance = vec3(1.0,0.72,0.42)*pulseAt(vP.xz)*0.9 + uSunC*step(0.985,texture2D(uN,vP.xz/1.1).b)*uGP[kk].y*smoothstep(0.9,1.0,fract(dot(vRay,vec3(0.31,0.17,0.23))*0.6+vP.x*3.1))*1.4;`);
  });
  const under = env(new THREE.MeshStandardMaterial({roughness: 1, side: THREE.DoubleSide}), 'under', s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; varying vec3 vP; varying float vT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vT = aT;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP; varying float vT;').replace('#include <color_fragment>', `
      int k = isle(vP.xz); float an = (vP.x-vP.z)*0.7; vec2 q = vec2(an,vP.y); float n = texture2D(uN,q/vec2(60.0,150.0)).r, m = texture2D(uN,q/vec2(38.0,46.0)).g, f = texture2D(uN,q/9.0).a, cr = 1.0-abs(texture2D(uN,q/vec2(46.0,120.0)+0.5).g*2.0-1.0);
      vec3 wn = inverseTransformDirection(normalize(vNormal),viewMatrix), rock = uGR[k]*rockSkin(vP,k,11.0,wn)*mix(0.62,1.30,smoothstep(0.25,0.75,n*0.4+m*0.35+f*0.25)); rock *= mix(1.0,0.55,smoothstep(0.72,1.0,cr)); rock *= mix(vec3(1.04,1.0,0.97),vec3(0.78,0.74,0.92),smoothstep(0.05,0.75,vT));
      float moss = smoothstep(0.075,0.0,vT+(m-0.5)*0.12+(f-0.5)*0.03); diffuseColor.rgb = mix(rock,mix(uGA[k],uGB[k],m)*photo(0.0,vP.xz,2.4)*0.9,moss);`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(wn,0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = diffuseColor.rgb*uHor*0.30*smoothstep(0.1,0.9,vT);');
  });
  const SEG = 288, RINGS = 96;
  isles.forEach(s => {
    const P = [], Nn = [], I = [];
    for (let i = 0; i <= RINGS; i++) for (let j = 0; j < SEG; j++) { const a = j / SEG * Math.PI * 2, r = coast(s.i, a) * (i / RINGS) ** 0.88 * 0.9999, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; P.push(x, H(x, z), z); Nn.push(0, 1, 0); if (i < RINGS) { const q = i * SEG + j, n = i * SEG + (j + 1) % SEG; I.push(q, n, q + SEG, n, n + SEG, q + SEG); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setIndex(I); const land = add(new THREE.Mesh(g, top)); land.receiveShadow = land.castShadow = true;
    const Q = [], A = [], J = [], D = 30, deep = s.R * (0.72 + (s.i % 3) * 0.10);
    for (let i = 0; i <= D; i++) for (let j = 0; j < SEG; j++) {
      const t = i / D, a = j / SEG * Math.PI * 2, c = coast(s.i, a), n = ridge(Math.cos(a) * 3.4 + s.i * 4 + 20, Math.sin(a) * 3.4 + t * 1.1 + 20, 3), y0 = H(s.x + Math.cos(a) * c * 0.9999, s.z + Math.sin(a) * c * 0.9999);
      const r = i === D ? 0 : c * (1 - t ** 1.35 * 0.97) * (1 + smoothstep(t, 0, 0.14) * (n - 0.55) * 0.62 * (1 - t * 0.4)), y = y0 - smoothstep(t, 0, 0.12) * 5 - deep * t ** 0.9 * (0.46 + n * 0.95) * (i === D ? 0.95 : 1);
      Q.push(s.x + Math.cos(a) * r * 0.9999, i === D ? s.y - deep * 1.06 : y, s.z + Math.sin(a) * r * 0.9999); A.push(t);
      if (i < D) { const q = i * SEG + j, m = i * SEG + (j + 1) % SEG; J.push(q, m, q + SEG, m, m + SEG, q + SEG); }
    }
    const u = new THREE.BufferGeometry(); u.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); u.setAttribute('aT', new THREE.Float32BufferAttribute(A, 1)); u.setIndex(J); u.computeVertexNormals(); const rock = add(new THREE.Mesh(u, under)); rock.receiveShadow = rock.castShadow = true;
  });

  // ---------- 하늘길에 떠 있는 작은 바위섬: 내려앉아 쉴 수 있음 ----------
  for (let t = 0; t < 900 && islets.length < 30; t++) { const a = rnd() * 6.283, d = 135 + rnd() * 430, x = Math.cos(a) * d, z = Math.sin(a) * d; if (edge(x, z) > -26 || islets.some(q => Math.hypot(q.x - x, q.z - z) < 46) || ANNEX.some(q => Math.hypot(q.x - x, q.z - z) < q.r + 22) || lobes.some(q => Math.hypot(q.x - x, q.z - z) < 62)) continue; islets.push({x, z, r: 3.5 + rnd() * 5.5, y: 6 + rnd() * 46, a: rnd() * 6.3}); }
  {
    const g = new THREE.SphereGeometry(1, 40, 26), p = g.attributes.position, T = [];
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), n = ridge(x * 1.4 + 9, y * 1.8 + z * 1.2 + 9, 4); if (y > 0) { const f = 1 + 0.10 * Math.sin(Math.atan2(z, x) * 5); p.setXYZ(i, x * 1.12 * f, y * 0.12 - 0.12, z * 1.12 * f); } else { const f = 1 + 0.10 * Math.sin(Math.atan2(z, x) * 5) * (1 + y); p.setXYZ(i, x * f * (1.12 + (n - 0.5) * 0.4 * -y), y * (1.0 + n * 0.8) - 0.12, z * f * (1.12 + (n - 0.5) * 0.4 * -y)); } T.push(y > -0.02 ? 0 : 0.10 - y * 0.6); }
    g.computeVertexNormals(); g.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1));
    const big = mergeGeometries(islets.map(q => { const m = g.clone(); m.applyMatrix4(new THREE.Matrix4().makeRotationY(q.a).scale(V(q.r, q.r, q.r)).setPosition(q.x, q.y, q.z)); return m; })); const m = add(new THREE.Mesh(big, under)); m.castShadow = m.receiveShadow = true;
    for (const q of islets) { const n = q.r > 6 ? 2 : q.r > 4.4 ? 1 : 0, k = sector(q.x, q.z); for (let i = 0; i < n; i++) { const a = q.a + i * 2.4, x = q.x + Math.cos(a) * q.r * 0.62, z = q.z + Math.sin(a) * q.r * 0.62; (trees['x' + ['fir', 'cherry', 'maple', 'acacia', 'palm', 'banana', 'ginkgo', 'lilac'][k]] ??= []).push({x, z, h: q.y - 0.1, s: 0.6 + rnd() * 0.3, a, k}); solids.push({x, z, r: 0.35, y: q.y}); } }
  }

  // ---------- 물과 폭포 ----------
  const waterMat = new THREE.ShaderMaterial({uniforms: U, transparent: true, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }',
    fragmentShader: COMMON + FAR + `varying vec3 w;
      uniform sampler2D uMirT; uniform mat4 uMirM; uniform float uMirOn,uMirY;
      float wv(vec2 p){ return texture2D(uN,p/23.0+uT*vec2(0.011,0.015)).g*0.55+texture2D(uN,p/8.5-uT*vec2(0.019,0.011)).g*0.28+texture2D(uN,p/3.1+uT*vec2(-0.016,0.024)).a*0.12+texture2D(uN,p/71.0+uT*0.003).r*0.5; }
      void main(){
        vec3 v = w-cameraPosition; float dist = length(v); v /= dist; vec2 p = w.xz; float dep = max(0.0,w.y-landAt(p).r); int k = isle(p);
        float e = 0.10+dist*0.004, h0 = wv(p); vec2 g = vec2(wv(p+vec2(e,0.0))-h0,wv(p+vec2(0.0,e))-h0)/e; g *= 0.36/(1.0+dist*0.02);
        vec3 n = normalize(vec3(-g.x,1.0,-g.y)); float lit = farSoft(w,0.0009), nv = max(dot(n,-v),0.0);
        float fr = 0.02+0.98*pow(1.0-nv,5.0); vec3 r = reflect(v,n); r.y = abs(r.y); vec3 mir = skyCol(r);
        if(uMirOn>0.5&&abs(w.y-uMirY)<0.5){ vec4 q = uMirM*vec4(w,1.0); vec2 u = q.xy/q.w+n.xz*vec2(0.16,0.26)/(1.0+dist*0.05); vec4 t = texture2D(uMirT,clamp(u,0.002,0.998)); mir = min(t.rgb,vec3(6.0)); }
        float day = clamp(dot(uHor,vec3(0.4)),0.2,1.0); vec3 deep = k==0?vec3(0.03,0.11,0.17):k==5?vec3(0.010,0.065,0.050):vec3(0.010,0.072,0.095), shal = k==0?vec3(0.30,0.50,0.60):k==5?vec3(0.12,0.34,0.22):vec3(0.16,0.44,0.42);
        // 바닥이 비치는 물: 깊을수록 붉은빛부터 사라짐. 얕은 바닥에는 물결이 모은 빛무늬가 일렁임
        float ca = pow(1.0-abs(texture2D(uN,p/4.6+uT*vec2(0.020,0.013)).g*2.0-1.0),6.0)*pow(1.0-abs(texture2D(uN,p/5.7-uT*vec2(0.015,0.021)).g*2.0-1.0),3.0);
        vec3 bed = ground(p,vec4(landAt(p).r,0.0,0.85,1.0),1.0)*vec3(0.62,0.66,0.60)+uSunC*ca*0.75*lit, ab = exp(-dep*vec3(1.15,0.42,0.34)/max(nv,0.25)); vec3 body = mix(deep,bed*mix(vec3(1.0),shal*1.6,0.5),ab)*day*(0.45+0.55*lit);
        vec3 c = mix(body,mir,clamp(fr*0.96+0.035,0.0,1.0)) + uSunC*(pow(max(dot(r,uSun),0.0),900.0)*16.0+pow(max(dot(r,uSun),0.0),120.0)*0.5)*lit;
        float shore = dep+(texture2D(uN,p/9.0+uT*0.01).g-0.5)*0.4, foam = smoothstep(0.16,0.02,shore)*0.8+smoothstep(0.05,0.0,abs(shore-0.36-sin(uT*0.8+p.x*0.2)*0.11))*0.35*texture2D(uN,p/2.0).b;
        c = mix(c,(uSunC*0.34*lit+uHor*0.5),clamp(foam,0.0,1.0)*0.6);
        c = mix(dot(c,vec3(0.3,0.59,0.11))*vec3(0.62,0.58,0.55),c,alive(p));
        c = mix(c,airCol(v),airAmt(dist)); gl_FragColor = vec4(c,smoothstep(0.0,0.14,dep));
      }`});
  const fallMat = new THREE.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: 'attribute vec2 aF; varying vec2 f; varying vec3 w; void main(){ w = position; f = aF; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }',
    fragmentShader: COMMON + `varying vec2 f; varying vec3 w;
      void main(){ vec3 v = w-cameraPosition; float dist = length(v); v /= dist; float t = sqrt(f.y)*2.6;
        float a = texture2D(uN,vec2(f.x*0.55,t*0.32-uT*0.20)).r, b = texture2D(uN,vec2(f.x*2.1+0.3,t*0.55-uT*0.36)).a, c0 = texture2D(uN,vec2(f.x*5.0,t*0.7-uT*0.46)).b;
        float s = a*0.45+b*0.4+c0*0.15, e = 1.0-pow(abs(f.x*2.0-1.0),3.0);
        vec3 c = mix(mix(uMid,vec3(0.40,0.66,0.78),0.55)*0.85,uSunC*0.62+uHor*0.62,smoothstep(0.32,0.72,s)); c = mix(c,airCol(v),airAmt(dist));
        gl_FragColor = vec4(c,clamp(e*smoothstep(0.16+f.y*0.34,0.62+f.y*0.22,s+0.18)*1.15,0.0,0.92)*(1.0-smoothstep(0.55,1.0,f.y))*smoothstep(0.0,0.02,f.y+0.02)*alive(w.xz)); }`});
  const wet = [], falls = [];
  ponds.forEach(p => {
    wet.push(new THREE.CircleGeometry(p.r + 7, 48).rotateX(-Math.PI / 2).translate(p.x, p.y, p.z)); if (!p.fall) return;
    let end = p.d; while (edge(...stream(p, end + 0.5)) > 0.4 && end < 200) end += 0.5;
    const P = [], T = [], I = [], n = 24, hw = 6.4; for (let i = 0; i <= n; i++) { const [x, z] = stream(p, lerp(p.d + p.r * 0.5, end, i / n)); for (const s of [-1, 1]) { P.push(x + p.cz * hw * s, p.y, z - p.cx * hw * s); T.push(0, 0); } if (i < n) { const q = i * 2; I.push(q, q + 1, q + 2, q + 1, q + 3, q + 2); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(P.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setIndex(I); wet.push(g);
    const [ex, ez] = stream(p, end - 0.6), F = [], A = [], K = [], X = 16, Y = 30, drop = 104;
    for (const [off, w] of [[0, 5.9], [0.9, 5.0]]) { const at = F.length / 3; for (let j = 0; j <= Y; j++) for (let i = 0; i <= X; i++) { const u = i / X, t = j / Y, d = drop * t * t, out = off + 7.5 * t ** 0.9 + Math.cos((u - 0.5) * 3) * 0.6 * t, wd = w * (1 + t * 0.35); F.push(ex + p.cx * out + p.cz * (u * 2 - 1) * wd, p.y - d, ez + p.cz * out - p.cx * (u * 2 - 1) * wd); A.push(u, t * t); if (i < X && j < Y) { const q = at + j * (X + 1) + i; K.push(q, q + 1, q + X + 1, q + 1, q + X + 2, q + X + 1); } } }
    const f = new THREE.BufferGeometry(); f.setAttribute('position', new THREE.Float32BufferAttribute(F, 3)); f.setAttribute('aF', new THREE.Float32BufferAttribute(A, 2)); f.setIndex(K); falls.push(f);
  });
  const water = add(new THREE.Mesh(mergeGeometries(wet), waterMat), false); water.renderOrder = 1; add(new THREE.Mesh(mergeGeometries(falls), fallMat), false).renderOrder = 2;

  // ---------- 풀: 카메라 둘레 S미터 칸을 돌려 쓰는 인스턴스. 바람결이 들판을 훑고 지나감 ----------
  const meadow = [], flat = v => v.map((_, i) => i % 3 === 1 ? 1 : 0);
  function field(count, S, v, idx, mat, kind = 'grass') { // count: 가장 높은 단계의 양. 낮은 단계에서는 앞에서부터 일부만 그리고, 그만큼 굵게 해서(uThick) 비어 보이지 않게 함
    const g = new THREE.InstancedBufferGeometry(), o = new Float32Array(count * 4).map(() => rnd2()), uC = {value: new THREE.Vector2()}, thick = {value: 1};
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(flat(v), 3)); g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.setIndex(idx); g.instanceCount = count;
    const m = new THREE.Mesh(g, mat(uC, thick)); m.receiveShadow = true; add(m, false); meadow.push({g, S, uC, count, thick, kind, m});
  }
  const UPN = 'vec3 normal = normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); vec3 nonPerturbedNormal = normal;';
  // 풀은 세 겹: 발밑의 가는 풀, 둘레의 들판, 먼 언덕. 겹마다 보이는 거리(from~to)가 이어짐. 포기(clump)로 모여 나고, 잎은 둥글게 휘어 빛을 받음
  function blades(count, S, width, height, segs, from, to) {
    const v = [], idx = []; for (let i = 0; i <= segs; i++) { const t = i / segs, w = (1 - t) ** 0.62; if (i < segs) v.push(-w, t, 0, w, t, 0); else v.push(0, 1, 0); }
    for (let i = 0; i < segs; i++) { const k = i * 2; if (i < segs - 1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); else idx.push(k, k + 1, k + 2); }
    field(count, S, v, idx, (uC, uThick) => env(new THREE.MeshLambertMaterial({side: THREE.DoubleSide}), 'grass' + S, s => {
      Object.assign(s.uniforms, {uC, uThick});
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aO; uniform vec2 uC; uniform float uThick; varying vec3 vC,vBN; varying float vTip,vPulse,vSide;')
        .replace('#include <begin_vertex>', `
          const float S = ${S.toFixed(1)};
          vec2 w = S*(aO.xy + floor(uC/S - aO.xy + 0.5)), cell = floor(w/0.62); vec3 ch = fract(sin(vec3(dot(cell,vec2(12.99,78.23)),dot(cell,vec2(39.35,11.13)),dot(cell,vec2(73.16,52.24))))*43758.5);
          vec2 cc = (cell+0.2+ch.xy*0.6)*0.62, fromC = w-cc; w = mix(w,cc,0.30*step(${from.toFixed(1)},0.5)); // 포기 쪽으로 모임
          vec4 ld = landAt(w); vec4 fe = uGP[isle(w)];
          float d = distance(w,cameraPosition.xz), rim = (1.0-smoothstep(${(to * 0.72).toFixed(1)},${to.toFixed(1)},distance(w,uC)))*${from > 0 ? `smoothstep(${(from * 0.55).toFixed(1)},${(from * 1.15).toFixed(1)},d)` : '1.0'}, nn = texture2D(uN,w/31.0).g;
          float ht = ${height.toFixed(2)}*(0.42+nn*0.72+aO.z*0.36+ch.z*0.34)*rim*step(aO.w*0.98+0.01,ld.g)*fe.x*mix(0.34,1.0,alive(w));
          float a = aO.z*37.0, wd = ${width.toFixed(4)}*uThick*(0.75+fract(aO.w*31.7)*0.6)*(1.0+d*${(from > 0 ? 0.012 : 0.03).toFixed(3)});
          float gust = texture2D(uN,w/88.0-uT*vec2(0.030,0.018)).r, wave = smoothstep(0.42,0.8,gust);
          vec2 face = vec2(cos(a),sin(a)), lean = vec2(0.86,0.5)*(0.06+wave*0.72+sin(uT*3.1+aO.w*20.0+w.x)*0.05) + vec2(-face.y,face.x)*(0.16+fract(aO.w*7.7)*0.52) + fromC*0.55;
          vec2 away = w-uHero.xz; float push = (1.0-smoothstep(0.3,1.5,length(away)))*step(abs(uHero.y-ld.r),1.2); lean = mix(lean,normalize(away+0.001)*1.5,push); ht *= 1.0-push*0.35;
          float t = position.y, L = length(lean); lean *= min(1.0,1.15/max(L,0.001));
          vec3 transformed = vec3(w.x + face.x*position.x*wd*step(0.02,ht), ld.r - 0.05 + ht*t*(1.0-0.30*dot(lean,lean)*t), w.y + face.y*position.x*wd*step(0.02,ht));
          transformed.xz += lean*ht*t*t*0.92;
          vTip = t; vPulse = pulseAt(w); vSide = position.x;
          vec3 tang = normalize(vec3(lean.x*2.0*t,1.0,lean.y*2.0*t)), side = vec3(face.x,0.0,face.y); vBN = cross(side,tang); vBN *= dot(vBN,cameraPosition-transformed)<0.0 ? -1.0 : 1.0; vBN = normalize(mix(vec3(0.0,1.0,0.0),vBN+side*position.x*0.7,${from > 60 ? '0.10' : from > 0 ? '0.26' : '0.42'}));
          float cs = cloudShade(w);
          vec3 base = ground(w,vec4(ld.r,ld.g,ld.b*0.3,ld.a),1.0); float hue = fract(ch.x*7.3+aO.z*0.35);
          vC = base*mix(vec3(0.86,1.02,0.82),vec3(1.20,1.08,0.80),hue)*ld.a*cs*mix(mix(0.46,0.70,smoothstep(10.0,60.0,d)),1.34,max(pow(t,0.8),0.62*(1.0-smoothstep(${(height*0.2).toFixed(2)},${(height*0.75).toFixed(2)},ht))))*(0.86+fract(aO.z*7.3)*0.30);
          vC = mix(vC,vec3(dot(vC,vec3(0.4,0.5,0.1)))*vec3(1.60,1.26,0.66),step(0.86,fract(aO.w*13.7))*0.6*(1.0-fe.y)*smoothstep(0.1,0.7,t)); vC += (vC*0.7+vec3(0.07,0.07,0.045)*cs)*wave*t*t*0.55;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC,vBN; varying float vTip,vPulse,vSide;').replace('#include <color_fragment>', 'diffuseColor.rgb = vC*(1.0-0.16*(1.0-smoothstep(0.0,0.35,abs(vSide))));').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix*vec4(normalize(vBN),0.0)).xyz); vec3 nonPerturbedNormal = normal;')
        .replace('#include <lights_fragment_end>', `#include <lights_fragment_end>
          { vec3 rd = normalize(vRay); float fw = max(dot(rd,uSun),0.0), sp = pow(max(dot(reflect(rd,normalize(vBN)),uSun),0.0),22.0); reflectedLight.directDiffuse += gSun*RECIPROCAL_PI*(pow(vC,vec3(0.8))*(0.10+0.95*fw*fw*fw)*vTip+vec3(0.055)*sp*vTip*vTip*(1.0-uGP[isle(cameraPosition.xz+vRay.xz)].y)); }`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vec3(1.0,0.72,0.42)*vPulse*vTip*1.1;');
    }));
  }
  skip((96000 + 110000) * 4); blades(190000, 30, 0.0115, 0.50, 4, 0, 14.5); blades(200000, 92, 0.022, 0.54, 3, 9, 45); blades(130000, 236, 0.052, 0.62, 2, 32, 117);
  { // 들꽃: 섬마다 색이 다르고, 밤에는 은은하게 빛남. 꽃잎은 오목하게 휘고 가운데로 갈수록 짙어짐
    const S = 96, v = [], idx = [], N = 6;
    for (let k = 0; k < N; k++) { const a = k * Math.PI * 2 / N, at = (r, o, y) => v.push(Math.cos(a + o) * r, y, Math.sin(a + o) * r), q = v.length / 3; at(0.10, 0, 0.02); at(0.55, -0.40, 0.26); at(0.55, 0.40, 0.26); at(0.98, -0.24, 0.20); at(0.98, 0.24, 0.20); at(0.50, 0, 0.16); at(1.08, 0, 0.13); idx.push(q, q + 1, q + 5, q, q + 5, q + 2, q + 1, q + 3, q + 5, q + 3, q + 6, q + 5, q + 6, q + 4, q + 5, q + 4, q + 2, q + 5); }
    { const q = v.length / 3; for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3; v.push(Math.cos(a) * 0.20, 0.12, Math.sin(a) * 0.20); } v.push(0, 0.24, 0); for (let k = 0; k < 6; k++) idx.push(q + 6, q + (k + 1) % 6, q + k); }
    { const q = v.length / 3; for (const [x, z] of [[1, 0], [-0.5, 0.87], [-0.5, -0.87]]) v.push(x * 0.05, 0.05, z * 0.05, x * 0.05, -4.2, z * 0.05); for (let k = 0; k < 3; k++) { const a = q + k * 2, b = q + (k + 1) % 3 * 2; idx.push(a, b, a + 1, b, b + 1, a + 1); } }
    const C3 = (r, g, b) => new THREE.Color(r, g, b), fA = [C3(0.55, 0.70, 1), C3(1, 0.55, 0.70), C3(0.95, 0.45, 0.10), C3(1, 0.72, 0.16), C3(1, 0.42, 0.50), C3(1, 0.20, 0.52), C3(1, 0.98, 0.90), C3(0.66, 0.50, 1)], fB = [C3(0.95, 0.96, 1), C3(1, 0.94, 0.95), C3(0.62, 0.30, 0.85), C3(1, 0.35, 0.18), C3(1, 0.86, 0.70), C3(1, 0.66, 0.10), C3(0.72, 0.52, 0.95), C3(1, 0.76, 0.88)];
    skip(9500 * 4); field(17000, S, v, idx, (uC, uThick) => env(new THREE.MeshLambertMaterial({side: THREE.DoubleSide}), 'flower', s => {
      Object.assign(s.uniforms, {uC, uThick, uFA: {value: fA}, uFB: {value: fB}});
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aO; uniform vec2 uC; uniform float uThick; uniform vec3 uFA[8],uFB[8]; varying vec3 vC;').replace('#include <begin_vertex>', `
        const float S = ${S.toFixed(1)}; vec2 w = S*(aO.xy + floor(uC/S - aO.xy + 0.5)); vec4 ld = landAt(w); int k = isle(w);
        float bed = smoothstep(0.50,0.68,texture2D(uN,w/64.0+0.37).g), on = step(aO.w,ld.g*(bed+0.04))*(1.0-smoothstep(S*0.38,S*0.5,distance(w,uC)))*alive(w), gust = smoothstep(0.42,0.8,texture2D(uN,w/88.0-uT*vec2(0.030,0.018)).r);
        float sz = 0.074*(0.6+aO.z*0.7)*(1.0+distance(w,cameraPosition.xz)*0.014)*on, an = aO.x*50.0, hi = (0.32+aO.z*0.30)*on*uGP[k].x; vec3 p = position; float stem = step(p.y,-1.0); p.y = mix(p.y*sz,-hi,stem); p.xz *= sz*mix(1.0,0.0,0.0);
        vec2 tl = vec2(cos(an*1.7),sin(an*1.7))*0.45; if(stem<0.5) p.y += dot(p.xz,tl); p.xz = mat2(cos(an),sin(an),-sin(an),cos(an))*p.xz;
        vec3 transformed = vec3(w.x,ld.r+hi,w.y) + p; transformed.xz += vec2(0.86,0.5)*gust*0.20*(1.0-stem);
        vec3 c = texture2D(uN,w/90.0+0.6).r+aO.z*0.4 > 0.72 ? uFA[k] : uFB[k]; float r = length(position.xz);
        vC = r<0.06 ? vec3(0.10,0.20,0.05) : r<0.24 ? vec3(0.95,0.60,0.07) : c*mix(vec3(0.62,0.50,0.62),vec3(1.0),smoothstep(0.1,0.8,r))*(0.85+aO.w*0.3); vC *= ld.a*cloudShade(w);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb = vC;').replace('#include <normal_fragment_begin>', UPN).replace('#include <lights_fragment_end>', '#include <lights_fragment_end>\nreflectedLight.directDiffuse += gSun*RECIPROCAL_PI*vC*(0.12+0.7*pow(max(dot(normalize(vRay),uSun),0.0),3.0));').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vC*(0.06+uGlow*0.35);');
    }), 'flower');
  }
  { // 나무 밑에 떨어진 꽃잎과 잎: 섬의 나무에 맞는 모양이 땅에 깔려 있음
    const S = 64, tint = [['#e8eefc', '#cfdcf5'], ['#ffc2d2', '#ffe3e9'], ['#d8481c', '#f0962a'], ['#b39a44', '#c9ab58'], ['#b08c58', '#c7a876'], ['#6f7f2c', '#93863a'], ['#ffc71c', '#ffdf62'], ['#e6cdf2', '#f7e2ee']].map(p => p.map(c => new THREE.Color(c)));
    field(26000, S, [-1, 0, -1, 1, 0, -1, 1, 0, 1, -1, 0, 1], [0, 2, 1, 0, 3, 2], (uC, uThick) => env(new THREE.MeshLambertMaterial({side: THREE.DoubleSide}), 'litter', s => {
      Object.assign(s.uniforms, {uC, uThick, uLA: {value: tint.map(p => p[0])}, uLB: {value: tint.map(p => p[1])}});
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aO; uniform vec2 uC; uniform vec3 uLA[8],uLB[8]; varying vec3 vC; varying vec2 vQ2; varying float vKind;').replace('#include <begin_vertex>', `
        const float S = ${S.toFixed(1)}; vec2 w = S*(aO.xy + floor(uC/S - aO.xy + 0.5)); vec4 ld = landAt(w); int k = isle(w);
        float near = smoothstep(0.995,0.72,ld.a), on = step(aO.w,near*0.95+0.035)*step(0.02,ld.g+ld.b)*(1.0-smoothstep(S*0.36,S*0.5,distance(w,uC)))*alive(w), an = aO.z*60.0, tilt = (fract(aO.z*17.0)-0.5)*1.1;
        float hx = landAt(w+vec2(0.6,0.0)).r-landAt(w-vec2(0.6,0.0)).r, hz = landAt(w+vec2(0.0,0.6)).r-landAt(w-vec2(0.0,0.6)).r;
        vec2 q = mat2(cos(an),sin(an),-sin(an),cos(an))*position.xz*(k==1||k==7||k==0?0.050:0.082)*(0.7+aO.w*0.7)*on; vec3 transformed = vec3(w.x+q.x,ld.r+0.035+fract(aO.z*9.0)*ld.g*0.16+dot(q,vec2(hx,hz))/1.2+position.x*tilt*0.05*on,w.y+q.y);
        vQ2 = position.xz; vKind = k==1||k==7||k==0 ? 0.0 : k==2 ? 1.0 : k==6 ? 2.0 : 3.0; vC = mix(uLA[k],uLB[k],fract(aO.z*23.0))*mix(1.0,ld.a,0.6)*cloudShade(w)*(0.75+aO.w*0.4);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; varying vec2 vQ2; varying float vKind;').replace('#include <color_fragment>', `vec2 q = vQ2; float r = length(q), t = atan(q.x,q.y), m = vKind<0.5 ? length(q*vec2(1.7,1.0))-0.10*q.y : vKind<1.5 ? r/(0.38+0.60*pow(abs(cos(t*2.5)),0.8)) : vKind<2.5 ? (abs(t)<1.05 ? r : 9.0) : length(q*vec2(2.1,1.0)); if(m>0.95) discard; diffuseColor.rgb = vC*(0.82+0.25*r);`).replace('#include <normal_fragment_begin>', UPN);
    }), 'litter');
  }

  // ---------- 나무·덤불·바위·선인장·넝쿨 ----------
  const seats = []; // 땅이 넓어지면 다시 앉힐 것들
  const place = (geo, mat, list, colorOf, dep, sink = 0.15) => {
    if (!list?.length) return; const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((t, i) => { o.position.set(t.x, t.h - sink, t.z); o.rotation.y = t.a; o.scale.setScalar(t.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (colorOf) m.setColorAt(i, c.set(colorOf(t))); });
    m.castShadow = m.receiveShadow = true; if (dep) m.customDepthMaterial = dep; m.computeBoundingSphere(); add(m); list.forEach((t, i) => { if (t.k != null && t.h === H(t.x, t.z)) seats.push({m, i, t, sink}); }); return m;
  };
  const barks = Object.fromEntries(Object.entries(kinds).map(([k, v]) => [k, barkMat(v[1])])), texOf = {cherry: 'blossom', frost: 'blossom', lilac: 'blossom', maple: 'maple', ginkgo: 'ginkgo', palm: 'frond', banana: 'frond', fir: 'needle'};
  for (const [key, list] of Object.entries(trees)) { const kind = key.slice(1), q = kinds[kind]; place(q[0], barks[kind], list); place(q[2], q[3], list, () => pick(q[4]), leafDepth(texOf[kind] ?? 'broad')); }
  const leafy = leafMat('broad'), snowy = leafMat('broad', '#fff', {snow: 0.95}), fern = leafMat('frond'), BUSH = [['#5c7f76'], ['#7da24a', '#f2a3bd', '#8fae55'], ['#c9582a', '#d98a2c', '#8a7a32'], ['#a89a42', '#c0a24e'], [], ['#3d8a35', '#56a03c'], ['#d9a820', '#8f9a3a'], ['#8fae6a', '#c3a5e0', '#7f9f5a']];
  const bushGeo = crownGeo([[0, 0.9, 0, 1.5], [1.2, 0.6, 0.3, 1.1]], 20, 1.7), fernGeo = frondGeo(9, 2.6, 0.9, 0.9, 0.75, [0, 0.1, 0]);
  for (let k = 0; k < 8; k++) { const l = bush.filter(b => b.k === k); if (k === 5) { place(fernGeo, fern, l.filter((_, i) => i % 3), () => pick(['#4c9a3a', '#6fb045']), leafDepth('frond')); place(bushGeo, leafy, l.filter((_, i) => !(i % 3)), () => pick(BUSH[5]), leafDepth('broad')); } else place(bushGeo, k ? leafy : snowy, l, () => pick(BUSH[k]), leafDepth('broad')); }
  { // 바위: 윗면에 이끼나 눈
    const g = new THREE.IcosahedronGeometry(1, 5), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.72 + ridge(x * 1.3 + 9, y * 1.3 + z * 1.1 + 9) * 0.55; p.setXYZ(i, x * k * 1.2, y * k * 0.85, z * k); } g.computeVertexNormals();
    const mat = env(new THREE.MeshStandardMaterial({roughness: 1}), 'rock', s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ; varying float vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = (instanceMatrix*vec4(position,1.0)).xyz; vU = normalize(mat3(instanceMatrix)*normal).y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ; varying float vU;').replace('#include <color_fragment>', 'int k = isle(vQ.xz); float rn = texture2D(uN,vQ.xz/4.0+vQ.y*0.21).a; vec3 wn = inverseTransformDirection(normalize(vNormal),viewMatrix); diffuseColor.rgb = uGR[k]*rockSkin(vQ,k,3.2,wn)*(0.75+rn*0.5); diffuseColor.rgb = mix(diffuseColor.rgb,mix(uGA[k],uGB[k],rn),smoothstep(0.45,0.8,vU+(rn-0.5)*0.7)*0.85);').replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(wn,0.0)).xyz);');
    }, true);
    for (let k = 0; k < 8; k++) place(g, mat, rocks.filter(r => r.k === k));
  }
  { const cap = (r, h) => new THREE.CapsuleGeometry(r, h, 6, 12), g = mergeGeometries([cap(0.42, 2.6).translate(0, 1.5, 0), cap(0.24, 0.7).rotateZ(Math.PI / 2).translate(0.62, 1.5, 0), cap(0.25, 0.9).translate(1.02, 2.1, 0), cap(0.22, 0.6).rotateZ(Math.PI / 2).translate(-0.58, 2.0, 0), cap(0.23, 0.6).translate(-0.92, 2.45, 0)]);
    place(g, env(new THREE.MeshStandardMaterial({color: '#5f8f5a', roughness: 0.9}), 'cactus', s => { s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvL = normal;'); s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vL;').replace('#include <color_fragment>', 'diffuseColor.rgb *= 0.62+0.55*smoothstep(-0.5,0.9,sin(atan(vL.z,vL.x)*11.0));'); }, true), cactus); }
  { // 절벽 끝에서 늘어진 넝쿨
    const g = new THREE.PlaneGeometry(2.2, 5, 1, 4).translate(0, -2.3, 0); const n = g.attributes.normal, d = []; for (let i = 0; i < n.count; i++) { n.setXYZ(i, 0, 0.5, 0.86); d.push(0.95 - (0.5 - g.attributes.uv.getY(i)) * 0.5); } g.setAttribute('aD', new THREE.Float32BufferAttribute(d, 1));
    for (const k of [1, 2, 3, 5, 6, 7]) { const s = isles[k], list = []; for (let i = 0; i < 130; i++) { const a = rnd() * 6.283, c = coast(k, a), x = s.x + Math.cos(a) * (c + 0.25), z = s.z + Math.sin(a) * (c + 0.25); list.push({x, z, h: H(s.x + Math.cos(a) * c * 0.999, s.z + Math.sin(a) * c * 0.999) + 0.5, s: 0.5 + rnd() * 0.9, a: Math.PI / 2 - a + (rnd() - 0.5) * 0.7}); } place(g, leafMat('broad', '#fff', {sway: 0}), list, () => pick(BUSH[k])); }
  }
  // 나중에 심는 나무와 꽃덤불(둘째 날에 넓어진 땅). set(0→1): 자란 정도
  const sow = (list, set) => { const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), Y = V(0, 1, 0), c = new THREE.Color(), groups = {}; for (const t of list) { (groups[t.kind] ??= []).push(t); if (t.kind === 'shrub') bush.push(t); }
    const meshes = Object.entries(groups).flatMap(([kind, l]) => { const q = kind === 'shrub' ? [null, null, bushGeo, bloomy] : kinds[kind], make = (geo, mat, color, dep) => { const m = new THREE.InstancedMesh(geo, mat, l.length); l.forEach((t, i) => color && m.setColorAt(i, c.set(t.color ?? pick(q[4])))); m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (dep) m.customDepthMaterial = dep; set.add(m); return {m, l}; }; return [...(q[0] ? [make(q[0], barks[kind])] : []), make(q[2], q[3], true, leafDepth(kind === 'shrub' ? 'blossom' : texOf[kind] ?? 'broad'))]; });
    return t => { for (const {m, l} of meshes) { l.forEach((p, i) => { const e = clamp((t - (p.late ?? 0)) / 0.45, 0, 1), k = e >= 1 ? 1 : e <= 0 ? 0.001 : 1 + 2.4 * (e - 1) ** 3 + 1.4 * (e - 1) ** 2; m.setMatrixAt(i, M.compose(V(p.x, p.h - 0.15, p.z), Q.setFromAxisAngle(Y, p.a), V(1, 1, 1).multiplyScalar(Math.max(0.001, p.s * k)))); }); m.instanceMatrix.needsUpdate = true; } }; };
  const bloomy = leafMat('blossom'), reseat = k => { const M = new THREE.Matrix4(), hit = new Set(); for (const {m, i, t, sink} of seats) if (t.k === k) { const h = H(t.x, t.z); m.getMatrixAt(i, M); if (Math.abs(M.elements[13] - (h - sink)) < 0.02) continue; t.h = h; M.elements[13] = h - sink; m.setMatrixAt(i, M); hit.add(m); } for (const m of hit) m.instanceMatrix.needsUpdate = true; };
  return {meadow, water, trees: all, bushes: bush, under, top, sow, reseat, home: FOREST.map(([mix]) => mix[0][0])};
}

// ---------- 배달하면 자라는 큰 나무: 섬마다 그 섬의 나무 ----------
export const TREE_NAME = ['눈꽃 전나무', '벚나무', '단풍나무', '바오밥나무', '대추야자', '반얀나무', '은행나무'];
export const TINT = ['#a9c8ff', '#ff9dbd', '#ff7a45', '#d8b04a', '#ff9d6b', '#5fcf7a', '#ffcf33']; // 섬 색
export function sprout(tg, tc, cg, kind, cc, o, ready) { // u.value 0→1에 따라 자라는 나무: [줄기, 잎]. ready: 줄기의 aS가 이미 0~1로 맞춰져 있음
  const u = {value: 0}; if (!ready) sproutWood(tg); sproutLeaf(cg, kind === 'frond' ? 24 : 4, kind === 'frond', tg);
  const bark = env(new THREE.MeshStandardMaterial({color: tc, roughness: 1, map: BARK, bumpMap: BARK, bumpScale: 5}), 'stdgrow', q => { q.uniforms.uGrow = u; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\n' + growHead).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + growBody(true)); q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vNew;').replace('#include <map_fragment>', '#include <map_fragment>\ndiffuseColor.rgb = mix(diffuseColor.rgb,dot(diffuseColor.rgb,vec3(0.4,0.5,0.1))*vec3(1.55,1.75,0.62)+vec3(0.03,0.05,0.0),vNew*0.75);'); }, true);
  const t = new THREE.Mesh(tg, bark), c = new THREE.Mesh(cg, leafMat(kind, cc, {...o, grow: u})); t.customDepthMaterial = growDepth(u, true); c.customDepthMaterial = growDepth(u, false, leafTex[kind], kind === 'frond');
  for (const m of [t, c]) { m.castShadow = m.receiveShadow = true; m.frustumCulled = false; m.material.defines = {...m.material.defines, SOUL: ''}; } // SOUL: 자라는 동안에도 제 색
  return {u, meshes: [t, c]};
}
export const YOUNG = 0.3; // 첫째 날에 자라는 어린나무의 키(다 큰 나무는 1). 둘째 날 첫 장면에서 1까지 자람
export const CURB = [2.6, 2.6, 2.6, 4.2, 3.4, 2.6, 2.6]; // 큰 나무 둘레돌의 반지름
export const SEED = {value: new THREE.Vector4()}; // 흙 속에서 빛나는 씨앗: 자리와 밝기
export function buildGiants(scene) {
  const round = (y, w, h) => [[0, y, 0, w * 1.05, h], [w * 0.95, y - w * 0.42, w * 0.3, w * 0.76, h], [-w * 0.9, y - w * 0.40, w * 0.45, w * 0.78, h], [w * 0.1, y - w * 0.52, -w * 0.98, w * 0.78, h], [w * 0.45, y + w * 0.42, -w * 0.4, w * 0.66, h], [-w * 0.5, y + w * 0.46, w * 0.1, w * 0.66, h], [w * 0.3, y - w * 0.56, w * 0.98, w * 0.68, h]];
  const palmAt = [[0, 0, 13, 0.1], [1.7, 0.95, 10.5, 2.1], [-1.55, 1.15, 9.4, 4]];
  const MAKE = [
    () => [firTrunk(26, 1.3), '#5a4638', crownGeo(firBalls(24, 7.2, 15).map(b => [b[0], b[1] + 4.6, b[2], b[3], b[4]]), 30, 2.1), 'needle', '#4d8078', {snow: 0.9, glow: 0.10}],
    () => [bigTrunk(12, 1.05, 1.45), '#6a4a45', crownGeo([...round(16, 5.6, 0.72), [7.4, 12.4, 3.2, 3, 0.6], [-7, 12.8, -3, 3.1, 0.6]], 210, 2.0), 'blossom', '#ffa9c4', {glow: 0.26}],
    () => [bigTrunk(12.5, 1.05, 1.15), '#5e4335', crownGeo(round(16.4, 5.4, 0.9), 220, 2.0), 'maple', '#f0521f', {glow: 0.24}],
    () => [baobabTrunk(15, 3.0), '#b58a6e', baobabCrown(15, 150, 2.3), 'broad', '#a3a840', {glow: 0.16}],
    () => [mergeGeometries(palmAt.map(([x, z, h, a]) => palmWood(h, a, x, z))), '#a77f5b', mergeGeometries(palmAt.map(([x, z, h, a]) => frondGeo(17, 7.2, 2.3, 0.85, 0.85, [h * 0.05, h, h * 0.05], 0).rotateY(a).translate(x, 0, z)).map((g, i) => (g.setAttribute('aO', new THREE.Float32BufferAttribute(Array.from({length: g.attributes.position.count}, () => [palmAt[i][0], palmAt[i][1]]).flat(), 2)), g))), 'frond', '#83b04a', {glow: 0.14}],
    () => [mergeGeometries([bigTrunk(13, 1.35, 1.12, 0.9), hangRoots(13, 1.35)]), '#5a4a3a', crownGeo([...round(16.5, 6.2, 0.62), [8.6, 13.6, -2, 3.4, 0.6], [-8.4, 13.8, 2.4, 3.4, 0.6]], 220, 2.3), 'broad', '#3f9a3c', {glow: 0.18}],
    () => [bigTrunk(16, 1.1, 0.8, 1.15), '#75604c', crownGeo([[0, 11.5, 0, 5.6], [3, 14.8, 1, 4.4], [-2.8, 15.2, -1, 4.4], [0.4, 18.6, 0.6, 4.2], [-0.4, 14.5, -3.2, 4], [0, 22.4, 0, 2.9], [0.6, 13.2, 3.6, 3.8]], 220, 1.95), 'ginkgo', '#ffc91a', {glow: 0.26}],
  ];
  // 밑동에서 시작해 화단의 흙과 둘레돌을 넘어 땅 위로 기어가는 뿌리. 처음부터 끝까지 땅에 붙어 있음. 받는 분이 서 있는 우체국 쪽은 비워 둠. m: 나무의 크기, r: 밑동 굵기
  const LIFT = 0.28, bed = i => CURB[i], top = (i, x, z) => { const s = isles[i], y0 = H(s.x, s.z), d = Math.hypot(x, z), R = bed(i); return d < R - 0.2 ? 0.17 + 0.26 * (1 - (d / R) ** 2) : Math.max(d < 8.7 ? 0.13 : H(s.x + x, s.z + z) - y0, 0.54 * Math.exp(-(((d - R) / 0.55) ** 2))); };
  const roots = (i, m, r) => { const parts = [], far = i === 4 ? 0.5 : Math.min(1, 0.45 + m * 0.4); for (let n = 0; n < 11; n++) { const a = spots[i].home + 0.5 + n / 10 * (Math.PI * 2 - 1.0), L = (5.2 + (n * 7 % 5) * 0.75) * far, w = 0.5 + (n % 3) * 0.3, thick = (0.30 + w * 0.12) * (0.55 + m * 0.3), pts = [], rise = [];
    for (let j = 0; j < 34; j++) { const t = j / 33, d = 0.05 + (L - 0.05) * t, b = a + Math.sin(t * 5 + n) * 0.13 * w, x = Math.cos(b) * d, z = Math.sin(b) * d; pts.push(V(x / m, (top(i, x, z) - LIFT + 0.03 + 0.10 * Math.sin(t * 9 + n * 2) * (1 - t) * t - 0.45 * t ** 5) / m, z / m)); }
    const g = tube(pts, thick / m, 0.06 / m, 56, 0, 8, 'ground'), A = g.attributes.aS, O = []; for (let q = 0; q < A.count; q++) O.push(r * 0.62 * Math.exp(-((Math.hypot(A.getX(q), A.getZ(q)) * m / (r * 0.85)) ** 2)) / m, 0); g.setAttribute('aO', new THREE.Float32BufferAttribute(O, 2)); // 다 자라면 밑동을 타고 오름
    parts.push(g); } return mergeGeometries(parts); };
  const beds = MAKE.map((_, i) => { const s = isles[i], R = bed(i) - 0.12, P = [], I = [], n = 40, rings = 8; for (let q = 0; q <= rings; q++) for (let j = 0; j < n; j++) { const a = j / n * Math.PI * 2, d = R * q / rings, x = Math.cos(a) * d, z = Math.sin(a) * d; P.push(s.x + x, H(s.x, s.z) + top(i, x * 0.92, z * 0.92) + Math.sin(x * 5.1 + i) * Math.sin(z * 4.3) * 0.03, s.z + z); if (q < rings) { const k = q * n + j, l = q * n + (j + 1) % n; I.push(k, l, k + n, l, l + n, k + n); } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); g.computeVertexNormals(); return g; });
  { const m = new THREE.Mesh(mergeGeometries(beds), env(new THREE.MeshLambertMaterial({color: '#4d3527'}), 'bed', q => { q.uniforms.uSeed = SEED; q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec4 uSeed;').replace('#include <color_fragment>', 'vec2 wb = cameraPosition.xz+vRay.xz; diffuseColor.rgb *= clamp(shot(0.0,wb/1.7),0.35,1.6)*(0.75+0.5*texture2D(uN,wb/2.3).b);').replace('float fd = length(vRay);', 'float fd = length(vRay); gl_FragColor.rgb += vec3(1.0,0.58,0.22)*(0.25+gl_FragColor.rgb*2.6)*uSeed.w*exp(-pow(distance(cameraPosition+vRay,uSeed.xyz)/0.62,2.0));'); })); m.receiveShadow = true; m.frustumCulled = false; scene.add(m); }
  const list = MAKE.map((f, i) => {
    const s = isles[i], [tg, tc, cg, kind, cc, o] = f(), k = [1.55, 1.72, 1.72, 1.36, 1.5, 1.66, 1.5][i], g = new THREE.Group(), {u, meshes} = sprout(tg, tc, cg, kind, cc, o, i === 4); g.position.set(s.x, H(s.x, s.z) + LIFT, s.z); g.scale.setScalar(k); g.visible = false;
    const foot = [YOUNG, 1].map(v => { const m = new THREE.Mesh(roots(i, k * v, [2.0, 2.3, 2.3, 4.4, 0.9, 2.9, 2.2][i] * v), meshes[0].material); m.castShadow = m.receiveShadow = true; m.customDepthMaterial = meshes[0].customDepthMaterial; m.frustumCulled = false; return m; }); g.add(...meshes, ...foot); scene.add(g);
    // 가지에 걸린 작은 등불. 꽃이 핀 뒤에 하나씩 부풀어 켜짐
    const P = [], C = [], n = i === 4 ? 26 : 46; for (let k = 0; k < n; k++) { const q = Math.floor(rnd() * cg.attributes.position.count), c = cg.attributes.aC, x = c.getX(q), y = c.getY(q) - 0.25, z = c.getZ(q), b = new THREE.SphereGeometry(0.17, 8, 6).translate(x, y, z); P.push(b); for (let j = 0; j < b.attributes.position.count; j++) C.push(x, y + 0.17, z); }
    const bulbGeo = mergeGeometries(P); bulbGeo.setAttribute('aC', new THREE.Float32BufferAttribute(C, 3)); const glowMat = new THREE.MeshBasicMaterial({color: '#ffd9a0'}); glowMat.onBeforeCompile = q => { q.uniforms.uGrow = u; q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aC; uniform float uGrow;').replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = aC+(transformed-aC)*smoothstep(0.0,0.05,uGrow-0.90-0.05*fract(aC.x*7.3));'); }; glowMat.customProgramCacheKey = () => 'bulb'; const bulbs = new THREE.Mesh(bulbGeo, glowMat); g.add(bulbs);
    cg.computeBoundingBox(); const high = cg.boundingBox.max.y * k; return {g, bulbs, u, top: high, size: 0, tall(v) { this.v = v; this.top = high * v; g.scale.setScalar(k * v); foot[0].visible = v < 0.65; foot[0].scale.setScalar(YOUNG / v); foot[1].visible = v > YOUNG; }}; // size 0→1: 자란 정도. tall(v): 나무의 키. 첫째 날에는 어린나무(YOUNG)이고 둘째 날 첫 장면에서 다 큰 나무(1)가 됨. 그 사이에는 어린 뿌리가 제 크기로 남아 있다가 굵어진 뿌리에 묻힘
  });
  // 큰 나무 아래의 빛은 하나만 두고 가까운 나무로 옮겨 다님. 빛의 개수가 바뀌면 모든 재질을 다시 컴파일하느라 화면이 멈추므로, 숨긴 그룹 안에 두지 않음
  list.light = new THREE.PointLight('#ffffff', 0, 52, 1.4); scene.add(list.light); return list;
}
