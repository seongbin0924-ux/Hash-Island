// 큰 나무가 자라는 연출: 뿌리가 땅을 가르고 가지가 제 길을 따라 뻗는 셰이더, 돌조각·먼지·빛, 장면을 따라가는 소리
// 나무의 모든 정점은 기준점(aS.xyz)과 돋아나는 때(aS.w)를 갖고, uGrow 0→1에 따라 자란다.
import * as THREE from 'three';
import {U, env, rnd, rnd2, skip} from './world-map.js';

const {smoothstep, clamp} = THREE.MathUtils;
const put = (g, A) => (g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 4)), g);

// 줄기: 정점마다 가지 한가운데 점(aS.xyz)과 뿌리에서부터의 길이(aS.w)를 갖는다. 어린 가지가 제 길을 따라 뻗어 나간 뒤에 굵어짐
// 길이가 적힌 도형(world-flora.js의 tube에 s0를 준 것)은 그대로 쓰고, 없으면 (0, 0)을 지나는 곧은 기둥으로 봄
export function sproutWood(g, M) {
  const p = g.attributes.position, v = new THREE.Vector3(); let a = g.attributes.aS, top = 0;
  if (!a) { const A = []; for (let i = 0; i < p.count; i++) { const y = p.getY(i); A.push(0, y, 0, Math.max(0, y)); } put(g, A); a = g.attributes.aS; }
  for (let i = 0; i < a.count; i++) top = Math.max(top, a.getW(i)); for (let i = 0; i < a.count; i++) a.setW(i, a.getW(i) / top);
  if (M) { g.applyMatrix4(M); for (let i = 0; i < a.count; i++) { v.set(a.getX(i), a.getY(i), a.getZ(i)).applyMatrix4(M); a.setXYZ(i, v.x, v.y, v.z); } } return g;
}
// 잎: per개 정점이 잎 한 장. 나무 안쪽에서 바깥으로 물결치듯 터져 나옴. hinge: 야자 잎은 밑동에서 펼쳐짐
export function sproutLeaf(g, per = 4, hinge = false) {
  const p = g.attributes.position, A = []; g.computeBoundingBox(); const {min, max} = g.boundingBox, H = max.y - min.y, R = Math.max(max.x - min.x, max.z - min.z) / 2, cx = (max.x + min.x) / 2, cz = (max.z + min.z) / 2;
  const old = g.userData.old; if (old) skip(old); const pick = old ? rnd2 : rnd; // 잎 수가 바뀌어도 뒤에 놓이는 것들의 자리가 그대로이도록
  for (let i = 0; i < p.count; i += per) {
    const n = hinge ? 3 : per; let x = 0, y = 0, z = 0; for (let j = 0; j < n; j++) { x += p.getX(i + j) / n; y += p.getY(i + j) / n; z += p.getZ(i + j) / n; }
    const b = 0.60 + 0.26 * clamp((Math.hypot(x - cx, z - cz) / R * 0.5 + (y - min.y) / H * 0.5) * 0.78 + pick() * 0.22, 0, 1); for (let j = 0; j < per; j++) A.push(x, y, z, b);
  }
  return put(g, A);
}
// 셰이더 조각. uGrow 0→0.62에 줄기와 가지, 0.60→1에 잎
export const growHead = 'attribute vec4 aS; uniform float uGrow; varying float vNew;';
export const growBody = (wood, hinge) => wood ? `{ float gf = uGrow/0.62*1.55, gk = clamp((gf-aS.w)/0.55,0.0,1.0), tw = (1.0-gk)*(1.0-gk)*0.9*smoothstep(1.0,5.0,aS.y); transformed = aS.xyz+(transformed-aS.xyz)*pow(gk,0.72);
    transformed.xz = mat2(cos(tw),sin(tw),-sin(tw),cos(tw))*transformed.xz; float run = smoothstep(0.02,0.10,uGrow)*(1.0-smoothstep(0.60,0.80,uGrow)); vNew = (exp(-pow((gf-aS.w)/0.16,2.0))*2.6+smoothstep(0.80,1.0,sin(aS.w*30.0-uGrow*70.0))*0.9)*run; }`
  : `{ float gk = smoothstep(aS.w,aS.w+0.13,uGrow), go = 1.0-pow(1.0-gk,3.0); vNew = 1.0-smoothstep(aS.w+0.06,aS.w+0.26,uGrow); transformed = ${hinge ? 'aS.xyz' : 'mix(aS.xyz*vec3(0.45,0.82,0.45),aS.xyz,go)'}+(transformed-aS.xyz)*gk*(1.0+0.55*sin(gk*3.1416)); }`;
export function growDepth(grow, wood, map, hinge) { // 그림자도 자란 만큼만
  const m = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: map ?? null, alphaTest: map ? 0.5 : 0, side: map ? THREE.DoubleSide : THREE.FrontSide});
  m.onBeforeCompile = s => { s.uniforms.uGrow = grow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + growHead).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + growBody(wood, hinge)); };
  m.customProgramCacheKey = () => 'growdepth' + wood + !!map + !!hinge; return m;
}

// 나무가 솟는 연출의 때(0→1). 카메라(world.js), 빛과 돌조각, 소리가 모두 이 값을 같이 씀
export const BEAT = {crack: 0.07, climb: 0.20, low: 0.505, peak: 0.565};
export const growth = t => 0.62 * smoothstep(t, 0.06, 0.52) ** 0.9 + 0.38 * (1 - (1 - clamp((t - BEAT.peak + 0.012) / 0.20, 0, 1)) ** 2); // 줄기가 다 자란 뒤 숨을 고르고 잎이 한꺼번에 터짐

const chip = () => { const g = new THREE.IcosahedronGeometry(0.34, 0), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), y = p.getY(i), z = p.getZ(i), k = 0.75 + 0.45 * Math.abs(Math.sin(x * 23 + y * 41 + z * 17)); p.setXYZ(i, x * k * 1.4, y * k * 0.7, z * k); } g.computeVertexNormals(); return g; }; // 모난 돌조각
// 빛 의식: 바닥이 갈라지며 돌과 먼지가 솟고 → 빛이 나무를 감고 오르고 → 잎이 터질 때 빛의 고리와 꽃잎, 빛새가 섬 위로 퍼짐
export function buildRite(scene) {
  const own = {uP: {value: 0}, uHt: {value: 25}, uCol: {value: new THREE.Color()}, uPk: {value: BEAT.peak}}, uniforms = {...U, ...own}, g = new THREE.Group(); g.visible = false; scene.add(g);
  const opt = o => new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o}), rand = (n, k) => new THREE.InstancedBufferAttribute(new Float32Array(n * k).map(() => rnd()), k);
  const N = 2400, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).map(() => rnd()), 3)); geo.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(N).map((_, i) => i / N), 1));
  const dots = new THREE.Points(geo, opt({
    vertexShader: `uniform float uP,uHt,uT,uPk; attribute float aK; varying float a,w; void main(){ vec3 s = position, q; float l;
      if(aK<0.25){ l = clamp((uP-s.x*0.13)/0.13,0.0,1.0); float r = mix(26.0,0.4,l*l), an = s.y*6.283+l*3.4; q = vec3(cos(an)*r,0.4+sin(l*3.1416)*(1.0+s.z*5.0),sin(an)*r); a = sin(l*3.1416); }
      else if(aK<0.65){ l = clamp((uP-0.12-s.x*0.32)/0.20,0.0,1.0); float an = floor(s.y*3.0)*2.094+l*10.5+(s.z-0.5)*0.6, r = 3.2+sin(l*3.1416)*2.6+s.z*0.9+l*l*5.0; q = vec3(cos(an)*r,l*uHt,sin(an)*r); a = sin(l*3.1416); }
      else { l = clamp((uP-uPk-s.x*0.05)/0.42,0.0,1.0); float an = s.y*6.283, up = s.z*1.9-0.5, e = 1.0-pow(1.0-l,4.0); vec3 d = normalize(vec3(cos(an),up,sin(an))); q = vec3(0.0,uHt*0.66,0.0)+d*(4.0+e*44.0*(0.5+s.x*0.6)); q.y -= l*l*20.0; q.xz += vec2(sin(uT+s.x*20.0),cos(uT*0.8+s.y*20.0))*l; a = step(0.001,l)*pow(1.0-l,1.3); }
      w = fract(aK*77.7); vec4 v = modelViewMatrix*vec4(q,1.0); gl_PointSize = clamp((200.0+w*300.0)/-v.z,1.5,30.0)*(0.4+0.6*a); a *= 0.75+0.25*sin(uT*9.0+w*50.0); gl_Position = projectionMatrix*v; }`,
    fragmentShader: 'uniform vec3 uCol; varying float a,w; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float c = smoothstep(1.0,0.0,d); gl_FragColor = vec4(mix(uCol,vec3(1.0,0.93,0.72),0.35+w*0.4)*(c*c*1.3+smoothstep(0.35,0.0,d)*1.6)*a,1.0); }'}));
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(27, 27).rotateX(-Math.PI / 2), opt({vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uP,uT,uPk; uniform vec3 uCol; varying vec2 p; float line(float d,float w){ return exp(-d*d/(w*w)); }
      void main(){ float r = length(p), an = atan(p.y,p.x), on = smoothstep(0.0,0.08,uP)*(1.0-smoothstep(0.64,0.82,uP)), R = 8.6*smoothstep(0.0,0.09,uP);
        float v = line(r-R,0.10) + line(r-R*0.80,0.05) + line(r-R*0.52,0.07);
        v += line(r-R*0.90,0.22)*smoothstep(0.55,0.75,sin(an*24.0+uT*1.6)); v += line(r-R*0.66,0.30)*smoothstep(0.72,0.9,cos(an*7.0-uT*1.1))*1.2; // 일곱 섬을 뜻하는 일곱 무늬
        float wob = an*11.0+sin(r*1.7)*0.7+sin(r*4.1+an*5.0)*0.35, crk = line(sin(wob),0.10+0.05*r/12.0)*smoothstep(12.5*smoothstep(0.05,0.17,uP),0.0,r)*smoothstep(0.05,0.10,uP); v += crk*(2.2-1.4*smoothstep(0.2,0.45,uP)); // 갈라진 틈으로 새는 빛
        v += exp(-r*0.55)*0.8 + smoothstep(0.9,1.0,sin(r*1.6-uT*5.0))*0.16*smoothstep(R,0.0,r); gl_FragColor = vec4(mix(uCol,vec3(1.0,0.9,0.65),0.3)*v*on*1.5,1.0); }`})); rune.position.y = 0.42;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 190, 40, 1, true).translate(0, 95, 0), opt({vertexShader: 'varying float h; varying vec3 n,e; void main(){ h = position.y/190.0; n = normalMatrix*normal; vec4 v = modelViewMatrix*vec4(position,1.0); e = -v.xyz; gl_Position = projectionMatrix*v; }',
    fragmentShader: 'uniform float uP,uT,uPk; uniform vec3 uCol; varying float h; varying vec3 n,e; void main(){ float f = pow(abs(dot(normalize(n),normalize(e))),2.2), on = smoothstep(0.05,0.12,uP)*0.35*(1.0-smoothstep(uPk-0.05,uPk-0.02,uP)) + step(uPk-0.01,uP)*exp(-pow(max(0.0,uP-uPk)/0.09,2.0))*0.75; gl_FragColor = vec4(mix(uCol,vec3(1.0,0.92,0.7),0.5)*f*pow(1.0-h,1.5)*on*(0.85+0.15*sin(h*70.0-uT*9.0)),1.0); }'}));
  // 잎이 터지는 순간 땅을 훑고 나가는 빛의 고리
  const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 96, 1, true).translate(0, 0.5, 0), opt({vertexShader: 'uniform float uP,uPk; varying float h; void main(){ h = position.y; float l = clamp((uP-uPk)/0.26,0.0,1.0), r = 3.0+118.0*(1.0-pow(1.0-l,1.8)); gl_Position = projectionMatrix*modelViewMatrix*vec4(position.x*r,position.y*(15.0-l*5.0)-5.0,position.z*r,1.0); }',
    fragmentShader: 'uniform float uP,uPk; uniform vec3 uCol; varying float h; void main(){ float l = clamp((uP-uPk)/0.26,0.0,1.0); gl_FragColor = vec4(mix(uCol,vec3(1.0,0.92,0.72),0.45)*pow(1.0-h,2.4)*step(0.001,l)*pow(1.0-l,1.4)*0.95,1.0); }'}));
  // 솟구치는 돌조각과 흙먼지
  const RN = 170, rocks = new THREE.InstancedMesh(chip(), env(new THREE.MeshStandardMaterial({color: '#6f6156', roughness: 1, flatShading: true}), 'b0'), RN), R = Array.from({length: RN}, (_, i) => ({a: rnd() * 6.283, r: 1.4 + rnd() * 5, t: BEAT.crack + (i % 3) * 0.035 + rnd() * 0.012, v: 5 + rnd() * 9, o: 1 + rnd() * 5, s: 0.18 + rnd() ** 3 * 0.95, w: rnd() * 9})), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), P = new THREE.Vector3(), S = new THREE.Vector3(); rocks.material.defines = {...rocks.material.defines, SOUL: ''}; rocks.castShadow = true;
  const PN = 90, pg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); pg.instanceCount = PN; pg.setAttribute('aO', rand(PN, 4));
  const dust = new THREE.Mesh(pg, opt({blending: THREE.NormalBlending, vertexShader: `uniform float uP; attribute vec4 aO; varying vec2 v; varying float a; void main(){ v = uv-0.5; float b = 0.07+floor(aO.w*3.0)*0.035, l = clamp((uP-b)/0.16,0.0,1.0), e = 1.0-pow(1.0-l,3.0), an = aO.x*6.283, r = 2.0+aO.y*4.0+e*9.0; a = step(0.001,l)*pow(1.0-l,1.5)*0.42; vec4 q = modelViewMatrix*vec4(cos(an)*r,0.5+e*(1.0+aO.z*3.4),sin(an)*r,1.0); q.xy += position.xy*(2.2+e*6.5)*(0.6+aO.z*0.7); gl_Position = projectionMatrix*q; }`,
    fragmentShader: 'uniform vec3 uMid,uSunC; varying vec2 v; varying float a; void main(){ float d = 1.0-smoothstep(0.05,0.5,length(v)); gl_FragColor = vec4(vec3(0.62,0.53,0.45)*(uMid*0.75+uSunC*0.35+0.06),d*d*a); }'}));
  // 나무를 감고 오르다가 활짝 필 때 쏟아지는 잎과 꽃잎
  const FN = 1300, fg = new THREE.InstancedBufferGeometry().copy(new THREE.CircleGeometry(0.17, 5)); fg.instanceCount = FN; fg.setAttribute('aO', rand(FN, 4));
  const petals = new THREE.Mesh(fg, opt({transparent: false, depthWrite: true, blending: THREE.NormalBlending, vertexShader: `uniform float uP,uT,uHt,uPk; uniform vec3 uCol,uSunC,uMid; attribute vec4 aO; varying vec3 c; void main(){ float an = aO.x*6.283, sp = uT*(2.0+aO.z*3.0)+aO.x*40.0, k, on; vec3 q;
      if(aO.w<0.3){ float l = clamp((uP-0.16-aO.y*0.22)/0.17,0.0,1.0); an += l*8.0; float r = 5.5-l*1.5+aO.z*2.0; q = vec3(cos(an)*r,l*uHt*0.95,sin(an)*r); on = sin(l*3.1416); }
      else { float l = clamp((uP-uPk-aO.z*0.02)/(1.0-uPk),0.0,1.0), e = 1.0-pow(1.0-min(1.0,l*2.6),3.0), r = 3.0+e*(6.0+sqrt(aO.y)*38.0); q = vec3(cos(an)*r+sin(sp*0.4)*1.6,uHt*(0.5+aO.z*0.4)+e*8.0*aO.y-l*l*uHt*1.05,sin(an)*r+cos(sp*0.35)*1.6); on = step(0.001,l)*(1.0-smoothstep(0.92,1.0,l)); }
      vec3 p = position*(0.8+aO.z*0.9)*smoothstep(0.0,0.2,on); p = vec3(p.x*cos(sp),p.x*sin(sp)*0.8+p.y*0.5,p.y*cos(sp*0.7)); c = mix(uCol,vec3(1.0,0.95,0.86),fract(aO.y*7.0)*0.55)*(uSunC*0.5+uMid*0.6+0.14); gl_Position = projectionMatrix*modelViewMatrix*vec4(q+p,1.0); }`, fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c,1.0); }'}));
  // 빛새: 나무에서 날아올라 섬을 돌며 흩어짐
  const BN = 26, bg = new THREE.InstancedBufferGeometry(); bg.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0.7, 0, 0, -0.5, 1.5, 0, -0.35, 0, 0, 0.7, -1.5, 0, -0.35, 0, 0, -0.5], 3)); bg.instanceCount = BN; bg.setAttribute('aO', rand(BN, 4));
  const birds = new THREE.Mesh(bg, opt({vertexShader: `uniform float uP,uT,uHt,uPk; attribute vec4 aO; varying float a; vec3 path(float l){ float an = aO.x*6.283+l*(3.5+aO.y*2.0), r = 3.0+l*(22.0+aO.z*34.0); return vec3(cos(an)*r,uHt*(0.62+aO.y*0.2)+l*(10.0+aO.w*26.0),sin(an)*r); }
      void main(){ float l = clamp((uP-uPk-aO.z*0.05)/0.40,0.0,1.0); vec3 q = path(l), f = normalize(path(l+0.01)-q), s = normalize(cross(vec3(0.0,1.0,0.0),f)), u = cross(f,s), p = position*(0.8+aO.w*0.6); p.y += abs(p.x)*sin(uT*9.0+aO.x*30.0)*0.75; a = step(0.001,l)*(1.0-smoothstep(0.7,1.0,l)); gl_Position = projectionMatrix*modelViewMatrix*vec4(q+(s*p.x+u*p.y+f*p.z)*step(0.001,a),1.0); }`, fragmentShader: 'uniform vec3 uCol; varying float a; void main(){ gl_FragColor = vec4(mix(uCol,vec3(1.0,0.92,0.7),0.6)*1.25*a,1.0); }'}));
  for (const m of [dots, rune, pillar, ring, rocks, dust, petals, birds]) { m.frustumCulled = false; m.renderOrder = 6; g.add(m); }
  return {
    start(x, y, z, h, tint) { g.position.set(x, y, z); own.uHt.value = h; own.uCol.value.set(tint); own.uP.value = 0; g.visible = true; },
    set(t, eye) { // eye: 카메라. 코앞의 돌은 작아져서 화면을 가리지 않음
      own.uP.value = t; const r = 1.6 + smoothstep(t, BEAT.peak - 0.02, BEAT.peak + 0.03) * 7; pillar.scale.set(r, 1, r); rocks.visible = t > BEAT.crack && t < 0.5; if (!rocks.visible) return;
      R.forEach((q, i) => { const s = Math.max(0, t - q.t) * 15, y = 0.1 + q.v * s - 7.5 * s * s, k = s <= 0 ? 0.001 : q.s * Math.min(1, s * 9) * clamp(1 + (y + 0.2) * 1.5, 0.001, 1), o = q.r + q.o * s; P.set(Math.cos(q.a) * o, Math.max(-0.6, y), Math.sin(q.a) * o); const near = eye ? clamp((Math.hypot(P.x + g.position.x - eye.x, P.y + g.position.y - eye.y, P.z + g.position.z - eye.z) - 2) / 5, 0.001, 1) : 1; rocks.setMatrixAt(i, M.compose(P, Q.setFromEuler(E.set(s * q.w, s * 5, q.w)), S.setScalar(k * near))); }); rocks.instanceMatrix.needsUpdate = true;
    }, stop() { g.visible = false; },
  };
}
export const quake = t => (t < BEAT.peak ? 0.10 * smoothstep(t, BEAT.crack - 0.01, BEAT.crack + 0.02) * (1 - smoothstep(t, 0.16, 0.30)) + 0.035 * smoothstep(t, 0.1, 0.45) * (1 - smoothstep(t, BEAT.low, BEAT.low + 0.02)) : 0.30 * Math.exp(-(t - BEAT.peak) * 34)); // 땅울림의 세기

// 나무가 솟는 소리. 미리 예약하지 않고 장면의 진행(t)을 따라가므로 그림과 어긋나지 않음
export function buildScore(ac, out, wet, music) {
  if (!ac) return {start() {}, set() {}, stop() {}};
  const noise = ac.createBuffer(1, ac.sampleRate * 3, ac.sampleRate), d = noise.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  let live = null, last = 0;
  const hiss = (type, f, q) => { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), v = ac.createGain(); s.buffer = noise; s.loop = true; l.type = type; l.frequency.value = f; l.Q.value = q; v.gain.value = 0; s.connect(l).connect(v).connect(live.g); s.start(); live.on.push(s); return {l, v}; };
  const boom = v => { const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime; o.frequency.setValueAtTime(120, a); o.frequency.exponentialRampToValueAtTime(34, a + 0.5); g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(0.0004, a + 1.8); o.connect(g); g.connect(out); g.connect(wet); o.start(a); o.stop(a + 1.9); };
  const crash = v => { const s = ac.createBufferSource(), l = ac.createBiquadFilter(), g = ac.createGain(), a = ac.currentTime; s.buffer = noise; l.type = 'highpass'; l.frequency.setValueAtTime(2600, a); l.frequency.linearRampToValueAtTime(6000, a + 2.6); g.gain.setValueAtTime(v, a); g.gain.exponentialRampToValueAtTime(0.0004, a + 2.8); s.connect(l).connect(g); g.connect(out); g.connect(wet); s.start(a); s.stop(a + 2.9); };
  const cues = []; for (const t of [0.07, 0.105, 0.14, 0.17]) cues.push([t, () => { boom(0.30); music.hit('slap', 0, 0.32); music.hit('slap', 0.07, 0.2); }]);
  for (let t = 0.21, gap = 0.045; t < 0.51; t += gap, gap = Math.max(0.0085, gap * 0.87)) { const v = 0.10 + (t - 0.2) * 0.75; cues.push([t, () => music.hit('drum', 0, v)]); } // 점점 빨라지는 북
  for (let i = 0; i < 22; i++) cues.push([0.26 + 0.245 * (1 - (1 - i / 22) ** 1.5), () => music.play('harp', music.midi(music.theme, i - 5), 0, 0.35 + i * 0.022, 0.8)]); // 타고 오르는 하프
  cues.push([BEAT.peak, () => { // 잎이 터지는 순간: 큰 북, 심벌, 넓은 화음, 이어서 "편지의 노래" 첫 소절
    boom(0.62); crash(0.17); music.strings([38, 45, 50, 57, 62, 66, 69, 74], 0, 2.9, 2.6); [74, 78, 81, 86, 90].forEach((m, i) => music.play('box', m, 0.06 + i * 0.07, 0.8, 2));
    const s = music.theme, B = 60 / 116, C = [[50, 57, 62, 66], [47, 54, 59, 62], [43, 50, 59, 62], [50, 57, 62, 66]]; for (let n = 0; n < 4; n++) { const t = 0.35 + n * 3 * B; if (n) music.strings(C[n], t, 2.1, 3 * B); music.play('felt', C[n][0] - 12, t, 0.9, 2); for (const e of s.ta[n]) { const m = music.midi(s, e.n); music.play('flute', m + 12, t + e.t * B, 0.95, e.l * B); music.play('cello', m, t + e.t * B, 1.15, e.l * B); music.play('box', m + 12, t + e.t * B, 0.5, 1.5); } }
  }]);
  return {
    start() { this.stop(); live = {g: ac.createGain(), on: []}; live.g.connect(out); live.g.connect(wet); live.low = hiss('lowpass', 95, 0.7); live.rise = hiss('bandpass', 300, 1.4); live.wood = hiss('bandpass', 620, 7); live.f = ac.createBiquadFilter(); live.f.type = 'lowpass'; live.f.frequency.value = 160; live.v = ac.createGain(); live.v.gain.value = 0; live.f.connect(live.v).connect(live.g); for (const [m, c] of [[38, 0], [45, 4], [50, -5], [57, 5], [62, -7], [62, 8]]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = 440 * 2 ** ((m - 69) / 12); o.detune.value = c; o.connect(live.f); o.start(); live.on.push(o); } last = 0; music.duck(0, 0.5); },
    set(t) {
      if (!live) return; const n = ac.currentTime, k = 0.05, breath = 1 - smoothstep(t, BEAT.low + 0.018, BEAT.low + 0.032), to = (p, v) => p.setTargetAtTime(v, n, k); // breath: 터지기 직전의 고요
      to(live.low.v.gain, 1.5 * smoothstep(t, BEAT.crack - 0.02, BEAT.crack + 0.03) * (1 - 0.7 * smoothstep(t, 0.17, 0.3)) * breath); to(live.wood.v.gain, 0.28 * smoothstep(t, 0.15, 0.25) * breath * (0.35 + 0.65 * Math.max(0, Math.sin(t * 210) * Math.sin(t * 77)))); to(live.wood.l.frequency, 420 + 500 * t + 160 * Math.sin(t * 130));
      to(live.rise.v.gain, 0.20 * smoothstep(t, 0.3, BEAT.low) ** 2 * breath); to(live.rise.l.frequency, 300 + 3600 * smoothstep(t, 0.25, BEAT.low) ** 2); to(live.v.gain, (0.02 + 0.075 * smoothstep(t, 0.04, 0.48)) * breath); to(live.f.frequency, 160 + 1900 * smoothstep(t, 0.1, BEAT.low) ** 2);
      for (const [c, f] of cues) if (last < c && t >= c) f(); last = t; if (t > 0.9) music.duck(1, 1.5);
    },
    stop() { if (!live) return; const l = live; live = null; l.g.gain.setTargetAtTime(0, ac.currentTime, 0.2); for (const s of l.on) s.stop(ac.currentTime + 1.2); setTimeout(() => l.g.disconnect(), 1500); music.duck(1, 1); },
  };
}
