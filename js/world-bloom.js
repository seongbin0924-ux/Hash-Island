// 큰 나무가 자라는 연출: 씨앗에서 새싹, 어린나무, 큰 나무까지 땅에서부터 이어지며 자라는 셰이더, 흙과 먼지, 꽃이 필 때의 빛, 장면을 따라가는 소리
// 원칙: 어떤 정점도 공중에서 생기지 않는다. 나무 전체가 밑동(aO)에서 부풀듯 커지고(S), 굵기와 가지는 줄기에서부터 차례로 나오며, 잎은 늘 제 가지(aS.xyz)에 붙어 있다.
import * as THREE from 'three';
import {U, env, rnd, rnd2, skip} from './world-map.js';

const {smoothstep, clamp} = THREE.MathUtils;
const put = (g, A) => (g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 4)), g), feet = (g, x = 0, z = 0) => (g.setAttribute('aO', new THREE.Float32BufferAttribute(Array.from({length: g.attributes.position.count}, () => [x, z]).flat(), 2)), g);

// 줄기: 정점마다 가지 한가운데 점(aS.xyz)과 밑동에서부터의 길이(aS.w, 0~1)를 갖는다. 길이가 적힌 도형(world-flora.js의 tube에 s0를 준 것)은 그대로 쓰고, 없으면 (0, 0)을 지나는 곧은 기둥으로 봄
// aS.w가 음수면 밑동에 붙은 판뿌리(줄기 굵기를 따라 커짐), -10보다 작으면 땅 위로 기어가는 뿌리(제자리에서 바깥으로 뻗음)
export function sproutWood(g, x = 0, z = 0) { // x, z: 이 나무의 밑동(야자처럼 한 무리에 여러 그루일 때)
  const p = g.attributes.position; let a = g.attributes.aS, top = 0;
  if (!a) { const A = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i); A.push(0, y, 0, Math.max(0, y)); } put(g, A); a = g.attributes.aS; }
  for (let i = 0; i < a.count; i++) top = Math.max(top, a.getW(i)); for (let i = 0; i < a.count; i++) if (a.getW(i) > 0) a.setW(i, a.getW(i) / top);
  return feet(g, x, z);
}
// 잎: per개 정점이 잎 한 장. 가장 가까운 가지(wood)에 매달려 있다가, 그 가지가 자라면 움트고 때가 되면 활짝 펴짐. hinge: 야자 잎은 줄기 꼭대기의 밑동에서 펼쳐짐
export function sproutLeaf(g, per = 4, hinge = false, wood = null) {
  const p = g.attributes.position, A = [], C = []; g.computeBoundingBox(); const {min, max} = g.boundingBox, H = max.y - min.y, R = Math.max(max.x - min.x, max.z - min.z) / 2, cx = (max.x + min.x) / 2, cz = (max.z + min.z) / 2;
  const old = g.userData.old; if (old) skip(old); const pick = old ? rnd2 : rnd; // 잎 수가 바뀌어도 뒤에 놓이는 것들의 자리가 그대로이도록
  const N = [], w = wood?.attributes.aS; if (w && !hinge) { let last = ''; for (let i = 0; i < w.count; i++) { const k = `${w.getX(i).toFixed(2)},${w.getY(i).toFixed(2)},${w.getZ(i).toFixed(2)}`; if (k === last || w.getW(i) < 0.12 || w.getY(i) < min.y - H * 0.35) continue; last = k; N.push(w.getX(i), w.getY(i), w.getZ(i), w.getW(i)); } }
  for (let i = 0; i < p.count; i += per) {
    const n = hinge ? 3 : per; let x = 0, y = 0, z = 0; for (let j = 0; j < n; j++) { x += p.getX(i + j) / n; y += p.getY(i + j) / n; z += p.getZ(i + j) / n; }
    const b = clamp((Math.hypot(x - cx, z - cz) / R * 0.5 + (y - min.y) / H * 0.5) * 0.78 + pick() * 0.22, 0, 1); let q = [x, y, z, 0], best = 1e9; // b: 꽃이 피는 차례(안쪽에서 바깥으로)
    for (let j = 0; j < N.length; j += 4) { const d = (N[j] - x) ** 2 + (N[j + 1] - y) ** 2 * 1.3 + (N[j + 2] - z) ** 2; if (d < best) { best = d; q = [N[j], N[j + 1], N[j + 2], N[j + 3]]; } }
    for (let j = 0; j < per; j++) { A.push(...q); C.push(x, y, z, b); }
  }
  g.setAttribute('aC', new THREE.Float32BufferAttribute(C, 4)); put(g, A); return g.attributes.aO ? g : feet(g);
}
// 셰이더 조각. uGrow 0→0.62에 씨앗에서 다 자란 나무까지(gq 0→1), 0.62→1에 꽃과 잎이 활짝 핌
export const growHead = `attribute vec4 aS; attribute vec2 aO; uniform float uGrow; varying float vNew;
  float gq(){ return clamp(uGrow/0.62,0.0,1.0); } float gS(){ return pow(gq(),1.3); } float gThin(){ return mix(0.40,1.0,gq()); } float gFront(){ return mix(0.38,1.60,pow(gq(),0.65)); }
  // 나무 위의 한 점이 지금 있는 자리: 밑동에서부터 커지고, 어린 줄기는 끝이 천천히 원을 그리며 흔들림
  vec3 gAt(vec3 c){ vec3 o = vec3(aO.x,0.0,aO.y), r = (c-o)*gS(); float soft = 1.0-gq(), h = max(r.y,0.0); r.xz += vec2(cos(gq()*30.0+aO.x),sin(gq()*26.0+aO.y))*soft*soft*h*0.13; return o+r; }`;
export const growBody = (wood, hinge) => wood ? `{ vec3 rad = transformed-aS.xyz; float q = gq();
    if(aS.w<-9.0){ float t = -10.0-aS.w, reach = pow(q,1.1)*1.6, k = clamp((reach-t)/0.6,0.0,1.0); transformed = aS.xyz+vec3(0.0,aO.x*gS()*gThin(),0.0)+rad*pow(k,0.8)*mix(0.10,1.0,q); transformed.y -= (1.0-k)*0.03; vNew = (1.0-k)*0.6; }
    else if(aS.w<0.0){ float s = gS()*gThin(); transformed = vec3(aO.x,0.0,aO.y)+((aS.xyz-vec3(aO.x,0.0,aO.y))+rad*smoothstep(0.02,0.35,q))*s; vNew = (1.0-smoothstep(0.1,0.6,q))*0.5; }
    else { float k = clamp((gFront()-aS.w)/0.55,0.0,1.0); transformed = gAt(aS.xyz)+rad*gS()*gThin()*pow(k,0.72); vNew = max(1.0-smoothstep(0.05,0.45,q),(1.0-smoothstep(0.0,0.8,k))*0.9*step(q,0.999)); } }`
  : `{ float q = gq(), hs = fract(sin(dot(aC.xyz,vec3(12.99,78.23,37.72)))*43758.5), born = ${hinge ? '1.0' : 'smoothstep(0.02,0.12,gFront()-aS.w-hs*0.10)*smoothstep(0.0,0.10,smoothstep(0.03,0.12,q)*0.45+q*0.70-hs)'}, bl = smoothstep(0.0,0.13,uGrow-0.60-aC.w*0.26);
    vec3 card = transformed-aC.xyz; float size = pow(gS(),${hinge ? '0.92' : '0.74'})*born*mix(${hinge ? '0.86' : '0.74'},1.0,bl)*(1.0+0.30*sin(bl*3.1416)); vNew = 1.0-bl;
    ${hinge ? 'transformed = gAt(aC.xyz)+card*size;' : 'transformed = gAt(aS.xyz)+(aC.xyz-aS.xyz)*gS()*born*mix(0.80,1.0,bl)+card*size;'} }`;
export function growDepth(grow, wood, map, hinge) { // 그림자도 자란 만큼만
  const m = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: map ?? null, alphaTest: map ? 0.5 : 0, side: map ? THREE.DoubleSide : THREE.FrontSide});
  m.onBeforeCompile = s => { s.uniforms.uGrow = grow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + growHead + (wood ? '' : 'attribute vec4 aC;')).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + growBody(wood, hinge)); };
  m.customProgramCacheKey = () => 'growdepth' + wood + !!map + !!hinge; return m;
}

// 나무가 솟는 연출의 때(0→1). 카메라(world.js), 빛과 돌조각, 소리가 모두 이 값을 같이 씀
export const BEAT = {seed: 0.045, sprout: 0.11, low: 0.505, peak: 0.565}; // 씨앗이 흙에 닿음, 새싹이 섬, 다 자라 숨을 고름, 꽃이 핌
export const growth = t => 0.62 * (1 - (1 - clamp((t - 0.10) / 0.42, 0, 1) ** 1.5) ** 1.35) + 0.38 * (1 - (1 - clamp((t - BEAT.peak + 0.012) / 0.20, 0, 1)) ** 2); // 나무가 다 자란 뒤 숨을 고르고 꽃이 안쪽에서 바깥으로 핌

const chip = () => { const g = new THREE.IcosahedronGeometry(0.34, 1), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.75 + 0.45 * Math.abs(Math.sin(x * 23 + y * 41 + z * 17)); p.setXYZ(i, x * k * 1.4, y * k * 0.7, z * k); } g.computeVertexNormals(); return g; }; // 흙덩이
// 떡잎: 흙을 밀고 올라온 줄기 끝에 마주 난 잎 두 장. 나무가 자라면 여느 나무처럼 시들어 떨어짐
const seedling = () => { const P = [], K = [], I = [], leaf = (a, n0) => { for (let i = 0; i <= 8; i++) for (let j = -2; j <= 2; j++) { const t = i / 8, w = Math.sin(Math.PI * Math.min(1, t * 0.92 + 0.06)) ** 0.7 * 0.36, x = t, z = j / 2 * w, y = -Math.abs(j / 2) * w * -0.35 - t * t * 0.22; P.push(x * Math.cos(a) - z * Math.sin(a), y, x * Math.sin(a) + z * Math.cos(a)); K.push(a, 1 - Math.abs(j) * 0.18); if (i < 8 && j < 2) { const q = n0 + i * 5 + j + 2; I.push(q, q + 5, q + 1, q + 1, q + 5, q + 6); } } };
  leaf(0.4, 0); leaf(0.4 + Math.PI, 45); for (let i = 0; i <= 6; i++) for (let j = 0; j < 6; j++) { const a = j / 6 * Math.PI * 2; P.push(Math.cos(a), i / 6 - 1, Math.sin(a)); K.push(9, 0.7); if (i < 6) { const q = 90 + i * 6 + j, r = 90 + i * 6 + (j + 1) % 6; I.push(q, q + 6, r, r, q + 6, r + 6); } }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('aL', new THREE.Float32BufferAttribute(K, 2)); g.setIndex(I); return g; };
// 나무 곁에서 일어나는 일: 빛나는 씨앗이 흙으로 내려앉고 → 떡잎이 흙을 밀고 올라오고 → 뿌리가 뻗는 곳마다 흙이 조금 들썩이고 → 꽃이 필 때 꽃잎이 가지에서 흩날리고 새가 날아오름
export function buildRite(scene) {
  const own = {uP: {value: 0}, uHt: {value: 25}, uCol: {value: new THREE.Color()}, uPk: {value: BEAT.peak}}, uniforms = {...U, ...own}, g = new THREE.Group(); g.visible = false; scene.add(g);
  const seed = {uOpen: {value: 0}, uTall: {value: 0}, uStem: {value: 1}}, opt = o => new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o}), rand = (n, k) => new THREE.InstancedBufferAttribute(new Float32Array(n * k).map(() => rnd()), k);
  const N = 2400, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).map(() => rnd()), 3)); geo.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(N).map((_, i) => i / N), 1));
  const dots = new THREE.Points(geo, opt({
    vertexShader: `uniform float uP,uHt,uT,uPk; attribute float aK; varying float a,w; void main(){ vec3 s = position, q; float l;
      if(aK<0.05){ l = clamp(uP/0.045,0.0,1.0); float r = 0.03+0.16*s.x*s.x, an = s.y*6.283+uT*1.5; q = vec3(cos(an)*r,0.45+2.3*(1.0-l*l)+(s.z-0.5)*0.22*s.x,sin(an)*r); q.y += s.z*0.8*step(0.6,s.x)*(1.0-l); a = (1.0-smoothstep(0.92,1.0,l))*0.55*smoothstep(0.0,0.25,l); }
      else if(aK<0.085){ float an = s.y*6.283+sin(uT*0.23+s.x*30.0)*0.35, r = 2.4+s.x*9.0; q = vec3(cos(an)*r,0.7+s.z*2.6+sin(uT*0.7+s.y*40.0)*0.35,sin(an)*r); a = smoothstep(0.08,0.2,uP)*(1.0-smoothstep(0.52,0.62,uP))*pow(0.5+0.5*sin(uT*1.7+s.z*50.0),2.0)*0.7; } // 반딧불이
      else if(aK<0.86){ q = vec3(0.0); a = 0.0; }
      else { l = clamp((uP-uPk-s.x*0.10)/0.40,0.0,1.0); float an = s.y*6.283, r = uHt*(0.12+0.34*sqrt(s.x)); q = vec3(cos(an)*r*(1.0+l*0.5),uHt*(0.55+0.4*s.z)-l*uHt*0.22,sin(an)*r*(1.0+l*0.5)); q.xz += vec2(sin(uT+s.x*20.0),cos(uT*0.8+s.y*20.0))*l; a = step(0.001,l)*sin(l*3.1416)*0.6; } // 꽃에서 떨어지는 빛가루
      w = fract(aK*77.7); vec4 v = modelViewMatrix*vec4(q,1.0); gl_PointSize = clamp((aK<0.05 ? 150.0+w*200.0 : 90.0+w*130.0)/-v.z,1.5,22.0)*(0.4+0.6*a); a *= (0.75+0.25*sin(uT*9.0+w*50.0))*(aK<0.05 ? 1.0 : smoothstep(2.0,7.0,-v.z)); gl_Position = projectionMatrix*v; }`,
    fragmentShader: 'uniform vec3 uCol; varying float a,w; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float c = smoothstep(1.0,0.0,d); gl_FragColor = vec4(mix(uCol,vec3(1.0,0.80,0.42),0.6+w*0.4)*(c*c*0.9+smoothstep(0.35,0.0,d)*1.5)*a,1.0); }'}));
  const sprout = new THREE.Mesh(seedling(), new THREE.ShaderMaterial({uniforms: {...uniforms, ...seed}, side: THREE.DoubleSide, vertexShader: `uniform float uOpen,uTall,uStem; attribute vec2 aL; varying float v; void main(){ vec3 p; v = aL.y;
      if(aL.x>8.0) p = vec3(position.x*0.016*min(1.0,uTall*4.0)*uStem,0.42*uTall+position.y*0.55*uTall,position.z*0.016*min(1.0,uTall*4.0)*uStem);
      else { float L = 0.30*min(1.0,uTall*1.6), lift = mix(1.45,0.35,uOpen); vec2 f = vec2(cos(aL.x),sin(aL.x)); float out0 = dot(position.xz,f), side = dot(position.xz,vec2(-f.y,f.x)); vec2 q = vec2(out0*cos(lift)-position.y*sin(lift),out0*sin(lift)+position.y*cos(lift)); p = vec3(f.x*q.x-f.y*side*(0.3+0.7*uOpen),q.y,f.y*q.x+f.x*side*(0.3+0.7*uOpen))*L; p.y += 0.42*uTall; v *= 0.8+0.35*out0; }
      gl_Position = projectionMatrix*modelViewMatrix*vec4(p,1.0); }`, fragmentShader: 'uniform vec3 uSunC,uMid; varying float v; void main(){ gl_FragColor = vec4(vec3(0.34,0.55,0.13)*v*(uSunC*0.35+uMid*0.6+0.30),1.0); }'})); sprout.position.y = 0.42;
  // 꽃이 필 때 땅을 낮게 훑고 나가며 섬을 깨우는 빛
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), opt({vertexShader: 'uniform float uP,uPk; varying float h; void main(){ h = position.y; float l = clamp((uP-uPk)/0.26,0.0,1.0), r = 3.0+118.0*(1.0-pow(1.0-l,1.8)); gl_Position = projectionMatrix*modelViewMatrix*vec4(position.x*r,position.y*(5.0-l*2.0)-2.0,position.z*r,1.0); }',
    fragmentShader: 'uniform float uP,uPk; uniform vec3 uCol; varying float h; void main(){ float l = clamp((uP-uPk)/0.26,0.0,1.0); gl_FragColor = vec4(mix(uCol,vec3(1.0,0.92,0.72),0.45)*pow(1.0-h,2.4)*step(0.001,l)*pow(1.0-l,1.4)*0.42,1.0); }'}));
  // 새싹이 트고 뿌리가 뻗을 때 들썩이는 흙덩이와 낮은 흙먼지
  const RN = 170, rocks = new THREE.InstancedMesh(chip(), env(new THREE.MeshStandardMaterial({color: '#46301f', roughness: 1}), 'b0'), RN), R = Array.from({length: RN}, (_, i) => { const a = rnd() * 6.283, k = rnd(), j = rnd(), v = rnd(), o = rnd(), s = rnd(), w = rnd() * 9, early = i % 3 === 0; return early ? {a, r: 0.05 + k * 0.22, t: BEAT.seed + j * 0.05, v: 0.7 + v * 1.1, o: 0.3 + o * 0.9, s: 0.05 + s * 0.09, w} : {a, r: 0.7 + k * 1.7, t: 0.16 + k * 0.24 + j * 0.05, v: 0.8 + v * 1.4, o: 0.2 + o * 0.8, s: 0.08 + s * s * 0.16, w}; }), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(); rocks.material.defines = {...rocks.material.defines, SOUL: ''}; rocks.castShadow = true;
  const PN = 90, pg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); pg.instanceCount = PN; pg.setAttribute('aO', rand(PN, 4));
  const dust = new THREE.Mesh(pg, opt({blending: THREE.NormalBlending, vertexShader: `uniform float uP; attribute vec4 aO; varying vec2 v; varying float a; void main(){ v = uv-0.5; float b = aO.w<0.25 ? 0.045 : 0.14+aO.w*0.26, big = aO.w<0.25 ? 0.22 : 1.0, l = clamp((uP-b)/0.13,0.0,1.0), e = 1.0-pow(1.0-l,3.0), an = aO.x*6.283, r = (0.8+aO.y*2.0+e*1.6)*big; a = step(0.001,l)*pow(1.0-l,1.5)*0.20; vec4 q = modelViewMatrix*vec4(cos(an)*r,0.45+e*(0.2+aO.z*0.6)*big,sin(an)*r,1.0); q.xy += position.xy*(0.8+e*1.9)*(0.6+aO.z*0.7)*big; gl_Position = projectionMatrix*q; }`,
    fragmentShader: 'uniform vec3 uMid,uSunC; varying vec2 v; varying float a; void main(){ float d = 1.0-smoothstep(0.05,0.5,length(v)); gl_FragColor = vec4(vec3(0.62,0.53,0.45)*(uMid*0.75+uSunC*0.35+0.06),d*d*a); }'}));
  // 꽃이 필 때 가지에서 흩날려 내려앉는 꽃잎
  const FN = 1300, fg = new THREE.InstancedBufferGeometry().copy(new THREE.CircleGeometry(0.12, 8).scale(1, 0.62, 1)); fg.instanceCount = FN; fg.setAttribute('aO', rand(FN, 4));
  const petals = new THREE.Mesh(fg, opt({transparent: false, depthWrite: true, blending: THREE.NormalBlending, vertexShader: `uniform float uP,uT,uHt,uPk; uniform vec3 uCol,uSunC,uMid; attribute vec4 aO; varying vec3 c; void main(){ float an = aO.x*6.283, sp = uT*(2.0+aO.z*3.0)+aO.x*40.0, k, on; vec3 q;
      float l = clamp((uP-uPk-aO.w*0.16)/(1.0-uPk-0.16),0.0,1.0), r = uHt*(0.10+0.36*sqrt(aO.y))+l*(3.0+aO.z*9.0); q = vec3(cos(an)*r+sin(sp*0.4)*1.2,uHt*(0.42+aO.z*0.5)*(1.0-l*l*0.35)-l*uHt*0.5*aO.w,sin(an)*r+cos(sp*0.35)*1.2); q.y = max(q.y,0.2); on = step(0.001,l)*(1.0-smoothstep(0.92,1.0,l));
      vec3 p = position*(0.8+aO.z*0.9)*smoothstep(0.0,0.2,on); p = vec3(p.x*cos(sp),p.x*sin(sp)*0.8+p.y*0.5,p.y*cos(sp*0.7)); c = mix(uCol,vec3(1.0,0.95,0.86),fract(aO.y*7.0)*0.55)*(uSunC*0.5+uMid*0.6+0.14); vec4 mv = modelViewMatrix*vec4(q,1.0); gl_Position = projectionMatrix*modelViewMatrix*vec4(q+p*smoothstep(1.5,7.0,-mv.z),1.0); }`, fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c,1.0); }'}));
  // 빛새: 나무에서 날아올라 섬을 돌며 흩어짐
  const BN = 26, bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.7, 0, 0, -0.5, 1.5, 0, -0.35, 0, 0, 0.7, -1.5, 0, -0.35, 0, 0, -0.5], 3)); bg.instanceCount = BN; bg.setAttribute('aO', rand(BN, 4));
  const birds = new THREE.Mesh(bg, opt({vertexShader: `uniform float uP,uT,uHt,uPk; attribute vec4 aO; varying float a; vec3 path(float l){ float an = aO.x*6.283+l*(3.5+aO.y*2.0), r = 3.0+l*(22.0+aO.z*34.0); return vec3(cos(an)*r,uHt*(0.62+aO.y*0.2)+l*(10.0+aO.w*26.0),sin(an)*r); }
      void main(){ float l = clamp((uP-uPk-aO.z*0.05)/0.40,0.0,1.0); vec3 q = path(l), f = normalize(path(l+0.01)-q), s = normalize(cross(vec3(0.0,1.0,0.0),f)), u = cross(f,s), p = position*(0.15+aO.w*0.11); p.y += abs(p.x)*sin(uT*9.0+aO.x*30.0)*0.75; a = step(0.001,l)*(1.0-smoothstep(0.7,1.0,l)); gl_Position = projectionMatrix*modelViewMatrix*vec4(q+(s*p.x+u*p.y+f*p.z)*step(0.001,a),1.0); }`, fragmentShader: 'uniform vec3 uCol; varying float a; void main(){ gl_FragColor = vec4(mix(uCol,vec3(1.0,0.92,0.7),0.6)*0.8*a,1.0); }'}));
  for (const m of [dots, sprout, ring, rocks, dust, petals, birds]) { m.frustumCulled = false; m.renderOrder = 6; g.add(m); }
  return {
    start(x, y, z, h, tint) { g.position.set(x, y, z); own.uHt.value = h; own.uCol.value.set(tint); own.uP.value = 0; g.visible = true; },
    set(t, eye) { // eye: 카메라. 코앞의 돌은 작아져서 화면을 가리지 않음
      own.uP.value = t; seed.uTall.value = smoothstep(t, BEAT.seed, BEAT.sprout) * (1 - smoothstep(t, 0.175, 0.225)); seed.uStem.value = 1 - smoothstep(t, 0.15, 0.175); seed.uOpen.value = smoothstep(t, 0.075, 0.125); sprout.visible = seed.uTall.value > 0.001; rocks.visible = t > BEAT.seed && t < 0.62; if (!rocks.visible) return;
      R.forEach((q, i) => { const land = q.v / 5, s = Math.min(land, Math.max(0, t - q.t) * 15), y = 0.36 - Math.max(0, q.r - 1.9) * 0.4 + q.v * s - 5 * s * s, k = t <= q.t ? 0.001 : q.s * Math.min(1, s * 14) * (1 - smoothstep(t, 0.54, 0.61)), o = q.r + q.o * s; P.set(Math.cos(q.a) * o, y, Math.sin(q.a) * o); const near = eye ? clamp((Math.hypot(P.x + g.position.x - eye.x, P.y + g.position.y - eye.y, P.z + g.position.z - eye.z) - 0.8) / 1.5, 0.001, 1) : 1; rocks.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(s * q.w, s * 5, q.w)), S.setScalar(k * near))); }); rocks.instanceMatrix.needsUpdate = true;
    }, stop() { g.visible = false; },
  };
}
export const quake = t => (t < BEAT.peak ? 0.010 * smoothstep(t, 0.16, 0.40) * (1 - smoothstep(t, 0.44, BEAT.low)) : 0.045 * Math.exp(-(t - BEAT.peak) * 24)); // 땅울림의 세기

// 나무가 솟는 소리. 미리 예약하지 않고 장면의 진행(t)을 따라가므로 그림과 어긋나지 않음
export function buildScore(ac, out, wet, music) {
  if (!ac) return {start() {}, set() {}, stop() {}};
  const noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  let live = null, last = 0;
  const hiss = (type, f, q) => { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; v.gain.value = 0; s.connect(l).connect(v).connect(live.g); s.start(); live.on.push(s); return {l, v}; };
  const boom = v => { const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime; o.frequency.setValueAtTime(120, a); o.frequency.exponentialRampToValueAtTime(34, a + 0.5); g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(0.0004, a + 1.8); o.connect(g); g.connect(out); g.connect(wet); o.start(a); o.stop(a + 1.9); };
  const crash = v => { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(), a = ac.currentTime; s.buffer = noise; l.type = 'highpass'; l.frequency.setValueAtTime(2600, a); l.frequency.linearRampToValueAtTime(6000, a + 2.6); g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(0.0004, a + 2.8); s.connect(l).connect(g); g.connect(out); g.connect(wet); s.start(a); s.stop(a + 2.9); };
  const cues = []; [[BEAT.seed, 62], [0.062, 69], [0.085, 74], [BEAT.sprout, 78]].forEach(([t, m], i) => cues.push([t, () => { if (!i) boom(0.12); music.play('box', m, 0, 0.7, 2); music.play('harp', m - 12, 0.02, 0.4, 1.6); }])); // 씨앗이 내려앉고 새싹이 트는 소리
  for (let t = 0.21, gap = 0.045; t < 0.51; t += gap, gap = Math.max(0.0085, gap * 0.87)) { const v = 0.05 + (t - 0.2) * 0.42; cues.push([t, () => music.hit('drum', 0, v)]); } // 점점 빨라지는 북
  for (let i = 0; i < 22; i++) cues.push([0.26 + 0.245 * (1 - (1 - i / 22) ** 1.5), () => music.play('harp', music.midi(music.theme, i - 5), 0, 0.35 + i * 0.022, 0.8)]); // 타고 오르는 하프
  cues.push([BEAT.peak, () => { // 꽃이 피는 순간: 큰 북, 심벌, 넓은 화음, 이어서 "편지의 노래" 첫 소절
    boom(0.34); crash(0.11); music.strings([38, 45, 50, 57, 62, 66, 69, 74], 0, 2.9, 2.6); [74, 78, 81, 86, 90].forEach((m, i) => music.play('box', m, 0.06 + i * 0.07, 0.8, 2));
    const s = music.theme, B = 60 / 116, C = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 59, 62], [50, 57, 62, 66]]; for (let n = 0; n < 4; n++) { const t = 0.35 + n * 3 * B; if (n) music.strings(C[n], t, 2.1, 3 * B); music.play('felt', C[n][0] - 12, t, 0.9, 2); for (const e of s.ta[n]) { const m = music.midi(s, e.n); music.play('flute', m + 12, t + e.t * B, 0.95, e.l * B); music.play('cello', m, t + e.t * B, 1.15, e.l * B); music.play('box', m + 12, t + e.t * B, 0.5, 1.5); } }
  }]);
  return {
    start() { this.stop(); live = {g: ac.createGain(), on: []}; live.g.connect(out); live.g.connect(wet); live.low = hiss('lowpass', 95, 0.7); live.rise = hiss('bandpass', 300, 1.4); live.wood = hiss('bandpass', 620, 7); live.f = ac.createBiquadFilter(); live.f.type = 'lowpass'; live.f.frequency.value = 160; live.v = ac.createGain(); live.v.gain.value = 0; live.f.connect(live.v).connect(live.g); for (const [m, c] of [[38, 0], [45, 4], [50, -5], [57, 5], [62, -7], [62, 8]]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 440 * 2 ** ((m - 69) / 12); o.detune.value = c; o.connect(live.f); o.start(); live.on.push(o); } last = 0; music.duck(0, 0.5); },
    set(t) {
      if (!live) return; const n = ac.currentTime, k = 0.05, breath = 1 - smoothstep(t, BEAT.low + 0.018, BEAT.low + 0.032), to = (p, v) => p.setTargetAtTime(v, n, k); // breath: 꽃이 피기 직전의 고요
      to(live.low.v.gain, 0.55 * smoothstep(t, 0.12, 0.3) * breath); to(live.wood.v.gain, 0.28 * smoothstep(t, 0.15, 0.25) * breath * (0.35 + 0.65 * Math.max(0, Math.sin(t * 210) * Math.sin(t * 77)))); to(live.wood.l.frequency, 420 + 500 * t + 160 * Math.sin(t * 130));
      to(live.rise.v.gain, 0.20 * smoothstep(t, 0.3, BEAT.low) ** 2 * breath); to(live.rise.l.frequency, 300 + 3600 * smoothstep(t, 0.25, BEAT.low) ** 2); to(live.v.gain, (0.02 + 0.075 * smoothstep(t, 0.04, 0.48)) * breath); to(live.f.frequency, 160 + 1900 * smoothstep(t, 0.1, BEAT.low) ** 2);
      for (const [c, f] of cues) if (last < c && t >= c) f(); last = t; if (t > 0.9) music.duck(1, 1.5);
    },
    stop() { if (!live) return; const l = live; live = null; l.g.gain.setTargetAtTime(0, ac.currentTime, 0.2); for (const s of l.on) s.stop(ac.currentTime + 1.2); setTimeout(() => l.g.disconnect(), 1500); music.duck(1, 1); },
  };
}
