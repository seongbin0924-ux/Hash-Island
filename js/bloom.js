// 생기의 길 (시제품): 너구리가 메마른 섬을 헤쳐 나가며 씨앗을 심으면, 발자국과 마을 둘레가 살아난다.
// 해싱: h(k) = k % 7, 마을이 차 있으면 다음 번호 마을로 걸어간다(선형 탐사). 정답은 js/hashing.js의 probe()로만 구한다.
// 그림은 전부 코드 도형. 장르의 느낌만 참고하고 특정 게임의 그림·UI는 따라 하지 않는다.
import * as THREE from 'three';
import {RoundedBoxGeometry} from 'three/addons/geometries/RoundedBoxGeometry.js';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {probe} from './hashing.js';

const B = 7, KEYS = [1, 4, 5, 8, 15, 10]; // 강의자료 선형 탐사 예제
const RING = 10.5, VILLAGE_LIFE = 5.4;
const ROOF = ['#e8756b', '#f0a94e', '#6fbf7f', '#5aa9dc', '#a585d8', '#ea86b4', '#e3c04a'];
const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s);
const {clamp, lerp, smoothstep} = THREE.MathUtils;
let seed = 7;
const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // 매번 같은 섬이 나오도록 고정 난수

// ---------- 렌더러 ----------
const canvas = $('#c');
const renderer = new THREE.WebGLRenderer({canvas, antialias: true, powerPreference: 'high-performance'});
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
renderer.toneMapping = THREE.ACESFilmicToneMapping;
renderer.toneMappingExposure = 1.12;
const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(34, 1, 1, 260);
const SKY_DRY = new THREE.Color('#d9cbb2'), SKY_LIVE = new THREE.Color('#a9dcec');
scene.background = SKY_DRY.clone();
scene.fog = new THREE.Fog(SKY_DRY.clone(), 52, 120);
const hemi = new THREE.HemisphereLight('#f4f0ff', '#b9a27c', 1.5);
const sun = new THREE.DirectionalLight('#ffe3b3', 3.1);
sun.position.set(-17, 23, 13);
sun.castShadow = true;
sun.shadow.mapSize.set(2048, 2048);
Object.assign(sun.shadow.camera, {left: -23, right: 23, top: 23, bottom: -23, near: 1, far: 70});
sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.05;
scene.add(hemi, sun);

// ---------- 생기 셰이더: 모든 재질이 같은 "생기 원"들을 보고 메마른 색 ↔ 제 색을 섞는다 ----------
const waves = Array.from({length: B + 1}, () => new THREE.Vector4(0, 0, 0, 0)); // x, z, 반지름, 테두리 빛
// 발자국 생기: 너구리가 지나간 자리를 256×256 텍스처에 칠함 (섬 44×44)
const TN = 256, TS = 44, trail = new THREE.DataTexture(new Uint8Array(TN * TN), TN, TN, THREE.RedFormat);
trail.minFilter = trail.magFilter = THREE.LinearFilter; trail.needsUpdate = true;
function paintLife(x, z, r, power = 1) {
  const k = TN / TS, cx = (x + TS / 2) * k, cz = (z + TS / 2) * k, R = r * k, d = trail.image.data;
  for (let j = Math.max(0, Math.floor(cz - R)); j <= Math.min(TN - 1, cz + R); j++) for (let i = Math.max(0, Math.floor(cx - R)); i <= Math.min(TN - 1, cx + R); i++) {
    const v = 255 * power * (1 - smoothstep(Math.hypot(i + 0.5 - cx, j + 0.5 - cz) / R, 0.55, 1)); if (v > d[j * TN + i]) d[j * TN + i] = v;
  }
  trail.needsUpdate = true;
}
const U = {uW: {value: waves}, uT: {value: 0}, uTrail: {value: trail}};
const LIFE = `
uniform vec4 uW[${B + 1}]; uniform float uT; uniform sampler2D uTrail;
float lifeAt(vec2 p){
  float n = sin(p.x*1.7 + sin(p.y*1.3))*0.38 + sin(p.y*2.1 + p.x*0.6)*0.3, l = 0.0;
  for(int i=0;i<${B + 1};i++) l = max(l, step(0.01,uW[i].z)*smoothstep(0.0,1.5,uW[i].z - distance(p,uW[i].xy) + n));
  return max(l, texture2D(uTrail, p/${TS.toFixed(1)} + 0.5).r);
}
float rimAt(vec2 p){
  float n = sin(p.x*1.7 + sin(p.y*1.3))*0.38 + sin(p.y*2.1 + p.x*0.6)*0.3, g = 0.0;
  for(int i=0;i<${B + 1};i++){ float d = (uW[i].z - distance(p,uW[i].xy) + n - 0.35)/0.45; g += uW[i].w*exp(-d*d); }
  return g;
}`;
// grow: 생기가 닿으면 자라남, sway: 바람에 흔들림, dry: 메마른 색
function living(mat, {grow = false, sway = 0, dry = '#c3b292', keep = 0.12} = {}) {
  const dryU = {value: new THREE.Color(dry)};
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U, {uDry: dryU});
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + LIFE + '\nvarying vec2 vXZ;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
        mat4 lm = modelMatrix;
        #ifdef USE_INSTANCING
          lm = modelMatrix * instanceMatrix;
        #endif
        vec2 o = lm[3].xz;
        ${grow ? 'float g = lifeAt(o); transformed *= max(0.001, g*(1.0 + 0.35*sin(g*3.1416)));' : ''}
        ${sway ? `transformed.x += sin(uT*1.7 + o.x*0.9 + o.y*0.6)*${sway.toFixed(3)}*max(0.0,transformed.y);` : ''}
        vXZ = (lm*vec4(transformed,1.0)).xz;`);
    if (!mat.isMeshDepthMaterial) s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + LIFE + '\nvarying vec2 vXZ; uniform vec3 uDry;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        float life = lifeAt(vXZ);
        float lum = dot(diffuseColor.rgb, vec3(0.3,0.59,0.11));
        diffuseColor.rgb = mix(mix(uDry*(0.62 + lum*0.75), diffuseColor.rgb, ${keep.toFixed(2)}), diffuseColor.rgb, life);`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
        totalEmissiveRadiance = totalEmissiveRadiance*life + vec3(1.0,0.72,0.22)*rimAt(vXZ)*0.5;`);
  };
  mat.customProgramCacheKey = () => `living${grow}${sway}${keep}${mat.type}`;
  return mat;
}
const std = (color, o = {}, l = {}) => living(new THREE.MeshStandardMaterial({color, roughness: 0.85, ...o}), l);
const mats = new Map();
const paint = (c, o, l) => { const k = c + JSON.stringify([o, l]); if (!mats.has(k)) mats.set(k, std(c, o, l)); return mats.get(k); };
function mk(geo, mat, {x = 0, y = 0, z = 0, r, s, to = scene, cast = true} = {}) {
  const m = new THREE.Mesh(geo, typeof mat === 'string' ? paint(mat) : mat);
  m.position.set(x, y, z);
  if (r) m.rotation.set(...r);
  if (s) m.scale.set(...s);
  m.castShadow = cast; m.receiveShadow = true;
  to.add(m);
  return m;
}
const box = (w, h, d, r = 0.06) => new RoundedBoxGeometry(w, h, d, 2, Math.min(r, w / 2.1, h / 2.1, d / 2.1));

// ---------- 지형 ----------
const angle = i => -Math.PI / 2 + i * Math.PI * 2 / B; // 0번이 북쪽, 시계 방향으로 번호가 커짐
const at = (i, r = RING) => new THREE.Vector2(Math.cos(angle(i)) * r, Math.sin(angle(i)) * r);
const spots = Array.from({length: B}, (_, i) => at(i));
const HUB = new THREE.Vector2(0, 0);
const lakes = [{...toXZ(at(2.5, 7.1)), r: 1.9}, {...toXZ(at(5.5, 6.9)), r: 1.75}];
function toXZ(v) { return {x: v.x, z: v.y}; }
const coast = a => 17.4 + Math.sin(a * 3 + 1) * 0.7 + Math.sin(a * 5) * 0.45 + Math.sin(a * 11) * 0.18;
function H(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  let h = Math.sin(x * 0.5) * Math.cos(z * 0.43) * 0.16;
  const wave = 0.5 + 0.5 * Math.sin(a * 7 + Math.PI / 2 + 0.2); // 마을 사이사이에 언덕
  h += smoothstep(r, 11.2, 14.6) * (0.35 + wave * 1.5) * (1 + Math.sin(x * 1.3 + z) * 0.12);
  for (const s of spots) { const d = Math.hypot(x - s.x, z - s.y); h = lerp(0, h, smoothstep(d, 2.2, 4.2)); }
  h *= smoothstep(r, 2.2, 3.6);
  for (const l of lakes) { const d = Math.hypot(x - l.x, z - l.z) + Math.sin(a * 23) * 0.1; h = lerp(-0.62, h, smoothstep(d, l.r * 0.55, l.r * 1.15)); }
  const e = coast(a) - r;
  return e > 1.6 ? h : lerp(-2.6, h, smoothstep(e, -1.6, 1.6));
}
{
  const N = 190, S = 44, g = new THREE.PlaneGeometry(S, S, N, N); g.rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  const g1 = new THREE.Color('#79b84a'), g2 = new THREE.Color('#a4cf5c'), sandC = new THREE.Color('#f1d9a0'), mud = new THREE.Color('#8c7a55');
  for (let i = 0; i < p.count; i++) {
    const x = p.getX(i), z = p.getZ(i), y = H(x, z), e = coast(Math.atan2(z, x)) - Math.hypot(x, z);
    p.setY(i, y);
    const n = 0.5 + 0.5 * Math.sin(x * 0.8 + Math.sin(z * 0.7) * 2);
    c.copy(g1).lerp(g2, n * 0.7 + rnd() * 0.3).lerp(sandC, 1 - smoothstep(e, 0.9, 1.7));
    for (const l of lakes) c.lerp(mud, 1 - smoothstep(Math.hypot(x - l.x, z - l.z), l.r * 0.8, l.r * 1.08));
    c.toArray(col, i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  const m = std('#ffffff', {vertexColors: true, roughness: 1}, {dry: '#cbb68f', keep: 0.05});
  mk(g, m, {cast: false}).name = 'ground';
}

// ---------- 바다와 호수 ----------
const seaU = {...U, uP: {value: 0}, uSky: {value: scene.background}};
const seaGeo = new THREE.RingGeometry(12, 130, 160, 40); seaGeo.rotateX(-Math.PI / 2);
const sea = new THREE.Mesh(seaGeo, new THREE.ShaderMaterial({uniforms: seaU,
  vertexShader: `varying vec2 v; void main(){ v = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }`,
  fragmentShader: `uniform float uT,uP; uniform vec3 uSky; varying vec2 v;
    float co(float a){ return 17.4 + sin(a*3.0+1.0)*0.7 + sin(a*5.0)*0.45 + sin(a*11.0)*0.18; }
    void main(){
      float r = length(v), e = r - co(atan(v.y,v.x));
      float w = sin(v.x*0.9+uT*0.8+sin(v.y*0.7+uT*0.5)*1.4)*sin(v.y*1.1-uT*0.6+sin(v.x*0.5)*1.2);
      vec3 live = mix(vec3(0.22,0.78,0.74), vec3(0.03,0.36,0.56), smoothstep(-0.5,8.0,e));
      vec3 dry = mix(vec3(0.62,0.60,0.50), vec3(0.42,0.46,0.44), smoothstep(-0.5,8.0,e));
      vec3 c = mix(dry, live, uP) + smoothstep(0.72,0.95,w)*0.16;
      float f = 1.0-smoothstep(0.0,0.16,abs(e-0.15-sin(uT*0.9+v.x*0.3)*0.18));
      float f2 = (1.0-smoothstep(0.0,0.12,abs(e-1.1-sin(uT*0.9+1.7+v.y*0.3)*0.28)))*0.5;
      c = mix(c, vec3(1.0,0.98,0.93), max(f,f2)*0.85);
      c = mix(c, uSky, smoothstep(30.0,95.0,r));
      gl_FragColor = vec4(c,1.0);
      #include <colorspace_fragment>
    }`}));
sea.position.y = -0.95; scene.add(sea);
for (const l of lakes) {
  const m = new THREE.Mesh(new THREE.CircleGeometry(l.r * 1.15, 40), new THREE.ShaderMaterial({uniforms: U, transparent: true,
    vertexShader: `varying vec2 v; void main(){ vec4 w = modelMatrix*vec4(position,1.0); v = w.xz; gl_Position = projectionMatrix*viewMatrix*w; }`,
    fragmentShader: LIFE + `varying vec2 v; void main(){
      float l = lifeAt(v), s = sin(v.x*4.0+uT*1.3+sin(v.y*3.0))*sin(v.y*5.0-uT);
      gl_FragColor = vec4(vec3(0.16,0.66,0.74) + smoothstep(0.75,0.95,s)*0.5, l*0.9);
      #include <colorspace_fragment>
    }`}));
  m.rotation.x = -Math.PI / 2; m.position.set(l.x, -0.24, l.z); scene.add(m);
}

// ---------- 길 자리 ----------
// 노드: 'h' = 우체국, 0~6 = 마을. 이 길 위에는 나무를 심지 않고, 생기가 닿으면 디딤돌이 솟아남
const node = n => n === 'h' ? HUB : spots[n];
function curve(a, b) {
  const p = node(a), q = node(b), mid = p.clone().add(q).multiplyScalar(0.5);
  if (a === 'h') { const d = q.clone().sub(p); mid.add(new THREE.Vector2(-d.y, d.x).multiplyScalar(b % 2 ? 0.1 : -0.1)); }
  else if ((a + 1) % B === b) mid.setLength(RING * 1.1);
  return new THREE.QuadraticBezierCurve(p, mid, q);
}
const allCurves = [...spots.keys()].flatMap(i => [curve('h', i), curve(i, (i + 1) % B)]);
const roadPts = allCurves.flatMap(c => c.getPoints(24));
// ---------- 식물 (셰이더로 자라는 인스턴스) ----------
const depth = living(new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking}), {grow: true});
function scatter(geo, mat, list, cast) {
  const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
  list.forEach((p, i) => {
    o.position.set(p.x, p.y + (p.dy || 0), p.z); o.rotation.set(p.tilt || 0, p.a, 0, 'YXZ'); o.scale.setScalar(p.s); if (p.sy) o.scale.y *= p.sy;
    o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (p.c) m.setColorAt(i, c.set(p.c));
  });
  m.castShadow = cast; m.receiveShadow = true; m.frustumCulled = false;
  if (cast) m.customDepthMaterial = depth;
  scene.add(m);
}
const roadGap = (x, z) => { let d = 99; for (const p of roadPts) d = Math.min(d, Math.hypot(x - p.x, z - p.y)); return d; };
const free = (x, z, road, home) => Math.hypot(x, z) > 2.9 && coast(Math.atan2(z, x)) - Math.hypot(x, z) > 1.5
  && !lakes.some(l => Math.hypot(x - l.x, z - l.z) < l.r * 1.12) && !spots.some(s => Math.hypot(x - s.x, z - s.y) < home) && roadGap(x, z) > road;
function sprinkle(n, road, home, make, gap = 0) {
  const out = [];
  for (let t = 0; t < n * 25 && out.length < n; t++) {
    const r = Math.sqrt(rnd()) * 17, a = rnd() * 7, x = Math.cos(a) * r, z = Math.sin(a) * r;
    if (!free(x, z, road, home) || gap && out.some(p => Math.hypot(p.x - x, p.z - z) < gap)) continue;
    out.push({x, z, y: H(x, z), a: rnd() * 6.3, s: 1, ...make(r)});
  }
  return out;
}
const solids = [{x: 0, z: -1.5, r: 1.15}, ...lakes.map(l => ({x: l.x, z: l.z, r: l.r * 0.95}))]; // 걸어서 못 지나가는 것
const pickOf = a => a[Math.floor(rnd() * a.length)];
{
  const lump = (r, seedN) => { // 울퉁불퉁한 나뭇잎 덩어리
    const g = new THREE.IcosahedronGeometry(r, 2), p = g.attributes.position;
    for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 1 + 0.12 * Math.sin(x * 7 + seedN) * Math.sin(y * 6 + seedN * 2) + 0.08 * Math.sin(z * 9); p.setXYZ(i, x * k, y * k * 0.92, z * k); }
    g.computeVertexNormals(); return g;
  };
  const trees = sprinkle(170, 1.0, 3.1, r => ({s: 0.62 + rnd() * 0.5, kind: r > 13 && rnd() < 0.5 ? 'pine' : rnd() < 0.24 ? 'pink' : 'leaf'}), 0.95);
  trees.forEach(t => solids.push({x: t.x, z: t.z, r: 0.2 * t.s}));
  scatter(new THREE.CylinderGeometry(0.035, 0.13, 1.5, 7).translate(0, 0.7, 0), paint('#8a5d3f', {}, {dry: '#9c8a70', keep: 0.3}), trees, false);
  // 메마른 가지: 생기가 오기 전에도 앙상한 나무로 보임
  const twig = []; for (const t of trees) for (const k of [0, 1, 2]) twig.push({...t, dy: (0.6 + k * 0.16) * t.s, a: t.a + k * 2.1, tilt: 0.8, s: t.s});
  scatter(new THREE.CylinderGeometry(0.018, 0.06, 0.85, 5).translate(0, 0.4, 0), paint('#8a5d3f', {}, {dry: '#9c8a70', keep: 0.3}), twig, false);
  const leafMat = std('#ffffff', {roughness: 0.95}, {grow: true, sway: 0.03});
  const leaf = trees.filter(t => t.kind !== 'pine');
  const tone = t => t.kind === 'pink' ? pickOf(['#f6a9c4', '#f9bfd0', '#ee93b5']) : pickOf(['#5fa83f', '#79ba45', '#4b9a4a', '#93c74e']);
  leaf.forEach(t => { t.c = tone(t); });
  scatter(lump(0.72, 1), leafMat, leaf.map(t => ({...t, dy: 1.35 * t.s})), true);
  scatter(lump(0.46, 3), leafMat, leaf.map(t => ({...t, x: t.x + Math.cos(t.a) * 0.42 * t.s, z: t.z + Math.sin(t.a) * 0.42 * t.s, dy: 1.75 * t.s, c: tone(t)})), true);
  const pine = trees.filter(t => t.kind === 'pine');
  [[0.72, 1.0, 0.75], [0.56, 0.9, 1.3], [0.38, 0.8, 1.8]].forEach(([r, h, y]) =>
    scatter(new THREE.ConeGeometry(r, h, 9), leafMat, pine.map(t => ({...t, dy: y * t.s, c: pickOf(['#2f7d55', '#3b8c5b', '#2c7350'])})), true));
  // 디딤돌
  const stones = []; for (const c of allCurves) for (let u = 0.17; u < 0.88; u += 0.055) { const p = c.getPointAt(u), t = c.getTangentAt(u), k = (stones.length % 2 - 0.5) * 0.42; const x = p.x - t.y * k, z = p.y + t.x * k; stones.push({x, z, y: H(x, z) + 0.02, a: rnd() * 6, s: 0.8 + rnd() * 0.35, c: pickOf(['#fff0cd', '#f3dcae', '#e9dcc6'])}); }
  scatter(new THREE.CylinderGeometry(0.24, 0.27, 0.09, 8), std('#ffffff', {}, {grow: true}), stones, false);
  // 덤불·풀·꽃
  scatter(lump(0.3, 5), leafMat, sprinkle(130, 0.75, 2.2, () => ({s: 0.6 + rnd() * 0.7, dy: 0.1, c: pickOf(['#6fae45', '#8cc152', '#589f49'])})), true);
  const blade = new THREE.BufferGeometry();
  blade.setAttribute('position', new THREE.Float32BufferAttribute([-0.045, 0, 0, 0.045, 0, 0, 0.03, 0.36, 0.05, 0, 0, -0.045, 0, 0, 0.045, -0.06, 0.3, -0.02, -0.08, 0, 0.05, 0, 0, 0.07, -0.13, 0.25, 0.1], 3));
  blade.setAttribute('normal', new THREE.Float32BufferAttribute(Array(9).fill([0, 1, 0]).flat(), 3));
  scatter(blade, std('#ffffff', {side: THREE.DoubleSide, roughness: 1}, {grow: true, sway: 0.18}),
    sprinkle(5200, 0.58, 1.5, () => ({s: 0.6 + rnd() * 0.75, c: pickOf(['#8cc84f', '#a7d65c', '#74b545', '#bfe06c'])})), false);
  const petals = new THREE.SphereGeometry(0.085, 7, 5).scale(1, 0.6, 1).translate(0, 0.27, 0);
  const beds = Array.from({length: 46}, () => ({r: 3 + rnd() * 12, a: rnd() * 7, c: pickOf(['#ff7f8a', '#ffd34d', '#ffffff', '#b58cf0', '#ff9d4d', '#ff8fc0'])}));
  const fl = []; for (const b of beds) for (let i = 0; i < 17; i++) { const x = Math.cos(b.a) * b.r + (rnd() + rnd() - 1) * 1.1, z = Math.sin(b.a) * b.r + (rnd() + rnd() - 1) * 1.1; if (free(x, z, 0.6, 1.6)) fl.push({x, z, y: H(x, z), a: 0, s: 0.8 + rnd() * 0.6, c: b.c}); }
  scatter(petals, std('#ffffff', {roughness: 0.6}, {grow: true, sway: 0.18}), fl, false);
  scatter(new THREE.DodecahedronGeometry(0.3, 0), paint('#ffffff', {flatShading: true}, {dry: '#b3a48a'}), sprinkle(46, 0.8, 2.4, () => ({s: 0.4 + rnd() * 0.9, sy: 0.7, c: pickOf(['#b9b8b0', '#a5a8a4', '#cbc6b8'])})), true);
  // 메마른 땅의 갈라진 풀: 생기가 오기 전에도 바닥이 심심하지 않게
  scatter(blade, paint('#a99263', {side: THREE.DoubleSide}, {dry: '#a08a62'}), sprinkle(700, 0.6, 1.5, () => ({s: 0.4 + rnd() * 0.4})), false);
}

// ---------- 건물 ----------
const glass = paint('#cfe9ee', {emissive: '#ffcf70', emissiveIntensity: 0.75, roughness: 0.4});
function house(to, {x = 0, z = 0, w = 1, h = 0.8, d = 0.9, roof, ry = 0, wall = '#fff3dc'}) {
  const g = new THREE.Group(); g.position.set(x, 0, z); g.rotation.y = ry; to.add(g);
  mk(box(w + 0.12, 0.14, d + 0.12), '#b5a78f', {y: 0.07, to: g});
  mk(box(w, h, d), wall, {y: h / 2 + 0.1, to: g});
  const s = new THREE.Shape([[-w / 2 - 0.13, 0], [w / 2 + 0.13, 0], [0, w * 0.62]].map(p => new THREE.Vector2(...p)));
  const rg = new THREE.ExtrudeGeometry(s, {depth: d + 0.2, bevelEnabled: true, bevelSize: 0.035, bevelThickness: 0.035, bevelSegments: 2});
  mk(rg, roof, {y: h + 0.1, z: -d / 2 - 0.1, to: g});
  mk(box(0.15, 0.4, 0.15, 0.02), '#a9705a', {x: w * 0.27, y: h + w * 0.42, z: -d * 0.2, to: g});
  mk(box(w * 0.22, h * 0.58, 0.06, 0.03), '#8a5638', {y: h * 0.29 + 0.1, z: d / 2 + 0.01, to: g});
  for (const sx of [-1, 1]) {
    mk(box(w * 0.2, h * 0.28, 0.05, 0.02), glass, {x: sx * w * 0.3, y: h * 0.62 + 0.1, z: d / 2 + 0.01, to: g, cast: false});
    mk(box(0.05, h * 0.28, d * 0.24, 0.02), glass, {x: sx * w * 0.5, y: h * 0.6 + 0.1, to: g, cast: false});
  }
  return g;
}
const spin = []; // 도는 것(풍차 날개, 물레방아)
const LANDMARK = [
  g => { [0, 1, 2, 3].forEach(i => mk(new THREE.CylinderGeometry(0.42 - i * 0.05, 0.47 - i * 0.05, 0.6, 20), i % 2 ? '#e8604c' : '#fff6e6', {y: 0.3 + i * 0.6, to: g}));
    mk(new THREE.CylinderGeometry(0.4, 0.4, 0.08, 20), '#5b6b70', {y: 2.44, to: g}); mk(new THREE.CylinderGeometry(0.2, 0.2, 0.36, 14), glass, {y: 2.64, to: g}); mk(new THREE.ConeGeometry(0.34, 0.32, 18), '#e8604c', {y: 2.98, to: g}); }, // 등대
  g => { mk(new THREE.CylinderGeometry(0.42, 0.66, 1.9, 10), '#fff1d8', {y: 0.95, to: g}); mk(new THREE.ConeGeometry(0.55, 0.6, 10), '#d98b3f', {y: 2.2, to: g});
    const w = new THREE.Group(); w.position.set(0, 1.85, 0.66); g.add(w); spin.push([w, 0.9]); for (let i = 0; i < 4; i++) { const a = new THREE.Group(); a.rotation.z = i * Math.PI / 2; w.add(a); mk(box(0.07, 1.2, 0.05, 0.02), '#8a5638', {y: 0.6, to: a}); mk(box(0.28, 0.9, 0.03, 0.01), '#fffaf0', {x: 0.13, y: 0.72, to: a}); } mk(new THREE.SphereGeometry(0.11, 10, 8), '#8a5638', {to: w}); }, // 풍차
  g => { mk(box(1.7, 0.18, 1.1), '#b5a78f', {y: 0.09, to: g}); mk(new THREE.CylinderGeometry(0.55, 0.55, 1.6, 20, 1, false, 0, Math.PI).rotateZ(Math.PI / 2).rotateX(-Math.PI / 2), paint('#bfeadf', {roughness: 0.15, transparent: true, opacity: 0.6, side: THREE.DoubleSide}), {y: 0.18, to: g, cast: false});
    for (let i = 0; i < 5; i++) mk(new THREE.TorusGeometry(0.56, 0.025, 6, 18, Math.PI), '#ffffff', {x: -0.8 + i * 0.4, y: 0.18, r: [0, Math.PI / 2, 0], to: g}); for (let i = 0; i < 6; i++) mk(new THREE.IcosahedronGeometry(0.15, 1), ['#5fa83f', '#ff8fa0', '#8cc152'][i % 3], {x: -0.62 + i * 0.25, y: 0.34, z: i % 2 ? 0.16 : -0.16, to: g}); }, // 온실
  g => { mk(box(0.85, 2.1, 0.85), '#f7e6cb', {y: 1.05, to: g}); mk(box(1, 0.12, 1), '#b98f63', {y: 2.12, to: g}); mk(new THREE.ConeGeometry(0.72, 0.95, 4), '#3f86bd', {y: 2.65, r: [0, Math.PI / 4, 0], to: g});
    mk(new THREE.CylinderGeometry(0.28, 0.28, 0.06, 24), '#ffffff', {y: 1.65, z: 0.43, r: [Math.PI / 2, 0, 0], to: g}); mk(box(0.035, 0.2, 0.03, 0.01), '#33413a', {y: 1.74, z: 0.48, to: g}); mk(box(0.14, 0.035, 0.03, 0.01), '#33413a', {x: 0.06, y: 1.65, z: 0.48, to: g}); }, // 시계탑
  g => { [['#a585d8', -0.75], ['#ffb74d', 0], ['#5cc0a5', 0.75]].forEach(([c, x], i) => { mk(box(0.62, 0.36, 0.5), '#c08a58', {x, y: 0.18, z: i % 2 * 0.2, to: g}); for (const s of [-1, 1]) mk(box(0.05, 1, 0.05, 0.02), '#8a5638', {x: x + s * 0.27, y: 0.5, z: 0.2 + i % 2 * 0.2, to: g}); mk(box(0.72, 0.07, 0.72), c, {x, y: 1.03, z: i % 2 * 0.2 + 0.05, r: [0.28, 0, 0], to: g}); for (let j = 0; j < 4; j++) mk(new THREE.SphereGeometry(0.075, 8, 6), ['#e8604c', '#ffd34d', '#ff9d4d', '#79ba45'][j], {x: x - 0.2 + j * 0.13, y: 0.42, z: 0.1 + i % 2 * 0.2, to: g}); }); }, // 시장
  g => { mk(new THREE.CylinderGeometry(0.72, 0.78, 0.95, 24), '#fdeedd', {y: 0.48, to: g}); mk(new THREE.SphereGeometry(0.74, 24, 12, 0, 6.3, 0, Math.PI / 2), '#cf6f9f', {y: 0.95, to: g}); mk(new THREE.CylinderGeometry(0.1, 0.14, 0.95, 12), '#5b6b70', {y: 1.55, z: 0.42, r: [0.85, 0, 0], to: g}); }, // 천문대
  g => { house(g, {w: 1.25, h: 1, d: 1, roof: '#d4a72c'}); const w = new THREE.Group(); w.position.set(0.86, 0.55, 0); w.rotation.y = Math.PI / 2; g.add(w); const q = new THREE.Group(); w.add(q); spin.push([q, 0.7]); mk(new THREE.TorusGeometry(0.52, 0.06, 6, 20), '#8a5638', {to: q}); for (let i = 0; i < 8; i++) { const a = new THREE.Group(); a.rotation.z = i * Math.PI / 4; q.add(a); mk(box(0.06, 0.6, 0.26, 0.02), '#a8703f', {y: 0.3, to: a}); } }, // 물레방아
];
const popups = []; // 생기가 닿으면 솟아오르는 것 {g, x, z, wave, t}
const popup = (g, wave) => { g.scale.setScalar(0.001); g.visible = false; popups.push({g, x: g.position.x, z: g.position.z, wave, t: -1}); };
const plaza = new THREE.CylinderGeometry(1.05, 1.12, 0.12, 32);
spots.forEach((s, i) => {
  const a = angle(i), ry = Math.PI / 2 - a + Math.PI; // 문이 섬 가운데를 봄
  mk(plaza, paint('#f0dcae', {}, {dry: '#bba987'}), {x: s.x, y: 0.05, z: s.y});
  const place = (dr, da, make, wave) => {
    const g = new THREE.Group(), r = RING + dr, b = a + da; g.position.set(Math.cos(b) * r, 0, Math.sin(b) * r); g.position.y = H(g.position.x, g.position.z) - 0.04; g.rotation.y = ry - da; scene.add(g); make(g); if (wave != null) popup(g, wave); return g;
  };
  const home = place(1.95, 0, g => house(g, {w: 1.5, h: 1.05, d: 1.2, roof: ROOF[i]}));
  solids.push({x: home.position.x, z: home.position.z, r: 0.95});
  place(1.75, 0.185, LANDMARK[i], i + 1);
  place(1.5, -0.17, g => house(g, {roof: ROOF[i], w: 0.95}), i + 1);
  place(3.1, -0.115, g => house(g, {roof: ROOF[(i + 3) % B], w: 0.85, h: 0.7, wall: '#fde9d2'}), i + 1);
  place(3.35, 0.05, g => house(g, {roof: ROOF[(i + 5) % B], w: 0.9, h: 1.0}), i + 1);
  for (const da of [-0.11, 0.11]) place(-0.75, da, g => { // 가로등
    mk(new THREE.CylinderGeometry(0.03, 0.045, 0.85, 8), '#4b5b55', {y: 0.42, to: g}); mk(new THREE.SphereGeometry(0.11, 12, 10), paint('#fff2c4', {emissive: '#ffc65a', emissiveIntensity: 1.6}), {y: 0.92, to: g, cast: false}); }, i + 1);
});
// 우체국 (처음부터 서 있음)
const hub = new THREE.Group(); hub.position.set(0, 0, -1.5); scene.add(hub);
{
  mk(new THREE.CylinderGeometry(2.1, 2.2, 0.14, 40), paint('#f0dcae', {}, {dry: '#c4b18d', keep: 0.5}), {y: 0.05});
  const h = house(hub, {w: 1.9, h: 1.25, d: 1.3, roof: '#d9533f'});
  mk(box(1.5, 0.07, 0.6), '#ffd9c7', {y: 1.0, z: 0.85, r: [0.25, 0, 0], to: h});
  mk(box(0.8, 0.4, 0.07), '#fffaf0', {y: 1.62, z: 0.8, to: h}); mk(new THREE.ConeGeometry(0.17, 0.16, 3), '#d9533f', {y: 1.64, z: 0.85, r: [Math.PI / 2, Math.PI, 0], s: [1.4, 0.3, 1], to: h});
  mk(new THREE.CylinderGeometry(0.03, 0.04, 2.1, 8), '#8a5638', {x: -1.35, y: 1.05, z: 0.5, to: hub}); mk(box(0.62, 0.38, 0.03, 0.01), '#3e7cc4', {x: -1.02, y: 1.88, z: 0.5, to: hub});
}

// ---------- 배달부 너구리 (파란 우체부 모자, 빨간 가방) ----------
const hero = new THREE.Group(), body = new THREE.Group(), cargo = new THREE.Group(), legs = [], arms = [];
let tailG;
const M = c => new THREE.MeshStandardMaterial({color: c, roughness: 0.75});
function seedBox(to) { // 새싹이 돋은 씨앗 상자
  mk(box(0.56, 0.44, 0.52), M('#d9a066'), {y: 0.22, to}); mk(box(0.13, 0.45, 0.53, 0.01), M('#f3dcae'), {y: 0.22, to});
  for (const s of [-1, 1]) mk(new THREE.SphereGeometry(0.13, 10, 8), M('#6fc052'), {x: s * 0.11, y: 0.57, s: [1.2, 0.35, 0.7], r: [0, 0, s * 0.55], to});
}
{
  scene.add(hero); hero.add(body);
  const S = (r, c, o) => mk(new THREE.SphereGeometry(r, 20, 16), M(c), {to: body, ...o});
  S(0.36, '#8f7d6e', {y: 0.52, s: [1, 1.08, 0.9]}); S(0.26, '#f1e5d3', {y: 0.48, z: 0.16, s: [1, 1.1, 0.7]});
  S(0.4, '#9c8a7a', {y: 1.08, s: [1.08, 0.95, 0.95]}); S(0.22, '#3b302a', {y: 1.1, z: 0.25, s: [1.6, 0.6, 0.65]}); S(0.155, '#f1e5d3', {y: 0.95, z: 0.32, s: [1.1, 0.8, 0.8]}); S(0.055, '#241c17', {y: 1.01, z: 0.46});
  for (const s of [-1, 1]) {
    S(0.07, '#ffffff', {x: s * 0.13, y: 1.12, z: 0.35}); S(0.04, '#111111', {x: s * 0.13, y: 1.12, z: 0.405}); S(0.13, '#6f5f53', {x: s * 0.3, y: 1.37, s: [1, 1.1, 0.5]});
    const leg = new THREE.Group(); leg.position.set(s * 0.16, 0.26, 0); body.add(leg); legs.push(leg); S(0.11, '#5a4a3e', {y: -0.1, s: [1, 1.5, 1], to: leg}); S(0.11, '#5a4a3e', {y: -0.21, z: 0.06, s: [1, 0.6, 1.4], to: leg});
    const arm = new THREE.Group(); arm.position.set(s * 0.33, 0.72, 0.03); body.add(arm); arms.push(arm); S(0.1, '#6f5f53', {y: -0.13, s: [0.9, 1.8, 0.9], to: arm});
  }
  mk(new THREE.CylinderGeometry(0.3, 0.345, 0.19, 24), M('#3e7cc4'), {y: 1.43, to: body}); mk(box(0.46, 0.045, 0.25, 0.02), M('#2f5f99'), {y: 1.36, z: 0.33, to: body}); S(0.05, '#ffd36e', {y: 1.45, z: 0.335});
  mk(new THREE.TorusGeometry(0.4, 0.03, 6, 28), M('#d9533f'), {y: 0.6, r: [Math.PI / 2, 0.75, 0], s: [1, 0.85, 1], to: body}); mk(box(0.16, 0.3, 0.32), M('#d9533f'), {x: 0.41, y: 0.4, z: -0.02, to: body});
  tailG = new THREE.Group(); tailG.position.set(0, 0.4, -0.28); body.add(tailG);
  for (let i = 0; i < 6; i++) S(0.15 - i * 0.012, i % 2 ? '#3b302a' : '#9c8a7a', {y: i * 0.075, z: -i * 0.12, to: tailG});
  cargo.position.set(0, 1.62, 0.02); body.add(cargo); seedBox(cargo);
}
const drop = new THREE.Group(); scene.add(drop); seedBox(drop); // 땅에 놓인 씨앗
const halo = new THREE.Mesh(new THREE.RingGeometry(0.62, 0.74, 40).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({color: '#ffe27a', transparent: true, depthWrite: false})); scene.add(halo);
const lamp = new THREE.PointLight('#ffd48a', 2.2, 5, 1.4); scene.add(lamp); // 너구리 둘레의 따뜻한 빛

// ---------- 가시덤불: 너구리가 헤치고 지나가면 꽃밭이 됨 ----------
const thorns = [];
let thornMesh;
{
  const parts = [];
  for (let i = 0; i < 9; i++) parts.push(new THREE.TorusGeometry(0.42 + (i % 3) * 0.12, 0.045, 5, 14, Math.PI * 1.15).rotateX((i % 4) * 0.35 - 0.5).rotateY(i * 0.71).translate(Math.sin(i * 2.3) * 0.22, 0.08, Math.cos(i * 1.9) * 0.22));
  for (let i = 0; i < 26; i++) { const a = i * 2.4, e = 0.25 + (i % 5) * 0.27; parts.push(new THREE.ConeGeometry(0.045, 0.24, 4).rotateX(Math.PI / 2 - e).rotateY(a).translate(Math.sin(a) * Math.cos(e) * 0.62, Math.sin(e) * 0.62 + 0.05, Math.cos(a) * Math.cos(e) * 0.62)); }
  const put = (x, z) => { if (lakes.every(l => Math.hypot(x - l.x, z - l.z) > l.r + 0.5) && thorns.every(t => Math.hypot(x - t.x, z - t.z) > 1)) thorns.push({x, z, a: rnd() * 6, s: 0.85 + rnd() * 0.4, k: 1, gone: false}); };
  for (let i = 0; i < B; i++) {
    for (const [u, o] of [[0.4, 0.5], [0.4, -0.55], [0.72, 0.1]]) { const c = curve('h', i), p = c.getPoint(u), t = c.getTangent(u); put(p.x - t.y * o, p.y + t.x * o); }
    for (const [u, o] of [[0.36, 0], [0.62, 0.55], [0.62, -0.55]]) { const c = curve(i, (i + 1) % B), p = c.getPoint(u), t = c.getTangent(u); put(p.x - t.y * o, p.y + t.x * o); }
  }
  for (const p of sprinkle(16, 0, 2.6, () => ({}), 1.4)) put(p.x, p.z);
  thornMesh = new THREE.InstancedMesh(mergeGeometries(parts), new THREE.MeshStandardMaterial({color: '#6a4f63', roughness: 0.9}), thorns.length);
  thornMesh.castShadow = thornMesh.receiveShadow = true; thornMesh.frustumCulled = false; scene.add(thornMesh);
}
const o3 = new THREE.Object3D();
function drawThorn(i) { const t = thorns[i]; o3.position.set(t.x, H(t.x, t.z), t.z); o3.rotation.set(0, t.a, 0); o3.scale.setScalar(Math.max(0.001, t.s * t.k)); o3.updateMatrix(); thornMesh.setMatrixAt(i, o3.matrix); thornMesh.instanceMatrix.needsUpdate = true; }
function clearThorn(i, quiet) {
  const t = thorns[i]; if (t.gone) return; t.gone = true;
  if (!quiet) { G.cleared++; $('#cut').textContent = G.cleared; G.drag = 0.26; combo = T - comboAt < 2.5 ? Math.min(combo + 1, 9) : 0; comboAt = T; tone(SCALE[combo], 0, 0.09, 0.5); for (let n = 0; n < 16 && !calm; n++) spark(t.x + (Math.random() - 0.5), t.z + (Math.random() - 0.5), 2.4); }
  tween(420, u => { t.k = (1 - u) * (1 + 0.5 * Math.sin(u * 9)); drawThorn(i); if (!quiet) paintLife(t.x, t.z, 0.4 + u * 1.7); });
}
let combo = 0, comboAt = -9;

// ---------- 반짝이는 입자, 나비, 구름 ----------
const MAXP = 420, pt = {p: new Float32Array(MAXP * 3).fill(-99), v: Array.from({length: MAXP}, () => ({x: 0, y: 0, z: 0, t: 0})), n: 0};
const dust = (() => {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pt.p, 3));
  const c = document.createElement('canvas'); c.width = c.height = 32; const q = c.getContext('2d'), r = q.createRadialGradient(16, 16, 0, 16, 16, 16); r.addColorStop(0, '#fff'); r.addColorStop(0.35, 'rgba(255,240,170,.9)'); r.addColorStop(1, 'rgba(255,220,120,0)'); q.fillStyle = r; q.fillRect(0, 0, 32, 32);
  const m = new THREE.Points(g, new THREE.PointsMaterial({size: 0.42, map: new THREE.CanvasTexture(c), transparent: true, depthWrite: false, blending: THREE.AdditiveBlending})); m.frustumCulled = false; scene.add(m); return m;
})();
function spark(x, z, up = 2) {
  const i = pt.n = (pt.n + 1) % MAXP; pt.p.set([x, H(x, z) + 0.2, z], i * 3);
  const a = Math.random() * 7; pt.v[i] = {x: Math.cos(a) * 0.5, y: up * (0.6 + Math.random() * 0.8), z: Math.sin(a) * 0.5, t: 1.3};
}
const flies = [];
{
  const wing = new THREE.CircleGeometry(0.11, 8).translate(0.1, 0, 0).rotateX(-Math.PI / 2);
  spots.forEach((s, i) => { for (let k = 0; k < 3; k++) { const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({color: ROOF[(i + k * 2) % B], side: THREE.DoubleSide}); g.position.set(s.x, 0, s.y); scene.add(g); popup(g, i + 1);
    const l = new THREE.Mesh(wing, m), r = new THREE.Mesh(wing, m); r.scale.x = -1; g.add(l, r); flies.push({g, l, r, s, k: i * 3 + k}); } });
}
const clouds = [];
for (let i = 0; i < 6; i++) {
  const g = new THREE.Group(), m = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 1, transparent: true, opacity: 0.94});
  [[0, 0, 1], [1, -0.12, 0.72], [-1, -0.16, 0.66], [0.4, 0.4, 0.7]].forEach(([x, y, r]) => { const c = mk(new THREE.IcosahedronGeometry(r, 3), m, {x, y, s: [1.2, 0.7, 1], to: g}); c.receiveShadow = false; });
  g.position.set(-34 + i * 13, 5.2 + i % 3, -23 - (i % 2) * 7); g.scale.setScalar(1.3 + (i % 3) * 0.35); scene.add(g); clouds.push(g);
}

// ---------- 소리 (코드로 만든 종소리) ----------
let ac = null, muted = false;
function tone(f, t = 0, v = 0.12, len = 1.1) {
  if (muted) return;
  try {
    ac ||= new AudioContext(); if (ac.state === 'suspended') ac.resume();
    const o = ac.createOscillator(), g = ac.createGain(), at = ac.currentTime + t;
    o.type = 'triangle'; o.frequency.value = f; g.gain.setValueAtTime(0, at); g.gain.linearRampToValueAtTime(v, at + 0.015); g.gain.exponentialRampToValueAtTime(0.0005, at + len);
    o.connect(g).connect(ac.destination); o.start(at); o.stop(at + len);
  } catch { /* 소리를 못 내는 환경이면 조용히 진행 */ }
}
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880];
$('#mute').onclick = e => { muted = !muted; e.target.textContent = muted ? '소리 켜기' : '소리 끄기'; e.target.setAttribute('aria-pressed', muted); };

// ---------- 시간 도우미 ----------
const tweens = [];
const ease = t => t < 0.5 ? 2 * t * t : 1 - (2 - 2 * t) ** 2 / 2;
const back = t => 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2;
const tween = (ms, f) => new Promise(done => { if (calm) ms = Math.min(ms, 250); tweens.push({t: 0, ms, f, done}); f(0); });

// ---------- 게임 ----------
// state: seek(씨앗 주우러) → carry(마을 찾기) → bloom(살아나는 장면) → seek … → over
// G.path: 이번 씨앗의 정답 경로(probe), G.pos: 그중 몇 번째 마을에 갈 차례인지, G.at: 마지막으로 제대로 들른 마을
const G = {state: 'seek', T: [], n: 0, at: -1, path: [], pos: 0, steps: 0, wrong: 0, cleared: 0, drag: 0, run: 0};
const pos = new THREE.Vector2(0, 1.4), vel = new THREE.Vector2();
let goal = null, inside = -1, heading = 0;
const sprite = spots.map(() => { const e = document.createElement('div'); e.className = 'tag'; $('#tags').append(e); return e; });
const mine = document.createElement('div'); mine.className = 'tag mine'; $('#tags').append(mine); // 씨앗 번호표
function hud() {
  const cur = Math.min(G.state === 'bloom' ? G.n - 1 : G.n, KEYS.length - 1);
  $('#steps').textContent = G.steps; $('#cut').textContent = G.cleared;
  $('#queue').innerHTML = KEYS.map((k, i) => `<span class="${i < G.n ? 'ok' : i === G.n ? 'on' : ''}">${k}</span>`).join('');
  $('#seed').textContent = mine.textContent = KEYS[cur];
  sprite.forEach((e, i) => { e.innerHTML = `${i}번` + (G.T[i] != null ? ` <i>${G.T[i]}</i>` : ''); });
}
function say(ask, sub, no) { if (ask) $('#ask').textContent = ask; $('#sub').textContent = sub; $('#sub').className = no ? 'no' : ''; }
let popEl = null, popAt = null;
function pop(i, text) { popEl?.remove(); popEl = document.createElement('div'); popEl.className = 'pop'; popEl.textContent = text; $('#tags').append(popEl); popAt = spots[i]; const me = popEl; setTimeout(() => { if (popEl === me) { me.remove(); popEl = null; } }, 2600); }

function offerSeed(p) { // 다음 씨앗을 p 자리에 내려놓음
  G.state = 'seek'; drop.position.set(p.x, H(p.x, p.y) + 0.05, p.y); drop.visible = halo.visible = true; cargo.visible = false; hud();
  say(G.n ? '다음 씨앗이 나타났어요' : '빛나는 씨앗을 주워요', G.n ? '빛나는 씨앗을 주우러 가요.' : '방향키나 WASD로 걸어요. 땅을 누르고 있어도 따라가요.');
}
function takeSeed() {
  const k = KEYS[G.n]; G.state = 'carry'; G.path = probe(G.T, k, B, 'lin').path; G.pos = 0; G.wrong = 0; G.at = -1;
  drop.visible = halo.visible = false; cargo.visible = true; tone(SCALE[5], 0, 0.1, 0.5); tone(SCALE[7], 0.09, 0.1, 0.6);
  say(`${k}번 씨앗은 몇 번 마을로?`, `${k} % ${B} = 마을 번호. 그 마을까지 덤불을 헤치고 가요.`);
}
function hint() {
  const k = KEYS[G.n];
  if (G.pos) return `${G.at}번이 찼으니 바로 다음 번호로 가요. ${G.at} 다음은?`;
  return G.wrong < 2 ? `여기가 아니에요. ${k}을(를) ${B}로 나눈 나머지를 구해 봐요.` : `${k} = ${B} × ${Math.floor(k / B)} + ? 남는 수가 마을 번호예요.`;
}
async function visit(i) { // 씨앗을 들고 마을 광장에 들어섰을 때
  const run = G.run, k = KEYS[G.n];
  if (i === G.at) return;
  if (i !== G.path[G.pos]) { G.wrong++; tone(196, 0, 0.1, 0.35); tone(165, 0.12, 0.1, 0.4); pop(i, '우리 마을 씨앗이 아니에요'); say('', hint(), true); return; }
  G.steps++; G.at = i;
  if (G.T[i] != null) { // 충돌
    G.pos++; hud(); goal = null; tone(220, 0, 0.12, 0.3); tone(233, 0.02, 0.1, 0.3); shake = calm ? 0 : 0.35;
    pop(i, `여긴 ${G.T[i]}번 씨앗이 자라고 있어요`);
    say('충돌! 이제 어느 마을로 갈까요?', `${i}번 마을이 찼으니 바로 다음 번호 마을에 심어요.`); return;
  }
  G.T[i] = k; G.n++; G.state = 'bloom'; goal = null; cargo.visible = false; hud();
  say(`${i}번 마을이 살아나요!`, G.pos ? `${k} % ${B} = ${G.path[0]}이지만 차 있어서 ${G.path.length}번째로 들른 마을에 심었어요.` : `${k} % ${B} = ${i}, 바로 찾았어요.`);
  await bloomAt(i + 1, spots[i], VILLAGE_LIFE, 2600, G.n); if (run !== G.run) return;
  if (G.n === KEYS.length) finale(run); else offerSeed(at(i, 5.9));
}
let focus = null, shake = 0, wide = false;
async function bloomAt(w, p, radius, ms, level = 6) {
  focus = w ? p : null;
  [0, 2, 4, 7].forEach((s, n) => tone(SCALE[clamp(level - 1 + s, 0, 9)], n * 0.13, 0.11, 1.6));
  const v = waves[w]; v.x = p.x; v.y = p.y;
  let last = 0;
  await tween(ms, t => {
    v.z = radius * (1 - (1 - t) ** 2.4) + 0.02; v.w = Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.7;
    thorns.forEach((h, i) => { if (!h.gone && Math.hypot(h.x - p.x, h.z - p.y) < v.z - 0.5) clearThorn(i, true); });
    if (!calm && v.z - last > radius / 28) { last = v.z; for (let i = 0; i < 9; i++) { const a = Math.random() * 7, x = p.x + Math.cos(a) * v.z, z = p.y + Math.sin(a) * v.z; if (Math.hypot(x, z) < 16.5) spark(x, z); } }
  });
  v.w = 0; focus = null;
}
async function finale(run) {
  say('마지막 생기가 온 섬으로 퍼져요!', '비어 있던 0번 마을까지 깨어나요.');
  wide = true; await bloomAt(0, HUB, 24, calm ? 300 : 4200, 6); if (run !== G.run) return;
  G.state = 'over'; $('#dock').hidden = true; $('#end').hidden = false;
  $('#result').innerHTML = `씨앗 ${KEYS.length}개를 심으며 마을 <b>${G.steps}곳</b>을 들르고 덤불 <b>${G.cleared}개</b>를 헤쳤어요. 1, 4, 5번은 한 번에 심었지만 마지막 10번은 네 곳이나 들렀죠? 1번부터 6번까지 한 덩어리로 뭉쳤기 때문이에요. 이것이 선형 탐사의 <b>클러스터링</b>이에요.`;
}
function reset() {
  G.run++; tweens.length = 0; Object.assign(G, {T: Array(B).fill(null), n: 0, steps: 0, cleared: 0, drag: 0, at: -1});
  waves.forEach(v => v.set(0, 0, 0, 0)); trail.image.data.fill(0); trail.needsUpdate = true;
  popups.forEach(p => { p.t = -1; p.g.visible = false; p.g.scale.setScalar(0.001); });
  thorns.forEach((t, i) => { t.gone = false; t.k = 1; drawThorn(i); });
  popEl?.remove(); popEl = null; focus = null; wide = touring = false; alive = yaw = 0; goal = null; inside = -1; heading = 0;
  pos.set(0, 1.2); vel.set(0, 0); $('#end').hidden = true; $('#dock').hidden = false;
  offerSeed(new THREE.Vector2(0, 4.2));
}
$('#again').onclick = reset;
$('#look').onclick = () => { $('#end').hidden = true; touring = true; $('#back').hidden = false; };
$('#back').onclick = () => { $('#back').hidden = true; reset(); };
let touring = false, yaw = 0;

// ---------- 입력: 방향키·WASD, 또는 누르고 있는 곳으로 걷기. 마을 이름표를 누르면 그 마을로 ----------
const ray = new THREE.Raycaster(), ndc = new THREE.Vector2(), flat = new THREE.Plane(new THREE.Vector3(0, 1, 0), 0), hit = new THREE.Vector3();
const keys = new Set(); let finger = null, stuck = 0;
function ground(p) { ndc.set(p.x / innerWidth * 2 - 1, 1 - p.y / innerHeight * 2); ray.setFromCamera(ndc, camera); return ray.ray.intersectPlane(flat, hit) ? new THREE.Vector2(hit.x, hit.z) : pos.clone(); }
canvas.addEventListener('pointerdown', e => {
  const tag = sprite.findIndex(el => { const r = el.getBoundingClientRect(); return e.clientX > r.left - 8 && e.clientX < r.right + 8 && e.clientY > r.top - 8 && e.clientY < r.bottom + 8; });
  if (tag >= 0) { goal = spots[tag].clone(); return; }
  finger = {id: e.pointerId, x: e.clientX, y: e.clientY}; goal = ground(finger);
  try { canvas.setPointerCapture(e.pointerId); } catch { /* 합성 이벤트 */ }
});
canvas.addEventListener('pointermove', e => { if (finger?.id === e.pointerId) { finger.x = e.clientX; finger.y = e.clientY; } });
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { if (finger?.id === e.pointerId) finger = null; });
// 한글 입력 상태에서도 걷도록 글자 대신 자판 위치(code)를 봄
addEventListener('keydown', e => { if (e.ctrlKey || e.metaKey) return; keys.add(e.code); if (e.code.startsWith('Arrow')) e.preventDefault(); });
addEventListener('keyup', e => keys.delete(e.code));
addEventListener('blur', () => { keys.clear(); finger = null; });
const held = (...c) => c.some(k => keys.has(k)) ? 1 : 0;

const want = new THREE.Vector2(), was = new THREE.Vector2();
function walk(dt) {
  const free = G.state === 'seek' || G.state === 'carry';
  want.set(held('ArrowRight', 'KeyD') - held('ArrowLeft', 'KeyA'), held('ArrowDown', 'KeyS') - held('ArrowUp', 'KeyW'));
  if (want.lengthSq()) goal = null;
  else { if (finger) goal = ground(finger); if (goal) { want.copy(goal).sub(pos); if (want.length() < 0.2) { want.set(0, 0); if (!finger) goal = null; } } }
  if (!free) want.set(0, 0);
  G.drag = Math.max(0, G.drag - dt);
  if (want.lengthSq()) want.setLength(G.drag ? 1.7 : 5.4);
  vel.lerp(want, 1 - Math.exp(-dt * 11)); was.copy(pos); pos.addScaledVector(vel, dt);
  for (const o of solids) { // 부딪히면 옆으로 미끄러짐
    const dx = pos.x - o.x, dz = pos.y - o.z, d = Math.hypot(dx, dz), m = o.r + 0.34;
    if (d < m && d > 1e-4) { const side = Math.sign(dx * vel.y - dz * vel.x) || 1, slip = vel.length() * dt * 0.5; pos.set(o.x + dx / d * m - dz / d * slip * side, o.z + dz / d * m + dx / d * slip * side); }
  }
  const shore = coast(Math.atan2(pos.y, pos.x)) - 0.9; if (pos.length() > shore) pos.setLength(shore);
  const moved = pos.distanceTo(was);
  stuck = goal && !finger && moved < dt * 0.6 ? stuck + dt : 0; if (stuck > 0.7) { goal = null; stuck = 0; }
  if (free) {
    if (moved > dt * 0.4) paintLife(pos.x, pos.y, G.state === 'carry' ? 1.5 : 1.15);
    thorns.forEach((t, i) => { if (!t.gone && Math.hypot(pos.x - t.x, pos.y - t.z) < 0.95) clearThorn(i); });
    if (G.state === 'seek' && Math.hypot(pos.x - drop.position.x, pos.y - drop.position.z) < 0.95) takeSeed();
    const now = spots.findIndex(s => pos.distanceTo(s) < 1.35);
    if (now !== inside) { inside = now; if (now >= 0 && G.state === 'carry') visit(now); }
  }
  // 몸짓
  const v = vel.length(), run = Math.min(1, v / 5), sw = Math.sin(T * 13) * run;
  if (v > 0.3) heading = Math.atan2(vel.x, vel.y);
  hero.position.set(pos.x, H(pos.x, pos.y) + (pos.length() < 2.1 || inside >= 0 ? 0.1 : 0), pos.y);
  const face = G.state === 'bloom' || G.state === 'over' ? 0 : heading, dy = Math.atan2(Math.sin(face - hero.rotation.y), Math.cos(face - hero.rotation.y));
  hero.rotation.y += dy * Math.min(1, dt * 12);
  legs[0].rotation.x = sw * 0.9; legs[1].rotation.x = -sw * 0.9;
  const cheer = focus || G.state === 'over', carry = cargo.visible;
  arms.forEach((a, i) => { a.rotation.x = carry || cheer ? -2.9 : (i ? sw : -sw) * 0.8; a.rotation.z = (i ? 1 : -1) * (carry ? -0.28 : cheer ? 0.35 + Math.sin(T * 12) * 0.25 : 0.12); });
  body.position.y = cheer && !calm ? Math.abs(Math.sin(T * 7)) * 0.32 : Math.abs(sw) * 0.07; body.rotation.x = run * 0.12 + (G.drag ? 0.22 : 0); body.rotation.z = G.drag ? Math.sin(T * 40) * 0.07 : 0;
  tailG.rotation.y = Math.sin(T * (3 + run * 8)) * 0.3;
  lamp.position.set(pos.x, 2.6, pos.y + 1.2);
  if (drop.visible) { drop.rotation.y = T; const y = H(drop.position.x, drop.position.z); drop.position.y = y + 0.18 + Math.sin(T * 3) * 0.1; halo.position.set(drop.position.x, y + 0.09, drop.position.z); const p = (T * 0.8) % 1; halo.scale.setScalar(0.7 + p * 1.1); halo.material.opacity = 1 - p; }
}

// ---------- 화면 ----------
const target = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, samples: 4});
const composer = new EffectComposer(renderer, target);
composer.addPass(new RenderPass(scene, camera));
const glow = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.28, 0.6, 0.92); composer.addPass(glow); composer.addPass(new OutputPass());
let ratio = Math.min(devicePixelRatio, 2), slow = 0, frames = 0;
function resize() {
  renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(ratio); composer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize);
const look = new THREE.Vector3(0, 0, 1.2), lookTo = new THREE.Vector3(), v3 = new THREE.Vector3();
let dist = 26;
function moveCamera(dt) {
  if (touring) yaw += dt * 0.16;
  const far = wide || G.state === 'over', narrow = Math.max(1, 1.3 / camera.aspect);
  const k = 1 - Math.exp(-dt * (far ? 1.4 : 3.2)), el = far ? 0.8 : 0.76;
  // 걸을 때는 너구리를 따라가고, 마을이 살아날 때는 물러나 둘레를, 마지막에는 섬 전체를 보여줌
  if (far) lookTo.set(0, 0, touring ? 1.5 : 4.5); else if (focus) lookTo.set(focus.x * 0.95, 0.4, focus.y * 0.95 + 1.2); else lookTo.set(pos.x + vel.x * 0.22, 0.6, pos.y + vel.y * 0.22 + 1.1);
  look.lerp(lookTo, k); dist = lerp(dist, far ? 47 * Math.max(1, 1.42 / camera.aspect) : (focus ? 25 : 19.5) * Math.min(narrow, 1.55), k);
  camera.position.set(look.x + Math.sin(yaw) * Math.cos(el) * dist, Math.sin(el) * dist, look.z + Math.cos(yaw) * Math.cos(el) * dist);
  if (shake > 0) { shake -= dt; camera.position.x += Math.sin(shake * 60) * shake * 0.4; }
  camera.lookAt(look); scene.fog.near = dist + 14; scene.fog.far = dist + 85;
}
// 3D 자리에 글자를 띄움. edge면 화면 밖 마을도 가장자리에 붙여 방향을 알려 줌
function place(el, x, y, z, up, edge) {
  v3.set(x, y, z).project(camera); let px = (v3.x * 0.5 + 0.5) * innerWidth, py = (-v3.y * 0.5 + 0.5) * innerHeight;
  if (edge) { const lo = ($('#dock').hidden ? innerHeight : $('#dock').offsetTop) - 14, cx = clamp(px, 44, innerWidth - 44), cy = clamp(py, 104, lo); el.classList.toggle('far', cx !== px || cy !== py); px = cx; py = cy; }
  el.style.transform = `translate(${px.toFixed(1)}px,${py.toFixed(1)}px) translate(-50%,${up})`;
}
let alive = 0, T = 0;
function step(dt) {
  T += dt; U.uT.value = T;
  for (const w of [...tweens]) { w.t = Math.min(1, w.t + dt * 1000 / w.ms); w.f(w.t); if (w.t >= 1) { tweens.splice(tweens.indexOf(w), 1); w.done(); } }
  // 생기가 닿은 건물은 통통 튀며 솟아오름
  for (const p of popups) {
    if (p.t < 0) { if (waves.some((w, i) => (i === p.wave || i === 0) && w.z > 0.05 && w.z - 0.6 > Math.hypot(p.x - w.x, p.z - w.y))) { p.t = 0; p.g.visible = true; for (let i = 0; i < 6 && !calm; i++) spark(p.x, p.z, 1.4); } }
    else if (p.t < 1) { p.t = Math.min(1, p.t + dt / 0.6); const s = Math.max(0.001, back(p.t)); p.g.scale.set(s, s * (1 + 0.25 * Math.sin(p.t * Math.PI)), s); }
  }
  for (const [g, s] of spin) g.rotation.z += dt * s;
  for (const f of flies) if (f.g.visible) { const a = T * 0.5 + f.k * 2.1; f.g.position.set(f.s.x + Math.cos(a) * (1.4 + Math.sin(T * 0.7 + f.k) * 0.6), 1.1 + Math.sin(T * 1.6 + f.k) * 0.3, f.s.y + Math.sin(a * 1.3) * 1.6); f.g.rotation.y = -a; f.l.rotation.z = Math.sin(T * 14 + f.k) * 0.9; f.r.rotation.z = -f.l.rotation.z; }
  for (const c of clouds) { c.position.x += dt * 0.35; if (c.position.x > 44) c.position.x = -44; }
  for (let i = 0; i < MAXP; i++) { const v = pt.v[i]; if (v.t <= 0) continue; v.t -= dt; v.y -= dt * 1.1; pt.p[i * 3] += v.x * dt; pt.p[i * 3 + 1] = v.t <= 0 ? -99 : pt.p[i * 3 + 1] + v.y * dt; pt.p[i * 3 + 2] += v.z * dt; }
  dust.geometry.attributes.position.needsUpdate = true;
  // 섬 전체가 살아난 정도 → 하늘·바다·햇빛
  const lively = waves[0].z > 0 ? 1 : waves.reduce((s, w, i) => s + (i ? w.z / VILLAGE_LIFE : 0), 0) / B;
  alive = lerp(alive, lively, 1 - Math.exp(-dt * 3)); $('#pct').textContent = Math.round(alive * 100) + '%';
  scene.background.copy(SKY_DRY).lerp(SKY_LIVE, alive); scene.fog.color.copy(scene.background); seaU.uP.value = alive; hemi.intensity = lerp(1.35, 1.6, alive);
  walk(dt);
  moveCamera(dt); camera.updateMatrixWorld();
  sprite.forEach((e, i) => { const p = at(i, RING + 1.95); place(e, p.x, 2.75, p.y, '-100%', true); });
  mine.hidden = !cargo.visible && !drop.visible; if (cargo.visible) place(mine, pos.x, 2.75, pos.y, '-100%'); else place(mine, drop.position.x, 1.25, drop.position.z, '-100%');
  if (popEl) place(popEl, popAt.x, 3.9, popAt.y, '-100%');
}
const clock = new THREE.Clock();
function loop() {
  const raw = clock.getDelta(); step(Math.min(raw, 0.05)); composer.render();
  // 느린 기기에서는 해상도를 낮추고, 그래도 느리면 빛 번짐을 끔
  if (++frames > 40 && document.visibilityState === 'visible') { slow = lerp(slow, raw, 0.04); if (slow > 0.034) { if (ratio > 1) { ratio = Math.max(1, ratio * 0.75); resize(); } else glow.enabled = false; slow = 0; frames = 0; } }
  requestAnimationFrame(loop);
}
resize(); reset(); moveCamera(9);
window.__ready = true; $('#loading').hidden = true;
window.__bloom = {G, step, render: () => composer.render(), pos, spots, drop, thorns, go: (x, z) => { goal = new THREE.Vector2(x, z); }}; // 브라우저 확인·디버깅용
if (!/[?&]manual/.test(location.search)) loop();
