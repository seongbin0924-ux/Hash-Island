// 큰 나무가 자라는 연출: 가지와 잎이 하나씩 돋는 셰이더, 바닥 빛무늬와 빛 알갱이, 솟는 소리
// 나무의 모든 정점은 돋아나는 때(aS.w)와 접혀 있던 자리(aS.xyz)를 갖고, uGrow 0→1에 따라 펴진다.
import * as THREE from 'three';
import {U, rnd} from './world-map.js';

const {smoothstep, clamp} = THREE.MathUtils;
const put = (g, A) => (g.setAttribute('aS', new THREE.Float32BufferAttribute(A, 4)), g);

// 줄기: 뿌리에서 가지 끝 쪽으로 차례로 솟음. (ax, az)는 줄기 밑동
export function sproutWood(g, ax = 0, az = 0) {
  const p = g.attributes.position, A = [], len = i => Math.max(0, p.getY(i)) + Math.hypot(p.getX(i) - ax, p.getZ(i) - az) * 0.9; let top = 0;
  for (let i = 0; i < p.count; i++) top = Math.max(top, len(i));
  for (let i = 0; i < p.count; i++) { const y = p.getY(i), k = 0.62; A.push(ax, y < 0 ? y : y * k, az, len(i) / top * 0.46); }
  return put(g, A);
}
// 잎: per개 정점이 잎 한 장. 안쪽·아래쪽 잎부터 피어남. hinge: 잎줄기는 밑동에서 펼쳐지고, 잎 카드는 가운데에서 커짐
export function sproutLeaf(g, per = 4, hinge = false) {
  const p = g.attributes.position, A = []; g.computeBoundingBox(); const {min, max} = g.boundingBox, H = max.y - min.y, R = Math.max(max.x - min.x, max.z - min.z) / 2, cx = (max.x + min.x) / 2, cz = (max.z + min.z) / 2;
  for (let i = 0; i < p.count; i += per) {
    const n = hinge ? 3 : per; let x = 0, y = 0, z = 0; for (let j = 0; j < n; j++) { x += p.getX(i + j) / n; y += p.getY(i + j) / n; z += p.getZ(i + j) / n; }
    const b = 0.42 + 0.36 * clamp((Math.hypot(x - cx, z - cz) / R * 0.45 + (y - min.y) / H * 0.55) * 0.78 + rnd() * 0.22, 0, 1); for (let j = 0; j < per; j++) A.push(x, y, z, b);
  }
  return put(g, A);
}
// 셰이더 조각. wood는 굵어지며 솟고, 잎은 살짝 커졌다가 제자리를 찾음
export const growHead = 'attribute vec4 aS; uniform float uGrow; varying float vNew;';
export const growBody = wood => `{ float gk = smoothstep(aS.w,aS.w+${wood ? '0.14' : '0.18'},uGrow); vNew = 1.0-smoothstep(aS.w+0.10,aS.w+0.22,uGrow); transformed = aS.xyz+(transformed-aS.xyz)*gk*(1.0+${wood ? '0.0' : '0.4'}*sin(gk*3.1416)); }`;
export function growDepth(grow, wood, map) { // 그림자도 자란 만큼만
  const m = new THREE.MeshDepthMaterial({depthPacking: THREE.RGBADepthPacking, map: map ?? null, alphaTest: map ? 0.5 : 0, side: map ? THREE.DoubleSide : THREE.FrontSide});
  m.onBeforeCompile = s => { s.uniforms.uGrow = grow; s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\n' + growHead).replace('#include <begin_vertex>', '#include <begin_vertex>\n' + growBody(wood)); };
  m.customProgramCacheKey = () => 'growdepth' + wood + !!map; return m;
}

// 빛 의식: 바닥에 번지는 빛무늬 → 모여드는 빛 → 나무를 감고 오르는 빛 → 활짝 필 때 흩어지는 빛
export function buildRite(scene) {
  const own = {uP: {value: 0}, uHt: {value: 25}, uCol: {value: new THREE.Color()}}, uniforms = {...U, ...own}, g = new THREE.Group(); g.visible = false; scene.add(g);
  const opt = o => new THREE.ShaderMaterial({uniforms, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, ...o});
  const N = 1500, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(N * 3).map(() => rnd()), 3)); geo.setAttribute('aK', new THREE.BufferAttribute(new Float32Array(N).map((_, i) => i / N), 1));
  const dots = new THREE.Points(geo, opt({
    vertexShader: `uniform float uP,uHt,uT; attribute float aK; varying float a,w; void main(){ vec3 s = position, q; float l;
      if(aK<0.3){ l = clamp((uP-s.x*0.13)/0.15,0.0,1.0); float r = mix(17.0,0.4,l*l), an = s.y*6.283+l*3.4; q = vec3(cos(an)*r,0.4+sin(l*3.1416)*(1.0+s.z*3.5),sin(an)*r); a = sin(l*3.1416); }
      else if(aK<0.7){ l = clamp((uP-0.14-s.x*0.36)/0.26,0.0,1.0); float an = floor(s.y*3.0)*2.094+l*8.5+(s.z-0.5)*0.7, r = 2.6+sin(l*3.1416)*1.8+s.z*0.9+l*l*4.5; q = vec3(cos(an)*r,l*uHt,sin(an)*r); a = sin(l*3.1416); }
      else { l = clamp((uP-0.56-s.x*0.07)/0.36,0.0,1.0); float an = s.y*6.283, up = s.z*1.7-0.6, e = 1.0-pow(1.0-l,3.0); vec3 d = normalize(vec3(cos(an),up,sin(an))); q = vec3(0.0,uHt*0.66,0.0)+d*(4.0+e*21.0*(0.6+s.x*0.5)); q.y -= l*l*13.0; q.xz += vec2(sin(uT+s.x*20.0),cos(uT*0.8+s.y*20.0))*l; a = step(0.001,l)*pow(1.0-l,1.3); }
      w = fract(aK*77.7); vec4 v = modelViewMatrix*vec4(q,1.0); gl_PointSize = clamp((170.0+w*230.0)/-v.z,1.5,26.0)*(0.4+0.6*a); a *= 0.75+0.25*sin(uT*9.0+w*50.0); gl_Position = projectionMatrix*v; }`,
    fragmentShader: 'uniform vec3 uCol; varying float a,w; void main(){ float d = length(gl_PointCoord-0.5)*2.0; float c = smoothstep(1.0,0.0,d); gl_FragColor = vec4(mix(uCol,vec3(1.0,0.93,0.72),0.35+w*0.4)*(c*c*1.3+smoothstep(0.35,0.0,d)*1.6)*a,1.0); }'}));
  const rune = new THREE.Mesh(new THREE.PlaneGeometry(19, 19).rotateX(-Math.PI / 2), opt({vertexShader: 'varying vec2 p; void main(){ p = position.xz; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: `uniform float uP,uT; uniform vec3 uCol; varying vec2 p; float line(float d,float w){ return exp(-d*d/(w*w)); }
      void main(){ float r = length(p), an = atan(p.y,p.x), on = smoothstep(0.02,0.16,uP)*(1.0-smoothstep(0.62,0.82,uP)), R = 8.6*smoothstep(0.0,0.17,uP);
        float v = line(r-R,0.10) + line(r-R*0.80,0.05) + line(r-R*0.52,0.07);
        v += line(r-R*0.90,0.22)*smoothstep(0.55,0.75,sin(an*24.0+uT*1.6)); v += line(r-R*0.66,0.30)*smoothstep(0.72,0.9,cos(an*7.0-uT*1.1))*1.2; // 일곱 섬을 뜻하는 일곱 무늬
        v += exp(-r*0.55)*0.8 + smoothstep(0.9,1.0,sin(r*1.6-uT*5.0))*0.16*smoothstep(R,0.0,r); gl_FragColor = vec4(mix(uCol,vec3(1.0,0.9,0.65),0.3)*v*on*1.5,1.0); }`})); rune.position.y = 0.42;
  const pillar = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 150, 40, 1, true).translate(0, 75, 0), opt({vertexShader: 'varying float h; varying vec3 n,e; void main(){ h = position.y/150.0; n = normalMatrix*normal; vec4 v = modelViewMatrix*vec4(position,1.0); e = -v.xyz; gl_Position = projectionMatrix*v; }',
    fragmentShader: 'uniform float uP,uT; uniform vec3 uCol; varying float h; varying vec3 n,e; void main(){ float f = pow(abs(dot(normalize(n),normalize(e))),2.2), on = smoothstep(0.10,0.24,uP)*0.35 + exp(-pow((uP-0.56)/0.07,2.0))*0.6; on *= 1.0-smoothstep(0.72,0.86,uP); gl_FragColor = vec4(mix(uCol,vec3(1.0,0.92,0.7),0.5)*f*pow(1.0-h,1.5)*on*(0.85+0.15*sin(h*70.0-uT*9.0)),1.0); }'}));
  for (const m of [dots, rune, pillar]) { m.frustumCulled = false; m.renderOrder = 6; g.add(m); }
  return {
    start(x, y, z, h, tint) { g.position.set(x, y, z); own.uHt.value = h; own.uCol.value.set(tint); own.uP.value = 0; g.visible = true; },
    set(t) { own.uP.value = t; const r = 1.5 + smoothstep(t, 0.45, 0.6) * 5; pillar.scale.set(r, 1, r); }, stop() { g.visible = false; },
  };
}

// 나무가 솟는 소리: 낮은 울림이 차오르다가, 잎이 필 때(peak초) 화음과 종소리가 퍼짐
export function anthem(ac, bus, tone, SCALE, peak) {
  if (!ac) return;
  const swell = (f, t, v, up, len, type) => { const o = ac.createOscillator(), g = ac.createGain(), l = ac.createBiquadFilter(), a = ac.currentTime + t; o.type = type; o.frequency.value = f; l.type = 'lowpass'; l.frequency.setValueAtTime(180, a); l.frequency.linearRampToValueAtTime(1400, a + up); g.gain.setValueAtTime(0.0001, a); g.gain.exponentialRampToValueAtTime(v, a + up); g.gain.exponentialRampToValueAtTime(0.0003, a + up + len); o.connect(l).connect(g).connect(bus); o.start(a); o.stop(a + up + len); };
  if (peak) { [65.4, 98, 130.8, 131.6].forEach((f, i) => swell(f, 0.3, [0.16, 0.09, 0.05, 0.05][i], peak - 0.4, 3.5, i > 1 ? 'sawtooth' : 'sine')); for (let i = 0; i < 14; i++) tone(SCALE[i % 10] * (i > 9 ? 2 : 1), 1.6 + (peak - 1.8) * (1 - (1 - i / 14) ** 1.6), 0.03 + i * 0.002, 1.6); }
  [130.8, 196, 261.6, 329.6, 392, 523.3].forEach((f, i) => swell(f, peak, 0.055, 0.25, 4.5, i < 3 ? 'triangle' : 'sine')); [784, 1047, 1319, 1568, 2093].forEach((f, i) => tone(f, peak + 0.1 + i * 0.13, 0.05, 3.5));
}
