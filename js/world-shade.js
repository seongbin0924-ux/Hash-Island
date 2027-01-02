// 먼 그늘과 물에 비친 풍경
// 해 그림자는 두 겹이다. 가까운 곳(둘레 62m)은 매 순간 또렷하게, 하늘 섬 전체는 큰 지도 한 장에 담아 해가 움직였을 때만 다시 그린다.
import * as THREE from 'three';
import {U} from './world-map.js';

const SPAN = 700; // 하늘 섬 전체를 덮는 반지름(m)
export function buildDistant(scene, sun) {
  const s = new THREE.DirectionalLight('#000000', 0); s.castShadow = true; Object.assign(s.shadow.camera, {left: -SPAN, right: SPAN, top: SPAN, bottom: -SPAN, near: 10, far: 2600}); s.shadow.bias = -0.0009; s.shadow.normalBias = 0.7; s.shadow.radius = 1.6; s.shadow.autoUpdate = false; scene.add(s, s.target);
  const last = new THREE.Vector3(); let wait = 0, size = 0, stale = true;
  return {
    light: s, touch() { stale = true; }, // touch: 나무가 자라거나 섬이 생겨서 다시 그려야 함
    resize(n) { if (n === size) return; size = n; s.castShadow = n > 0; U.uFarOn.value = 0; if (n) { s.shadow.mapSize.set(n, n); s.shadow.map?.dispose(); s.shadow.map = null; } stale = true; last.set(0, 0, 0); },
    update(dt, calm = false) { // 해가 0.5도 넘게 움직였거나 세상이 바뀌었을 때만. 한 번 그리면 0.6초는 쉼
      wait -= dt; if (!size) return; if (s.shadow.map) { U.uFarT.value = s.shadow.map.texture; U.uFarOn.value = 1; }
      if (wait > 0 || calm || !stale && last.dot(U.uSun.value) > 0.99996) return; wait = 0.6; stale = false; last.copy(U.uSun.value);
      s.target.position.set(0, -10, 0); s.position.copy(s.target.position).addScaledVector(last, 1300); s.updateMatrixWorld(); s.target.updateMatrixWorld(); s.shadow.needsUpdate = true; s.shadow.updateMatrices(s); U.uFarM.value.copy(s.shadow.matrix);
    },
  };
}
// 직접 만든 셰이더(구름바다, 물, 빛줄기)에서 먼 그늘을 읽는 조각
export const FAR = `#include <packing>
uniform sampler2D uFarT; uniform mat4 uFarM; uniform float uFarOn;
float farTap(vec3 q, vec2 o){ return step(q.z-0.0012,unpackRGBAToDepth(texture2D(uFarT,q.xy+o))); }
float farLit(vec3 p){ if(uFarOn<0.5) return 1.0; vec3 q = (uFarM*vec4(p,1.0)).xyz; if(q.x<0.0||q.x>1.0||q.y<0.0||q.y>1.0||q.z>1.0) return 1.0; return farTap(q,vec2(0.0)); }
float farSoft(vec3 p, float r){ if(uFarOn<0.5) return 1.0; vec3 q = (uFarM*vec4(p,1.0)).xyz; if(q.x<0.0||q.x>1.0||q.y<0.0||q.y>1.0||q.z>1.0) return 1.0; float s = 0.0; for(int i=0;i<8;i++){ float a = float(i)*2.4, k = sqrt((float(i)+0.5)/8.0)*r; s += farTap(q,vec2(cos(a),sin(a))*k); } return s/8.0; }`;

// 물에 비친 풍경: 가장 가까운 연못의 물 높이를 거울 삼아 세상을 한 번 더 그림. 풀과 구름 조각은 빼서 가볍게 함
export function buildMirror(renderer, scene, ponds, hide) {
  const cam = new THREE.PerspectiveCamera(), P = new THREE.Vector3(), L = new THREE.Vector3(), up = new THREE.Vector3(), plane = new THREE.Plane(), clip = new THREE.Vector4(), q = new THREE.Vector4(), M = U.uMirM.value; let rt = null, size = 0, odd = 0;
  return {
    resize(n) { if (n === size) return; size = n; rt?.dispose(); rt = n ? new THREE.WebGLRenderTarget(n, Math.round(n * 0.6), {type: THREE.HalfFloatType, samples: n > 600 ? 4 : 0}) : null; U.uMirT.value = rt?.texture ?? null; U.uMirOn.value = 0; },
    render(eye) {
      if (!rt) return; let best = null, bd = 150; for (const p of ponds) { const d = Math.hypot(p.x - eye.position.x, p.z - eye.position.z) - p.r; if (d < bd) { bd = d; best = p; } }
      const h = best?.y; if (!best || eye.position.y < h + 0.15 || eye.position.y > h + 90) { U.uMirOn.value = 0; return; }
      eye.getWorldDirection(L); if (bd > 14 && L.x * (best.x - eye.position.x) + L.z * (best.z - eye.position.z) < -best.r) { U.uMirOn.value = 0; return; } if (size < 600 && U.uMirOn.value && ++odd % 2) return; // 가벼운 단계에서는 한 장씩 걸러 그림
      P.copy(eye.position); L.add(P); up.set(0, 1, 0).applyQuaternion(eye.quaternion); P.y = 2 * h - P.y; L.y = 2 * h - L.y; up.y = -up.y; cam.position.copy(P); cam.up.copy(up); cam.lookAt(L); cam.near = eye.near; cam.far = eye.far; cam.updateMatrixWorld(); cam.projectionMatrix.copy(eye.projectionMatrix);
      M.set(0.5, 0, 0, 0.5, 0, 0.5, 0, 0.5, 0, 0, 0.5, 0.5, 0, 0, 0, 1).multiply(cam.projectionMatrix).multiply(cam.matrixWorldInverse);
      // 물 아래에 있는 것은 잘라 냄
      plane.setFromNormalAndCoplanarPoint(up.set(0, 1, 0), P.set(0, h - 0.06, 0)).applyMatrix4(cam.matrixWorldInverse); clip.set(plane.normal.x, plane.normal.y, plane.normal.z, plane.constant); const e = cam.projectionMatrix.elements; q.set((Math.sign(clip.x) + e[8]) / e[0], (Math.sign(clip.y) + e[9]) / e[5], -1, (1 + e[10]) / e[14]); clip.multiplyScalar(2 / clip.dot(q)); e[2] = clip.x; e[6] = clip.y; e[10] = clip.z + 1; e[14] = clip.w;
      const was = hide.map(o => o.visible), auto = renderer.shadowMap.autoUpdate, to = renderer.getRenderTarget(); for (const o of hide) o.visible = false; renderer.shadowMap.autoUpdate = false; U.uMirOn.value = 0;
      renderer.setRenderTarget(rt); renderer.clear(); renderer.render(scene, cam); renderer.setRenderTarget(to); renderer.shadowMap.autoUpdate = auto; hide.forEach((o, i) => { o.visible = was[i]; }); U.uMirOn.value = 1; U.uMirY.value = h;
    },
  };
}
