// 등장인물: 배달부 너구리(털은 얇은 껍질을 겹쳐 표현, 종이 날개), 하늘 섬 사람들, 강아지, 종이학, 새
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {env as worldEnv, canvasTex, rnd} from './world-map.js';
import {box, cyl, ball, cone, TEX} from './world-build.js';
import {SHAPE, kit} from './world-face.js';

const env = (m, ...a) => { m.defines = {...m.defines, SOUL: ''}; return worldEnv(m, ...a); }; // 사람과 편지는 잿빛 섬에서도 제 색
const V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const SM = (c, o) => env(new THREE.MeshStandardMaterial({color: c, roughness: 0.8, ...o}), 'b0');
const S = ball(1, 28), s16 = ball(1, 18);
function part(geo, c, to, p = [0, 0, 0], s = [1, 1, 1], fur = 0, r = [0, 0, 0]) {
  const m = new THREE.Mesh(geo, c.isMaterial ? c : SM(c)); m.position.set(...p); m.scale.set(...s); m.rotation.set(...r); m.castShadow = m.receiveShadow = true; to.add(m);
  if (fur) for (let i = 1; i <= 9; i++) {
    const k = i / 9, f = new THREE.Mesh(geo, env(new THREE.MeshLambertMaterial({color: c}), 'fur' + i, q => {
      q.vertexShader = q.vertexShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <begin_vertex>', `vec3 transformed = position + normal*${(k * fur).toFixed(4)} + vec3(0.0,${(-k * k * fur * 0.45).toFixed(4)},0.0); vF = uv;`);
      q.fragmentShader = q.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec2 vF;').replace('#include <color_fragment>', `if(texture2D(uN,vF*vec2(2.6,1.5)).b < ${(0.22 + k * 0.62).toFixed(3)}) discard; diffuseColor.rgb *= ${(0.72 + k * 0.5).toFixed(3)};`)
        .replace('#include <emissivemap_fragment>', `totalEmissiveRadiance = diffuseColor.rgb*(uSunC*0.5+uMid*0.35)*pow(1.0-abs(dot(normalize(vRay),normalize((vec4(vNormal,0.0)*viewMatrix).xyz))),3.0)*0.9;`);
    })); f.receiveShadow = true; m.add(f);
  }
  return m;
}

const {cloth, face, prop, sheet} = kit(env, part, SM);

// ---------- 편지 ----------
export function envelope(to, scale = 1, tint = '#fff6e6') { // 빨강·파랑 테두리의 항공우편 봉투
  const g = new THREE.Group(); g.scale.setScalar(scale); to.add(g);
  const face = canvasTex(256, (c, n) => { c.fillStyle = tint; c.fillRect(0, 0, n, n); for (let i = -2; i < 34; i++) for (const [x, y, w, h] of [[i * 16, 0, 9, 14], [i * 16, n - 14, 9, 14]]) { c.fillStyle = i % 2 ? '#d9534a' : '#5b86c4'; c.save(); c.transform(1, 0, -0.5, 1, 0, 0); c.fillRect(x + y * 0.5, y, w, h); c.restore(); } c.strokeStyle = 'rgba(120,90,70,.45)'; c.lineWidth = 3; c.beginPath(); c.moveTo(0, 14); c.lineTo(n / 2, n * 0.58); c.lineTo(n, 14); c.stroke(); });
  part(box(0.72, 0.46, 0.05, 0.02), env(new THREE.MeshStandardMaterial({map: face, roughness: 0.7, emissive: '#ffcf9a', emissiveIntensity: 0.12}), 'b1'), g); part(cyl(0.065, 0.065, 0.04, 16).rotateX(PI / 2), '#c8402f', g, [0, 0.02, 0.035]); return g;
}

// ---------- 너구리 ----------
export function raccoon({fur = '#7f6f63', head = '#8d7c6f', mask = '#2c2421', belly = '#eadcc8', hat = '#2f69b3', scarf = '#f0bb4a', bag = true, wings = true} = {}) {
  const root = new THREE.Group(), body = new THREE.Group(), headG = new THREE.Group(), tail = new THREE.Group(), legs = [], arms = [], wing = []; root.add(body);
  part(S, fur, body, [0, 0.62, 0], [0.4, 0.45, 0.36], 0.11); part(S, belly, body, [0, 0.56, 0.15], [0.28, 0.34, 0.25], 0.08);
  headG.position.y = 1.22; body.add(headG);
  part(S, head, headG, [0, 0, 0], [0.45, 0.39, 0.4], 0.1); part(S, mask, headG, [0, 0.01, 0.2], [0.37, 0.13, 0.22], 0.05); part(S, '#f2e8da', headG, [0, -0.12, 0.3], [0.19, 0.14, 0.17], 0.05); part(S, '#1b1412', headG, [0, -0.05, 0.475], [0.06, 0.045, 0.04]); part(S, '#f2e8da', headG, [0, 0.16, 0.29], [0.3, 0.06, 0.12], 0.05);
  const lids = [];
  for (const s of [-1, 1]) {
    const eye = new THREE.Group(); headG.add(eye); lids.push(eye); eye.position.y = 0.02;
    part(S, '#fff', eye, [s * 0.145, 0, 0.375], [0.078, 0.085, 0.05]); part(S, '#0c0a0a', eye, [s * 0.14, 0, 0.412], [0.05, 0.06, 0.03]); part(S, new THREE.MeshBasicMaterial({color: '#fff'}), eye, [s * 0.125, 0.025, 0.44], [0.016, 0.016, 0.01]);
    part(S, '#5b4d44', headG, [s * 0.33, 0.32, -0.02], [0.15, 0.17, 0.07], 0.06); part(S, '#e8b9ac', headG, [s * 0.33, 0.31, 0.045], [0.085, 0.1, 0.03]);
    const leg = new THREE.Group(); leg.position.set(s * 0.19, 0.34, 0); body.add(leg); legs.push(leg); part(S, '#4a3d36', leg, [0, -0.12, 0], [0.13, 0.2, 0.14], 0.05); part(S, '#3a2f2a', leg, [0, -0.28, 0.07], [0.12, 0.065, 0.18]);
    const arm = new THREE.Group(); arm.position.set(s * 0.37, 0.86, 0.03); body.add(arm); arms.push(arm); part(S, '#5b4d44', arm, [0, -0.17, 0], [0.105, 0.23, 0.11], 0.05); part(S, '#3a2f2a', arm, [0, -0.38, 0.01], [0.09, 0.08, 0.09]);
  }
  const dk = new THREE.Color(hat).multiplyScalar(0.7);
  part(cyl(0.36, 0.41, 0.2, 32), hat, headG, [0, 0.4, -0.02]); part(cyl(0.38, 0.36, 0.06, 32), hat, headG, [0, 0.51, -0.02]); part(cyl(0.415, 0.415, 0.05, 32), '#f0bb4a', headG, [0, 0.33, -0.02]); part(S, '#' + dk.getHexString(), headG, [0, 0.31, 0.33], [0.3, 0.03, 0.18]); part(S, SM('#ffd36e', {metalness: 0.5, roughness: 0.3}), headG, [0, 0.42, 0.37], [0.065, 0.065, 0.03]);
  if (bag) { part(new THREE.TorusGeometry(0.435, 0.04, 8, 40), '#c8402f', body, [0, 0.68, 0.01], [0.98, 0.9, 1], 0, [PI / 2, 0.72, 0]); part(box(0.2, 0.42, 0.46, 0.06), '#c8402f', body, [0.5, 0.48, -0.03]); part(box(0.22, 0.2, 0.48, 0.05), '#e05a45', body, [0.505, 0.6, -0.03]); part(box(0.04, 0.08, 0.1, 0.01), '#ffd36e', body, [0.62, 0.52, -0.03]); }
  part(new THREE.TorusGeometry(0.33, 0.105, 12, 32), scarf, body, [0, 0.95, 0.02], [1, 0.95, 0.85], 0, [PI / 2, 0, 0]);
  tail.position.set(0, 0.42, -0.3); body.add(tail); for (let i = 0; i < 7; i++) part(S, i % 2 ? mask : head, tail, [0, i * 0.085 + 0.012 * i * i, -i * 0.13], [0.17 + Math.sin(i * 0.5) * 0.05, 0.17 + Math.sin(i * 0.5) * 0.05, 0.13], 0.09);
  if (wings) { // 편지지를 접어 만든 날개. 날 때만 펼쳐짐
    const paper = canvasTex(128, (c, n) => { c.fillStyle = '#fffaf0'; c.fillRect(0, 0, n, n); c.strokeStyle = 'rgba(110,130,180,.5)'; c.lineWidth = 2; for (let y = 14; y < n; y += 15) { c.beginPath(); c.moveTo(8, y); c.lineTo(n - 8 - (y * 7) % 40, y); c.stroke(); } });
    const m = env(new THREE.MeshStandardMaterial({map: paper, side: THREE.DoubleSide, roughness: 0.75, emissive: '#ffe6d6', emissiveIntensity: 0.42}), 'b1');
    for (const s of [-1, 1]) {
      const w = new THREE.Group(); w.position.set(s * 0.16, 0.92, -0.26); body.add(w); wing.push(w);
      for (let i = 0; i < 6; i++) { // 깃 한 장 = 가운데를 접은 종이
        const l = 1.75 - i * 0.17, wd = 0.42 - i * 0.02, g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, 0, l * 0.55, 0.06, wd * 0.5, l, 0, 0, l * 0.55, 0.06, -wd * 0.5, l * 0.5, -0.03, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0.5, 0.55, 1, 1, 0.5, 0.55, 0, 0.5, 0.5], 2)); g.setIndex([0, 1, 4, 1, 2, 4, 2, 3, 4, 3, 0, 4]); g.computeVertexNormals();
        const f = new THREE.Mesh(g, m); f.scale.x = s; f.rotation.y = s * (-0.34 + i * 0.27); f.position.y = -i * 0.025; f.castShadow = true; f.userData.a = s * (-0.34 + i * 0.27); w.add(f);
      }
    }
  }
  return {root, body, headG, tail, legs, arms, wing, lids};
}

// ---------- 사람들 ----------
// 머리 큰 둥근 체형. hair: short|bun|long|bob|cap, dress: robe(치마·한복 등 넓은 옷)
export const LOOK = {
  mom: {skin: '#f4cdb0', hair: 'long', hairC: '#4a332a', top: '#f3c9d3', bottom: '#fdf3ea', dress: 1, apron: '#fffaf2'},
  wife: {skin: '#efc6a6', hair: 'bun', hairC: '#dcdad8', top: '#8fb3cf', bottom: '#6f93b4', dress: 1, scarf: '#ffd79a', glasses: 1},
  father: {skin: '#e8bb96', hair: 'short', hairC: '#6d6258', top: '#c9b48a', bottom: '#6f7a4e', hat: 'explorer', hatC: '#d9c08f', beard: '#8a8076', vest: '#7d8f5a'},
  brother: {skin: '#f0c4a2', hair: 'short', hairC: '#2f2622', top: '#d96a3a', bottom: '#4c5a74', scarf: '#f4e2c4'},
  soldier: {skin: '#f2c9a8', hair: 'short', hairC: '#231d1b', top: '#2b2d38', bottom: '#2b2d38', hat: 'school', hatC: '#23252f', buttons: 1},
  mother: {skin: '#eabf9f', hair: 'bun', hairC: '#e6e3df', top: '#fbf6ee', bottom: '#b9c7da', dress: 1, hanbok: '#d98a9c', bowl: 1, short: 0.9},
  soldierB: {skin: '#efc3a0', hair: 'short', hairC: '#2a211d', top: '#30323d', bottom: '#30323d', hat: 'school', hatC: '#262833', buttons: 1},
  kidB: {skin: '#f6d0b4', hair: 'bob', hairC: '#5a3b2c', top: '#e2574a', bottom: '#4a5a80', hat: 'beanie', hatC: '#7fb0e8', scarf: '#fff1dc', short: 0.76},
  ski: {skin: '#eabd99', hair: 'short', hairC: '#3a2d28', top: '#4f9ac0', bottom: '#38465e', hat: 'beanie', hatC: '#f0b84a', scarf: '#e2574a'},
  painter: {skin: '#f3caae', hair: 'bob', hairC: '#7a4a35', top: '#f8efe2', bottom: '#8a77a8', hat: 'beret', hatC: '#c7586a', apron: '#e9ddc8'},
  baker: {skin: '#edc3a4', hair: 'short', hairC: '#d8d4ce', top: '#ffffff', bottom: '#8f8579', hat: 'baker', hatC: '#ffffff', beard: '#ece8e2', apron: '#f4d9b4'},
  hiker: {skin: '#e3b28e', hair: 'short', hairC: '#8b857e', top: '#3f8a6a', bottom: '#54483e', hat: 'explorer', hatC: '#c8553a', scarf: '#f0c24a'},
  student: {skin: '#f4ccb0', hair: 'long', hairC: '#2d2320', top: '#f2e3c8', bottom: '#8a4a3a', dress: 1, scarf: '#a8402f', glasses: 1},
  farmer: {skin: '#b98260', hair: 'short', hairC: '#2a201c', top: '#e8a94a', bottom: '#7a5238', hat: 'straw', hatC: '#e2c583'},
  runner: {skin: '#8f5f45', hair: 'short', hairC: '#1f1715', top: '#f2f2ea', bottom: '#d6533f', scarf: null},
  astro: {skin: '#d9a883', hair: 'long', hairC: '#30283c', top: '#3b4a86', bottom: '#2d3868', dress: 1, scarf: '#ffd66e'},
  merchant: {skin: '#c08a62', hair: 'short', hairC: '#33261f', top: '#f4e4c8', bottom: '#d9834a', dress: 1, hat: 'turban', hatC: '#e8705a', beard: '#4a382e'},
  ranger: {skin: '#e9bd98', hair: 'bob', hairC: '#8a5a38', top: '#8aa65a', bottom: '#6a5a40', hat: 'explorer', hatC: '#a5834e'},
  gardener: {skin: '#edc4a6', hair: 'bun', hairC: '#cfcbc6', top: '#c98ab4', bottom: '#7a9a5a', dress: 1, hat: 'straw', hatC: '#ecd49a', apron: '#fdf4e2', short: 0.92},
  scholar: {skin: '#edc6a8', hair: 'short', hairC: '#3a322e', top: '#f7f4ec', bottom: '#eef0ee', dress: 1, hat: 'gat', hatC: '#25222a', beard: '#d8d3cc'},
  // 둘째 날에 찾아오는 가족 (js/world-story2.js)
  hayun: {skin: '#f2cbb0', hair: 'bun', hairC: '#ece7e0', top: '#f0a3b8', bottom: '#fdeee6', dress: 1, scarf: '#ffe3ea'},
  manho: {skin: '#e6b994', hair: 'short', hairC: '#e2dfda', top: '#d8c39c', bottom: '#5c5a62', vest: '#7a6a52', beard: '#e6e2dc', glasses: 1},
  seojin: {skin: '#e9bf9c', hair: 'bob', hairC: '#c3bcb2', top: '#f3ead6', bottom: '#5f6f4a', hat: 'explorer', hatC: '#cdb27c', vest: '#7f9a5e'},
  minjae: {skin: '#efc4a3', hair: 'short', hairC: '#cbc6be', top: '#5f86b8', bottom: '#4a4550', scarf: '#d96a3a'},
  jiwoo: {skin: '#f3ccb1', hair: 'bob', hairC: '#ddd5ce', top: '#ffce6b', bottom: '#5f7fa8', scarf: '#fff3df'},
  suni: {skin: '#ecc2a2', hair: 'bun', hairC: '#eae6e0', top: '#fdf6e6', bottom: '#e8b93c', dress: 1, hanbok: '#c9484f', short: 0.94},
};
export function person(look) {
  const o = {h: 1, w: 1, ...LOOK[look], ...SHAPE[look]}, {h, w} = o, root = new THREE.Group(), body = new THREE.Group(), trunk = new THREE.Group(), headG = new THREE.Group(), arms = []; root.add(body); body.add(trunk); trunk.scale.set(w, h, w); body.rotation.x = o.stoop ?? 0; root.scale.setScalar((o.short ?? 1) * 1.12);
  const HR = cloth(o.hairC, 'strand'), top = cloth(o.top, 'knit'), low = cloth(o.bottom), wrap = c => cloth(c, 'knit');
  if (o.dress) { const g = new THREE.LatheGeometry([[0, 0.04], [0.42, 0.04], [0.45, 0.10], [0.36, 0.42], [0.25, 0.72], [0.2, 0.8]].map(p => new THREE.Vector2(...p)), 28); part(g, cloth(o.bottom, 'weave', {side: THREE.DoubleSide}), trunk); }
  else for (const s of [-1, 1]) { part(new THREE.CapsuleGeometry(0.11, 0.32, 6, 14), low, trunk, [s * 0.13, 0.3, 0]); part(s16, '#4a3a32', trunk, [s * 0.13, 0.07, 0.05], [0.12, 0.075, 0.18]); }
  part(new THREE.LatheGeometry([[0, 0.5], [0.25, 0.5], [0.29, 0.6], [0.28, 0.82], [0.2, 0.98], [0, 1.03]].map(p => new THREE.Vector2(...p)), 28), top, trunk);
  if (o.vest) part(new THREE.LatheGeometry([[0.27, 0.52], [0.305, 0.6], [0.295, 0.82], [0.215, 0.98]].map(p => new THREE.Vector2(...p)), 28, 0.5, 5.28), cloth(o.vest, 'weave', {side: THREE.DoubleSide}), trunk);
  if (o.apron) part(new THREE.LatheGeometry([[0.30, 0.40], [0.30, 0.6], [0.295, 0.86]].map(p => new THREE.Vector2(...p)), 14, -0.75, 1.5), cloth(o.apron, 'weave', {side: THREE.DoubleSide}), trunk, [0, 0, 0.02], [1, 1, o.dress ? 1.12 : 1]);
  if (o.scarf) part(new THREE.TorusGeometry(0.19, 0.07, 10, 24), wrap(o.scarf), trunk, [0, 0.99, 0], [1, 1, 0.9], 0, [PI / 2, 0, 0]);
  if (o.buttons) for (let i = 0; i < 4; i++) part(s16, SM('#ffd36e', {metalness: 0.5, roughness: 0.3}), trunk, [0, 0.62 + i * 0.09, 0.285 - Math.max(0, i - 2) * 0.03], [0.024, 0.024, 0.014]);
  if (o.hanbok) { part(box(0.07, 0.34, 0.02, 0.01), o.hanbok, trunk, [0.07, 0.72, 0.29], [1, 1, 1], 0, [-0.12, 0, 0.12]); part(new THREE.TorusGeometry(0.2, 0.03, 8, 24), '#ffffff', trunk, [0, 0.96, 0.02], [1, 1, 0.9], 0, [PI / 2, 0, 0]); }
  for (const s of [-1, 1]) { const a = new THREE.Group(); a.position.set(s * 0.27 * w, 0.9 * h, 0); a.rotation.z = s * 0.24; body.add(a); arms.push(a); part(new THREE.CapsuleGeometry(0.08, 0.26, 6, 12), top, a, [0, -0.17, 0]); part(s16, o.skin, a, [0, -0.38, 0], [0.075, 0.08, 0.075]); }
  // 머리와 얼굴
  headG.position.y = 0.98 * h + 0.34; body.add(headG); part(S, o.skin, headG, [0, 0, 0], [0.33, 0.32, 0.31]); part(s16, o.skin, headG, [0, -0.055, 0.31], [0.028, 0.024, 0.022]);
  const lids = [];
  for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.115, 0, 0.288); headG.add(e); lids.push(e); part(s16, '#2a1d1a', e, [0, 0, 0], [0.03, 0.043, 0.02]); part(s16, new THREE.MeshBasicMaterial({color: '#fff'}), e, [s * -0.008, 0.016, 0.018], [0.01, 0.01, 0.006]); part(s16, '#f29a8c', headG, [s * 0.185, -0.085, 0.247], [0.05, 0.028, 0.02]); part(s16, o.skin, headG, [s * 0.32, -0.01, 0], [0.045, 0.07, 0.045]); }
  const mien = face(headG, o); // 눈썹, 입, 눈물 (js/world-face.js)
  const HC = new THREE.SphereGeometry(1, 28, 18, 0, 6.29, 0, 1.62); part(HC, HR, headG, [0, 0.035, -0.035], [0.355, 0.345, 0.345], 0, [-0.36, 0, 0]);
  for (let i = 0; i < 5; i++) part(s16, HR, headG, [-0.19 + i * 0.095, 0.225 - Math.abs(i - 1.4) * 0.018, 0.225], [0.085, 0.06, 0.07], 0, [0.5, 0, (i - 2) * -0.3]);
  if (o.hair === 'long') { part(s16, HR, headG, [0, -0.12, -0.17], [0.33, 0.4, 0.2]); for (const s of [-1, 1]) part(s16, HR, headG, [s * 0.29, -0.13, 0.03], [0.075, 0.27, 0.12]); }
  if (o.hair === 'bob') { part(s16, HR, headG, [0, -0.05, -0.12], [0.36, 0.28, 0.25]); for (const s of [-1, 1]) part(s16, HR, headG, [s * 0.29, -0.07, 0.07], [0.085, 0.19, 0.13]); }
  if (o.hair === 'bun') { part(s16, HR, headG, [0, 0.12, -0.36], [0.15, 0.14, 0.13]); if (o.hanbok) part(cyl(0.018, 0.018, 0.46, 8).rotateZ(PI / 2), SM('#7fb0a0'), headG, [0, 0.12, -0.38]); }
  if (o.beard) { part(s16, o.beard, headG, [0, -0.21, 0.19], [0.2, 0.12, 0.13]); for (const s of [-1, 1]) part(s16, o.beard, headG, [s * 0.065, -0.085, 0.3], [0.07, 0.022, 0.03], 0, [0, 0, s * -0.2]); }
  if (o.glasses) for (const s of [-1, 1]) part(new THREE.TorusGeometry(0.066, 0.01, 6, 20), '#7a5a3a', headG, [s * 0.115, 0, 0.312]);
  const hc = o.hatC;
  ({ explorer: () => { part(cyl(0.5, 0.52, 0.03, 32), hc, headG, [0, 0.19, 0]); part(cyl(0.27, 0.34, 0.22, 28), hc, headG, [0, 0.3, 0]); part(cyl(0.345, 0.35, 0.05, 28), '#6a4a34', headG, [0, 0.22, 0]); },
    straw: () => { const m = env(new THREE.MeshStandardMaterial({color: hc, map: TEX.straw}), 'b1'); part(cone(0.62, 0.12, 32), m, headG, [0, 0.21, 0]); part(cyl(0.24, 0.32, 0.22, 28), m, headG, [0, 0.32, 0]); part(cyl(0.325, 0.33, 0.05, 28), '#c8553a', headG, [0, 0.25, 0]); },
    school: () => { part(cyl(0.40, 0.355, 0.10, 32), hc, headG, [0, 0.31, -0.02]); part(cyl(0.355, 0.355, 0.10, 32), hc, headG, [0, 0.215, -0.02]); part(cyl(0.36, 0.36, 0.022, 32), '#e8e2d2', headG, [0, 0.225, -0.02]); part(s16, '#15161c', headG, [0, 0.17, 0.31], [0.24, 0.022, 0.13], 0, [0.2, 0, 0]); part(cyl(0.05, 0.05, 0.02, 6).rotateX(PI / 2), SM('#ffd36e', {metalness: 0.5, roughness: 0.3}), headG, [0, 0.29, 0.355]); },
    beanie: () => { part(HC, wrap(hc), headG, [0, 0.07, -0.02], [0.37, 0.37, 0.36], 0, [-0.2, 0, 0]); part(new THREE.TorusGeometry(0.35, 0.05, 8, 30), wrap('#fff6ea'), headG, [0, 0.12, -0.01], [1, 0.97, 1], 0, [PI / 2 - 0.2, 0, 0]); part(ball(0.09), '#fff6ea', headG, [0, 0.46, -0.08]); },
    beret: () => { part(s16, wrap(hc), headG, [0.05, 0.27, -0.04], [0.4, 0.12, 0.38], 0, [0, 0, -0.16]); part(cyl(0.015, 0.015, 0.08, 6), hc, headG, [0.07, 0.42, -0.04]); },
    baker: () => { part(cyl(0.31, 0.31, 0.16, 28), hc, headG, [0, 0.28, 0]); part(s16, hc, headG, [0, 0.42, 0], [0.38, 0.16, 0.36]); },
    turban: () => { for (let i = 0; i < 4; i++) part(new THREE.TorusGeometry(0.29 - i * 0.045, 0.085, 10, 28), cloth(hc), headG, [0, 0.17 + i * 0.075, -0.02], [1, 1, 1], 0, [PI / 2 + (i % 2 ? 0.14 : -0.1), 0, 0]); part(ball(0.05), SM('#ffd36e', {metalness: 0.5}), headG, [0, 0.24, 0.34]); },
    gat: () => { const m = SM(hc, {transparent: true, opacity: 0.86, side: THREE.DoubleSide}); part(cyl(0.62, 0.64, 0.02, 40), m, headG, [0, 0.21, 0]); part(cyl(0.2, 0.25, 0.32, 28), m, headG, [0, 0.38, 0]); for (const s of [-1, 1]) part(cyl(0.008, 0.008, 0.42, 5), '#2a2730', headG, [s * 0.27, 0.0, 0.1], [1, 1, 1], 0, [0, 0, s * 0.14]); } })[o.hat]?.();
  const {items, hold} = o.prop ? prop(o.prop, {trunk, body, headG, arms, h, w}) : {items: [], hold: [0, 0]}, paper = sheet(body, h, w); for (const a of arms) a.userData.z = a.rotation.z;
  let steam = null;
  if (o.bowl) { const b = new THREE.Group(); b.position.set(0, 0.72, 0.42); body.add(b); part(new THREE.LatheGeometry([[0, 0], [0.09, 0], [0.15, 0.08], [0.17, 0.15]].map(p => new THREE.Vector2(...p)), 24), SM('#e9c46a', {side: THREE.DoubleSide, metalness: 0.4, roughness: 0.4}), b); part(s16, '#fffdf8', b, [0, 0.14, 0], [0.155, 0.10, 0.155]); arms.forEach(a => { a.rotation.x = -1.1; a.rotation.z *= -0.9; }); steam = b; }
  // 사람들 둘레의 은은한 빛
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.155, 0.013, 8, 36).rotateX(PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(1.15, 0.86, 0.5)})); halo.position.y = o.hat ? 0.68 : 0.5; if (o.hat === 'gat') halo.position.y = 0.76; headG.add(halo);
  return {root, body, headG, arms, lids, halo, steam, face: mien, items, hold, paper};
}
export function dog() { // 보리: 귀가 접힌 누런 강아지
  const root = new THREE.Group(), body = new THREE.Group(), headG = new THREE.Group(), tail = new THREE.Group(), legs = [], C = '#d9a562', W = '#fff1dc'; root.add(body); root.scale.setScalar(1.15);
  part(S, C, body, [0, 0.5, 0], [0.26, 0.26, 0.42], 0.09); part(S, W, body, [0, 0.44, 0.2], [0.2, 0.2, 0.22], 0.07); headG.position.set(0, 0.84, 0.4); body.add(headG); part(S, C, headG, [0, 0, 0], [0.27, 0.25, 0.25], 0.07); part(S, W, headG, [0, -0.08, 0.19], [0.14, 0.11, 0.15], 0.05); part(S, '#241a17', headG, [0, -0.03, 0.34], [0.05, 0.038, 0.035]); const tongue = part(S, '#e8776a', headG, [0, -0.15, 0.27], [0.045, 0.05, 0.04]), ears = [];
  const lids = []; for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.115, 0.045, 0.225); headG.add(e); lids.push(e); part(s16, '#1e1512', e, [0, 0, 0], [0.036, 0.042, 0.03]); part(s16, new THREE.MeshBasicMaterial({color: '#fff'}), e, [-0.01, 0.018, 0.026], [0.011, 0.011, 0.008]); ears.push(part(S, '#b9824a', headG, [s * 0.23, 0.08, -0.02], [0.07, 0.17, 0.11], 0.05, [0, 0, s * 0.35])); for (const z of [-0.24, 0.24]) { const l = new THREE.Group(); l.position.set(s * 0.15, 0.36, z); body.add(l); legs.push(l); part(new THREE.CapsuleGeometry(0.065, 0.2, 6, 10), z > 0 ? W : C, l, [0, -0.16, 0]); part(s16, W, l, [0, -0.31, 0.03], [0.075, 0.05, 0.1]); } }
  part(new THREE.TorusGeometry(0.2, 0.035, 8, 24), '#e2574a', body, [0, 0.66, 0.3], [1, 1, 1], 0, [PI / 2 - 0.7, 0, 0]); part(ball(0.045), SM('#ffd36e', {metalness: 0.5, roughness: 0.3}), body, [0, 0.52, 0.47]); tail.position.set(0, 0.62, -0.38); body.add(tail); for (let i = 0; i < 4; i++) part(S, i > 2 ? W : C, tail, [0, i * 0.08, -i * 0.05 + i * i * 0.012], [0.07, 0.08, 0.07], 0.06);
  const halo = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.016, 8, 32).rotateX(PI / 2), new THREE.MeshBasicMaterial({color: new THREE.Color(1.15, 0.86, 0.5)})); halo.position.y = 0.42; headG.add(halo);
  // 입에 문 것(목줄, 편지)과 발 앞에 둔 것(편지, 뼈다귀, 공). 언제 보일지는 js/world-dog.js가 정함
  const toy = (to, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); g.visible = false; to.add(g); return g; }, toys = {leash: toy(headG, 0, -0.13, 0.30), letter: toy(headG, 0, -0.17, 0.42), paper: toy(root, 0.02, 0.035, 0.98), bone: toy(root, 0, 0.10, 0.84), ball: toy(root, 0, 0.15, 0.86)};
  part(new THREE.TorusGeometry(0.17, 0.024, 8, 30), '#d2473a', toys.leash, [0, -0.15, 0.03], [1, 1.15, 1]); part(cyl(0.024, 0.024, 0.3, 8).rotateZ(PI / 2), '#d2473a', toys.leash); part(ball(0.035), SM('#ffd36e', {metalness: 0.5, roughness: 0.3}), toys.leash, [0, -0.35, 0.03]);
  envelope(toys.letter, 0.52).rotation.x = -0.15; { const e = envelope(toys.paper, 0.7); e.rotation.set(-PI / 2, 0, 0.25); }
  part(cyl(0.04, 0.04, 0.3, 10).rotateZ(PI / 2), '#fbf3e4', toys.bone); for (const s of [-1, 1]) for (const n of [-1, 1]) part(s16, '#fbf3e4', toys.bone, [s * 0.16, 0, n * 0.045], [0.062, 0.062, 0.062]);
  part(s16, '#d2473a', toys.ball, [0, 0, 0], [0.15, 0.15, 0.15]); part(new THREE.TorusGeometry(0.149, 0.018, 8, 26), '#fff6e6', toys.ball, [0, 0, 0], [1, 1, 1], 0, [0.5, 0.4, 0]);
  return {root, body, headG, arms: [], legs, tail, lids, halo, ears, tongue, toys};
}
export function crane(scale = 1, color = '#e3d3bf') { // 종이학: 편지를 물어 오는 우체국장
  const root = new THREE.Group(), m = SM(color, {side: THREE.DoubleSide, flatShading: true, emissive: '#ffd9c8', emissiveIntensity: 0.04}), tri = (...p) => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(p.length / 3 * 2), 2)); g.computeVertexNormals(); return g; }; root.scale.setScalar(scale);
  part(tri(0, 0.5, 0, 0.18, 0, 0.35, 0.18, 0, -0.35, 0, 0.5, 0, -0.18, 0, -0.35, -0.18, 0, 0.35, 0, 0.5, 0, -0.18, 0, 0.35, 0.18, 0, 0.35, 0, 0.5, 0, 0.18, 0, -0.35, -0.18, 0, -0.35), m, root);
  part(tri(0.07, 0.1, 0.2, -0.07, 0.1, 0.2, 0, 1.0, 0.75, 0, 0.0, 0.36, 0.07, 0.1, 0.2, 0, 1.0, 0.75, 0, 0.0, 0.36, -0.07, 0.1, 0.2, 0, 1.0, 0.75), m, root); part(tri(0.05, 0.93, 0.70, -0.05, 0.93, 0.70, 0, 0.74, 1.12, 0, 1.03, 0.76, 0.05, 0.93, 0.70, 0, 0.74, 1.12, 0, 1.03, 0.76, -0.05, 0.93, 0.70, 0, 0.74, 1.12), m, root); part(tri(0.07, 0.1, -0.2, -0.07, 0.1, -0.2, 0, 0.95, -0.95, 0, 0, -0.36, 0.07, 0.1, -0.2, 0, 0.95, -0.95, 0, 0, -0.36, -0.07, 0.1, -0.2, 0, 0.95, -0.95), m, root);
  const wing = [-1, 1].map(s => { const w = new THREE.Group(); w.position.set(s * 0.08, 0.3, 0); root.add(w); part(tri(0, 0, 0.32, 0, 0, -0.32, s * 1.25, 0.12, -0.12, 0, 0, 0.32, s * 1.25, 0.12, -0.12, s * 0.8, 0.16, 0.2), m, w); return w; });
  // 우체국장다운 얼굴: 까만 눈, 볼, 파란 모자, 빨간 목도리
  const head = new THREE.Group(); head.position.set(0, 0.95, 0.74); head.scale.setScalar(1.5); root.add(head); part(new THREE.IcosahedronGeometry(1, 0), m, head, [0, 0.0, 0.02], [0.115, 0.105, 0.135]); part(new THREE.ConeGeometry(0.045, 0.17, 4).rotateX(PI / 2 + 0.35), '#f0b04a', head, [0, -0.045, 0.175]); part(new THREE.OctahedronGeometry(1, 0), m, root, [0, 0.22, 0.02], [0.24, 0.24, 0.44]); part(cyl(0.05, 0.13, 0.62, 6), m, root, [0, 0.62, 0.52], [1, 1, 1], 0, [0.62, 0, 0]);
  for (const s of [-1, 1]) { part(s16, '#231a18', head, [s * 0.078, 0.012, 0.092], [0.021, 0.028, 0.022]); part(s16, new THREE.MeshBasicMaterial({color: '#fff'}), head, [s * 0.088, 0.022, 0.107], [0.007, 0.008, 0.007]); part(s16, '#f0a08f', head, [s * 0.078, -0.035, 0.092], [0.02, 0.014, 0.02]); }
  part(cyl(0.105, 0.115, 0.075, 24), '#2f69b3', head, [0, 0.12, -0.02]); part(cyl(0.125, 0.108, 0.03, 24), '#2f69b3', head, [0, 0.17, -0.02]); part(cyl(0.118, 0.118, 0.018, 24), '#f0bb4a', head, [0, 0.09, -0.02]); part(s16, '#1f4a82', head, [0, 0.082, 0.085], [0.085, 0.010, 0.06]); part(s16, SM('#ffd36e', {metalness: 0.5, roughness: 0.3}), head, [0, 0.135, 0.092], [0.022, 0.022, 0.012]);
  part(new THREE.TorusGeometry(0.085, 0.035, 10, 22), cloth('#d2473a', 'knit'), root, [0, 0.76, 0.62], [1, 1, 1], 0, [PI / 2 + 0.62, 0, 0]);
  return {root, wing};
}
export function flock(scene, n = 26) { // 하늘을 도는 흰 새 떼
  const w = new THREE.BufferGeometry(); w.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -0.35, 0, 0, 0.45, 1.7, 0.05, -0.25], 3)); w.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); const m = SM('#fdfdfd', {side: THREE.DoubleSide}), v = V(0, 0, 0), up = V(0, 1, 0);
  const birds = Array.from({length: n}, (_, i) => { const g = new THREE.Group(), l = new THREE.Mesh(w, m), r = new THREE.Mesh(w, m); r.scale.x = -1; g.add(l, r); scene.add(g); return {g, l, r, f: i % 3, o: V((i % 9 - 4) * 4 + rnd() * 2, rnd() * 5, Math.abs(i % 9 - 4) * 3.4 + rnd() * 3), p: rnd() * 6}; });
  return T => birds.forEach(b => { const a = T * 0.035 + b.f * 2.1, r = 210 + b.f * 80; b.g.position.set(Math.cos(a) * r, 74 + b.f * 13, Math.sin(a) * r).add(v.copy(b.o).applyAxisAngle(up, -a)); b.g.rotation.y = -a; const f = Math.sin(T * 7 + b.p) * (Math.sin(T * 0.6 + b.p) > -0.2 ? 0.55 : 0.08); b.l.rotation.z = f; b.r.rotation.z = -f; });
}
