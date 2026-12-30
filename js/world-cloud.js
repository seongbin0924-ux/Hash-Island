// 하늘의 뭉게구름: 구름층을 빛이 지나가는 만큼 셈해서(입체 구름) 하늘 한 바퀴 그림으로 구워 둔다.
// 그림에는 색 대신 "햇빛이 닿은 양, 하늘빛이 닿은 양, 거리, 짙기"만 담으므로 시간의 색이 바뀌어도 그대로 쓴다. 해의 자리가 바뀌었을 때만 조금씩 나누어 다시 굽고, 다 되면 서서히 바꾼다.
import * as THREE from 'three';
import {FullScreenQuad} from 'three/addons/postprocessing/Pass.js';
import {U} from './world-map.js';

// 이어 붙여도 티가 나지 않는 입체 무늬. r: 몽글몽글한 덩어리, g: 가장자리의 잔 결
function lumps(n = 48) {
  let s = 7; const rnd = () => (s = (s * 16807) % 2147483647) / 2147483647, d = new Uint8Array(n * n * n * 2), cells = f => { const c = new Float32Array(f * f * f * 3).map(() => rnd()); return (x, y, z) => { x *= f; y *= f; z *= f; const i = Math.floor(x), j = Math.floor(y), k = Math.floor(z); let m = 9; for (let a = -1; a < 2; a++) for (let b = -1; b < 2; b++) for (let e = -1; e < 2; e++) { const q = (((i + a + f) % f) + ((j + b + f) % f) * f + ((k + e + f) % f) * f * f) * 3, u = i + a + c[q] - x, v = j + b + c[q + 1] - y, w = k + e + c[q + 2] - z, r = u * u + v * v + w * w; if (r < m) m = r; } return 1 - Math.min(1, Math.sqrt(m)); }; };
  const A = cells(4), B = cells(8), C = cells(14); for (let z = 0; z < n; z++) for (let y = 0; y < n; y++) for (let x = 0; x < n; x++) { const u = x / n, v = y / n, w = z / n, a = A(u, v, w), b = B(u, v, w), c = C(u, v, w), i = (x + y * n + z * n * n) * 2; d[i] = Math.min(255, (a * 0.62 + b * 0.27 + c * 0.11) * 300); d[i + 1] = Math.min(255, (b * 0.55 + c * 0.45) * 280); }
  const t = new THREE.Data3DTexture(d, n, n, n); t.format = THREE.RGFormat; t.wrapS = t.wrapT = t.wrapR = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.unpackAlignment = 1; t.needsUpdate = true; return t;
}
const COLS = 8, ROWS = 6;
export function buildClouds(renderer) {
  const own = {uL: {value: lumps()}, uN: U.uN, uDir: {value: new THREE.Vector3()}, uBox: {value: new THREE.Vector4(0, 0, 1, 1)}}, quad = new FullScreenQuad(new THREE.ShaderMaterial({uniforms: own, depthTest: false, depthWrite: false,
    vertexShader: 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.0,1.0); }',
    fragmentShader: `precision highp sampler3D; uniform sampler3D uL; uniform sampler2D uN; uniform vec3 uDir; uniform vec4 uBox; varying vec2 v;
      const float R = 90000.0, LO = 620.0, HI = 1650.0;
      float shell(float y, float h){ return -R*y+sqrt(R*R*y*y+2.0*R*h+h*h); }
      float up(vec3 p){ return (length(p+vec3(0.0,R,0.0))-R-LO)/(HI-LO); }
      // 구름 한 송이: 바닥은 평평하고 위는 둥글게 부풂. 땅에서 본 넓이(cov)가 높이를 정하고, 입체 무늬가 겉을 몽글몽글하게 밀어냄
      float dens(vec3 p, float h, bool fine){
        if(h<0.0||h>1.0) return 0.0; vec2 m = textureLod(uL,p/1700.0,0.0).rg; float b = m.x*0.58+textureLod(uL,p/640.0+0.3,0.0).r*0.42; vec2 u = p.xz+(m-0.5)*560.0; // 무늬로 자리를 흐트러뜨려 각진 곳이 없게 함
        float c = textureLod(uN,u/12500.0+0.13,1.0).r*0.45+textureLod(uN,u/4600.0+0.4,1.0).g*0.55, cov = (c-0.60)/0.20; if(cov<-0.45) return 0.0;
        float e = min(cov,0.9)-h*1.05+(b-0.52)*1.05; e = min(e,h*7.0+(b-0.55)*0.5); if(e<=0.0) return 0.0;
        if(fine){ float k = textureLod(uL,p/330.0,0.0).g*0.6+textureLod(uL,p/130.0,0.0).g*0.4; e -= k*0.20; } return clamp(e/0.16,0.0,1.0);
      }
      void main(){
        vec2 q = uBox.xy+v*uBox.zw; float a = q.x*6.2831853, y = q.y*q.y, c = sqrt(max(0.0,1.0-y*y)); vec3 r = vec3(sin(a)*c,y,cos(a)*c);
        float t0 = shell(y,LO), t1 = min(shell(y,HI),t0+15000.0), n = 150.0, dt = (t1-t0)/n, t = t0+dt*fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715)))), T = 1.0, sun = 0.0, sky = 0.0, far = 0.0, W = 0.0;
        for(int i=0;i<150;i++){
          vec3 p = r*t; float h = up(p), d = dens(p,h,true);
          if(d>0.004){
            float tau = 0.0, s = 45.0; vec3 l = p; for(int j=0;j<6;j++){ l += uDir*s; tau += dens(l,up(l),j<2)*s; s *= 1.75; }
            tau *= 0.0120; float lit = exp(-tau)*0.66+exp(-tau*0.25)*0.30+exp(-tau*0.06)*0.07; lit *= 1.0-0.45*exp(-d*7.0); // 여러 번 튄 빛, 얇은 가장자리는 조금 어둡게
            float k = 1.0-exp(-d*dt*0.0105), w = T*k; sun += lit*w; sky += (0.40+0.60*smoothstep(0.0,0.6,h))*(1.0-0.35*d)*w; far += t*w; W += w; T *= 1.0-k; if(T<0.01) break;
          }
          t += dt;
        }
        float A = 1.0-T; gl_FragColor = W>0.0 ? vec4(sun/W,sky/W,far/W/16000.0,A) : vec4(0.5,0.5,1.0,0.0);
        gl_FragColor.rgb *= A; // 이웃한 점과 섞여도 가장자리에 테가 생기지 않게 짙기를 곱해 둠
      }`}));
  let rt = [], size = 0, tile = -1, now = 0, blend = 1; const baked = new THREE.Vector3();
  const bake = i => { const to = renderer.getRenderTarget(), t = rt[1 - now], w = t.width / COLS, h = t.height / ROWS, x = i % COLS, y = i / COLS | 0; own.uBox.value.set(x / COLS, y / ROWS, 1 / COLS, 1 / ROWS); t.viewport.set(x * w, y * h, w, h); t.scissor.copy(t.viewport); t.scissorTest = true; renderer.setRenderTarget(t); quad.render(renderer); renderer.setRenderTarget(to); };
  const swap = () => { now = 1 - now; U.uCA.value = rt[1 - now].texture; U.uCB.value = rt[now].texture; };
  return {
    resize(n) { if (n === size) return; size = n; for (const t of rt) t.dispose(); rt = [0, 1].map(() => { const t = new THREE.WebGLRenderTarget(n, n * 0.375, {type: THREE.HalfFloatType, depthBuffer: false}); t.texture.wrapS = THREE.RepeatWrapping; t.texture.generateMipmaps = false; return t; }); tile = -1; blend = 1; baked.set(0, 0, 0); },
    all() { own.uDir.value.copy(U.uSun.value); baked.copy(U.uSun.value); for (let i = 0; i < COLS * ROWS; i++) bake(i); swap(); U.uCA.value = U.uCB.value; U.uCK.value = blend = 1; tile = -1; },
    update(dt) { // 한 번에 한 칸씩만 구워서 화면이 멈추지 않게 함
      if (blend < 1) { blend = Math.min(1, blend + dt / 1.6); U.uCK.value = blend; return; } if (tile < 0) { if (baked.dot(U.uSun.value) > 0.9993) return; baked.copy(U.uSun.value); own.uDir.value.copy(baked); tile = 0; }
      bake(tile++); if (tile >= COLS * ROWS) { tile = -1; swap(); blend = 0; U.uCK.value = 0; }
    },
  };
}
// 하늘 셰이더에서 구운 구름을 펼치는 조각. 지평선에 가까울수록 하늘빛에 잠김
export const CLOUDS = `uniform sampler2D uCA,uCB; uniform float uCK;
vec3 withClouds(vec3 c, vec3 r, float s){
  float y = max(r.y,0.0); vec2 q = vec2(fract(atan(r.x,r.z)/6.2831853+uT*0.00016),sqrt(y)); vec4 k = mix(textureLod(uCA,q,0.0),textureLod(uCB,q,0.0),uCK); if(k.a<0.003||r.y<-0.02) return c; k.rgb /= k.a;
  float night = uStar*0.55; vec3 lite = uSunC*(0.92+pow(s,5.0)*0.36+pow(s,40.0)*0.9)*(1.0-uStar*0.45)+uHor*0.10, dark = mix(uMid,uZen,0.34)*1.02+uHor*0.34*(1.0-uStar*0.6);
  vec3 col = lite*k.r+dark*k.g*(1.0-night*0.4); col += uSunC*pow(s,9.0)*0.45*(1.0-k.a); // 해 앞의 얇은 가장자리는 은빛으로 빛남
  float haze = 1.0-exp(-pow(k.b*1.35,1.7)); col = mix(col,skyCol(normalize(vec3(r.x,y*0.7+0.03,r.z))),clamp(haze,0.0,0.92)); return mix(c,col,smoothstep(0.0,0.95,k.a)*smoothstep(-0.004,0.03,r.y));
}`;
