// 오픈월드 땅과 빛: 지형, 하늘, 물, 풀, 나무. 그림과 질감은 전부 코드로 만든다.
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';

const {lerp, smoothstep, clamp} = THREE.MathUtils;
let seed = 11;
export const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647; // 늘 같은 섬이 나오도록 고정 난수
export const B = 7, RING = 130, W = 900; // 마을 수, 마을 고리 반지름, 지형 한 변(m)
export const angle = i => -Math.PI / 2 + i * Math.PI * 2 / B; // 0번이 북쪽(산 아래), 시계 방향
export const spots = Array.from({length: B}, (_, i) => new THREE.Vector2(Math.cos(angle(i)) * RING, Math.sin(angle(i)) * RING));

// ---------- 잡음 ----------
const perm = Array.from({length: 256}, (_, i) => i);
for (let i = 255; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [perm[i], perm[j]] = [perm[j], perm[i]]; }
function noise(x, y, wrap = 256) { // 0~1 값 잡음, wrap 칸마다 이어짐
  const xi = Math.floor(x), yi = Math.floor(y), fx = x - xi, fy = y - yi, u = fx * fx * fx * (fx * (fx * 6 - 15) + 10), v = fy * fy * fy * (fy * (fy * 6 - 15) + 10);
  const m = n => ((n % wrap) + wrap) % wrap, h = (a, b) => perm[(perm[m(a) & 255] + m(b)) & 255] / 255;
  return lerp(lerp(h(xi, yi), h(xi + 1, yi), u), lerp(h(xi, yi + 1), h(xi + 1, yi + 1), u), v);
}
function fbm(x, y, oct = 5) { let s = 0, a = 0.5, n = 0; for (let i = 0; i < oct; i++) { s += a * noise(x + i * 17.3, y + i * 9.1); n += a; a *= 0.5; x *= 2.03; y *= 2.03; } return s / n; }
function ridge(x, y) { let s = 0, a = 0.5, w = 1; for (let i = 0; i < 6; i++) { let n = 1 - Math.abs(noise(x + i * 7.7, y + i * 3.1) * 2 - 1); n *= n * w; w = clamp(n * 2, 0, 1); s += n * a; a *= 0.5; x *= 2.1; y *= 2.1; } return s; }

// ---------- 지형 높이 ----------
export const LAKE = new THREE.Vector2(Math.cos(angle(2.5)) * 122, Math.sin(angle(2.5)) * 122);
const coast = a => 292 + Math.sin(a * 3 + 1) * 22 + Math.sin(a * 5 + 2) * 14 + Math.sin(a * 11) * 5;
function rough(x, z) {
  const r = Math.hypot(x, z), a = Math.atan2(z, x);
  let h = 5 + fbm(x / 120 + 40, z / 120 + 40) * 25 - 4;
  h += smoothstep(r, 150, 235) * (fbm(x / 60 + 9, z / 60 + 5, 4) - 0.28) * 34; // 바깥쪽 언덕
  const north = smoothstep(-z, 150, 260) * (1 - smoothstep(Math.abs(x), 190, 300)); // 북쪽 설산
  h += north * (14 + ridge(x / 150 + 3, z / 150 + 8) * 165);
  const cx = Math.cos(angle(2.5)), cz = Math.sin(angle(2.5)), along = x * cx + z * cz, across = Math.abs(-x * cz + z * cx + Math.sin(along * 0.05) * 7);
  if (along > 100) h = lerp(-3.2, h, smoothstep(across, 5, 74)); // 호수에서 바다로 가는 강
  const d = Math.hypot(x - LAKE.x, z - LAKE.y) + Math.sin(a * 31) * 2.5; h = lerp(-7, h, smoothstep(d, 12, 92));
  return lerp(-16, h, smoothstep(coast(a) - r, -34, 46));
}
const baseY = spots.map(s => Math.max(5, rough(s.x, s.y))), hubY = 21;
const N = 768, grid = new Float32Array(N * N), grass = new Float32Array(N * N).fill(1), dirt = new Float32Array(N * N), shade = new Float32Array(N * N).fill(1);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = (i / (N - 1) - 0.5) * W, z = (j / (N - 1) - 0.5) * W;
  let h = rough(x, z);
  spots.forEach((s, k) => { const d = Math.hypot(x - s.x, z - s.y); if (d < 62) h = lerp(baseY[k], h, smoothstep(d, 24, 62)); });
  const d = Math.hypot(x, z); if (d < 75) h = lerp(hubY, h, smoothstep(d, 13, 75));
  grid[j * N + i] = h;
}
export function H(x, z) {
  const u = clamp((x / W + 0.5) * (N - 1), 0, N - 1.001), v = clamp((z / W + 0.5) * (N - 1), 0, N - 1.001), i = u | 0, j = v | 0, a = u - i, b = v - j, k = j * N + i;
  return (grid[k] * (1 - a) + grid[k + 1] * a) * (1 - b) + (grid[k + N] * (1 - a) + grid[k + N + 1] * a) * b;
}
export const slope = (x, z) => Math.hypot(H(x + 1.2, z) - H(x - 1.2, z), H(x, z + 1.2) - H(x, z - 1.2)) / 2.4;
function stamp(map, x, z, r, f) { // 지도에 둥근 자국 남기기 (길, 그늘)
  const k = (N - 1) / W, cx = (x / W + 0.5) * (N - 1), cz = (z / W + 0.5) * (N - 1), R = r * k;
  for (let j = Math.max(0, Math.ceil(cz - R)); j <= Math.min(N - 1, cz + R); j++) for (let i = Math.max(0, Math.ceil(cx - R)); i <= Math.min(N - 1, cx + R); i++) { const q = j * N + i; map[q] = f(map[q], Math.min(1, Math.hypot(i - cx, j - cz) / R)); }
}
// 길: 우체국 ↔ 마을, 마을 ↔ 다음 마을
const roadPts = [];
for (let i = 0; i < B; i++) for (const [p, q] of [[new THREE.Vector2(), spots[i]], [spots[i], spots[(i + 1) % B]]]) {
  const d = q.clone().sub(p), side = new THREE.Vector2(-d.y, d.x).normalize(), n = Math.ceil(d.length() / 1.2);
  for (let k = 0; k <= n; k++) { const u = k / n, c = p.clone().addScaledVector(d, u).addScaledVector(side, Math.sin(u * Math.PI * 2 + i) * 9 * Math.sin(u * Math.PI)); if (c.distanceTo(LAKE) < 50) continue; roadPts.push(c); stamp(dirt, c.x, c.y, 3.6, (v, t) => Math.max(v, 1 - smoothstep(t, 0.3, 1))); }
}
const roadGap = (x, z) => { let d = 1e9; for (const p of roadPts) d = Math.min(d, (x - p.x) ** 2 + (z - p.y) ** 2); return Math.sqrt(d); };
for (let j = 1; j < N - 1; j++) for (let i = 1; i < N - 1; i++) {
  const q = j * N + i, s = Math.hypot(grid[q + 1] - grid[q - 1], grid[q + N] - grid[q - N]) / (2 * W / (N - 1)), h = grid[q];
  grass[q] = (1 - smoothstep(s, 0.55, 0.95)) * smoothstep(h, 1.3, 3) * (1 - smoothstep(h, 42, 62)) * (1 - smoothstep(dirt[q], 0.15, 0.6));
}
spots.forEach(s => stamp(grass, s.x, s.y, 9.5, (v, t) => t > 0.9 ? v : 0)); stamp(grass, 0, 0, 6, (v, t) => t > 0.9 ? v : 0);

// ---------- 모든 재질이 함께 쓰는 값: 시간, 해, 하늘색 ----------
const noiseTex = (() => {
  const n = 256, d = new Uint8Array(n * n * 4);
  const f = (x, y, base, o) => { let s = 0, a = 0.5, t = 0, k = base; for (let i = 0; i < o; i++) { s += a * noise(x / n * k + i * k * 3, y / n * k, k); t += a; a *= 0.52; k *= 2; } return clamp((s / t - 0.5) * 1.75 + 0.5, 0, 1); };
  for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) d.set([f(x, y, 4, 6) * 255, f(x + 90, y + 40, 8, 4) * 255, f(x, y, 64, 2) * 255, f(x + 30, y, 16, 4) * 255], (y * n + x) * 4);
  const t = new THREE.DataTexture(d, n, n); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 4; t.needsUpdate = true; return t;
})();
const land = new Uint16Array(N * N * 4), landTex = new THREE.DataTexture(land, N, N, THREE.RGBAFormat, THREE.HalfFloatType);
landTex.minFilter = landTex.magFilter = THREE.LinearFilter;
export const U = {
  uT: {value: 0}, uSun: {value: new THREE.Vector3(0, 1, 0)}, uSunC: {value: new THREE.Color()}, uZen: {value: new THREE.Color()}, uHor: {value: new THREE.Color()},
  uH: {value: landTex}, uN: {value: noiseTex}, uHero: {value: new THREE.Vector3()}, uPulse: {value: new THREE.Vector4()}, uGlow: {value: 0},
  uLife: {value: [...spots, new THREE.Vector2()].map(s => new THREE.Vector3(s.x, s.y, -99))}, // 살아난 땅: [x, z, 반지름]. 0~6 마을, 7 우체국 언덕
};
export const COMMON = `
uniform float uT,uGlow; uniform vec3 uSun,uSunC,uZen,uHor,uHero; uniform sampler2D uH,uN; uniform vec4 uPulse; uniform vec3 uLife[8];
float alive(vec2 p){ // 0 황폐한 땅 ~ 1 살아난 땅. 씨앗을 심은 마을 둘레만 1이 됨
  float n = (texture2D(uN,p/47.0).g-0.5)*22.0, a = 0.0;
  for(int i=0;i<8;i++) a = max(a,smoothstep(0.0,9.0,uLife[i].z-distance(p,uLife[i].xy)+n));
  return a;
}
vec3 skyCol(vec3 d){
  float y = max(d.y,0.0), s = max(dot(d,uSun),0.0);
  vec3 c = mix(uHor,uZen,1.0-exp(-y*3.6));
  return c + uSunC*(pow(s,5.0)*0.045 + pow(s,40.0)*0.10);
}
vec4 landAt(vec2 p){ return texture2D(uH,p/${W.toFixed(1)}+0.5); }
float cloudShade(vec2 p){ return mix(0.62,1.0,smoothstep(0.62,0.42,texture2D(uN,p/620.0+uT*0.0016).r)); }
vec3 ground(vec2 p, vec4 l, float up){
  float n = texture2D(uN,p/170.0).r, m = texture2D(uN,p/23.0).g, f = texture2D(uN,p/5.0).a;
  vec3 g = mix(vec3(0.085,0.20,0.022),vec3(0.27,0.36,0.045),smoothstep(0.25,0.75,n));
  g = mix(g,vec3(0.42,0.40,0.09),smoothstep(0.55,0.9,m)*0.45);
  vec3 dry = mix(vec3(0.24,0.185,0.125),vec3(0.40,0.315,0.215),smoothstep(0.2,0.8,n*0.6+f*0.4)); dry *= 1.0-0.4*smoothstep(0.045,0.0,abs(texture2D(uN,p/13.0).r-0.5)); // 갈라진 마른 땅
  g = mix(dry,g,alive(p));
  float ry = l.r + (n-0.5)*9.0; vec2 rq = vec2((p.x+p.y)*0.6,ry*1.3); float rf = texture2D(uN,rq/13.0).a*0.5 + texture2D(uN,vec2(rq.x*0.25,ry*2.2)/17.0).g*0.5; rf = mix(texture2D(uN,p/11.0).a*0.6+texture2D(uN,p/29.0).g*0.4,rf,smoothstep(0.78,0.45,up));
  vec3 rock = mix(vec3(0.16,0.145,0.14),vec3(0.46,0.42,0.37),smoothstep(0.2,0.8,rf)); rock = mix(rock,rock*vec3(1.12,0.95,0.80),smoothstep(0.4,0.7,m));
  vec3 sand = mix(vec3(0.62,0.48,0.29),vec3(0.80,0.66,0.44),f);
  vec3 c = mix(rock,g,smoothstep(0.70,0.84,up+(m-0.5)*0.12));
  c = mix(c,mix(vec3(0.36,0.25,0.14),vec3(0.54,0.41,0.25),f),l.b*0.9);
  c = mix(sand,c,smoothstep(1.0,2.8,l.r+(m-0.5)*1.4));
  c = mix(c,vec3(0.86,0.91,0.98),smoothstep(56.0,72.0,l.r+(m-0.5)*26.0)*smoothstep(0.52,0.74,up));
  return c;
}
float pulseAt(vec2 p){ float d = (distance(p,uPulse.xy)-uPulse.z)/3.0; return uPulse.w*exp(-d*d); }
`;
// 재질에 공용 값과 "먼 곳은 하늘빛으로 물드는" 공기 원근을 넣음. edit(s)로 셰이더를 더 고칠 수 있음
export function env(mat, key = '', edit) {
  mat.onBeforeCompile = s => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON + 'varying vec3 vRay;').replace('#include <fog_vertex>', 'vRay = (vec4(mvPosition.xyz,0.0)*viewMatrix).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\n' + COMMON + 'varying vec3 vRay;').replace('#include <fog_fragment>', `
      float fd = length(vRay); vec3 fr = vRay/fd;
      gl_FragColor.rgb = mix(gl_FragColor.rgb, skyCol(normalize(vec3(fr.x,max(fr.y,0.0)*0.6+0.03,fr.z))), 1.0-exp(-pow(fd/760.0,1.45)));
      gl_FragColor.rgb = any(isnan(gl_FragColor.rgb)) ? vec3(0.2) : clamp(gl_FragColor.rgb,0.0,14.0);`);
    edit?.(s);
  };
  mat.customProgramCacheKey = () => 'env' + key;
  return mat;
}

export function buildLand(scene, solids) {
  // ---------- 하늘 ----------
  const sky = new THREE.Mesh(new THREE.SphereGeometry(2400, 48, 32), new THREE.ShaderMaterial({uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position = p.xyww; }',
    fragmentShader: COMMON + `varying vec3 d;
      float dens(vec2 p){ return texture2D(uN,p).r*0.62 + texture2D(uN,p*2.7+0.3).g*0.27 + texture2D(uN,p*7.0).a*0.11; }
      void main(){
        vec3 r = normalize(d), c = skyCol(r); float s = max(dot(r,uSun),0.0);
        c += uSunC*smoothstep(0.99955,0.9998,s)*9.0;
        if(r.y>0.0){
          vec2 p = r.xz/(r.y+0.16)*0.085 + vec2(uT*0.0009,uT*0.0004);
          float q = dens(p), a = smoothstep(0.52,0.62,q);
          float lit = clamp(0.62 + (q - dens(p + normalize(uSun.xz+0.001)*0.012))*5.5, 0.0, 1.0);
          vec3 shadow = mix(uHor,uZen,0.55)*0.82, light = uSunC*0.52 + uHor*0.42;
          vec3 cl = mix(shadow,light,lit*(1.0-0.45*smoothstep(0.6,0.85,q))) + uSunC*pow(s,8.0)*(1.0-a)*0.5;
          c = mix(c,cl,a*smoothstep(0.015,0.16,r.y)*0.94);
          float st = step(0.9965,fract(sin(dot(floor(r.xz/(r.y+0.4)*260.0),vec2(12.99,78.2)))*43758.5)); c += st*uGlow*(1.0-a)*0.7;
        }
        gl_FragColor = vec4(c,1.0);
      }`}));
  sky.frustumCulled = false; sky.renderOrder = -10; scene.add(sky);

  // ---------- 나무·바위 자리 잡기 ----------
  const trees = [], rocks = [];
  const near = (x, z) => spots.some(s => Math.hypot(x - s.x, z - s.y) < 31) || Math.hypot(x, z) < 26;
  for (let t = 0; t < 16000 && trees.length < 1150; t++) {
    const r = Math.sqrt(rnd()) * 300, a = rnd() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r, h = H(x, z), f = fbm(x / 48 + 70, z / 48 + 20, 3);
    if (h < 2.6 || h > 56 || slope(x, z) > 0.75 || near(x, z) || f < 0.53 && rnd() > 0.045 || roadGap(x, z) < 5.5 || trees.some(p => Math.hypot(p.x - x, p.z - z) < 4.2)) continue;
    const pine = z < -120 + rnd() * 40 || h > 32, pink = !pine && fbm(x / 70 + 5, z / 70 + 90, 2) > 0.62;
    trees.push({x, z, h, pine, pink, s: 0.75 + rnd() * 0.65, a: rnd() * 6.3});
  }
  trees.forEach(t => { solids.push({x: t.x, z: t.z, r: 0.5 * t.s}); stamp(shade, t.x, t.z, 5.2 * t.s, (v, d) => Math.min(v, 0.42 + 0.58 * smoothstep(d, 0.1, 1))); });
  for (let t = 0; t < 4000 && rocks.length < 260; t++) {
    const r = Math.sqrt(rnd()) * 300, a = rnd() * 6.283, x = Math.cos(a) * r, z = Math.sin(a) * r, h = H(x, z); if (h < -1.5 || near(x, z) || roadGap(x, z) < 4 || slope(x, z) < 0.35 && rnd() > 0.3) continue;
    const s = 0.4 + rnd() ** 3 * 4.2; rocks.push({x, z, h, s, a: rnd() * 6.3}); solids.push({x, z, r: s * 0.95}); stamp(shade, x, z, s * 2, (v, d) => Math.min(v, 0.5 + 0.5 * d));
  }
  for (let q = 0; q < N * N; q++) { land[q * 4] = THREE.DataUtils.toHalfFloat(grid[q]); land[q * 4 + 1] = THREE.DataUtils.toHalfFloat(grass[q]); land[q * 4 + 2] = THREE.DataUtils.toHalfFloat(dirt[q]); land[q * 4 + 3] = THREE.DataUtils.toHalfFloat(shade[q]); }
  landTex.needsUpdate = true;

  // ---------- 땅 ----------
  {
    const n = 383, g = new THREE.PlaneGeometry(W, W, n, n); g.rotateX(-Math.PI / 2); const p = g.attributes.position;
    for (let i = 0; i < p.count; i++) p.setY(i, H(p.getX(i), p.getZ(i)));
    g.computeVertexNormals();
    const m = new THREE.Mesh(g, env(new THREE.MeshStandardMaterial({roughness: 1}), 'ground', s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vNw;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvP = position; vNw = normal;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vP,vNw;')
        .replace('#include <color_fragment>', 'vec4 ld = landAt(vP.xz); vec3 gn = normalize(vNw); diffuseColor.rgb = ground(vP.xz,ld,gn.y)*ld.a*cloudShade(vP.xz); if(vP.y<0.6) diffuseColor.rgb *= mix(0.55,1.0,smoothstep(-1.0,0.6,vP.y));')
        .replace('#include <normal_fragment_begin>', `#include <normal_fragment_begin>
          { float k = smoothstep(0.86,0.6,gn.y)*1.7 + 0.35; vec2 q = mix(vec2((vP.x+vP.z)*0.6,vP.y*1.2)/16.0,vP.xz/14.0,smoothstep(0.55,0.85,gn.y)); float e = 0.006;
            float a0 = texture2D(uN,q).r + texture2D(uN,q*3.1).a*0.4, ax = texture2D(uN,q+vec2(e,0.0)).r + texture2D(uN,(q+vec2(e,0.0))*3.1).a*0.4, az = texture2D(uN,q+vec2(0.0,e)).r + texture2D(uN,(q+vec2(0.0,e))*3.1).a*0.4;
            normal = normalize(normal + (viewMatrix*vec4((a0-ax)*k*3.2,0.0,(a0-az)*k*3.2,0.0)).xyz); }`)
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vec3(1.0,0.75,0.3)*pulseAt(vP.xz)*0.9;');
    }));
    m.receiveShadow = true; scene.add(m);
  }
  // 바다 건너 먼 섬들
  for (let i = 0; i < 9; i++) {
    const g = new THREE.ConeGeometry(1, 1, 40, 12), p = g.attributes.position; for (let k = 0; k < p.count; k++) { const x = p.getX(k), y = p.getY(k) + 0.5, z = p.getZ(k), q = 0.7 + ridge(Math.atan2(z, x) * 1.4 + i * 5 + 20, y * 2 + 3) * 0.8; p.setXYZ(k, x * q, y * y * (0.5 + q * 0.5), z * q); }
    g.computeVertexNormals(); const m = new THREE.Mesh(g, env(new THREE.MeshStandardMaterial({color: '#5d7a55', roughness: 1}))), a = i * 0.71 + 0.3, r = 760 + (i % 3) * 260;
    m.position.set(Math.cos(a) * r, -4, Math.sin(a) * r); m.scale.set(150 + (i % 4) * 60, 70 + (i * 37 % 90), 130 + (i % 3) * 50); scene.add(m);
  }

  // ---------- 물 ----------
  const water = new THREE.Mesh(new THREE.PlaneGeometry(5000, 5000).rotateX(-Math.PI / 2), new THREE.ShaderMaterial({uniforms: U, transparent: true,
    vertexShader: 'varying vec3 w; void main(){ w = position; gl_Position = projectionMatrix*viewMatrix*vec4(position,1.0); }',
    fragmentShader: COMMON + `varying vec3 w;
      void main(){
        vec3 v = w-cameraPosition; float dist = length(v); v /= dist; vec2 p = w.xz;
        float dep = max(abs(p.x),abs(p.y))<${(W / 2 - 2).toFixed(1)} ? max(0.0,-landAt(p).r) : 16.0;
        vec2 a = texture2D(uN,p/19.0+uT*vec2(0.012,0.017)).ga + texture2D(uN,p/7.0-uT*vec2(0.021,0.012)).ag + texture2D(uN,p/61.0+uT*0.004).ga - 1.5;
        vec3 n = normalize(vec3(a.x*0.20,1.0,a.y*0.20)*vec3(1.0/(1.0+dist*0.006),1.0,1.0/(1.0+dist*0.006)));
        float fr = 0.03 + 0.97*pow(1.0-max(dot(n,-v),0.0),5.0);
        vec3 r = reflect(v,n); r.y = abs(r.y);
        float day = clamp(dot(uHor,vec3(0.4)),0.15,1.0);
        vec3 body = mix(vec3(0.10,0.52,0.47),vec3(0.008,0.12,0.22),1.0-exp(-dep*0.32))*day*cloudShade(p);
        body = mix(body,vec3(0.17,0.145,0.075)*day,(1.0-alive(p))*smoothstep(290.0,230.0,length(p))*0.85);
        vec3 c = mix(body,skyCol(r)*0.95,fr*0.9);
        c += uSunC*pow(max(dot(r,uSun),0.0),260.0)*5.0;
        float shore = dep + (texture2D(uN,p/9.0+uT*0.01).g-0.5)*0.7;
        float foam = smoothstep(0.42,0.05,shore) + smoothstep(0.10,0.0,abs(shore-0.75-sin(uT*0.8+p.x*0.05)*0.25))*0.5;
        c = mix(c,uSunC*0.25+uHor*0.6,clamp(foam,0.0,1.0)*0.75);
        c = mix(c,skyCol(normalize(vec3(v.x,0.03,v.z))),1.0-exp(-pow(dist/760.0,1.45)));
        gl_FragColor = vec4(c,clamp(0.35+dep*0.55+fr+foam,0.0,1.0));
      }`}));
  scene.add(water);

  // ---------- 풀: 카메라 둘레 S미터 칸을 돌려 쓰는 인스턴스. 바람결이 들판을 훑고 지나감 ----------
  const meadow = [];
  function blades(count, S, width, height, segs, extra = '') {
    const g = new THREE.InstancedBufferGeometry(), v = [], idx = [], o = new Float32Array(count * 4);
    for (let i = 0; i <= segs; i++) { const t = i / segs; if (i < segs) v.push(-(1 - t * 0.75), t, 0, 1 - t * 0.75, t, 0); else v.push(0, 1, 0); }
    for (let i = 0; i < segs; i++) { const k = i * 2; if (i < segs - 1) idx.push(k, k + 1, k + 2, k + 1, k + 3, k + 2); else idx.push(k, k + 1, k + 2); }
    for (let i = 0; i < count * 4; i++) o[i] = rnd();
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.setIndex(idx); g.instanceCount = count;
    const uC = {value: new THREE.Vector2()};
    const mat = env(new THREE.MeshLambertMaterial({side: THREE.DoubleSide}), 'grass' + S + extra, s => {
      s.uniforms.uC = uC;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aO; uniform vec2 uC; varying vec3 vC; varying float vTip,vPulse;')
        .replace('#include <begin_vertex>', `
          const float S = ${S.toFixed(1)};
          vec2 w = S*(aO.xy + floor(uC/S - aO.xy + 0.5)); vec4 ld = landAt(w);
          float d = distance(w,cameraPosition.xz), edge = 1.0-smoothstep(S*0.36,S*0.5,distance(w,uC)), nn = texture2D(uN,w/31.0).g, al = alive(w);
          float ht = ${height.toFixed(2)}*(0.45+nn*0.75+aO.z*0.45)*edge*mix(0.5,1.0,al)*step(aO.w*0.98+0.01,ld.g*mix(0.22,1.0,al))*smoothstep(1.2,2.6,ld.r);
          float a = aO.z*37.0, wd = ${width.toFixed(3)}*(1.0+d*0.022);
          float gust = texture2D(uN,w/88.0-uT*vec2(0.030,0.018)).r, wave = smoothstep(0.42,0.8,gust);
          vec2 lean = vec2(0.86,0.5)*(0.10+wave*0.75+sin(uT*3.1+aO.w*20.0+w.x)*0.06) + vec2(cos(a),sin(a))*0.28;
          vec2 away = w-uHero.xz; float push = (1.0-smoothstep(0.3,1.5,length(away)))*step(abs(uHero.y-ld.r),1.2); lean = mix(lean,normalize(away+0.001)*1.5,push); ht *= 1.0-push*0.35;
          float t = position.y;
          vec3 transformed = vec3(w.x + cos(a)*position.x*wd*step(0.02,ht), ld.r - 0.05 + ht*t*(1.0-0.22*dot(lean,lean)*t), w.y + sin(a)*position.x*wd*step(0.02,ht));
          transformed.xz += lean*ht*t*t;
          vTip = t; vPulse = pulseAt(w);
          float cs = cloudShade(w);
          vC = ground(w,vec4(ld.r+2.0,ld.g,ld.b*0.3,ld.a),1.0)*ld.a*cs*mix(0.42,1.55,t)*(0.86+aO.z*0.3) + vec3(0.30,0.32,0.10)*wave*t*t*cs*0.55*al;`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC; varying float vTip,vPulse;').replace('#include <color_fragment>', 'diffuseColor.rgb = vC;')
        .replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); vec3 nonPerturbedNormal = normal;')
        .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vC*uSunC*pow(max(dot(normalize(vRay),uSun),0.0),5.0)*vTip*0.55 + vec3(1.0,0.75,0.3)*vPulse*vTip*1.1;');
    });
    const m = new THREE.Mesh(g, mat); m.frustumCulled = false; m.receiveShadow = true; scene.add(m); meadow.push({g, S, uC, count});
  }
  blades(78000, 46, 0.032, 0.62, 3); blades(95000, 190, 0.085, 0.72, 2, 'far');

  // 들꽃
  {
    const cnt = 9000, S = 110, g = new THREE.InstancedBufferGeometry(), v = [], idx = [], o = new Float32Array(cnt * 4); for (let i = 0; i < cnt * 4; i++) o[i] = rnd();
    for (let k = 0; k < 6; k++) { const a = k * Math.PI / 3, b = a + 0.42, c = a - 0.42; v.push(0, 0, 0, Math.cos(c) * 0.75, 0.16, Math.sin(c) * 0.75, Math.cos(a), 0.3, Math.sin(a), Math.cos(b) * 0.75, 0.16, Math.sin(b) * 0.75); const q = k * 4; idx.push(q, q + 1, q + 2, q, q + 2, q + 3); }
    g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(v.map((_, i) => i % 3 === 1 ? 1 : 0), 3)); g.setAttribute('aO', new THREE.InstancedBufferAttribute(o, 4)); g.setIndex(idx); g.instanceCount = cnt;
    const uC = {value: new THREE.Vector2()}, m = new THREE.Mesh(g, env(new THREE.MeshLambertMaterial({side: THREE.DoubleSide}), 'flower', s => {
      s.uniforms.uC = uC;
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute vec4 aO; uniform vec2 uC; varying vec3 vC;').replace('#include <begin_vertex>', `
        const float S = ${S.toFixed(1)}; vec2 w = S*(aO.xy + floor(uC/S - aO.xy + 0.5)); vec4 ld = landAt(w);
        float bed = smoothstep(0.52,0.66,texture2D(uN,w/64.0+0.37).g), on = step(aO.w+0.001,ld.g*(bed+0.05)*alive(w))*(1.0-smoothstep(S*0.38,S*0.5,distance(w,uC)))*step(2.4,ld.r), gust = smoothstep(0.42,0.8,texture2D(uN,w/88.0-uT*vec2(0.030,0.018)).r);
        float sz = 0.105*(0.7+aO.z*0.7)*(1.0+distance(w,cameraPosition.xz)*0.012)*on;
        vec3 transformed = vec3(w.x,ld.r+(0.42+aO.z*0.34)*on,w.y) + position*sz; transformed.xz += vec2(0.86,0.5)*gust*0.22;
        float h = texture2D(uN,w/150.0+0.6).r*3.0 + aO.z*0.8;
        vec3 c = h<1.35 ? vec3(0.95,0.90,0.80) : h<1.75 ? vec3(0.95,0.55,0.06) : h<2.1 ? vec3(0.42,0.22,0.85) : vec3(0.92,0.22,0.36);
        vC = mix(vec3(0.95,0.62,0.06),c,step(0.1,length(position.xz)))*ld.a*cloudShade(w);`);
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vC;').replace('#include <color_fragment>', 'diffuseColor.rgb = vC;').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize((viewMatrix*vec4(0.0,1.0,0.0,0.0)).xyz); vec3 nonPerturbedNormal = normal;').replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance = vC*0.12;');
    }));
    m.frustumCulled = false; m.receiveShadow = true; scene.add(m); meadow.push({g, S, uC, count: cnt});
  }

  // ---------- 나무 ----------
  const place = (geo, mat, list, colorOf, dep) => {
    const m = new THREE.InstancedMesh(geo, mat, list.length), o = new THREE.Object3D(), c = new THREE.Color();
    list.forEach((t, i) => { o.position.set(t.x, t.h - 0.15, t.z); o.rotation.y = t.a; o.scale.setScalar(t.s); o.updateMatrix(); m.setMatrixAt(i, o.matrix); if (colorOf) m.setColorAt(i, c.set(colorOf(t, i))); });
    m.castShadow = m.receiveShadow = true; m.frustumCulled = false; if (dep) m.customDepthMaterial = dep; scene.add(m); return m;
  };
  const pick = a => a[Math.floor(rnd() * a.length)];
  const leafy = trees.filter(t => !t.pine), pines = trees.filter(t => t.pine);
  const bark = env(new THREE.MeshStandardMaterial({color: '#6b4a34', roughness: 1, map: BARK()}), 'std');
  place(trunkGeo(5.2, 0.42), bark, leafy); place(crownGeo([[0, 5.6, 0, 2.5], [1.7, 4.7, 0.6, 1.7], [-1.5, 4.9, 0.9, 1.8], [0.2, 4.6, -1.7, 1.8], [0, 7.1, 0, 1.6]], 24, 2.3), leafMat('#ffffff'), leafy, t => t.pink ? pick(['#f7a8bf', '#f3b9c6', '#ee8fae']) : pick(['#5d8f2e', '#6fa037', '#4c7f2f', '#86a83a']), leafDepth);
  place(new THREE.CylinderGeometry(0.1, 0.32, 9, 7).translate(0, 4.5, 0), bark, pines); place(pineGeo(), leafMat('#ffffff'), pines, () => pick(['#2f6238', '#3a7040', '#28553a', '#47783c']), leafDepth);
  // 덤불
  const bush = []; for (let t = 0; t < 3000 && bush.length < 420; t++) { const b = pick(trees), a = rnd() * 6.3, r = 3 + rnd() * 6, x = b.x + Math.cos(a) * r, z = b.z + Math.sin(a) * r, h = H(x, z); if (h > 2.4 && h < 50 && !near(x, z) && roadGap(x, z) > 3.5) bush.push({x, z, h, s: 0.35 + rnd() * 0.4, a}); }
  place(crownGeo([[0, 0.9, 0, 1.5], [1.2, 0.6, 0.3, 1.1]], 16, 1.9), leafMat('#ffffff'), bush, () => pick(['#5d8f2e', '#7a9c35', '#4c7f2f']), leafDepth);
  // 바위: 윗면에 이끼
  {
    const g = new THREE.IcosahedronGeometry(1, 4), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.72 + ridge(x * 1.3 + 9, y * 1.3 + z * 1.1 + 9) * 0.55; p.setXYZ(i, x * k * 1.2, y * k * 0.85, z * k); } g.computeVertexNormals();
    place(g, env(new THREE.MeshStandardMaterial({color: '#8d857a', roughness: 1, flatShading: true}), 'rock', s => {
      s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ; varying float vU;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvQ = (instanceMatrix*vec4(position,1.0)).xyz; vU = normalize(mat3(instanceMatrix)*normal).y;');
      s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vQ; varying float vU;').replace('#include <color_fragment>', 'float rn = texture2D(uN,vQ.xz/4.0+vQ.y*0.21).a; diffuseColor.rgb *= 0.6+rn*0.7; diffuseColor.rgb = mix(diffuseColor.rgb,vec3(0.16,0.25,0.04),smoothstep(0.45,0.8,vU+(rn-0.5)*0.7)*0.85*alive(vQ.xz));');
    }), rocks);
  }
  return {sky, meadow, trees};
}

// ---------- 나무 부품 ----------
const canvasTex = (n, draw, srgb = true) => { const c = document.createElement('canvas'); c.width = c.height = n; draw(c.getContext('2d'), n); const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; if (srgb) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t; };
export {canvasTex};
function BARK() { return canvasTex(128, (g, n) => { g.fillStyle = '#d8cfc4'; g.fillRect(0, 0, n, n); for (let i = 0; i < 90; i++) { g.strokeStyle = `rgba(${40 + rnd() * 60},${30 + rnd() * 40},25,${0.2 + rnd() * 0.4})`; g.lineWidth = 1 + rnd() * 3; const x = rnd() * n; g.beginPath(); g.moveTo(x, rnd() * n); g.lineTo(x + rnd() * 8 - 4, rnd() * n); g.stroke(); } }); }
const leafTex = canvasTex(256, (g, n) => { for (let i = 0; i < 85; i++) { const a = rnd() * 6.3, r = Math.sqrt(rnd()) * n * 0.39, l = 150 + rnd() * 105; g.save(); g.translate(n / 2 + Math.cos(a) * r, n / 2 + Math.sin(a) * r); g.rotate(rnd() * 6.3); g.fillStyle = `rgb(${l},${l},${l})`; g.beginPath(); g.ellipse(0, 0, 17, 8, 0, 0, 7); g.fill(); g.restore(); } });
// 황폐한 땅의 나무: 잎 카드 대부분을 한 점으로 접어 앙상한 가지만 남김
const WILT = 'float al = 1.0;\n#ifdef USE_INSTANCING\nal = alive(instanceMatrix[3].xz); if(fract(sin(float(gl_VertexID/4)*12.9898+instanceMatrix[3].x)*43758.5453) > 0.05+0.96*al) transformed = vec3(0.0,1.0,0.0);\n#endif\n';
const SWAY = 'transformed.xz += vec2(0.86,0.5)*sin(uT*1.6+transformed.y*0.5+transformed.x*0.8+instanceMatrix[3].x*0.2)*0.035*transformed.y*smoothstep(1.0,4.0,transformed.y);';
export const leafDepth = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide});
leafDepth.onBeforeCompile = s => { Object.assign(s.uniforms, U); s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + COMMON).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + WILT); };
export function leafMat(color, glow = 0) {
  return env(new THREE.MeshLambertMaterial({color, map: leafTex, alphaTest: 0.5, side: THREE.DoubleSide}), 'leaf' + glow, s => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nattribute float aD; varying float vD,vAl;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvD = aD;\n#ifdef USE_INSTANCING\n' + SWAY + '\n#endif\n' + WILT + 'vAl = al;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vD,vAl;').replace('#include <color_fragment>', '#include <color_fragment>\ndiffuseColor.rgb = mix(vec3(0.27,0.17,0.085)*(0.5+dot(diffuseColor.rgb,vec3(0.3,0.6,0.1))),diffuseColor.rgb,vAl);').replace('#include <normal_fragment_begin>', 'vec3 normal = normalize(vNormal); vec3 nonPerturbedNormal = normal;')
      .replace('#include <emissivemap_fragment>', `diffuseColor.rgb *= mix(0.34,1.12,vD); totalEmissiveRadiance = diffuseColor.rgb*uSunC*pow(max(dot(normalize(vRay),uSun),0.0),4.0)*0.32 + diffuseColor.rgb*${glow.toFixed(2)}*(0.35+uGlow);`);
  });
}
// 잎 뭉치: 구 표면에 잎 카드를 흩뿌리고, 법선은 구 바깥쪽으로 둬서 폭신하게 보이게 함
export function crownGeo(balls, per, size) {
  const P = [], Nn = [], T = [], D = [], I = [], q = new THREE.Quaternion(), n = new THREE.Vector3(), c = new THREE.Vector3(), v = new THREE.Vector3(), e = new THREE.Euler();
  const cy = balls.reduce((s, b) => s + b[1], 0) / balls.length, top = Math.max(...balls.map(b => b[1] + b[3])), low = Math.min(...balls.map(b => b[1] - b[3]));
  for (const [bx, by, bz, br] of balls) for (let i = 0; i < per; i++) {
    const y = 1 - 2 * (i + 0.5) / per, r = Math.sqrt(1 - y * y), a = i * 2.39996 + bx; n.set(Math.cos(a) * r, y, Math.sin(a) * r); const k = br * (0.72 + rnd() * 0.28); c.set(bx, by, bz).addScaledVector(n, k);
    q.setFromEuler(e.set(rnd() * 6.3, rnd() * 6.3, rnd() * 6.3)); const s = size * (0.75 + rnd() * 0.5) / 2, at = P.length / 3;
    for (const [x, z] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) { v.set(x * s, z * s, 0).applyQuaternion(q).add(c); P.push(v.x, v.y, v.z); const m = v.clone().sub(new THREE.Vector3(bx, by, bz)).normalize().add(new THREE.Vector3(bx, by - cy, bz).multiplyScalar(0.12)).normalize(); Nn.push(m.x, m.y, m.z); T.push((x + 1) / 2, (z + 1) / 2); D.push(clamp((v.y - low) / (top - low) * 0.75 + (n.y + 1) * 0.16, 0, 1)); }
    I.push(at, at + 1, at + 2, at, at + 2, at + 3);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(T, 2)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 1)); g.setIndex(I); return g;
}
function pineGeo() { const b = []; for (let i = 0; i < 8; i++) { const y = 2.2 + i * 1.05, r = 2.35 * (1 - i / 8.6), n = Math.max(1, Math.round(r * 3.2)); for (let k = 0; k < n; k++) { const a = k / n * 6.283 + i; b.push([Math.cos(a) * r * 0.62, y - r * 0.12, Math.sin(a) * r * 0.62, 0.42 + r * 0.14]); } } return crownGeo(b, 4, 1.45); }
export function trunkGeo(h, r) { // 뿌리가 벌어지고 가지가 갈라지는 줄기
  const V = (x, y, z) => new THREE.Vector3(x, y, z), tube = (pts, r0, r1, seg = 8) => { const c = new THREE.CatmullRomCurve3(pts), g = new THREE.TubeGeometry(c, seg, 1, 8), p = g.attributes.position; for (let i = 0; i <= seg; i++) { const o = c.getPointAt(i / seg), k = lerp(r0, r1, (i / seg) ** 0.6); for (let j = 0; j <= 8; j++) { const q = i * 9 + j; p.setXYZ(q, o.x + (p.getX(q) - o.x) * k, o.y + (p.getY(q) - o.y) * k, o.z + (p.getZ(q) - o.z) * k); } } g.computeVertexNormals(); return g; };
  const parts = [tube([V(0, -0.3, 0), V(h * 0.03, h * 0.35, 0), V(-h * 0.02, h * 0.7, h * 0.02), V(0, h * 1.1, 0)], r * 1.25, r * 0.4)];
  for (let i = 0; i < 4; i++) { const a = i * 1.7 + 0.4, y = h * (0.5 + i * 0.08); parts.push(tube([V(0, y, 0), V(Math.cos(a) * h * 0.14, y + h * 0.14, Math.sin(a) * h * 0.14), V(Math.cos(a) * h * 0.32, y + h * 0.27, Math.sin(a) * h * 0.32)], r * 0.5, r * 0.15, 5)); }
  for (let i = 0; i < 5; i++) { const a = i * 1.257; parts.push(tube([V(0, r * 1.8, 0), V(Math.cos(a) * r * 1.4, r * 0.5, Math.sin(a) * r * 1.4), V(Math.cos(a) * r * 3, -r * 0.4, Math.sin(a) * r * 3)], r * 0.65, r * 0.18, 4)); }
  return mergeGeometries(parts);
}
export {BARK};
