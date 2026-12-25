// 이웃이 늘 때마다 섬이 넓어지고 꾸며지는 연출(둘째 날)
// 새 땅이 구름에서 솟아 해안에 붙고 → 풀과 나무가 돋고 → 분수나 정자가 서고 → 마을에 줄등과 깃발이 걸리고 → 열기구가 뜬다.
// 땅 모양은 world-map.js의 lobes·buildLobe(), 건물은 world-build.js의 TREAT, 심는 나무는 world-flora.js의 sow()
import * as THREE from 'three';
import {mergeGeometries} from 'three/addons/utils/BufferGeometryUtils.js';
import {U, COMMON, H, isles, coast, swell, SPREAD, lobes, buildLobe, ridge, env, rnd} from './world-map.js';
import {TINT, tube} from './world-flora.js';
import {mats, treatAt, box, ball, cyl} from './world-build.js';

const {smoothstep, clamp, lerp} = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI;
const back = t => t <= 0 ? 0.001 : t >= 1 ? 1 : 1 + 2.7 * (t - 1) ** 3 + 1.7 * (t - 1) ** 2, part = (t, a, b) => clamp((t - a) / (b - a), 0, 1);
const PIECE = {1: ['fountain', 'pavilion'], 3: ['pavilion'], 4: ['fountain'], 5: ['pavilion'], 6: ['fountain']};
export const GAIN = {fountain: '분수 광장', pavilion: '음악 정자'};
const PETAL = ['#ff9dbd', '#fff1ea', '#ffc56e', '#c9a6f2', '#ff8f7a'];

export function buildGrowth(scene, renderer, flora, solids) {
  // ---------- 넓어지는 땅 ----------
  function land(q) {
    buildLobe(q); const s = isles[q.i], g = new THREE.Group(), A = 72, K = 44, D = 16, P = [], Nn = [], I = [], Q = [], T = [], J = []; g.visible = false; scene.add(g);
    for (let k = 0; k <= K; k++) for (let j = 0; j <= A; j++) { const a = q.a + (j / A * 2 - 1) * SPREAD * 0.999, c = coast(q.i, a), r0 = c - 27, r = lerp(r0, c + swell(q, a), (k / K) ** 0.9) * 0.9998, x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; P.push(x, q.H(x, z) + 0.03, z); Nn.push(0, 1, 0); if (k < K && j < A) { const n = k * (A + 1) + j; I.push(n, n + 1, n + A + 1, n + 1, n + A + 2, n + A + 1); } }
    const top = new THREE.BufferGeometry(); top.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); top.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); top.setIndex(I);
    for (let k = 0; k <= D; k++) for (let j = 0; j <= A; j++) { const t = k / D, a = q.a + (j / A * 2 - 1) * SPREAD * 0.999, c = coast(q.i, a), w = swell(q, a), n = ridge(Math.cos(a) * 5 + q.i * 3 + 11, Math.sin(a) * 5 + t * 1.3 + 7, 3), r = (c + w * (1 - t ** 1.3) - t * 16 + smoothstep(t, 0, 0.15) * (n - 0.5) * 15 * (w / 38) * (1 - t * 0.5)) * 0.9998, e = (c + w) * 0.9998, y = q.H(s.x + Math.cos(a) * e, s.z + Math.sin(a) * e) - smoothstep(t, 0, 0.12) * 3 - t ** 0.9 * (22 + w * 0.8) * (0.55 + n * 0.75); Q.push(s.x + Math.cos(a) * r, y + 0.03, s.z + Math.sin(a) * r); T.push(t * 0.6); if (k < D && j < A) { const m = k * (A + 1) + j; J.push(m, m + 1, m + A + 1, m + 1, m + A + 2, m + A + 1); } }
    const low = new THREE.BufferGeometry(); low.setAttribute('position', new THREE.Float32BufferAttribute(Q, 3)); low.setAttribute('aT', new THREE.Float32BufferAttribute(T, 1)); low.setIndex(J); low.computeVertexNormals();
    for (const [geo, m] of [[top, flora.top], [low, flora.under]]) { const k = new THREE.Mesh(geo, m); k.receiveShadow = true; k.castShadow = geo === low; k.frustumCulled = false; g.add(k); }
    // 나무와 꽃덤불
    const list = []; for (let t = 0; t < 400 && list.length < 11; t++) { const a = q.a + (rnd() * 2 - 1) * SPREAD * 0.8, c = coast(q.i, a), r = c + rnd() * (swell(q, a) - 5), x = s.x + Math.cos(a) * r, z = s.z + Math.sin(a) * r; if (Math.hypot(x - q.x, z - q.z) < 12.5 || Math.abs((z - q.z) * q.c - (x - q.x) * q.d) < 3.5 || r > c + swell(q, a) - 5 || (x - q.x) * q.c + (z - q.z) * q.d > -2 && Math.abs((z - q.z) * q.c - (x - q.x) * q.d - (q.n ? -5 : 5)) < 12 || list.some(p => Math.hypot(p.x - x, p.z - z) < 4.6)) continue; list.push({x, z, h: q.H(x, z), kind: flora.home[q.i], s: 0.75 + rnd() * 0.45, a: rnd() * 6.3, late: rnd() * 0.5}); }
    for (const t of list) q.shadeAt(t.x, t.z, 5.2 * t.s, (v, d) => Math.min(v, 0.5 + 0.5 * smoothstep(d, 0.1, 1)));
    const in0 = Math.atan2(-q.c, -q.d); for (let k = 0; k < 18; k++) { const b = in0 + 0.36 + k / 17 * (2 * PI - 0.72), x = q.x + Math.sin(b) * 10.1, z = q.z + Math.cos(b) * 10.1; list.push({x, z, h: q.H(x, z), kind: 'shrub', color: PETAL[k % 5], s: 0.42 + rnd() * 0.16, a: rnd() * 6, late: 0.3 + k * 0.012}); }
    const plant = flora.sow(list, g), kind = PIECE[q.i][q.n], piece = treatAt(q.i, kind); piece.position.set(q.x, q.y + 0.05, q.z); piece.rotation.y = in0; g.add(piece); let wet = null;
    if (kind === 'fountain') { wet = water(); wet.position.y = 0; piece.add(wet); }
    const hard = [...list.filter(t => t.kind !== 'shrub').map(t => ({x: t.x, z: t.z, r0: 0.5, y: t.h, h: 7})), {x: q.x, z: q.z, r0: kind === 'fountain' ? 3.5 : 4.1, y: q.y, h: 8}]; for (const o of hard) { o.r = -9; solids.push(o); }
    let grown = -1;
    return {q, kind, set(t, live) { // t: 0 없음 → 1 다 자람
      g.visible = t > 0.001; const rise = part(t, 0, 0.34); g.position.y = -96 * (1 - rise) ** 2.6; plant(part(t, 0.33, 0.68)); const e = part(t, 0.45, 0.58); piece.visible = e > 0; piece.scale.setScalar(back(e)); if (wet) wet.visible = t > 0.57;
      const green = t <= 0 ? -1 : rise < 1 && live ? 0 : Math.ceil(part(t, 0.34, 0.52) * 10) / 10; if (green !== grown) { const was = q.on; q.write(renderer, t > 0, Math.max(0, green)); grown = green; if (was !== q.on || green === 0.1) flora.reseat(q.i); }
      for (const o of hard) o.r = t >= 1 ? o.r0 : -9;
    }};
  }
  // 분수의 물: 잔물결 이는 수면과 포물선으로 떨어지는 물방울
  function water() {
    const g = new THREE.Group(), pool = new THREE.ShaderMaterial({uniforms: U, transparent: true, vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix*vec4(position,1.0); w = p.xyz; gl_Position = projectionMatrix*viewMatrix*p; }', fragmentShader: COMMON + 'varying vec3 w; void main(){ vec3 v = normalize(w-cameraPosition); vec2 a = texture2D(uN,w.xz/2.6+uT*vec2(0.05,0.07)).ga+texture2D(uN,w.xz/1.1-uT*vec2(0.09,0.05)).ag-1.0; vec3 n = normalize(vec3(a.x*0.5,1.0,a.y*0.5)), r = reflect(v,n); r.y = abs(r.y); float f = 0.04+0.96*pow(1.0-max(dot(n,-v),0.0),5.0); gl_FragColor = vec4(mix(vec3(0.05,0.16,0.17)*(0.4+dot(uHor,vec3(0.4))),skyCol(r),clamp(f+0.12,0.0,1.0))+uSunC*pow(max(dot(r,uSun),0.0),300.0)*5.0,0.9); }'});
    for (const [r, y] of [[3.05, 0.62], [1.5, 2.1], [0.74, 3.03]]) { const m = new THREE.Mesh(new THREE.CircleGeometry(r, 40).rotateX(-PI / 2), pool); m.position.y = y; g.add(m); }
    const n = 900, p = new Float32Array(n * 3).map(() => rnd()), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(p, 3));
    const jets = new THREE.Points(geo, new THREE.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false, vertexShader: COMMON + `varying float a; void main(){ float t = fract(position.x+uT*0.8), k = floor(position.y*3.0), b = position.z*6.2831853; vec3 q;
      if(k<1.0) q = vec3(cos(b)*t*0.55,3.05+t*2.6-t*t*2.7,sin(b)*t*0.55); else if(k<2.0) q = vec3(cos(b)*(0.80+t*0.5),3.02-t*t*0.95,sin(b)*(0.80+t*0.5)); else { b = floor(position.z*18.0)/18.0*6.2831853; q = vec3(cos(b)*(1.58+t*1.0),2.10-t*t*1.5,sin(b)*(1.58+t*1.0)); }
      a = smoothstep(0.0,0.08,t)*smoothstep(1.0,0.86,t); vec4 v = modelViewMatrix*vec4(q,1.0); gl_PointSize = clamp(46.0/-v.z,1.0,9.0); gl_Position = projectionMatrix*v; }`, fragmentShader: COMMON + 'varying float a; void main(){ float d = length(gl_PointCoord-0.5); gl_FragColor = vec4(uSunC*0.6+uHor*0.6+0.06,smoothstep(0.5,0.15,d)*a*0.55); }'})); jets.frustumCulled = false; g.add(jets); return g;
  }

  // ---------- 줄등과 깃발 ----------
  const FLAG = ['#d9707f', '#f0e2cc', '#e0a24a', '#7f9fc4', '#8fae74'].map(c => env(new THREE.MeshStandardMaterial({color: c, side: THREE.DoubleSide, roughness: 0.95}), 'flag', s => { s.vertexShader = s.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n{ float hang = 1.0-uv.y; transformed.xz += vec2(0.86,0.5)*sin(uT*2.4+position.x*1.7+position.z*1.3)*0.16*hang; }'); }));
  function garland(a, b, dip) { // a에서 b까지 늘어진 줄. set(0→1): a 쪽부터 걸림
    const n = Math.max(6, Math.round(a.distanceTo(b) / 0.75)), on = t => a.clone().lerp(b, t).add(V(0, -Math.sin(t * PI) * dip, 0)), g = new THREE.Group(), rope = tube(Array.from({length: 11}, (_, i) => on(i / 10)), 0.022, 0.022, 30, 0, 5), dir = V().subVectors(b, a).setY(0).normalize(), bulbs = [], flags = FLAG.map(() => []);
    const line = new THREE.Mesh(rope, mats.rope); g.add(line); for (let i = 1; i < n; i++) { const p = on(i / n); if (i % 2) bulbs.push(new THREE.SphereGeometry(0.11, 10, 8).translate(p.x, p.y - 0.16, p.z)); else { const k = new THREE.BufferGeometry(), d = dir, w = 0.22; k.setAttribute('position', new THREE.Float32BufferAttribute([p.x - d.x * w, p.y - 0.02, p.z - d.z * w, p.x + d.x * w, p.y - 0.02, p.z + d.z * w, p.x, p.y - 0.58, p.z], 3)); k.setAttribute('uv', new THREE.Float32BufferAttribute([0, 1, 1, 1, 0.5, 0], 2)); k.computeVertexNormals(); flags[(i / 2 | 0) % 5].push(k); } }
    const lit = new THREE.Mesh(mergeGeometries(bulbs), mats.lamp); g.add(lit); const cloth = flags.map((l, i) => l.length ? new THREE.Mesh(mergeGeometries(l), FLAG[i]) : null).filter(Boolean); for (const m of cloth) { m.castShadow = true; g.add(m); } const each = lit.geometry.index.count / bulbs.length, full = rope.index.count; g.visible = false; scene.add(g);
    return t => { g.visible = t > 0; line.geometry.setDrawRange(0, Math.floor(t * 30) * full / 30); lit.geometry.setDrawRange(0, Math.floor(t * bulbs.length) * each); for (const m of cloth) m.geometry.setDrawRange(0, Math.floor(t * m.geometry.attributes.position.count / 3) * 3); };
  }
  function strings(i, level) { // 큰 나무에서 집 처마와 상징 건물로
    const s = isles[i], y = H(s.x, s.z), a0 = Math.atan2(s.z, s.x), pts = level ? [[-1.97, 12.5, 4.6], [1.0, 12.5, 4.6], [2.45, 12.5, 4.6], [-0.3, 13, 4.8]] : [[-1.32, 14.2, 4.6], [-0.62, 15.2, 4.6], [0.66, 15.2, 4.6], [1.36, 14.2, 4.6], [2.08, 16.2, 4.6]];
    const poles = []; const set = pts.map(([da, r, h]) => { const b = a0 + da, p = V(s.x + Math.cos(b) * r, 0, s.z + Math.sin(b) * r); p.y = H(p.x, p.z) + h; if (level) { const m = new THREE.Mesh(cyl(0.07, 0.09, h + 0.4, 10), mats.dark); m.position.set(p.x, p.y - h / 2, p.z); m.castShadow = true; m.visible = false; scene.add(m); poles.push(m); } return garland(V(s.x + Math.cos(b) * 0.9, y + (level ? 8.2 : 7.2), s.z + Math.sin(b) * 0.9), p, 1.3); });
    return t => { set.forEach((f, k) => f(part(t, k * 0.1, 0.55 + k * 0.1))); poles.forEach((m, k) => { m.visible = t > k * 0.1; }); };
  }

  // ---------- 열기구 ----------
  const balloons = [];
  function balloon(x, z, y, k, tint) {
    const g = new THREE.Group(), geo = new THREE.LatheGeometry([[0.55, -4.1], [0.9, -3.6], [2.0, -2.0], [2.9, -0.4], [3.15, 0.8], [2.9, 2.0], [2.1, 3.1], [1.0, 3.75], [0, 3.9]].map(p => new THREE.Vector2(...p)), 48), p = geo.attributes.position, C = [], c = new THREE.Color(), tone = [new THREE.Color(tint).multiplyScalar(0.8), new THREE.Color('#efe3d0')];
    for (let i = 0; i < p.count; i++) { const a = Math.atan2(p.getZ(i), p.getX(i)), seam = 1 + 0.035 * Math.cos(a * 12); p.setX(i, p.getX(i) * seam); p.setZ(i, p.getZ(i) * seam); c.copy(tone[(Math.floor((a / PI + 1) * 6 + 0.01) + (p.getY(i) > 0.6 && p.getY(i) < 2.2 ? 1 : 0)) % 2]); C.push(c.r, c.g, c.b); } geo.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); geo.computeVertexNormals();
    const skin = new THREE.Mesh(geo, env(new THREE.MeshStandardMaterial({vertexColors: true, roughness: 0.75, side: THREE.DoubleSide, emissive: '#ff9a4a', emissiveIntensity: 0}), 'b0v')), basket = new THREE.Mesh(box(1.1, 0.85, 1.1, 0.12), mats.straw), fire = new THREE.Mesh(ball(0.2), mats.lamp); basket.position.y = -6.1; fire.position.y = -4.6; g.add(skin, basket, fire); for (const sx of [-1, 1]) for (const sz of [-1, 1]) { const r = new THREE.Mesh(tube([V(sx * 0.48, -5.7, sz * 0.48), V(sx * 0.45, -4.8, sz * 0.45), V(sx * 0.42, -4.0, sz * 0.42)], 0.025, 0.025, 4, 0, 4), mats.rope); g.add(r); }
    skin.castShadow = true; g.visible = false; scene.add(g); const b = {g, x, z, y, k, y0: H(x, z) + 6.6, t: 0, skin}; balloons.push(b); return t => { b.t = t; g.visible = t > 0; };
  }

  // ---------- 꽃잎 소나기 ----------
  const shower = (() => { const n = 700, g = new THREE.InstancedBufferGeometry().copy(new THREE.CircleGeometry(0.13, 5)); g.instanceCount = n; g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => rnd()), 4)); const u = {uAt: {value: V()}, uGo: {value: 0}, uCs: {value: PETAL.map(c => new THREE.Color(c))}};
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: {...U, ...u}, side: THREE.DoubleSide, vertexShader: COMMON + 'attribute vec4 aO; uniform vec3 uAt; uniform float uGo; uniform vec3 uCs[5]; varying vec3 c; void main(){ float t = clamp(uGo*1.7-aO.w*0.7,0.0,1.0), a = aO.x*6.2831853, r = sqrt(aO.y)*30.0, s = uT*(2.0+aO.z*3.0)+aO.x*40.0; vec3 q = uAt+vec3(cos(a)*r+sin(s*0.4)*1.4,25.0*(1.0-t)-1.0,sin(a)*r+cos(s*0.35)*1.4); vec3 p = position; p = vec3(p.x*cos(s),p.x*sin(s)*0.8+p.y*0.5,p.y*cos(s*0.7)); c = uCs[int(aO.z*4.99)]*(uSunC*0.55+uMid*0.6+0.1); gl_Position = projectionMatrix*viewMatrix*vec4(q+p*(0.8+aO.z*0.7)*step(0.001,t)*step(t,0.999),1.0); }', fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c,1.0); }'})); m.frustumCulled = false; m.visible = false; scene.add(m); return {m, u}; })();

  const plots = {}; for (const q of lobes) { const i = q.i, s = isles[i], out = Math.atan2(q.d, q.c), l = land(q), rope = strings(i, q.n), fly = [0, 1].map(k => { const a = out + (k ? 0.62 : -0.5), r = coast(i, a) * (k ? 0.72 : 0.9); return balloon(s.x + Math.cos(a) * r, s.z + Math.sin(a) * r, s.y + 34 + k * 9 + q.n * 5, i * 2 + k + q.n, TINT[(i + k * 3) % 7]); });
    (plots[i] ??= []).push({q, name: GAIN[l.kind], set(t, live) { l.set(t, live); rope(part(t, 0.74, 0.97)); fly.forEach((f, k) => f(part(t, 0.42 + k * 0.08, 0.95))); }}); }
  return {
    plots, garland, shower(at, t) { shower.m.visible = t > 0 && t < 1; shower.u.uAt.value.copy(at); shower.u.uGo.value = t; },
    clear() { for (const l of Object.values(plots)) for (const p of l) p.set(0); shower.m.visible = false; },
    update(T) { for (const b of balloons) if (b.t) { const e = b.t * b.t * (3 - 2 * b.t); b.g.position.set(b.x + Math.sin(T * 0.07 + b.k) * 5 * e, lerp(b.y0, b.y, e) + Math.sin(T * 0.5 + b.k * 2) * 0.7, b.z + Math.cos(T * 0.06 + b.k) * 5 * e); b.g.rotation.y = T * 0.05 + b.k; b.skin.material.emissiveIntensity = U.uGlow.value * 0.35; } },
  };
}
