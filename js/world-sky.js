// 하늘: 편지를 전할수록 새벽 → 낮 → 분홍 노을 → 별밤으로 흐르는 빛, 구름바다, 떠다니는 구름, 섬마다 다른 꽃잎과 눈
import * as THREE from 'three';
import {U, COMMON, CLOUD, HUB, isles, coast, canvasTex, rnd} from './world-map.js';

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
  sun.color.copy(a[2]).lerp(b[2], f); sun.intensity = 1.55; hemi.color.copy(a[6]).lerp(b[6], f); hemi.groundColor.copy(a[7]).lerp(b[7], f); hemi.intensity = 0.92;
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
float tower(vec2 p){ return texture2D(uN,p).r*0.60 + texture2D(uN,p*vec2(3.0,2.6)+0.4).g*0.32 + texture2D(uN,p*vec2(8.0,7.0)).a*0.08; }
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
  float az = atan(r.x,r.z)/6.2831853;
  vec3 dark = mix(uMid,uZen,0.40)*0.84, lite = uSunC*0.50 + uHor*0.40;
  if(y>0.0){ // 높은 새털구름
    vec2 p = r.xz/(y+0.16)*0.085 + vec2(uT*0.0009,uT*0.0004); float q = dens(p), a = smoothstep(0.58,0.80,q);
    float lit = clamp(0.62+(q-dens(p+normalize(uSun.xz+0.001)*0.012))*5.5,0.0,1.0);
    vec3 cl = mix(dark,lite,lit*(1.0-0.45*smoothstep(0.6,0.85,q))) + uSunC*pow(s,8.0)*(1.0-a)*0.5;
    c = mix(c,cl,a*smoothstep(0.10,0.4,y)*mix(0.62,0.16,uStar));
  }
  for(int i=0;i<2;i++){ // 지평선에 솟은 뭉게구름 두 겹
    float f = float(i); vec2 p = vec2(az*(7.0-f*2.0)+f*0.37+uT*0.0006,y*(1.35-f*0.35)+f*0.31);
    float top = (0.01+0.30*smoothstep(0.36,0.74,texture2D(uN,vec2(az*(3.0+f)+f*0.6,0.7)).r))*(1.0-f*0.38), q = tower(p+(vec2(texture2D(uN,p*1.7).g,texture2D(uN,p*1.7+0.5).g)-0.5)*0.045);
    float rim = top-y+(q-0.5)*0.40, a = smoothstep(0.0,0.055,rim), q2 = tower(p+vec2(sign(sin(atan(uSun.x,uSun.z)-az*6.2831853))*0.012,0.026));
    float lit = clamp(0.34+(q-q2)*3.6+smoothstep(0.13,0.0,rim)*0.55,0.0,1.0);
    vec3 cl = mix(mix(uMid,uHor,0.30)*0.78,lite*1.15,lit) + uSunC*pow(s,10.0)*0.35;
    c = mix(c,mix(cl,c,0.08+f*0.10+exp(-max(y,0.0)*15.0)*0.70),a*step(-0.03,y));
  }
  gl_FragColor = vec4(c,1.0);
}`;
const SEA = `
float bil(float x){ return sin(min(1.0,abs(x*2.0-1.0)*1.55)*1.5708); }
float seaH(vec2 p, float lod){ vec2 q = p+vec2(uT*1.6,uT*0.7); float a = bil(textureLod(uN,q/1700.0,lod).r), b = bil(textureLod(uN,q/760.0+0.3,lod).g), c = textureLod(uN,q/330.0+0.7,lod).g; return a*24.0+b*24.0+c*20.0; }
// 그물 꼭짓점용 높이. 그물은 카메라를 따라 움직이므로, 꼭짓점 간격(gap)보다 잔 굴곡을 지우지 않으면 움직일 때마다 구름이 떨린다
float seaV(vec2 p, float gap){ vec2 q = p+vec2(uT*1.6,uT*0.7); float g = log2(gap*256.0*2.5), a = bil(textureLod(uN,q/1700.0,max(g-log2(1700.0),2.0)).r), b = bil(textureLod(uN,q/760.0+0.3,max(g-log2(760.0),2.0)).g), c = textureLod(uN,q/330.0+0.7,max(g-log2(330.0),2.0)).g; return a*24.0+b*24.0+c*20.0; }`;

const puffTex = () => canvasTex(256, (g, n) => { // 몽글몽글한 구름 한 덩이: 위는 밝고 아래는 그늘
  const blob = (x, y, r, a, l) => { const q = g.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${l},${l},${l},${a})`); q.addColorStop(0.6, `rgba(${l},${l},${l},${a * 0.6})`); q.addColorStop(1, `rgba(${l},${l},${l},0)`); g.fillStyle = q; g.fillRect(0, 0, n, n); };
  for (let i = 0; i < 230; i++) { const x = n * (0.5 + (rnd() - 0.5) * 0.74), e = Math.max(0.08, 1 - (Math.abs(x / n - 0.5) * 2.5) ** 2), y = n * (0.70 - rnd() * 0.46 * e), r = n * (0.035 + rnd() * 0.075 * (0.5 + e * 0.5)); blob(x, y, r, 0.62, 118 + (1 - y / n) * 190 + rnd() * 16); }
}, false);

export function buildSky(scene) {
  const add = m => { m.frustumCulled = false; scene.add(m); return m; };
  const dome = add(new THREE.Mesh(new THREE.SphereGeometry(3000, 48, 32), new THREE.ShaderMaterial({uniforms: U, side: THREE.BackSide, depthWrite: false,
    vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix*mat4(mat3(viewMatrix))*vec4(position,1.0); gl_Position = p.xyww; }', fragmentShader: COMMON + DOME}))); dome.renderOrder = -10;

  // 구름바다: 카메라를 따라다니는 둥근 그물. 멀리는 하늘과 섞임
  const g = new THREE.BufferGeometry(), P = [], I = [], rings = 150, segs = 288;
  for (let i = 0; i <= rings; i++) { const r = 6 + 3600 * (i / rings) ** 2.6; for (let j = 0; j < segs; j++) { const a = j / segs * Math.PI * 2; P.push(Math.cos(a) * r, 0, Math.sin(a) * r); if (i < rings) { const q = i * segs + j, n = i * segs + (j + 1) % segs; I.push(q, n, q + segs, n, n + segs, q + segs); } } }
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I);
  const sea = add(new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: U, side: THREE.DoubleSide,
    vertexShader: COMMON + SEA + `varying vec3 w; void main(){ float r = length(position.xz), gap = max(r*0.0218,3600.0*2.6/150.0*pow(r/3600.0,0.615)); w = position+vec3(cameraPosition.x,0.0,cameraPosition.z)+modelMatrix[3].xyz; w.y = ${CLOUD}.0-34.0+seaV(w.xz,gap); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0); }`,
    fragmentShader: COMMON + SEA + `varying vec3 w;
      float fine(vec2 p){ vec2 q = p+vec2(uT*1.6,uT*0.7); return seaH(p,0.0)+bil(texture2D(uN,q/260.0).g)*7.0+bil(texture2D(uN,q/210.0+0.4).a)*2.6; }
      void main(){
        vec3 v = w-cameraPosition; float dist = length(v); v /= dist; float e = 5.0+dist*0.014, h = fine(w.xz);
        vec3 n = normalize(vec3(h-fine(w.xz+vec2(e,0.0)),e*1.15,h-fine(w.xz+vec2(0.0,e))));
        float l = clamp(dot(n,uSun)*0.95+0.22,0.0,1.0), deep = smoothstep(16.0,62.0,h);
        vec3 c = mix(mix(uMid,uZen,0.42)*mix(0.58,0.92,deep),uSunC*0.62+uHor*0.44,l*mix(0.35,1.0,deep));
        c += uSunC*pow(max(dot(v,uSun),0.0),7.0)*0.32*deep;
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
      void main(){ vec4 t = texture2D(uPuff,v); float dist = length(r); vec3 d = r/dist; float s = pow(max(dot(d,uSun),0.0),5.0);
        vec3 c = mix(mix(uMid,uZen,0.25)*0.86,uSunC*0.52+uHor*0.52,smoothstep(0.52,0.92,t.r)) + uSunC*s*0.30*(1.0-t.a*0.5);
        c = mix(c,airCol(d),airAmt(dist)*0.85); gl_FragColor = vec4(c,smoothstep(0.05,0.95,t.a)*a*0.86*smoothstep(0.02,0.30,v.y)*smoothstep(0.0,1.0,soft)); }`}))); puffs.renderOrder = 3;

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
  return {
    drift(k, dt) { // 섬이 바뀌면 천천히 사라졌다가 새 잎으로 바뀜
      if (k < 0) k = 8; const K = drift.uK.value;
      if (k !== cur) { K.w = Math.max(0, K.w - dt * 0.8); if (K.w > 0.01) return; cur = k; }
      const d = DRIFT[cur]; drift.uA.value.copy(d[0]); drift.uB.value.copy(d[1]); K.set(d[2], d[3], d[4], Math.min(d[5], K.w + dt * 0.5));
    },
  };
}
