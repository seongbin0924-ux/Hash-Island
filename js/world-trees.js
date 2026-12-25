// 마을마다 다른 큰 나무 일곱 그루와, 씨앗에서 솟아오르는 연출.
// 0 등대: 하늘을 찌르는 침엽수 / 1 풍차: 둥근 황금 나무 / 2 온실: 늘어진 버드나무 / 3 시계탑: 구름처럼 층진 나무
// 4 시장: 꼬인 두 줄기의 열매나무 / 5 천문대: 넓게 퍼진 꽃나무 / 6 정자: 납작한 우산 나무
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {env, rnd, crownGeo, leafMat, leafDepth, BARK} from './world-land.js';

const {lerp, smoothstep, clamp} = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), TAU = Math.PI * 2;
const BARKS = ['#6b4a36', '#7a5a42', '#75694a', '#54443c', '#7d523c', '#573f3b', '#9a7b5a'];

// 가지: aC = 가지 한가운데 점, aG = 태어나는 때(0~1). 자라는 동안 아직 안 태어난 부분은 가운데로 접혀 안 보임
function limb(out, pts, r0, r1, g0, g1, seg = 12) {
  const c = new THREE.CatmullRomCurve3(pts.map(p => V(...p))), g = new THREE.TubeGeometry(c, seg, 1, 9), p = g.attributes.position, C = new Float32Array(p.count * 3), G = new Float32Array(p.count);
  for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), k = lerp(r0, r1, (i / seg) ** 0.7); for (let j = 0; j <= 9; j++) { const q = i * 10 + j, w = k * (1 + 0.1 * Math.sin(j * 2.8 + i * 0.5)); p.setXYZ(q, o.x + (p.getX(q) - o.x) * w, o.y + (p.getY(q) - o.y) * w, o.z + (p.getZ(q) - o.z) * w); o.toArray(C, q * 3); G[q] = lerp(g0, g1, i / seg); } }
  g.computeVertexNormals(); g.setAttribute('aC', new THREE.BufferAttribute(C, 3)); g.setAttribute('aG', new THREE.BufferAttribute(G, 1)); out.push(g);
}
function roots(out, r, n = 7) { for (let i = 0; i < n; i++) { const a = i * TAU / n + 0.3, k = 2.2 + rnd() * 0.9; limb(out, [[0, r * 1.7, 0], [Math.cos(a) * r * 1.15, r * 0.7, Math.sin(a) * r * 1.15], [Math.cos(a) * r * k, -0.35, Math.sin(a) * r * k]], r * 0.6, r * 0.14, 0, 0.16, 5); } }
const disc = (x, y, z, R, n, r, flat = 0.25) => Array.from({length: n}, (_, i) => { const a = i * 2.39996, d = Math.sqrt((i + 0.4) / n) * R; return [x + Math.cos(a) * d, y + (rnd() - 0.5) * r * flat, z + Math.sin(a) * d, r * (0.85 + rnd() * 0.3)]; });

// 각 나무: 줄기·가지를 w에 담고, 잎 뭉치 [x, y, z, 반지름] 목록과 잎 수·크기를 돌려줌
const KIND = [
  w => { // 침엽수
    roots(w, 1.25); limb(w, [[0, -0.3, 0], [0.2, 10, 0], [-0.1, 21, 0.1], [0, 32, 0]], 1.35, 0.12, 0, 0.6, 18); const b = [];
    for (let i = 0; i < 9; i++) { const y = 8 + i * 2.75, R = 6.8 * (1 - i / 9.6), n = Math.max(1, Math.round(R * 1.25)); for (let k = 0; k < n; k++) { const a = k / n * TAU + i * 0.7; b.push([Math.cos(a) * R * 0.66, y - R * 0.16, Math.sin(a) * R * 0.66, 0.75 + R * 0.2]); if (k % 2 === 0) limb(w, [[0, y + 0.5, 0], [Math.cos(a) * R * 0.4, y + 0.2, Math.sin(a) * R * 0.4], [Math.cos(a) * R * 0.8, y - R * 0.16, Math.sin(a) * R * 0.8]], 0.2, 0.05, 0.3 + i * 0.03, 0.55 + i * 0.03, 4); } } b.push([0, 32.6, 0, 0.7]);
    return {h: 33, b, per: 24, s: 2.3};
  },
  w => { // 둥근 황금 나무
    roots(w, 1.45); limb(w, [[0, -0.3, 0], [0.5, 5, 0.2], [-0.3, 11, 0], [0.2, 18, 0.2]], 1.6, 0.5, 0, 0.42);
    const b = [[0, 23, 0, 5.2], [0, 17, 0, 5]]; for (let i = 0; i < 7; i++) { const a = i * TAU / 7, R = 6.2 + (i % 2), y = 15.4 + (i % 3) * 1.6; b.push([Math.cos(a) * R, y, Math.sin(a) * R, 4]); limb(w, [[0, 7 + (i % 3) * 1.4, 0], [Math.cos(a) * 2.6, 11.4, Math.sin(a) * 2.6], [Math.cos(a) * R, y, Math.sin(a) * R]], 0.6, 0.12, 0.25, 0.6, 8); }
    for (let i = 0; i < 5; i++) { const a = i * TAU / 5 + 0.5; b.push([Math.cos(a) * 3.9, 21, Math.sin(a) * 3.9, 3.8]); } return {h: 28, b, per: 62, s: 3.1};
  },
  w => { // 버드나무
    roots(w, 1.4); limb(w, [[0, -0.3, 0], [0.9, 4, 0.3], [-0.3, 8.5, 0], [0.1, 14, 0]], 1.55, 0.6, 0, 0.4); const b = [[0, 18.6, 0, 3.6], ...disc(0, 17.3, 0, 6, 9, 2.7)];
    for (let i = 0; i < 26; i++) { const a = i * TAU / 26 + rnd() * 0.12, R = 6.4 + (i % 3) * 1.5, low = 5 + rnd() * 3; if (i % 3 === 0) limb(w, [[0, 10, 0], [Math.cos(a) * 3, 15.5, Math.sin(a) * 3], [Math.cos(a) * R * 0.85, 16.8, Math.sin(a) * R * 0.85], [Math.cos(a) * R, 13, Math.sin(a) * R]], 0.5, 0.07, 0.28, 0.6, 9); for (let y = 16.6, k = 0; y > low; y -= 1.15, k++) b.push([Math.cos(a) * (R + 0.5 * Math.sin(k * 0.7)), y, Math.sin(a) * (R + 0.5 * Math.sin(k * 0.7)), 0.62 - k * 0.025]); }
    return {h: 22, b, per: 0, s: 1.75, count: r => r > 2 ? 60 : 6, hang: true};
  },
  w => { // 구름처럼 층진 나무
    roots(w, 1.3); const line = [[0, -0.3, 0], [2.4, 5, 0.6], [-1.8, 11, -0.6], [1.7, 17, 0.8], [-0.4, 23, 0], [0.2, 27, 0]]; limb(w, line, 1.45, 0.2, 0, 0.58, 22); const b = [];
    [[-5.2, 9.4, 1.6, 3.6], [5.4, 12.4, -1.8, 3.7], [-5.4, 16.2, -2.2, 3.3], [4.9, 19.6, 1.8, 3], [-3.6, 22.8, 1.2, 2.5], [0.2, 27.4, 0, 2.9]].forEach(([x, y, z, R], i) => { b.push(...disc(x, y, z, R, 8, 1.45, 0.2), [x, y + 0.9, z, 1.7]); if (i < 5) limb(w, [[(i % 2 ? 1 : -1) * 0.9, y - 2.6, 0], [x * 0.55, y - 1.7, z * 0.5], [x, y - 0.5, z]], 0.5, 0.12, 0.2 + i * 0.07, 0.42 + i * 0.07, 7); });
    return {h: 30, b, per: 26, s: 1.9};
  },
  w => { // 꼬인 두 줄기 열매나무
    roots(w, 1.35, 8); for (const s of [0, Math.PI]) limb(w, Array.from({length: 9}, (_, i) => { const a = s + i * 0.75, r = i < 7 ? 1.05 : 1.05 + (i - 6) * 1.2; return [Math.cos(a) * r, -0.3 + i * 1.7, Math.sin(a) * r]; }), 0.95, 0.42, 0, 0.45, 26);
    const b = disc(0, 15.6, 0, 8.6, 15, 3.1, 0.7); b.push([0, 19, 0, 4.2], [2.8, 18, 2, 3.2], [-3, 18.2, -1.4, 3.2]); for (let i = 0; i < 8; i++) { const a = i * TAU / 8; limb(w, [[Math.cos(a) * 0.8, 9.5, Math.sin(a) * 0.8], [Math.cos(a) * 4, 12.6, Math.sin(a) * 4], [Math.cos(a) * 7.8, 15, Math.sin(a) * 7.8]], 0.48, 0.1, 0.32, 0.6, 7); }
    return {h: 23, b, per: 44, s: 2.8, fruit: Array.from({length: 34}, (_, i) => { const a = i * 2.4, r = 3 + Math.sqrt(i / 34) * 8; return [Math.cos(a) * r, 12.2 + rnd() * 1.6 + (r > 9 ? 1 : 0), Math.sin(a) * r]; })};
  },
  w => { // 넓게 퍼진 꽃나무
    roots(w, 1.4); limb(w, [[0, -0.3, 0], [-0.7, 3, 0.4], [0.5, 6.5, -0.2], [0, 9, 0]], 1.65, 0.95, 0, 0.32); const b = [];
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9 + (i % 2) * 0.2, up = i % 3, R = [11, 8.6, 5][up], y = [13.6, 17.4, 21][up], x = Math.cos(a), z = Math.sin(a); limb(w, [[0, 6.6 + up * 0.6, 0], [x * R * 0.35 - z, 9.6 + up * 1.5, z * R * 0.35 + x], [x * R * 0.7 + z * 0.7, y - 1.6, z * R * 0.7 - x * 0.7], [x * R, y, z * R]], 0.75, 0.09, 0.24, 0.62, 11);
      for (const k of [0.6, 0.82, 1.02]) for (const s of [-1, 1]) b.push([x * R * k + z * s * 1.7, y - (1 - k) * 4 + rnd() * 1.4, z * R * k - x * s * 1.7, 1.75 + rnd() * 0.6]); }
    b.push([0, 20, 0, 2.6], [1.4, 18, -1, 2.3]); return {h: 25, b, per: 26, s: 1.9};
  },
  w => { // 납작한 우산 나무
    roots(w, 1.3, 6); limb(w, [[0, -0.3, 0], [0.8, 4.5, 0], [0.2, 9.5, 0.3]], 1.45, 0.85, 0, 0.32); const b = [...disc(0, 20.4, 0, 11.2, 26, 2.1, 0.35), ...disc(0.5, 22.4, 0, 5.4, 8, 1.9, 0.3)];
    for (let i = 0; i < 9; i++) { const a = i * TAU / 9, R = 5 + (i % 3) * 2.4; limb(w, [[0.2, 8.6, 0.2], [Math.cos(a) * R * 0.3, 12.4, Math.sin(a) * R * 0.3], [Math.cos(a) * R * 0.72, 17, Math.sin(a) * R * 0.72], [Math.cos(a) * R, 20.2, Math.sin(a) * R]], 0.62, 0.1, 0.25, 0.62, 10); }
    return {h: 25, b, per: 30, s: 2.3};
  },
];

const GROW = 'float gk = smoothstep(0.0,uLeaf>0.5?0.2:0.085,uGrow*1.2-aG); transformed = aC + (transformed-aC)*gk*(1.0+0.35*sin(gk*3.1416)*uLeaf);\n';
function growing(m, u, tint, leaf) { // 재질에 "솟아오르는" 움직임과 갓 태어난 곳의 빛을 더함
  const prev = m.onBeforeCompile, key = m.customProgramCacheKey(), lit = {value: new THREE.Color(tint).multiplyScalar(leaf ? 1.0 : 1.25)};
  m.onBeforeCompile = s => {
    prev(s); s.uniforms.uGrow = u; s.uniforms.uTint = lit; s.uniforms.uLeaf = {value: leaf};
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aC; attribute float aG; uniform float uGrow,uLeaf; varying float vNew,vUp;')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n' + GROW + 'vNew = (1.0-smoothstep(0.0,uLeaf>0.5?0.42:0.24,uGrow*1.2-aG))*step(0.001,gk); vUp = position.y; transformed.xz += vec2(sin(uT*1.1+aC.y*0.35+aC.x*0.5),cos(uT*0.9+aC.z*0.5))*0.07*uLeaf;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uTint; uniform float uGrow; varying float vNew,vUp;')
      .replace('#include <lights_fragment_begin>', 'totalEmissiveRadiance += uTint*(vNew + (1.0-smoothstep(0.75,1.0,uGrow))*0.22*(0.5+0.5*sin(vUp*1.7-uT*7.0)));\n#include <lights_fragment_begin>');
  };
  m.customProgramCacheKey = () => key + 'grow' + leaf; return m;
}
function depth(m, u, leaf) { m.onBeforeCompile = s => { s.uniforms.uGrow = u; s.uniforms.uLeaf = {value: leaf}; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec3 aC; attribute float aG; uniform float uGrow,uLeaf;').replace('#include <begin_vertex>', '#include <begin_vertex>\n' + GROW); }; m.customProgramCacheKey = () => 'growdepth' + leaf; return m; }

export function buildGiants(scene, spots, TINT, H) {
  const bark = BARK();
  return spots.map((s, i) => {
    const g = new THREE.Group(), u = {value: 0}, wood = [], k = KIND[i](wood); g.position.set(s.x, H(s.x, s.y), s.y); g.visible = false; scene.add(g);
    const add = (geo, m, dm) => { const o = new THREE.Mesh(geo, m); o.castShadow = o.receiveShadow = true; o.frustumCulled = false; o.customDepthMaterial = dm; g.add(o); };
    add(mergeGeometries(wood), growing(env(new THREE.MeshStandardMaterial({color: BARKS[i], roughness: 1, map: bark}), 'std'), u, TINT[i], 0), depth(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking}), u, 0));
    // 잎: 카드마다 한가운데(aC)와 피는 때(aG). 줄기에 가까운 잎부터 바깥으로
    const groups = k.count ? [k.b.filter(b => b[3] > 2), k.b.filter(b => b[3] <= 2)].map(b => crownGeo(b, k.count(b[0][3]), b[0][3] > 2 ? 2.7 : k.s)) : [crownGeo(k.b, k.per, k.s)], leaf = mergeGeometries(groups), p = leaf.attributes.position, C = new Float32Array(p.count * 3), G = new Float32Array(p.count);
    for (let q = 0; q < p.count; q += 4) { const c = V(0, 0, 0); for (let j = 0; j < 4; j++) c.add(V(p.getX(q + j), p.getY(q + j), p.getZ(q + j))); c.multiplyScalar(0.25); const r = Math.hypot(c.x, c.z), b = clamp((k.hang ? 0.5 + (1 - c.y / k.h) * 0.42 : 0.48 + r / 13 * 0.3 + c.y / k.h * 0.12) + rnd() * 0.06, 0.45, 0.97); for (let j = 0; j < 4; j++) { c.toArray(C, (q + j) * 3); G[q + j] = b; } }
    leaf.setAttribute('aC', new THREE.BufferAttribute(C, 3)); leaf.setAttribute('aG', new THREE.BufferAttribute(G, 1)); add(leaf, growing(leafMat(TINT[i], 0.32), u, TINT[i], 1), depth(leafDepth.clone(), u, 1));
    if (k.fruit) add(mergeGeometries(k.fruit.map(([x, y, z], n) => { const o = new THREE.SphereGeometry(0.36, 10, 8).translate(x, y, z), c = o.attributes.position.count; o.setAttribute('aC', new THREE.BufferAttribute(new Float32Array(c * 3).map((_, q) => [x, y, z][q % 3]), 3)); o.setAttribute('aG', new THREE.BufferAttribute(new Float32Array(c).fill(0.86 + n % 8 * 0.012), 1)); return o; })), growing(env(new THREE.MeshStandardMaterial({color: '#ff9b3d', emissive: '#ff7a1f', emissiveIntensity: 0.55, roughness: 0.4}), 'fruit'), u, '#ffb648', 1), depth(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking}), u, 1));
    const l = new THREE.PointLight(TINT[i], 0, 44, 1.4); l.position.y = k.h * 0.45; g.add(l); return {g, l, size: 0, u, h: k.h};
  });
}

// ---------- 자라는 장면의 빛: 모여드는 빛 → 땅의 빛무늬 → 줄기를 감고 오르는 빛 → 활짝 피며 터지는 빛 ----------
export function buildRite(scene, U) {
  const own = {uP: {value: 0}, uHt: {value: 25}, uCol: {value: new THREE.Color()}}, uniforms = Object.assign({}, U, own), g = new THREE.Group(); g.visible = false; scene.add(g);
  const opt = o => new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o});
  const N = 1500, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).map(() => rnd()), 3)); geo.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(N).map((_, i) => i / N), 1));
  const dots = new THREE.Points(geo, opt({
    vertexShader: `uniform float uP,uHt,uT; attribute float aK; varying float a; varying float w; void main(){ vec3 s = position, q; float l;
      if(aK<0.3){ l = clamp((uP-s.x*0.13)/0.15,0.0,1.0); float r = mix(15.0,0.4,l*l), an = s.y*6.283+l*3.4; q = vec3(cos(an)*r,0.4+sin(l*3.1416)*(1.0+s.z*3.5),sin(an)*r); a = sin(l*3.1416); }
      else if(aK<0.7){ l = clamp((uP-0.14-s.x*0.36)/0.26,0.0,1.0); float an = floor(s.y*3.0)*2.094+l*8.5+(s.z-0.5)*0.7, r = 2.1+sin(l*3.1416)*1.6+s.z*0.9+l*l*4.0; q = vec3(cos(an)*r,l*uHt,sin(an)*r); a = sin(l*3.1416); }
      else { l = clamp((uP-0.56-s.x*0.07)/0.36,0.0,1.0); float an = s.y*6.283, up = s.z*1.7-0.6, e = 1.0-pow(1.0-l,3.0); vec3 d = normalize(vec3(cos(an),up,sin(an))); q = vec3(0.0,uHt*0.66,0.0)+d*(4.0+e*19.0*(0.6+s.x*0.5)); q.y -= l*l*13.0; q.xz += vec2(sin(uT+s.x*20.0),cos(uT*0.8+s.y*20.0))*l; a = step(0.001,l)*pow(1.0-l,1.3); }
      w = fract(aK*77.7); vec4 v = modelViewMatrix*vec4(q,1.0); gl_PointSize = clamp((170.0+w*230.0)/-v.z,1.5,26.0)*(0.4+0.6*a); a *= 0.75+0.25*sin(uT*9.0+w*50.0); gl_Position = projectionMatrix*v; }`,
    fragmentShader: 'uniform vec3 uCol; varying float a,w; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float c = smoothstep(1.0,0.0,d); gl_FragColor = vec4(mix(uCol,vec3(1.0,0.93,0.72),0.35+w*0.4)*(c*c*1.3+smoothstep(0.35,0.0,d)*1.6)*a,1.0); }'}));
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(19, 19).rotateX(-Math.PI / 2), opt({vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uP,uT; uniform vec3 uCol; varying vec2 p; float line(float d,float w){ return exp(-d*d/(w*w)); }
      void main(){ float r = length(p), an = atan(p.y,p.x), on = smoothstep(0.02,0.16,uP)*(1.0-smoothstep(0.62,0.82,uP)), R = 8.6*smoothstep(0.0,0.17,uP);
        float v = line(r-R,0.10) + line(r-R*0.80,0.05) + line(r-R*0.52,0.07);
        v += line(r-R*0.90,0.22)*smoothstep(0.55,0.75,sin(an*24.0+uT*1.6)); v += line(r-R*0.66,0.30)*smoothstep(0.72,0.9,cos(an*7.0-uT*1.1))*1.2; // 일곱 마을을 뜻하는 일곱 무늬
        v += exp(-r*0.55)*0.8 + smoothstep(0.9,1.0,sin(r*1.6-uT*5.0))*0.16*smoothstep(R,0.0,r); gl_FragColor = vec4(mix(uCol,vec3(1.0,0.9,0.65),0.3)*v*on*1.5,1.0); }`})); rune.position.y = 0.42; // 광장 바닥 바로 위
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 130, 40, 1, true).translate(0, 65, 0), opt({vertexShader: 'varying float h; varying vec3 n,e; void main(){ h = position.y/130.0; n = normalMatrix*normal; vec4 v = modelViewMatrix*vec4(position,1.0); e = -v.xyz; gl_Position = projectionMatrix*v; }',
    fragmentShader: 'uniform float uP,uT; uniform vec3 uCol; varying float h; varying vec3 n,e; void main(){ float f = pow(abs(dot(normalize(n),normalize(e))),2.2), on = smoothstep(0.10,0.24,uP)*0.35 + exp(-pow((uP-0.56)/0.07,2.0))*0.6; on *= 1.0-smoothstep(0.72,0.86,uP); gl_FragColor = vec4(mix(uCol,vec3(1.0,0.92,0.7),0.5)*f*pow(1.0-h,1.5)*on*(0.85+0.15*sin(h*70.0-uT*9.0)),1.0); }'}));
  for (const m of [dots, rune, pillar]) { m.frustumCulled = false; g.add(m); }
  return {
    start(x, y, z, h, tint) { g.position.set(x, y, z); own.uHt.value = h; own.uCol.value.set(tint); own.uP.value = 0; g.visible = true; },
    set(t) { own.uP.value = t; const r = 1.4 + smoothstep(t, 0.45, 0.6) * 4.5; pillar.scale.set(r, 1, r); }, stop() { g.visible = false; },
  };
}
