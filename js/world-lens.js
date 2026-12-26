// 화면 후처리: 틈새와 물건 밑에 지는 부드러운 그늘(주변광 가림), 대화 장면의 배경 흐림
import * as THREE from 'three';
import {Pass, FullScreenQuad} from 'three/addons/postprocessing/Pass.js';

const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.0,1.0); }';
const DEPTH = `uniform sampler2D tDepth; uniform vec2 uNF,uTan; varying vec2 v;
float zAt(vec2 p){ float d = texture2D(tDepth,p).r; return uNF.x*uNF.y/(uNF.y-d*(uNF.y-uNF.x)); }
vec3 posAt(vec2 p){ float z = zAt(p); return vec3((p*2.0-1.0)*uTan*z,-z); }`;

export class Lens extends Pass {
  constructor(camera) {
    super(); this.camera = camera; this.ao = true; this.half = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, depthBuffer: false, minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter});
    const shared = {tDepth: {value: null}, uNF: {value: new THREE.Vector2()}, uTan: {value: new THREE.Vector2()}, uPx: {value: new THREE.Vector2()}};
    this.shade = new THREE.ShaderMaterial({uniforms: {...shared}, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: DEPTH + `
      uniform vec2 uPx;
      void main(){
        vec3 p = posAt(v); float z = -p.z; if(z>170.0){ gl_FragColor = vec4(1.0,z,0.0,1.0); return; }
        // 이웃 점 가운데 더 가까운 쪽으로 면의 방향을 잼
        vec3 r = posAt(v+vec2(uPx.x,0.0))-p, l = p-posAt(v-vec2(uPx.x,0.0)), u = posAt(v+vec2(0.0,uPx.y))-p, d = p-posAt(v-vec2(0.0,uPx.y));
        vec3 n = normalize(cross(abs(r.z)<abs(l.z)?r:l,abs(u.z)<abs(d.z)?u:d));
        float turn = fract(52.9829189*fract(dot(gl_FragCoord.xy,vec2(0.06711056,0.00583715))))*6.2831853, sum = 0.0;
        for(int i=0;i<12;i++){
          float f = (float(i)+0.5)/12.0, a = turn+float(i)*2.3999632, R = mix(0.25,2.2,f*f)+z*0.006; vec2 o = vec2(cos(a),sin(a))*R/(uTan*z*2.0); o *= min(1.0,0.14/length(o));
          vec3 q = posAt(v+o)-p; float dd = dot(q,q); sum += max(0.0,dot(q,n)-0.03-z*0.0016)/(dd+0.06)*smoothstep(R*R*5.0,R*R,dd)*min(R,1.0);
        }
        gl_FragColor = vec4(mix(clamp(1.0-sum*0.30,0.0,1.0),1.0,smoothstep(80.0,170.0,z)),z,0.0,1.0);
      }`});
    this.mix = new THREE.ShaderMaterial({uniforms: {...shared, tDiffuse: {value: null}, tShade: {value: this.half.texture}, uAO: {value: 1}, uBlur: {value: 0}, uFocus: {value: 6}}, vertexShader: VS, depthTest: false, depthWrite: false, fragmentShader: DEPTH + `
      uniform sampler2D tDiffuse,tShade; uniform float uAO,uBlur,uFocus; uniform vec2 uPx;
      // 계산이 깨진 점(NaN·무한대)이 빛 번짐으로 퍼지지 않게 거름
      vec3 tap(vec2 p){ vec3 c = texture2D(tDiffuse,p).rgb; return any(isnan(c))||any(isinf(c)) ? vec3(0.2) : clamp(c,0.0,14.0); }
      float blurAt(float z){ return clamp(abs(1.0-uFocus/z)*1.5-0.12,0.0,1.0)*uBlur; }
      void main(){
        float z = zAt(v); vec3 c = tap(v);
        if(uBlur>0.01){ // 초점이 맞은 사람 뒤로 배경을 흐림
          float me = blurAt(z), W = 1.0; vec3 s = c; for(int i=0;i<22;i++){ float a = float(i)*2.3999632, r = sqrt((float(i)+0.5)/22.0); vec2 o = vec2(cos(a),sin(a))*r*0.011*vec2(uTan.y/uTan.x,1.0); float k = blurAt(zAt(v+o)), w = smoothstep(r-0.12,r+0.12,min(k,max(me,0.0)+0.02)*1.1); s += tap(v+o)*w; W += w; } c = s/W;
        }
        if(uAO>0.0){ float s = 0.0, W = 0.0; for(int y=-1;y<=2;y++) for(int x=-1;x<=2;x++){ vec2 q = texture2D(tShade,v+(vec2(float(x),float(y))-0.5)*uPx).rg; float w = 1.0/(0.02+abs(q.g-z)/z*8.0); s += q.r*w; W += w; }
          float a = mix(1.0,s/W,uAO); c *= mix(vec3(a),vec3(1.0),smoothstep(1.0,2.2,max(c.r,max(c.g,c.b)))) + (1.0-a)*vec3(0.05,0.03,0.05); }
        gl_FragColor = vec4(c,1.0);
      }`});
    this.quad = new FullScreenQuad();
  }
  setSize(w, h) { this.half.setSize(Math.ceil(w / 2), Math.ceil(h / 2)); this.shade.uniforms.uPx.value.set(2 / w, 2 / h); }
  render(renderer, writeBuffer, readBuffer) {
    const c = this.camera, u = this.mix.uniforms, t = Math.tan(c.fov * Math.PI / 360); u.tDepth.value = readBuffer.depthTexture; u.uNF.value.set(c.near, c.far); u.uTan.value.set(t * c.aspect, t); u.tDiffuse.value = readBuffer.texture; u.uAO.value = this.ao ? 1 : 0;
    if (this.ao) { this.quad.material = this.shade; renderer.setRenderTarget(this.half); this.quad.render(renderer); }
    this.quad.material = this.mix; renderer.setRenderTarget(this.renderToScreen ? null : writeBuffer); this.quad.render(renderer);
  }
}
