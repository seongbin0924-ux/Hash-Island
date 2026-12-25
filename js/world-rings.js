// 하늘길의 바람 고리: 섬 번호 순서(0→1→…→6→0)로 이어진 길과 우체국에서 섬으로 가는 길에 떠 있다.
// 통과하면 빨라지고 음이 하나씩 높아진다. 번호 순서의 길은 선형 탐사에서 편지가 넘어가는 길과 같다.
import * as THREE from 'three';
import {B, HUB, U, COMMON, isles, coast, ANNEX} from './world-map.js';

const V = (x, y, z) => new THREE.Vector3(x, y, z), R = 4.2;
export function buildRings(scene, onHit) {
  const list = [], add = (c, n, a, b) => { for (let k = 0; k < n; k++) { const t = a + (b - a) * (n > 1 ? k / (n - 1) : 0.5), p = c.getPointAt(t); if (ANNEX.some(q => Math.hypot(q.x - p.x, q.z - p.z) < q.r + 8)) continue; list.push({p, d: c.getTangentAt(t), off: 0}); } };
  const edge = (i, j) => { const s = isles[i], a = Math.atan2(isles[j].z - s.z, isles[j].x - s.x), r = coast(i, a) + 8; return V(s.x + Math.cos(a) * r, s.y + 13, s.z + Math.sin(a) * r); };
  for (let i = 0; i < B; i++) { const j = (i + 1) % B, a = edge(i, j), b = edge(j, i), m = a.clone().lerp(b, 0.5); m.multiplyScalar(1.07).setY((a.y + b.y) / 2 + 9); add(new THREE.CatmullRomCurve3([a, m, b]), 5, 0.04, 0.96); const c = edge(HUB, i), d = edge(i, HUB); if (c.distanceTo(d) > 40) add(new THREE.CatmullRomCurve3([c, c.clone().lerp(d, 0.5).setY((c.y + d.y) / 2 + 12), d]), 3, 0.15, 0.85); }
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.TorusGeometry(R, 0.42, 8, 56)), on = new THREE.InstancedBufferAttribute(new Float32Array(list.length).fill(1), 1), M = new THREE.Matrix4(), at = [], q = new THREE.Quaternion();
  g.instanceCount = list.length; for (const o of list) { q.setFromUnitVectors(V(0, 0, 1), o.d); at.push(o.p.x, o.p.y, o.p.z, q.x, q.y, q.z, q.w); } const buf = new THREE.InstancedInterleavedBuffer(new Float32Array(at), 7); g.setAttribute('aP', new THREE.InterleavedBufferAttribute(buf, 3, 0)); g.setAttribute('aQ', new THREE.InterleavedBufferAttribute(buf, 4, 3)); g.setAttribute('aG', on);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: COMMON + `attribute vec3 aP; attribute vec4 aQ; attribute float aG; varying float a,k,e; void main(){ vec3 c = vec3(normalize(position.xy)*${R.toFixed(1)},0.0), p = c*(1.0+(1.0-aG)*1.3)+(position-c)*(0.35+0.65*aG), n = normal; p += 2.0*cross(aQ.xyz,cross(aQ.xyz,p)+aQ.w*p); n += 2.0*cross(aQ.xyz,cross(aQ.xyz,n)+aQ.w*n); k = atan(position.y,position.x); vec3 w = aP+p+vec3(0.0,sin(uT*0.8+aP.x)*0.5,0.0); float d = distance(w,cameraPosition); a = aG*smoothstep(2.0,9.0,d)*(1.0-smoothstep(170.0,330.0,d)); e = abs(dot(n,normalize(cameraPosition-w))); gl_Position = projectionMatrix*viewMatrix*vec4(w,1.0); }`,
    fragmentShader: 'uniform float uT; varying float a,k,e; void main(){ float s = 0.55+0.45*sin(k*3.0-uT*2.6), t = smoothstep(0.88,1.0,sin(k*11.0+uT*1.3)); gl_FragColor = vec4(mix(vec3(1.0,0.72,0.55),vec3(1.0,0.93,0.74),s)*(pow(e,2.2)*(0.32+0.38*s)+t*0.18)*a,1.0); }'})); m.frustumCulled = false; m.renderOrder = 5; scene.add(m);
  let chain = 0, left = 0; const was = V(0, 0, 0), step = V(0, 0, 0), v = V(0, 0, 0);
  return {list, show(on) { m.visible = on; }, update(dt, T, pos, active) {
    if ((left -= dt) < 0) chain = 0; step.subVectors(pos, was); let dirty = false; list.forEach((o, i) => { // 지난 순간과 지금 사이에 고리 면을 지났는지 봄
      if (o.off > 0) { o.off -= dt; on.array[i] = o.off > 11 ? (o.off - 11) : Math.max(0, 1 - Math.max(0, o.off) / 1.5) * (o.off < 1.5 ? 1 : 0); if (o.off <= 0) on.array[i] = 1; dirty = true; return; } if (!active || step.length() > 12) return;
      const a = v.subVectors(was, o.p).dot(o.d), b = v.subVectors(pos, o.p).dot(o.d); if (a * b > 0 || Math.abs(a) > 12) return; v.copy(was).addScaledVector(step, a / (a - b || 1)).sub(o.p); v.y += 1; if (v.length() < R + 0.8) { o.off = 12; on.array[i] = 1; dirty = true; left = 7; onHit(chain++); }
    }); was.copy(pos); if (dirty) on.needsUpdate = true;
  }};
}
