// 하늘: 편지를 전할수록 새벽 → 낮 → 분홍 노을 → 별밤으로 흐르는 빛, 구름바다, 떠다니는 구름, 섬마다 다른 꽃잎과 눈
import * as THREE from 'three';
import {U, COMMON, CLOUD, HUB, isles, coast, canvasTex, rnd, rnd2, skip} from './world-map.js';
import {CLOUDS} from './world-cloud.js';
import {FAR} from './world-shade.js';

const {lerp} = THREE.MathUtils;
const C = (r, g, b) => new THREE.Color(r, g, b);

// [해 높이°, 해 방위°, 햇빛, 하늘 꼭대기, 하늘 가운데, 지평선, 그늘빛, 땅에서 튀는 빛, 등불, 별]
const LIGHT = [
  [13, 128, C(3.9, 2.70, 1.85), C(0.16, 0.27, 0.60), C(0.47, 0.46, 0.66), C(0.82, 0.55, 0.48), C(0.60, 0.66, 0.92), C(0.34, 0.28, 0.24), 0.25, 0.05],
  [29, 100, C(4.1, 3.45, 2.75), C(0.09, 0.27, 0.66), C(0.30, 0.48, 0.76), C(0.68, 0.64, 0.66), C(0.56, 0.70, 0.98), C(0.32, 0.29, 0.22), 0.05, 0],
  [38, 60, C(4.2, 3.70, 3.05), C(0.07, 0.25, 0.65), C(0.26, 0.48, 0.77), C(0.62, 0.68, 0.74), C(0.54, 0.72, 1.00), C(0.32, 0.30, 0.22), 0, 0],
  [27, 10, C(4.2, 3.20, 2.10), C(0.10, 0.25, 0.62), C(0.37, 0.47, 0.72), C(0.76, 0.60, 0.53), C(0.60, 0.68, 0.94), C(0.36, 0.29, 0.22), 0.1, 0],
  [16, -35, C(4.4, 2.60, 1.30), C(0.14, 0.23, 0.56), C(0.55, 0.43, 0.60), C(0.87, 0.51, 0.35), C(0.66, 0.62, 0.90), C(0.40, 0.29, 0.24), 0.3, 0],
  [9.5, -62, C(4.4, 2.10, 1.10), C(0.15, 0.18, 0.50), C(0.63, 0.36, 0.54), C(0.91, 0.42, 0.33), C(0.68, 0.56, 0.88), C(0.42, 0.27, 0.27), 0.55, 0.12],
  [5, -84, C(3.6, 1.50, 1.00), C(0.10, 0.11, 0.39), C(0.44, 0.23, 0.48), C(0.84, 0.34, 0.36), C(0.56, 0.47, 0.88), C(0.33, 0.22, 0.30), 0.85, 0.45],
  [24, -118, C(0.95, 1.15, 2.0), C(0.025, 0.045, 0.19), C(0.09, 0.09, 0.31), C(0.35, 0.19, 0.38), C(0.40, 0.46, 0.95), C(0.20, 0.19, 0.34), 1.15, 1],
];
export function setLight(h, {sun, hemi}, hush = 0) { // hush: 나무가 솟는 동안 잠깐 별밤처럼 고요해지는 정도
  h = Math.min(h, LIGHT.length - 1.001);
  const i = Math.floor(h), f = h - i, a = LIGHT[i], b = LIGHT[i + 1], el = lerp(a[0], b[0], f) * Math.PI / 180, az = lerp(a[1], b[1], f) * Math.PI / 180;
  U.uSun.value.set(Math.sin(az) * Math.cos(el), Math.sin(el), Math.cos(az) * Math.cos(el)).normalize();
  U.uSunC.value.copy(a[2]).lerp(b[2], f).multiplyScalar(0.33);
  U.uZen.value.copy(a[3]).lerp(b[3], f); U.uMid.value.copy(a[4]).lerp(b[4], f); U.uHor.value.copy(a[5]).lerp(b[5], f);
  U.uGlow.value = lerp(a[8], b[8], f); U.uStar.value = lerp(a[9], b[9], f);
  sun.color.copy(a[2]).lerp(b[2], f); sun.intensity = 1.55; hemi.color.copy(a[6]).lerp(b[6], f); hemi.groundColor.copy(a[7]).lerp(b[7], f); hemi.intensity = 1.65;
  if (hush > 0) { const n = LIGHT[LIGHT.length - 1], k = hush * 0.94; U.uZen.value.lerp(n[3], k); U.uMid.value.lerp(n[4], k); U.uHor.value.lerp(n[5], k); U.uSunC.value.lerp(sun.color.clone().copy(n[2]).multiplyScalar(0.33), k); sun.color.lerp(n[2], k); hemi.color.lerp(n[6], k); hemi.groundColor.lerp(n[7], k); U.uGlow.value = lerp(U.uGlow.value, n[8], k); U.uStar.value = lerp(U.uStar.value, n[9], k); }
}

// 하늘빛 반사: 하늘을 작은 그림으로 구워 모든 물건이 둘레의 빛을 받게 함. 시간이 조금씩 흐를 때마다 새로 구움
export function buildAir(renderer, scene) {
  const bake = new THREE.PMREMGenerator(renderer), room = new THREE.Scene(); let old = null, last = null; scene.environmentIntensity = 0.55;
  room.add(new THREE.Mesh(new THREE.SphereGeometry(10, 48, 24), new THREE.ShaderMaterial({uniforms: U, side: THREE.BackSide, vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix*modelViewMatrix*vec4(position,1.0); }',
    fragmentShader: COMMON + 'varying vec3 d; void main(){ vec3 r = normalize(d); vec3 low = uHor*0.30+uMid*0.18+uSunC*0.10; gl_FragColor = vec4(mix(low,skyCol(r),smoothstep(-0.10,0.06,r.y)),1.0); }'})));
  return key => { if (key === last) return; last = key; const t = bake.fromScene(room, 0.03, 0.1, 40); scene.environment = t.texture; old?.dispose(); old = t; };
}

const DOME = `varying vec3 d;
float dens(vec2 p){ return texture2D(uN,p).r*0.62 + texture2D(uN,p*2.7+0.3).g*0.27 + texture2D(uN,p*7.0).a*0.11; }
void main(){
  vec3 r = normalize(d), c = skyCol(r); float s = max(dot(r,uSun),0.0), y = r.y;
  c += uSunC*smoothstep(0.99950,0.99978,s)*mix(9.0,5.0,uStar);
  // 별과 은하수, 오로라
  if(uStar>0.01 && y>0.0){
    vec3 a = abs(r), q = r*140.0, cell = floor(q); float h = fract(sin(dot(cell,vec3(12.99,78.2,37.7)))*43758.5);
    float dot1 = smoothstep(0.42,0.0,length(fract(q)-0.5)), tw = 0.6+0.4*sin(uT*2.0+h*90.0);
    float band = exp(-pow(dot(r,normalize(vec3(0.55,0.42,-0.72)))*3.4,2.0));
    c += uStar*(dot1*step(0.962-band*0.03,h)*tw*vec3(1.0,0.92,0.98)*(0.8+h) + band*vec3(0.17,0.12,0.26)*(0.25+dens(r.xz*0.5+0.2)*1.3))*smoothstep(0.0,0.2,y);
    float az = atan(r.x,-r.z), w = texture2D(uN,vec2(az*0.30+uT*0.003,0.2)).r, cu = y-0.20-w*0.24;
    float cur = smoothstep(0.0,0.03,cu)*exp(-cu*6.5)*(0.45+0.55*texture2D(uN,vec2(az*2.4,uT*0.01)).a);
    c += uStar*uStar*cur*mix(vec3(0.16,0.72,0.55),vec3(0.62,0.22,0.68),smoothstep(0.0,0.26,cu))*0.55*smoothstep(2.4,0.6,abs(az));
  }
  vec3 dark = mix(uMid,uZen,0.40)*0.84, lite = uSunC*0.50 + uHor*0.40;
  if(y>0.0){ // 높은 새털구름
    vec2 p = r.xz/(y+0.16)*0.085 + vec2(uT*0.0009,uT*0.0004); float q = dens(p), a = smoothstep(0.58,0.80,q);
    float lit = clamp(0.62+(q-dens(p+normalize(uSun.xz+0.001)*0.012))*5.5,0.0,1.0);
    vec3 cl = mix(dark,lite,lit*(1.0-0.45*smoothstep(0.6,0.85,q))) + uSunC*pow(s,8.0)*(1.0-a)*0.5;
    c = mix(c,cl,a*smoothstep(0.10,0.4,y)*mix(0.62,0.16,uStar));
  }
  c = withClouds(c,r,s);
  gl_FragColor = vec4(c,1.0);
}`;
const SEA = `
float bil(float x){ return sin(min(1.0,abs(x*2.0-1.0)*1.55)*1.5708); }
float seaH(vec2 p, float lod){ vec2 q = p+vec2(uT*1.6,uT*0.7); float a = bil(textureLod(uN,q/1700.0,lod).r), b = bil(textureLod(uN,q/760.0+0.3,lod).g), c = textureLod(uN,q/330.0+0.7,lod).g; return a*24.0+b*24.0+c*20.0; }
// 그물 꼭짓점용 높이. 그물은 카메라를 따라 움직이므로, 꼭짓점 간격(gap)보다 잔 굴곡을 지우지 않으면 움직일 때마다 구름이 떨린다
float seaV(vec2 p, float gap){ vec2 q = p+vec2(uT*1.6,uT*0.7); float g = log2(gap*256.0*2.5), a = bil(textureLod(uN,q/1700.0,max(g-log2(1700.0),2.0)).r), b = bil(textureLod(uN,q/760.0+0.3,max(g-log2(760.0),2.0)).g), c = textureLod(uN,q/330.0+0.7,max(g-log2(330.0),2.0)).g; return a*24.0+b*24.0+c*20.0; }`;

// 뭉게구름 네 가지: 크고 작은 솜뭉치를 뒤에서부터 겹쳐 그리고(r: 햇빛이 닿은 정도), 가장자리는 잔 무늬로 풀어 줌
const puffTex = () => { skip(920); const N = 512, c = document.createElement('canvas'); c.width = c.height = N * 2; const g = c.getContext('2d', {willReadFrequently: true});
  for (let k = 0; k < 4; k++) { g.save(); g.translate(k % 2 * N, (k >> 1) * N); g.beginPath(); g.rect(0, 0, N, N); g.clip(); const hill = [0, 1, 2, 3, 4].map(i => [0.24 + i * 0.13 + (rnd2() - 0.5) * 0.08, 0.10 + rnd2() * 0.24 * (1 - Math.abs(i - 2) * 0.28), 0.09 + rnd2() * 0.05]), top = x => Math.max(...hill.map(([a, h, w]) => h * Math.exp(-(((x - a) / w) ** 2)))) + 0.05 * Math.max(0, 1 - ((x - 0.5) / 0.40) ** 2);
    for (let i = 0; i < 520; i++) { const f = i / 520, x = 0.5 + (rnd2() - 0.5) * 0.76, h = top(x), up = Math.sqrt(rnd2()) * (1 - f * 0.25), y = 0.76 - h * 1.5 * up, r = (0.022 + rnd2() * 0.055 * (0.4 + Math.min(1, h * 4))) * (1.25 - f * 0.6), l = 70 + 150 * Math.min(1, up * (0.35 + h * 2.6)) + rnd2() * 26;
      const q = g.createRadialGradient((x - r * 0.25) * N, (y - r * 0.45) * N, 0, x * N, y * N, r * N), p = Math.min(255, l + 34), o = Math.max(0, l - 34); q.addColorStop(0, `rgba(${p},${p},${p},.95)`); q.addColorStop(0.62, `rgba(${l},${l},${l},.80)`); q.addColorStop(1, `rgba(${o},${o},${o},0)`); g.fillStyle = q; g.fillRect((x - r) * N, (y - r) * N, r * 2 * N, r * 2 * N); } g.restore(); }
  const d = g.getImageData(0, 0, N * 2, N * 2), n = U.uN.value.image, w = n.width; for (let y = 0; y < N * 2; y++) for (let x = 0; x < N * 2; x++) { const i = (y * N * 2 + x) * 4, e = n.data[((y >> 1) % w * w + (x >> 1) % w) * 4 + 1] / 255 * 0.6 + n.data[((y % w) * w + x % w) * 4 + 3] / 255 * 0.4, a = d.data[i + 3] / 255, v = Math.min(1, Math.max(0, (a - 0.12 - e * 0.55) / 0.42)); d.data[i + 3] = 255 * v * v * (3 - 2 * v); }
  g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.anisotropy = 4; return t; };

export function buildSky(scene) {
  const add = m => { m.frustumCulled = false; scene.add(m); return m; };
  const dome = add(new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), new THREE.ShaderMaterial({uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position = p.xyww; }', fragmentShader: COMMON + CLOUDS + DOME}))); dome.renderOrder = -10;

  // 구름바다: 카메라를 따라다니는 둥근 그물. 멀리는 하늘과 섞임
  const g = new THREE.BufferGeometry(), P = [], I = [], rings = 150, segs = 288;
  for (let i = 0; i <= rings; i++) { const r = 6 + 3600 * (i / rings) ** 2.6; for (let j = 0; j < segs; j++) { const a = j / segs * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (i < rings) { const q = i * segs + j, n = i * segs + (j + 1) % segs; I.push(q, n, q + segs, n, n + segs, q + segs); } } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const sea = add(new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: U, side: THREE.DoubleSide,
    vertexShader: COMMON + SEA + `varying vec3 w; void main(){ float r = length(position.xz), gap = max(r*0.0218,3600.0*2.6/150.0*pow(r/3600.0,0.615)); w = position+vec3(cameraPosition.x,0.0,cameraPosition.z)+modelMatrix[3].xyz; w.y = ${CLOUD}.0-34.0+seaV(w.xz,gap); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0); }`,
    fragmentShader: COMMON + FAR + SEA + `varying vec3 w;
      float fine(vec2 p){ vec2 q = p+vec2(uT*1.6,uT*0.7); return seaH(p,0.0)+bil(texture2D(uN,q/260.0).g)*7.0+bil(texture2D(uN,q/210.0+0.4).a)*2.6; }
      void main(){
        vec3 v = w-cameraPosition; float dist = length(v); v /= dist; float e = 5.0+dist*0.014, h = fine(w.xz);
        vec3 n = normalize(vec3(h-fine(w.xz+vec2(e,0.0)),e*1.15,h-fine(w.xz+vec2(0.0,e))));
        // 잔 결은 부드러운 큰 굴곡에 살짝만 얹어서 천이 아니라 솜처럼 보이게 함. 섬의 그늘이 구름 위에 드리움
        float E = e*5.0+16.0, H0 = seaH(w.xz,2.5); vec3 N = normalize(vec3(H0-seaH(w.xz+vec2(E,0.0),2.5),E*1.0,H0-seaH(w.xz+vec2(0.0,E),2.5))); n = normalize(mix(N,n,0.42));
        float deep = smoothstep(14.0,60.0,h), sh = mix(0.30,1.0,farSoft(w+vec3(0.0,2.0,0.0),0.012)), nl = dot(n,uSun), l = clamp(nl*0.62+0.40,0.0,1.0)*sh, fw = max(dot(v,uSun),0.0);
        float puff = texture2D(uN,(w.xz+vec2(uT*1.6,uT*0.7))/61.0).a*0.6+texture2D(uN,(w.xz+vec2(uT*1.6,uT*0.7))/23.0).a*0.4; l *= mix(1.0,0.80+0.40*puff,1.0/(1.0+dist*0.004));
        vec3 dark = mix(uMid,uZen,0.46)*mix(0.50,0.98,deep)+uHor*0.10*deep, lite = uSunC*0.74+uHor*0.36; vec3 c = mix(dark,lite,l*l*(3.0-2.0*l)*mix(0.30,1.0,deep));
        c += uSunC*(pow(fw,7.0)*0.34+pow(1.0-max(dot(n,-v),0.0),3.0)*pow(fw,2.0)*0.30)*deep*sh; // 해 쪽 구름은 가장자리가 빛남
        c = mix(c,airCol(v),airAmt(dist*0.8)*0.96);
        gl_FragColor = vec4(c,1.0);
      }`})));

  // 섬 허리와 하늘길에 걸린 뭉게구름
  const list = [];
  isles.forEach(s => { for (let i = 0; i < 24; i++) { const a = i / 24 * 6.283 + rnd() * 0.3, r = coast(s.i, a) * (0.82 + rnd() * 0.5); list.push([s.x + Math.cos(a) * r, s.y - 34 - rnd() * 48, s.z + Math.sin(a) * r, 46 + rnd() * 52]); } });
  for (let i = 0; i < 80; i++) { const a = rnd() * 6.283, r = 160 + rnd() * 880; list.push([Math.cos(a) * r, -48 + rnd() * 34 + (i % 9 ? 0 : 130 + rnd() * 50), Math.sin(a) * r, 60 + rnd() * 90]); }
  const q = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 0.62)); q.instanceCount = list.length;
  q.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4));
  const puffs = add(new THREE.Mesh(q, new THREE.ShaderMaterial({uniforms: {...U, uPuff: {value: puffTex()}}, transparent: true, depthWrite: false,
    vertexShader: COMMON + SEA + `attribute vec4 aP; varying vec2 v; varying float k,a,soft; varying vec3 r;
      void main(){ v = uv; k = fract(aP.w*7.31); vec3 c = aP.xyz+vec3(sin(uT*0.02+k*6.3)*14.0,sin(uT*0.05+k*9.0)*2.0,cos(uT*0.017+k*4.0)*14.0); vec4 p = viewMatrix*vec4(c,1.0); float d = -p.z; a = smoothstep(14.0,80.0,d); p.xy += position.xy*aP.w*vec2(k>0.5?1.0:-1.0,1.0); r = c-cameraPosition; vec3 rt = vec3(viewMatrix[0].x,viewMatrix[1].x,viewMatrix[2].x), up = vec3(viewMatrix[0].y,viewMatrix[1].y,viewMatrix[2].y), q = c+(rt*position.x+up*position.y)*aP.w; soft = (q.y-(${CLOUD}.0-34.0+seaV(q.xz,14.0)))/18.0; gl_Position = projectionMatrix*p; }`,
    fragmentShader: COMMON + `uniform sampler2D uPuff; varying vec2 v; varying float k,a,soft; varying vec3 r;
      void main(){ float id = floor(fract(k*17.3)*4.0); vec4 t = texture2D(uPuff,(vec2(mod(id,2.0),floor(id/2.0))+v)*0.5); float dist = length(r); vec3 d = r/dist; float s = pow(max(dot(d,uSun),0.0),5.0);
        vec3 c = mix(mix(uMid,uZen,0.32)*0.86,uSunC*0.62+uHor*0.42,smoothstep(0.25,0.95,t.r)) + uSunC*s*0.30*(1.0-t.a*0.5);
        c = mix(c,airCol(d),airAmt(dist)*0.85); gl_FragColor = vec4(c,smoothstep(0.05,0.95,t.a)*a*0.92*smoothstep(0.0,1.0,soft)); }`}))); puffs.renderOrder = 3;

  // 날리는 것들: 섬마다 눈·꽃잎·단풍잎·홀씨·모래·반딧불·은행잎·편지 조각
  const cnt = 620, fg = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); fg.instanceCount = cnt;
  fg.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(cnt * 4).map(() => rnd()), 4));
  const drift = {uA: {value: C(1, 1, 1)}, uB: {value: C(1, 1, 1)}, uK: {value: new THREE.Vector4(0, 1, 1, 1)}}; // uK: [모양, 크기, 떨어지는 빠르기, 양]
  add(new THREE.Mesh(fg, new THREE.ShaderMaterial({uniforms: {...U, ...drift}, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: COMMON + `attribute vec4 aO; uniform vec4 uK; varying vec2 v; varying float s,a,o;
      void main(){ v = uv-0.5; s = aO.w; vec3 S = vec3(56.0,24.0,56.0), c = uHero+vec3(0.0,8.0,0.0);
        vec3 q = aO.xyz*S+vec3(uT*1.3+sin(uT*0.7+aO.w*40.0)*1.6,-uT*uK.z*(0.7+aO.w*0.6),uT*0.8+cos(uT*0.6+aO.x*30.0)*1.6); q = c+(fract((q-c)/S)-0.5)*S;
        float t = uT*(1.2+aO.w*1.6)+aO.x*40.0; vec3 p = position*uK.y*(0.7+aO.y*0.6);
        if(uK.x>0.5&&uK.x<4.5){ p = vec3(p.x*cos(t)-p.y*sin(t)*0.3,p.x*sin(t)*0.8+p.y*0.4,p.y*cos(t*0.7)+p.x*0.3); vec4 e = viewMatrix*vec4(q+p,1.0); gl_Position = projectionMatrix*e; o = -e.z; }
        else { vec4 e = viewMatrix*vec4(q,1.0); e.xy += p.xy; gl_Position = projectionMatrix*e; o = -e.z; }
        a = smoothstep(0.6,3.0,o)*(1.0-smoothstep(20.0,28.0,distance(q,uHero)))*step(aO.z,uK.w); o = 0.5+0.5*sin(uT*1.7+aO.x*70.0); }`,
    fragmentShader: COMMON + `uniform vec3 uA,uB; uniform vec4 uK; varying vec2 v; varying float s,a,o;
      void main(){ float m = 0.0, r = length(v)*2.0, t = atan(v.y,v.x); vec3 c = mix(uA,uB,s); float lit = 1.0;
        if(uK.x<0.5) m = smoothstep(1.0,0.2,r)*0.85;                                       // 눈
        else if(uK.x<1.5) m = 1.0-smoothstep(0.9,1.0,length(v*vec2(3.2,2.05))-0.12*v.y);   // 꽃잎
        else if(uK.x<2.5) m = 1.0-smoothstep(0.92,1.0,r/(0.46+0.50*pow(abs(cos(t*2.5)),0.7))); // 단풍잎
        else if(uK.x<3.5) m = (1.0-smoothstep(0.94,1.0,r))*step(abs(t-1.57),1.05)+step(abs(v.x),0.03)*step(v.y,0.0)*step(-0.45,v.y); // 은행잎
        else { m = pow(max(1.0-r,0.0),2.0)*o*1.4; lit = 0.0; }                             // 빛 알갱이
        vec3 l = c*(uSunC*0.62+uMid*0.45+0.12); gl_FragColor = vec4(mix(c*1.8,l,lit),m*a); if(gl_FragColor.a<0.01) discard; }`}))).renderOrder = 4;
  const DRIFT = [ // [색 두 가지, 모양, 크기, 떨어지는 빠르기, 양]
    [C(1, 1, 1), C(0.86, 0.92, 1), 0, 0.10, 1.7, 1], [C(1, 0.66, 0.76), C(1, 0.86, 0.89), 1, 0.17, 0.9, 0.9], [C(0.92, 0.20, 0.05), C(1, 0.52, 0.08), 2, 0.26, 1.0, 0.45], [C(1, 0.85, 0.5), C(1, 0.95, 0.75), 5, 0.13, -0.1, 0.4],
    [C(1, 0.76, 0.52), C(1, 0.88, 0.7), 5, 0.10, 0.1, 0.5], [C(0.75, 1, 0.45), C(1, 0.95, 0.5), 5, 0.20, -0.15, 0.45], [C(1, 0.76, 0.06), C(1, 0.90, 0.25), 3, 0.22, 0.95, 0.6], [C(1, 0.86, 0.92), C(1, 1, 1), 1, 0.14, 0.5, 0.4], [C(1, 0.9, 0.9), C(1, 1, 1), 5, 0.12, 0.05, 0.16],
    [C(0.42, 0.39, 0.40), C(0.62, 0.58, 0.58), 0, 0.055, 0.35, 0.4], // 색을 잃은 섬: 재 같은 먼지
  ];
  let cur = HUB;
  return {puffs,
    drift(k, dt) { // 섬이 바뀌면 천천히 사라졌다가 새 잎으로 바뀜
      if (k < 0) k = 8; const K = drift.uK.value;
      if (k !== cur) { K.w = Math.max(0, K.w - dt * 0.8); if (K.w > 0.01) return; cur = k; }
      const d = DRIFT[cur]; drift.uA.value.copy(d[0]); drift.uB.value.copy(d[1]); K.set(d[2], d[3], d[4], Math.min(d[5], K.w + dt * 0.5));
    },
  };
}
