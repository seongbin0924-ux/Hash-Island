// 섬이 넓어지고 꾸며진 모습(둘째 날). 지금은 다 넓어진 모습 set(1)만 쓰고, 아래의 솟는 연출은 보여 주지 않음
// 구름 아래에서 땅 조각들이 저마다 떠올라 해안에 하나씩 맞물리고 → 풀과 나무가 돋고 → 그 섬에 어울리는 장소가 조각조각 내려앉고 → 마을과 하늘이 꾸며진다.
// 땅 모양은 world-map.js의 lobes·buildLobe(), 장소와 장식은 world-theme.js, 심는 나무는 world-flora.js의 sow()
import * as THREE from 'three';
import {U, COMMON, H, isles, coast, swell, SPREAD, lobes, buildLobe, ridge, spots, rnd} from './world-map.js';
import {OF, buildPlace, DECO, buildDeco, buildSkyDeco, RAIN, lightUp} from './world-theme.js';

const {smoothstep, clamp, lerp} = THREE.MathUtils, V = (x, y, z) => new THREE.Vector3(x, y, z), PI = Math.PI, part = (t, a, b) => clamp((t - a) / (b - a), 0, 1), F3 = (g, n, a, k = 3) => g.setAttribute(n, new THREE.Float32BufferAttribute(a, k));
const LOCK = [0.05, 0.40]; // 첫 조각과 마지막 조각이 맞물리는 때

export function buildGrowth(scene, renderer, flora, solids) {
  const own2 = {uG: {value: 0}}, sparks = {onLock: null};
  // ---------- 넓어지는 땅 ----------
  function land(q) {
    buildLobe(q); const s = isles[q.i], g = new THREE.Group(), whole = new THREE.Group(), A = 84, K = 20, K2 = 32, D = 16, idx = (rows, w) => { const I = []; for (let k = 0; k < rows; k++) for (let j = 0; j < A; j++) { const n = k * w + j; I.push(n, n + 1, n + w, n + 1, n + w + 1, n + w); } return I; }; g.visible = false; scene.add(g); g.add(whole);
    const ang = j => q.a + (j / A * 2 - 1) * SPREAD * 0.999, spot = (a, r) => [s.x + Math.cos(a) * r, s.z + Math.sin(a) * r], up = n => Array.from({length: n * 3}, (_, i) => i % 3 === 1 ? 1 : 0);
    // 원래 해안: 새 땅과 이어지도록 안쪽이 완만하게 부풀어 오름. 마지막 줄은 틈을 가리는 턱
    const P0 = [], from = [], to = []; for (let k = 0; k <= K + 1; k++) for (let j = 0; j <= A; j++) { const a = ang(j), c = coast(q.i, a), r = k > K ? c * 0.9998 + 0.03 : lerp(c - 27, c, (k / K) ** 0.9) * 0.9998, [x, z] = spot(a, r), [x1, z1] = spot(a, c * 0.9990), old = H(...(k >= K ? [x1, z1] : [x, z])); from.push(old - (k > K ? 1.5 : 0.02)); to.push(k > K ? old - 1.5 : q.H(x, z) + 0.03); P0.push(x, old, z); }
    const rimG = new THREE.BufferGeometry(); F3(rimG, 'position', P0); F3(rimG, 'normal', up(P0.length / 3)); rimG.setIndex(idx(K + 1, A + 1));
    // 새 땅의 윗면과 절벽
    const P = [], y = (x, z) => q.H(x, z) + 0.03; for (let k = 0; k <= K2; k++) for (let j = 0; j <= A; j++) { const a = ang(j), c = coast(q.i, a), [x, z] = spot(a, (c + swell(q, a) * (k / K2) ** 0.9) * 0.9998); P.push(x, y(x, z), z); }
    const Q = [], T = []; for (let k = 0; k <= D; k++) for (let j = 0; j <= A; j++) { const t = k / D, a = ang(j), c = coast(q.i, a), w = swell(q, a), n = ridge(Math.cos(a) * 5 + q.i * 3 + 11, Math.sin(a) * 5 + t * 1.3 + 7, 3), r = (c + w * (1 - t ** 1.3) - t * 16 + smoothstep(t, 0, 0.15) * (n - 0.5) * 15 * (w / 38) * (1 - t * 0.5)) * 0.9998, e = (c + w) * 0.9998, [x, z] = spot(a, r); Q.push(x, q.H(...spot(a, e)) - smoothstep(t, 0, 0.12) * 3 - t ** 0.9 * (22 + w * 0.8) * (0.55 + n * 0.75) + 0.03, z); T.push(t * 0.6); }
    const top = new THREE.BufferGeometry(), low = new THREE.BufferGeometry(); F3(top, 'position', P); F3(top, 'normal', up(P.length / 3)); top.setIndex(idx(K2, A + 1)); F3(low, 'position', Q); F3(low, 'aT', T, 1); low.setIndex(idx(D, A + 1)); low.computeVertexNormals();
    const put = (geo, m, home, cast) => { const k = new THREE.Mesh(geo, m); k.receiveShadow = true; k.castShadow = cast; k.frustumCulled = false; home.add(k); return k; }; put(rimG, flora.top, g, false); put(top, flora.top, whole, false); put(low, flora.under, whole, true);
    const shards = shatter(q, P, Q, T, low.attributes.normal.array, A, K2, D, (geo, m, home, cast) => put(geo, m, home, cast), g);
    // 나무
    const place = buildPlace(q.i, OF[q.i][q.n]), in0 = Math.atan2(-q.c, -q.d), local = ([x, z]) => [q.x + x * Math.cos(in0) + z * Math.sin(in0), q.z - x * Math.sin(in0) + z * Math.cos(in0)];
    const list = []; for (let t = 0; t < 600 && list.length < 14; t++) { const a = q.a + (rnd() * 2 - 1) * SPREAD * 0.8, c = coast(q.i, a), r = c + rnd() * (swell(q, a) - 5), [x, z] = spot(a, r); if (Math.hypot(x - q.x, z - q.z) < 12.5 || Math.abs((z - q.z) * q.c - (x - q.x) * q.d) < 3.5 || r > c + swell(q, a) - 5 || (x - q.x) * q.c + (z - q.z) * q.d > (q.i === 3 ? -9 : -2) && Math.abs((z - q.z) * q.c - (x - q.x) * q.d - (q.n ? -5 : 5)) < (q.i === 3 ? 34 : 13) || list.some(p => Math.hypot(p.x - x, p.z - z) < 4.6)) continue; list.push({x, z, h: q.H(x, z), kind: flora.home[q.i], s: 0.75 + rnd() * 0.45, a: rnd() * 6.3, late: rnd() * 0.5}); }
    for (const p of place.palms ?? []) { const [x, z] = local(p); list.push({x, z, h: q.H(x, z), kind: 'palm', s: 0.62 + rnd() * 0.25, a: rnd() * 6.3, late: 0.3 + rnd() * 0.2}); }
    for (const t of list) q.shadeAt(t.x, t.z, 5.2 * t.s, (v, d) => Math.min(v, 0.5 + 0.5 * smoothstep(d, 0.1, 1)));
    if (q.i !== 4) for (let k = 0; k < 20; k++) { const b = in0 + 0.36 + k / 19 * (2 * PI - 0.72), x = q.x + Math.sin(b) * 10.1, z = q.z + Math.cos(b) * 10.1; list.push({x, z, h: q.H(x, z), kind: 'shrub', color: RAIN[q.i][k % 5], s: 0.42 + rnd() * 0.16, a: rnd() * 6, late: 0.3 + k * 0.012}); }
    const plant = flora.sow(list, g); place.g.position.set(q.x, q.y + 0.05, q.z); place.g.rotation.y = in0; g.add(place.g);
    const hard = [...list.filter(t => t.kind !== 'shrub').map(t => ({x: t.x, z: t.z, r0: 0.5, y: t.h, h: 7})), ...(place.hard ?? []).map(([x, z, r, h]) => { const [X, Z] = local([x, z]); return {x: X, z: Z, r0: r, y: q.y, h}; })]; for (const o of hard) { o.r = -9; solids.push(o); }
    let grown = -1, rimAt = -1, full = 0;
    return {q, place, set(t, live) { // t: 0 없음 → 1 다 자람
      full = t; g.visible = t > 0.001; const done = t >= LOCK[1] + 0.03; whole.visible = done; shards.set(t, live); plant(part(t, 0.42, 0.72));
      const m = Math.ceil(smoothstep(t, 0.04, 0.34) * 60) / 60; if (m !== rimAt) { rimAt = m; const p = rimG.attributes.position; for (let i = 0; i < p.count; i++) p.setY(i, lerp(from[i], to[i], m)); p.needsUpdate = true; }
      place.parts.forEach((o, k) => { const e = part(t, 0.50 + k * 0.045, 0.57 + k * 0.045); o.visible = e > 0; const b = e < 0.7 ? 1 - (e / 0.7) ** 2 : 0.07 * Math.sin((e - 0.7) / 0.3 * PI); o.position.y = 9 * b; }); place.live.visible = t > 0.57;
      const green = t <= 0 ? -1 : !done && live ? 0 : Math.ceil(part(t, 0.43, 0.60) * 10) / 10; if (green !== grown) { const was = q.on; q.write(renderer, t > 0, Math.max(0, green)); grown = green; if (was !== q.on || green === 0.1) flora.reseat(q.i); }
      for (const o of hard) o.r = t >= 1 ? o.r0 : -9;
    }, floor(x, z, py) { if (full < 1 || !place.floor) return -Infinity; const dx = x - q.x, dz = z - q.z; if (dx * dx + dz * dz > 100) return -Infinity; const f = place.floor(dx * Math.cos(in0) - dz * Math.sin(in0), dx * Math.sin(in0) + dz * Math.cos(in0)); return f == null || py < q.y + f - 1.3 ? -Infinity : q.y + 0.05 + f; }};
  }

  // ---------- 땅 조각: 다 맞물린 모습이 완성된 땅과 정확히 같도록, 완성된 땅을 잘라서 만듦 ----------
  function shatter(q, P, Q, T, NQ, A, K, D, put, home) {
    const W = A + 1, at = (k, j) => { const i = (k * W + j) * 3; return [P[i], P[i + 1], P[i + 2]]; }, seeds = []; // 조각의 씨앗을 고르게 뿌림
    for (let t = 0; t < 4000 && seeds.length < 34; t++) { const k = Math.floor(rnd() * K), j = Math.floor(2 + rnd() * (A - 4)), p = at(k, j); if (swell(q, q.a + (j / A * 2 - 1) * SPREAD) < 3 || seeds.some(o => Math.hypot(o[0] - p[0], o[2] - p[2]) < 8.2)) continue; seeds.push(p); }
    const own = new Int16Array(K * A), near = (x, z) => { let b = 0, bd = 1e9; seeds.forEach((o, n) => { const d = Math.hypot(o[0] - x, o[2] - z) + (ridge(x / 9 + n, z / 9 + n * 3, 2) - 0.5) * 5; if (d < bd) { bd = d; b = n; } }); return b; };
    for (let k = 0; k < K; k++) for (let j = 0; j < A; j++) { const a = at(k, j), b = at(k + 1, j + 1); own[k * A + j] = near((a[0] + b[0]) / 2, (a[2] + b[2]) / 2); }
    const is = isles[q.i], bits = seeds.map((_, n) => {
      const tops = [], rock = [], tone = [], nor = [], mid = V(0, 0, 0); let cnt = 0; const edges = [];
      for (let k = 0; k < K; k++) for (let j = 0; j < A; j++) { if (own[k * A + j] !== n) continue; const a = at(k, j), b = at(k, j + 1), c = at(k + 1, j), d = at(k + 1, j + 1); tops.push(...a, ...b, ...c, ...b, ...d, ...c); mid.add(V(...a)); cnt++; const same = (u, v) => u >= 0 && u < K && v >= 0 && v < A && own[u * A + v] === n; if (!same(k - 1, j)) edges.push([a, b]); if (!same(k + 1, j)) edges.push([c, d]); if (!same(k, j - 1)) edges.push([a, c]); if (!same(k, j + 1)) edges.push([b, d]); }
      if (!cnt) return null; mid.divideScalar(cnt); const deep = 7 + Math.sqrt(cnt) * 0.75 + rnd() * 4, L = [1, 0.95, 0.66, 0.02], Y = [0, 0.3, 0.72, 1], down = (p, r) => { const w = r && r < 3 ? (ridge(p[0] / 4, p[2] / 4 + r * 3, 2) - 0.5) * 0.35 : 0, l = L[r] * (1 + w * (r > 0)); return [mid.x + (p[0] - mid.x) * Math.min(l, 1), p[1] - Y[r] * deep, mid.z + (p[2] - mid.z) * Math.min(l, 1)]; };
      const tri = (a, b, c, t) => { const u = V(...b).sub(V(...a)), v = V(...c).sub(V(...a)), m = u.cross(v).normalize(); if (m.dot(V((a[0] + b[0]) / 2 - mid.x, -deep * 0.15, (a[2] + b[2]) / 2 - mid.z)) < 0) m.negate(); rock.push(...a, ...b, ...c); for (let i = 0; i < 3; i++) { nor.push(m.x, m.y, m.z); tone.push(t); } };
      for (const [a, b] of edges) for (let r = 0; r < 3; r++) { const p = down(a, r), o = down(b, r), p1 = down(a, r + 1), o1 = down(b, r + 1), t = 0.10 + r * 0.14; tri(p, o, p1, t); tri(o, o1, p1, t); }
      for (let j = 0; j < A; j++) if (own[(K - 1) * A + j] === n) for (let k = 0; k < D; k++) { const i = k * W + j; for (const v of [i, i + 1, i + W, i + 1, i + W + 1, i + W]) { rock.push(Q[v * 3], Q[v * 3 + 1], Q[v * 3 + 2]); nor.push(NQ[v * 3], NQ[v * 3 + 1], NQ[v * 3 + 2]); tone.push(T[v]); } }
      const g1 = new THREE.BufferGeometry(), g2 = new THREE.BufferGeometry(); F3(g1, 'position', tops); F3(g1, 'normal', tops.map((_, i) => i % 3 === 1 ? 1 : 0)); F3(g2, 'position', rock); F3(g2, 'normal', nor); F3(g2, 'aT', tone, 1);
      const o = new THREE.Group(); o.matrixAutoUpdate = false; home.add(o); put(g1, flora.top, o, false); put(g2, flora.under, o, true); const far = Math.hypot(mid.x - is.x, mid.z - is.z) - coast(q.i, Math.atan2(mid.z - is.z, mid.x - is.x)), side = (mid.z - is.z) * q.c - (mid.x - is.x) * q.d;
      return {o, mid, far, side, edges, e: new THREE.Euler((rnd() - 0.5) * 1.5, (rnd() - 0.5) * 2.2, (rnd() - 0.5) * 1.5), out: 16 + rnd() * 30, drift: (rnd() - 0.5) * 44, deep: 70 + rnd() * 50, w: rnd() * 6};
    }).filter(Boolean).sort((a, b) => a.far + Math.abs(a.side) * 0.12 - b.far - Math.abs(b.side) * 0.12);
    bits.forEach((b, k) => { b.t1 = lerp(LOCK[0] + 0.10, LOCK[1], (k / (bits.length - 1)) ** 0.9); b.t0 = Math.max(0.004, b.t1 - 0.21 - rnd() * 0.04); });
    const dust = puffs(bits), M = new THREE.Matrix4(), B = new THREE.Matrix4(), Z = new THREE.Quaternion(), R = new THREE.Quaternion(), one = V(1, 1, 1), p = V(0, 0, 0); home.add(dust); let was = 0;
    return {set(t, live) {
      const on = t > 0 && t < LOCK[1] + 0.03; dust.visible = t > 0 && t < 0.56; own2.uG.value = t; for (const b of bits) {
        b.o.visible = on && t > b.t0; if (!b.o.visible) continue; const u = clamp((t - b.t0) / (b.t1 - b.t0), 0, 1), e = 1 - (1 - Math.min(1, u / 0.74)) ** 3, f = u < 0.74 ? 0 : ((u - 0.74) / 0.26) ** 2.4, after = t - b.t1, hov = 1 - f, dip = after > 0 ? -0.55 * Math.exp(-after * 90) * Math.sin(after * 260) : 0; // 떠올라서 잠시 멈췄다가 제자리에 쿵
        const o = lerp(b.out, 5.5, e) * hov, d = lerp(b.drift, b.drift * 0.06, e) * hov, y = lerp(-b.deep - 60, 3.2 + Math.sin(t * 60 + b.w) * 0.4, e) * hov + dip; p.set(q.c * o - q.d * d, y, q.d * o + q.c * d);
        R.setFromEuler(b.e).slerp(Z.identity(), 1 - (1 - e * 0.9) * hov); M.compose(p.add(b.mid), R, one); b.o.matrix.copy(M.multiply(B.makeTranslation(-b.mid.x, -b.mid.y, -b.mid.z))); b.o.matrixWorldNeedsUpdate = true; if (live && was < b.t1 && t >= b.t1) sparks.onLock?.(b, bits.indexOf(b) / bits.length);
      } was = t;
    }};
  }
  // 맞물리는 틈에서 피어나는 흙먼지와 떨어지는 부스러기
  function puffs(bits) {
    const n = 7, P = [], O = []; for (const b of bits) for (let k = 0; k < n; k++) { const e = b.edges[Math.floor(rnd() * b.edges.length)][0]; P.push(e[0], e[1], e[2], b.t1); O.push(rnd(), rnd(), rnd(), k < 4 ? 0 : 1); }
    const g = new THREE.InstancedBufferGeometry().copy(new THREE.PlaneGeometry(1, 1)); g.instanceCount = P.length / 4; g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(P), 4)); g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(O), 4));
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: {...U, ...own2}, transparent: true, depthWrite: false, vertexShader: 'uniform float uG; attribute vec4 aP,aO; varying vec2 v; varying float a,k; void main(){ v = uv-0.5; k = aO.w; float l = clamp((uG-aP.w+0.002)/mix(0.12,0.09,k),0.0,1.0), e = 1.0-pow(1.0-l,3.0), on = step(0.001,l)*step(l,0.999); vec3 q = aP.xyz+vec3((aO.x-0.5)*7.0*e,mix(0.4+e*3.0*aO.z,-l*l*34.0*(0.5+aO.z),k),(aO.y-0.5)*7.0*e); a = on*pow(1.0-l,1.4)*0.5; vec4 p = viewMatrix*vec4(q,1.0); p.xy += position.xy*mix(1.8+e*6.0,0.3+aO.z*0.7,k)*on; gl_Position = projectionMatrix*p; }',
      fragmentShader: COMMON + 'varying vec2 v; varying float a,k; void main(){ float d = 1.0-smoothstep(0.05,0.5,length(v)); vec3 c = vec3(0.66,0.56,0.47)*(uMid*0.75+uSunC*0.35+0.06); if(k>0.5){ if(abs(v.x)+abs(v.y)*0.8>0.42) discard; gl_FragColor = vec4(c*0.6,1.0); } else gl_FragColor = vec4(c,d*d*a); }'})); m.frustumCulled = false; m.renderOrder = 5; m.visible = false; return m;
  }

  // ---------- 마을 장식 자리: 집 사이와 광장 둘레 ----------
  const around = (i, level) => { const s = isles[i], a0 = spots[i].home + PI; return (level ? [[-1.32, 12.3], [-0.33, 13.2], [0.36, 13.2], [1.36, 12.3], [2.5, 13.5], [-1.62, 10.2]] : [[-1.62, 13.2], [-0.30, 14.4], [0.33, 14.4], [1.02, 13.6], [1.73, 13.4], [2.45, 11.8], [-1.98, 11.6]]).map(([da, r]) => { const b = a0 + da, x = s.x + Math.cos(b) * r, z = s.z + Math.sin(b) * r; return {x, z, y: H(x, z), ry: Math.atan2(s.x - x, s.z - z)}; }); };

  // ---------- 섬마다 다른 잎이 흩날림 ----------
  const shower = (() => { const n = 700, g = new THREE.InstancedBufferGeometry().copy(new THREE.CircleGeometry(0.13, 5)); g.instanceCount = n; g.setAttribute('aO', new THREE.InstancedBufferAttribute(new Float32Array(n * 4).map(() => rnd()), 4)); const u = {uAt: {value: V(0, 0, 0)}, uGo: {value: 0}, uCs: {value: Array.from({length: 5}, () => new THREE.Color())}};
    const m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: {...U, ...u}, side: THREE.DoubleSide, vertexShader: COMMON + 'attribute vec4 aO; uniform vec3 uAt; uniform float uGo; uniform vec3 uCs[5]; varying vec3 c; void main(){ float t = clamp(uGo*1.7-aO.w*0.7,0.0,1.0), a = aO.x*6.2831853, r = sqrt(aO.y)*30.0, s = uT*(2.0+aO.z*3.0)+aO.x*40.0; vec3 q = uAt+vec3(cos(a)*r+sin(s*0.4)*1.4,25.0*(1.0-t)-1.0,sin(a)*r+cos(s*0.35)*1.4); vec3 p = position; p.x *= 0.6; p = vec3(p.x*cos(s),p.x*sin(s)*0.8+p.y*0.5,p.y*cos(s*0.7)); c = uCs[int(aO.z*4.99)]*(uSunC*0.55+uMid*0.6+0.1); gl_Position = projectionMatrix*viewMatrix*vec4(q+p*(0.8+aO.z*0.7)*smoothstep(4.0,13.0,distance(q,cameraPosition))*step(0.001,t)*step(t,0.999),1.0); }', fragmentShader: 'varying vec3 c; void main(){ gl_FragColor = vec4(c,1.0); }'})); m.frustumCulled = false; m.visible = false; scene.add(m); return {m, u}; })();

  const plots = {}, lively = []; for (const q of lobes) { const i = q.i, l = land(q), town = DECO[i][q.n] ? buildDeco(scene, i, q.n, around(i, q.n)) : null, air = q.n ? null : buildSkyDeco(scene, i, q.n, q); lively.push(...[town, air].filter(Boolean));
    (plots[i] ??= []).push({q, name: l.place.name, say: town?.say, floor: l.floor, set(t, live) { l.set(t, live); town?.set(part(t, 0.74, 0.97)); air?.set(part(t, air && i !== 4 ? 0.66 : 0.74, 0.98)); }}); }
  return {
    plots, deco: (i, level, at) => { const d = buildDeco(scene, i, level, at); lively.push(d); return d; }, onLock(f) { sparks.onLock = f; }, floor: (x, z, y) => { let f = -Infinity; for (const l of Object.values(plots)) for (const p of l) f = Math.max(f, p.floor(x, z, y)); return f; },
    shower(i, at, t) { shower.m.visible = t > 0 && t < 1; shower.u.uAt.value.copy(at); shower.u.uGo.value = t; if (t > 0) RAIN[i].forEach((c, k) => shower.u.uCs.value[k].set(c)); },
    clear() { for (const l of Object.values(plots)) for (const p of l) p.set(0); shower.m.visible = false; },
    update(T) { lightUp(); for (const o of lively) o.update(T); },
  };
}
