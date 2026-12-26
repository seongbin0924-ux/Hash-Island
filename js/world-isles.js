// 우체국 위 하늘에 뜬 섬들(셋째 날 별섬, 넷째 날 꿈의 정원): 정해진 금을 따라 둘로 갈라져 양쪽으로 미끄러진다.
// 섬 하나를 처음부터 조각(piece)으로 나눠 만들어 두고 붙여 놓는다. 갈라질 때는 조각을 하늘 가운데 둘레로 돌려 벌리기만 한다.
// 조각 안의 좌표: t(-1~1)는 둘레 방향, s(-1~1)는 바깥 방향. 재질은 조각 안의 좌표로 색을 정하므로 움직여도 무늬가 흐르지 않는다
import * as THREE from 'three';
import {U, env, fbm, ridge, noise, rnd, canvasTex} from './world-map.js';

const {smoothstep, clamp, lerp} = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), F = (g, n, a, k = 3) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k)), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));
export const SKY = 126, C3 = (r, g, b) => new THREE.Color(r, g, b);

const blades = (() => { const P = [], C = [], n = 8; for (let k = 0; k < n; k++) { const b = k * 2.4, o = 0.30 * Math.sqrt(k / n), x = Math.cos(b) * o, z = Math.sin(b) * o, w = 0.026, h = 0.26 + (k % 3) * 0.12, lx = Math.cos(b) * 0.15, lz = Math.sin(b) * 0.15; P.push(x - Math.sin(b) * w, 0, z + Math.cos(b) * w, x + Math.sin(b) * w, 0, z - Math.cos(b) * w, x + lx, h, z + lz); for (const s of [0.62, 0.62, 1.7]) C.push(s, s, s); } const g = new THREE.BufferGeometry(); F(g, 'position', P); F(g, 'normal', P.map((_, i) => i % 3 === 1 ? 1 : 0)); F(g, 'color', C); return g; })();
const bud = (() => { const P = [], C = []; const petal = (a, r, y, up) => { const c = Math.cos(a), s = Math.sin(a), q = 0.42; P.push(0, y, 0, Math.cos(a - q) * r * 0.62, y + up * 0.6, Math.sin(a - q) * r * 0.62, c * r, y + up, s * r, 0, y, 0, c * r, y + up, s * r, Math.cos(a + q) * r * 0.62, y + up * 0.6, Math.sin(a + q) * r * 0.62); for (const l of [0.75, 1, 1.25, 0.75, 1.25, 1]) C.push(l, l, l); }; for (let k = 0; k < 5; k++) petal(k * 1.2566, 0.17, 0.42, 0.06); const w = 0.012; P.push(-w, 0, 0, w, 0, 0, 0, 0.42, 0); C.push(0.2, 0.3, 0.2, 0.2, 0.3, 0.2, 0.4, 0.5, 0.4); const g = new THREE.BufferGeometry(); F(g, 'position', P); F(g, 'normal', P.map((_, i) => i % 3 === 1 ? 1 : 0)); F(g, 'color', C); return g; })();
const windy = (key, o, amp) => env(new THREE.MeshLambertMaterial({side: THREE.DoubleSide, vertexColors: true, ...o}), key, s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', `#include <begin_vertex>\ntransformed.x += sin(uT*1.9+instanceMatrix[3].x*0.5+instanceMatrix[3].z*0.3)*${amp}*position.y;`); s.fragmentShader = s.fragmentShader.replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal), nonPerturbedNormal = normal;'); }); // 뒷면도 위를 보는 법선을 써야 검게 뜨지 않음
const soul = m => { m.defines = {...m.defines, SOUL: ''}; return m; };

// 땅과 바위. uCrack: 금(최대 두 개)마다 새어 나오는 빛의 세기
function soil(lo, hi, rock, glow, crack) {
  return soul(env(new THREE.MeshStandardMaterial({roughness: 1, side: THREE.DoubleSide}), 'skyisle', s => {
    Object.assign(s.uniforms, {uLo: {value: lo}, uHi: {value: hi}, uRk: {value: rock}, uGl: {value: glow}, uCrack: crack});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aT; attribute vec2 aC; varying vec3 vP; varying float vT; varying vec2 vC;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vT = aT; vC = aC;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uLo,uHi,uRk,uGl; uniform vec2 uCrack; varying vec3 vP; varying float vT; varying vec2 vC;').replace('#include <color_fragment>', `
      float an = (vP.x-vP.z)*0.7; vec2 q = vec2(an,vP.y); float n = texture2D(uN,q/vec2(48.0,90.0)).r, m = texture2D(uN,vP.xz/23.0).g, f = texture2D(uN,q/9.0).a, cr = 1.0-abs(texture2D(uN,q/vec2(34.0,70.0)+0.5).g*2.0-1.0);
      vec3 wn = inverseTransformDirection(normalize(vNormal),viewMatrix), nn = wn, rock = uRk*rockSkin(vP,7,8.0,nn)*mix(0.62,1.30,smoothstep(0.25,0.75,n*0.55+f*0.45)); rock *= mix(1.0,0.55,smoothstep(0.72,1.0,cr)); rock *= mix(vec3(1.04,1.0,0.97),vec3(0.74,0.72,0.98),smoothstep(0.05,0.75,vT));
      float moss = smoothstep(0.075,0.0,vT+(m-0.5)*0.10+(f-0.5)*0.05); vec2 e = dent(0.0,vP.xz,2.4); wn = normalize(mix(nn,normalize(wn+vec3(e.x,0.0,e.y)*0.5),moss));
      diffuseColor.rgb = mix(rock,mix(uLo,uHi,smoothstep(0.3,0.7,m*0.7+texture2D(uN,vP.xz/5.0).a*0.3))*photo(0.0,vP.xz,2.4)*0.62,moss);`)
      .replace('#include <normal_fragment_maps>', 'normal = normalize((viewMatrix*vec4(wn,0.0)).xyz);')
      .replace('#include <emissivemap_fragment>', `vec2 cg = exp(-vC*vC/vec2(0.10))*1.1+exp(-vC*vC/vec2(6.0))*0.16; totalEmissiveRadiance = diffuseColor.rgb*uHor*0.30*smoothstep(0.1,0.9,vT)+uGl*dot(cg,uCrack)*(0.7+0.3*sin(uT*5.0+vP.z*0.8))*(1.0-vT*0.6);`);
  }));
}

// def: {R 가운데에서 거리, L 둘레 방향 반길이, W 바깥 방향 반너비, D 두께, isles: [{a 각도, lo, hi, rock, glow, grass?, bloom: [꽃색], cuts: [금의 t 자리], pieces: [{t: [시작, 끝], id}]}]}
export function buildIsles(scene, def) {
  const root = new THREE.Group(); root.position.y = SKY; scene.add(root); const {R, L, W, D} = def, pieces = [];
  def.isles.forEach((o, n) => {
    const sd = n * 17.3 + (def.seed ?? 3), cuts = o.cuts ?? [], wide = t => W * Math.sqrt(Math.max(0, 1 - t * t)) * (1 + 0.10 * Math.sin(5 * t + n * 2) + 0.05 * Math.sin(11 * t + n)), stretch = t => L * (1 + 0.04 * Math.sin(n * 3 + 7 * t)), rx = t => -t * stretch(t), tOf = x => { let t = -x / L; for (let i = 0; i < 3; i++) t = -x / stretch(t); return t; };
    const jag = (c, s, v) => (noise(s * 5 + 40 + sd, v * 2.6 + c * 9 + 20) - 0.5) * 7 + (noise(s * 17 + 9 + sd, v * 8 + 3) - 0.5) * 1.8; // 금의 들쭉날쭉함(m). v: 윗면 0 → 바닥 1
    const bump = (x, z, r) => ((fbm(x / 21 + sd, z / 21 + 4, 3) - 0.5) * 5 + 1.7 * (1 - r * r)) * (1 - smoothstep(r, 0.7, 1)) * (def.flat ? smoothstep(Math.hypot(x, z), def.flat, def.flat + 12) : 1) - smoothstep(r, 0.86, 1) ** 2 * 1.5, top = (t, s) => bump(rx(t), s * wide(t), Math.min(1, Math.hypot(t, s * Math.sqrt(Math.max(0, 1 - t * t)))));
    const deep = (t, s) => { const r = Math.min(1, Math.hypot(t, s * Math.sqrt(Math.max(0, 1 - t * t)))), k = ridge(rx(t) / 17 + sd, s * wide(t) / 17 + 9, 4); return D * (1 - r ** 2.6) ** 0.55 * (0.42 + 0.85 * k) + 1.2 * (1 - r); };
    for (const pc of o.pieces) {
      const [t0, t1] = pc.t, crack = {value: new THREE.Vector2()}, mat = soil(o.lo, o.hi, o.rock, o.glow, crack), pivot = new THREE.Group(), g = new THREE.Group(); root.add(pivot); pivot.add(g); g.position.set(Math.cos(o.a) * R, 0, Math.sin(o.a) * R); g.rotation.y = Math.PI / 2 - o.a;
      const xAt = (t, s, v) => { let x = rx(t); for (const c of cuts) x += jag(c, s, v) * Math.exp(-(((t - c) * L / 7) ** 2)); return x; }, near = (t, s, v) => [0, 1].map(k => cuts[k] == null ? 99 : Math.abs(xAt(t, s, v) - xAt(cuts[k], s, v)));
      const P = [], T = [], C = [], I = [], NT = Math.max(16, Math.round((t1 - t0) * 34)), NS = 34, th = k => { const a = Math.asin(clamp(t0, -0.998, 1)), b = Math.asin(clamp(t1, -1, 0.998)); return Math.sin(lerp(a, b, k / NT)); }, sn = j => Math.sin((j / NS - 0.5) * Math.PI);
      for (const v of [0, 1]) { const at = P.length / 3; for (let k = 0; k <= NT; k++) for (let j = 0; j <= NS; j++) { const t = th(k), s = sn(j), r = Math.min(1, Math.hypot(t, s * Math.sqrt(Math.max(0, 1 - t * t)))); P.push(xAt(t, s, v), top(t, s) - (v ? deep(t, s) : 0), s * wide(t)); T.push(v ? 0.16 + 0.8 * clamp(deep(t, s) / D, 0, 1) : smoothstep(r, 0.93, 1) * 0.07); C.push(...near(t, s, v)); if (k < NT && j < NS) { const q = at + k * (NS + 1) + j, w = NS + 1; v ? I.push(q, q + 1, q + w, q + 1, q + w + 1, q + w) : I.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); } } }
      for (const c of [t0, t1]) if (Math.abs(c) < 0.99) { const at = P.length / 3, NV = 12, w = NS + 1, flip = c === t0, k = cuts.indexOf(c); for (let i = 0; i <= NV; i++) for (let j = 0; j <= NS; j++) { const s = sn(j), v = i / NV; P.push(xAt(c, s, v), top(c, s) - deep(c, s) * v, s * wide(c)); T.push(0.02 + v * 0.7); C.push(k ? 99 : v * 9, k ? v * 9 : 99); if (i < NV && j < NS) { const q = at + i * w + j; flip ? I.push(q, q + 1, q + w, q + 1, q + w + 1, q + w) : I.push(q, q + w, q + 1, q + 1, q + w, q + w + 1); } } }
      const geo = new THREE.BufferGeometry(); F(geo, 'position', P); F(geo, 'aT', T, 1); F(geo, 'aC', C, 2); geo.setIndex(I); geo.computeVertexNormals();
      { const N = geo.attributes.normal, w = NS + 1, e = 0.012; for (let k = 0; k <= NT; k++) for (let j = 0; j <= NS; j++) { const t = clamp(th(k), -0.97, 0.97), s = clamp(sn(j), -0.97, 0.97), a = V(rx(t + e) - rx(t - e), top(t + e, s) - top(t - e, s), 0), b = V(0, top(t, s + e) - top(t, s - e), wide(t) * 2 * e), m = b.cross(a).normalize(); if (m.y < 0) m.negate(); N.setXYZ(k * w + j, m.x, m.y, m.z); } } // 윗면 법선은 식으로 구해서 붙어 있을 때 이음매가 보이지 않음
      const body = new THREE.Mesh(geo, mat); body.castShadow = body.receiveShadow = true; g.add(body);
      // 풀과 꽃: 길과 물건 자리는 비워 둠
      const area = (t1 - t0) * L * W, keep = o.keep ?? [], spot = () => { for (let i = 0; i < 60; i++) { const t = lerp(t0, t1, rnd()), s = (rnd() * 2 - 1) * 0.93; if (Math.hypot(t, s * Math.sqrt(1 - t * t)) > 0.93 || cuts.some(c => Math.abs(t - c) * L < 2.2)) continue; if (rnd() > Math.sqrt(1 - t * t)) continue; const x = xAt(t, s, 0), z = s * wide(t); if (keep.some(k => Math.hypot(x - k[0], z - k[1]) < k[2]) || o.clear?.(x, z)) continue; return [x, top(t, s) - 0.03, z, t, s]; } return [0, -4, 0, 0, 0]; };
      const M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), col = new THREE.Color(), sow = (geo, m, cnt, size, paint) => { const q = new THREE.InstancedMesh(geo, m, cnt); q.receiveShadow = true; for (let i = 0; i < cnt; i++) { const p = spot(), k = size * (0.7 + rnd() * 0.75); q.setMatrixAt(i, M.compose(V(p[0], p[1], p[2]), Q.setFromEuler(E.set(0, rnd() * 6.3, 0)), V(k, k, k))); q.setColorAt(i, paint(i)); } q.frustumCulled = false; g.add(q); return q; };
      const grass = sow(blades, GRASS, Math.round(area * (o.grass ?? 5)), 1.15, () => col.copy(o.lo).lerp(o.hi, 0.35 + rnd() * 0.75).multiplyScalar(0.72)), flowers = sow(bud, BUD, Math.round(area * (o.flowers ?? 0.42)), 0.8, i => col.set(o.bloom[i % o.bloom.length]));
      const piece = {id: pc.id, n, a: o.a, g, pivot, t0, t1, turn: 0, crack: crack.value, grass, flowers, solid: true,
        spin(d) { piece.turn = d; pivot.rotation.y = -d; }, // d: 하늘 가운데를 축으로 벌어진 각도
        top: (x, z) => { const t = clamp(tOf(x), -0.99, 0.99); return top(t, clamp(z / (wide(t) || 1), -1, 1)); },
        local(x, z) { const a = Math.atan2(z, x) - piece.turn, r = Math.hypot(x, z), X = Math.cos(a) * r - Math.cos(o.a) * R, Z = Math.sin(a) * r - Math.sin(o.a) * R; return [X * Math.sin(o.a) - Z * Math.cos(o.a), X * Math.cos(o.a) + Z * Math.sin(o.a)]; }, // 세상 → 조각
        world(x, y, z, out = V(0, 0, 0)) { const X = Math.cos(o.a) * R + x * Math.sin(o.a) + z * Math.cos(o.a), Z = Math.sin(o.a) * R - x * Math.cos(o.a) + z * Math.sin(o.a), c = Math.cos(piece.turn), s = Math.sin(piece.turn); return out.set(X * c - Z * s, SKY + y, X * s + Z * c); }, // 조각 → 세상
        floor(x, z, y) { // 발 디딜 높이. 바위 속이면 윗면을 돌려줘서 뚫고 들어가지 못하게 함
          const [X, Z] = piece.local(x, z); if (Math.abs(X) > L * 1.08 || Math.abs(Z) > W * 1.2) return -Infinity; const t = tOf(X); if (Math.abs(t) >= 0.99) return -Infinity; const w = wide(t), s = Z / w; if (Math.abs(s) > 1) return -Infinity;
          for (const [c, d] of [[t0, 1], [t1, -1]]) if (Math.abs(c) < 0.99 && (X - xAt(c, s, 0)) * d > 0) return -Infinity; const f = SKY + top(t, s); return y > f - Math.max(2.2, deep(t, s)) ? f : -Infinity; }};
      pieces.push(piece);
    }
  });
  const by = Object.fromEntries(pieces.map(p => [p.id, p]));
  return {root, pieces, by, floor(x, z, y) { let f = -Infinity; if (y < SKY - 60) return f; for (const p of pieces) f = Math.max(f, p.floor(x, z, y)); return f; }, wrap};
}
const GRASS = soul(windy('skygrass', {}, '0.16')), BUD = soul(windy('skybud', {emissive: '#ffffff', emissiveIntensity: 0}, '0.12'));

// ---------- 글씨 이름표: 늘 카메라를 보는 판 ----------
export function label(scale = 1, w = 512, h = 160) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const m = new THREE.Sprite(new THREE.SpriteMaterial({map: t, transparent: true, depthWrite: false, fog: false, toneMapped: false})); m.scale.set(w / 100 * scale, h / 100 * scale, 1); m.renderOrder = 6; let was = '';
  return {m, set(text, {bg = 'rgba(48,34,62,.72)', ink = '#fff4e6', hot = 0, size = 92, tint = '#ffd98e'} = {}) { // hot: 끝에서 몇 글자를 밝게
    const key = [text, bg, ink, hot, size].join(); if (key === was) return; was = key; const draw = () => { const q = c.getContext('2d'); q.clearRect(0, 0, w, h); q.font = `700 ${size}px "Gowun Batang", serif`; const tw = q.measureText(text).width, bw = Math.min(w - 4, tw + 64); q.fillStyle = bg; q.beginPath(); q.roundRect((w - bw) / 2, 6, bw, h - 12, 44); q.fill(); q.textBaseline = 'middle'; q.textAlign = 'left'; const a = hot ? text.slice(0, -hot) : text, x = (w - tw) / 2; q.fillStyle = ink; q.fillText(a, x, h / 2 + 5); if (hot) { q.fillStyle = tint; q.fillText(text.slice(-hot), x + q.measureText(a).width, h / 2 + 5); } t.needsUpdate = true; }; draw(); document.fonts?.ready.then(draw); }};
}
export const glowTex = canvasTex(64, (g, n) => { const q = g.createRadialGradient(n / 2, n / 2, 0, n / 2, n / 2, n / 2); q.addColorStop(0, '#fff'); q.addColorStop(0.22, 'rgba(255,255,255,.62)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.clearRect(0, 0, n, n); g.fillStyle = q; g.fillRect(0, 0, n, n); });
export const halo = (color, size) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({map: glowTex, color, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true})); s.scale.setScalar(size); return s; };
