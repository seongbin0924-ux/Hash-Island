// 너구리 하늘 우체부 (오픈월드): 세상에 남은 사람들이 쓴 편지를 하늘 섬의 받는 분에게 전한다.
// 해싱: 섬 번호 = 편지 번호 % 7, 편지함이 차 있으면 다음 번호 섬으로(선형 탐사). 정답은 js/hashing.js의 probe()로만 구한다.
// 충돌은 지도에서 한눈에 보여 주고, 플레이어는 마지막에 도착할 섬으로 한 번만 간다.
// 파일: world-map(지형·공용 값) world-sky(하늘) world-flora(식물) world-build(건물) world-cast(등장인물) world-story(글)
import * as THREE from 'three';
import {EffectComposer} from 'three/addons/postprocessing/EffectComposer.js';
import {RenderPass} from 'three/addons/postprocessing/RenderPass.js';
import {ShaderPass} from 'three/addons/postprocessing/ShaderPass.js';
import {UnrealBloomPass} from 'three/addons/postprocessing/UnrealBloomPass.js';
import {OutputPass} from 'three/addons/postprocessing/OutputPass.js';
import {Lens} from './world-lens.js';
import {LEVEL, ORDER, look as taste, keep, level as pickLevel, loud, panel} from './world-gfx.js';
import {buildDistant, buildMirror} from './world-shade.js';
import {buildClouds} from './world-cloud.js';
import {probe} from './hashing.js';
import {B, HUB, CLOUD, U, H, slope, isles, spots, ponds, angle, coast, isleAt, lifeAt, sector, rnd} from './world-map.js';
import {buildSky, buildAir, setLight} from './world-sky.js';
import {buildFlora, buildGiants, crowns, SEED, TINT, TREE_NAME, YOUNG} from './world-flora.js';
import {buildRite, buildScore, growth, quake, BEAT} from './world-bloom.js';
import {buildMusic} from './world-music.js';
import {roofAt, roofs} from './world-roof.js';
import {buildRings} from './world-rings.js';
import {buildVillages} from './world-build.js';
import {raccoon, person, dog, crane, envelope, flock} from './world-cast.js';
import {headDown} from './world-face.js';
import {dogLife} from './world-dog.js';
import {buildHomes} from './world-homes.js';
import {buildStars} from './world-linear.js';
import {buildDoors} from './world-extend.js';
import {SKY} from './world-isles.js';
import {KEYS, LETTERS, ISLE_NAME, ISLE_LINE, INTRO, FOLK, GREY, CHIEF, UNSAID, ENDING, AFTER, GRANDMA_AFTER} from './world-story.js';
import {CHIEF2} from './world-story2.js';
import {INTRO3, CHIEF3} from './world-story3.js';
import {INTRO4, CHIEF4} from './world-story4.js';

const calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = s => document.querySelector(s), {lerp, smoothstep, clamp} = THREE.MathUtils;
const V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a));

const canvas = $('#c'), renderer = new THREE.WebGLRenderer({canvas, powerPreference: 'high-performance'});
renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.2;
const scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(52, 1, 0.3, 7000);
const hemi = new THREE.HemisphereLight('#ffffff', '#ffffff', 1), sun = new THREE.DirectionalLight('#ffffff', 1);
sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, {left: -62, right: 62, top: 62, bottom: -62, near: 1, far: 460}); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.12; sun.shadow.radius = 2.5;
const fill = new THREE.PointLight('#ffd2b0', 0, 14, 1.2); // 편지 장면에서 얼굴을 비추는 부드러운 빛
scene.add(hemi, sun, sun.target, fill); const distant = buildDistant(scene), clouds = buildClouds(renderer);
let hour = 0, hush = 0; const air = buildAir(renderer, scene), light = () => { setLight(hour, {sun, hemi}, hush); air(Math.round(hour * 8) + Math.round(hush * 5) * 100); }; light(); // hush: 나무가 솟는 동안의 고요한 밤

// state: title → intro → seek(편지 받기 전) → ask(지도에서 섬 찾기) → carry(날아가기) → scene(편지 읽기) → bloom(큰 나무) → seek … → over. 셋째 날부터는 roam(자유롭게 다니기) ↔ ask·bloom
const G = {ch: 1, state: 'title', T: Array(B).fill(null), n: 0, at: -1, path: [], steps: 0, run: 0, wrong: 0, words: 0};
// ---------- 세상 만들기 ----------
const solids = [], islets = []; // solids: 부딪히는 것 {x, z, r, y 바닥, h 높이}
const sky = buildSky(scene), flora = buildFlora(scene, solids, islets), villages = buildVillages(scene, solids), giants = buildGiants(scene), birds = flock(scene), rite = buildRite(scene), mirror = buildMirror(renderer, scene, ponds, [flora.water, sky.puffs, ...flora.meadow.map(m => m.m)]);
// 살아난 섬: 편지가 닿은 섬은 살아나고, 우체국 섬은 전한 편지 수만큼 넓게 살아남. 셰이더의 alive()가 이 값을 씀
const LIFE = U.uLife.value, hubLife = n => n >= B ? 999 : 34 + 14 * n;
for (const o of solids) { o.y ??= H(o.x, o.z); o.h ??= 6; }
const level = (x, z) => { // 그 자리의 물 높이. 물이 아니면 -Infinity
  const p = ponds.find(q => q.k === sector(x, z)); if (!p) return -Infinity; const lx = x - isles[p.k].x, lz = z - isles[p.k].z, along = lx * p.cx + lz * p.cz;
  return Math.hypot(x - p.x, z - p.z) < p.r + 7 || p.fall && along > p.d && Math.abs(lx * p.cz - lz * p.cx) < 9 ? p.y : -Infinity;
};
const onPlaza = (x, z) => { const s = isles[sector(x, z)]; return Math.hypot(x - s.x, z - s.z) < (s.i === HUB ? 10 : 8.8); };
function floorAt(x, z, y = 999, roof = false) { // 발 디딜 높이. 하늘이면 -Infinity. roof: 지붕도 셈(너구리만)
  let f = isleAt(x, z) >= 0 ? Math.max(H(x, z) + (onPlaza(x, z) ? 0.15 : 0), level(x, z) - 0.62) : -Infinity;
  for (const q of islets) if (y > q.y - 1.6 && Math.hypot(x - q.x, z - q.z) < q.r * 1.06) f = Math.max(f, q.y);
  if (roof) f = Math.max(f, roofAt(x, z, y)); if (G.ch > 2 && y !== 999) f = Math.max(f, live().floor(x, z, y)); // 우체국 위 하늘 섬은 가까이에 있을 때만 셈
  return Math.max(f, homes?.floor(x, z, y) ?? -Infinity);
}
let homes = null; // 둘째 날(체이닝): js/world-homes.js
const days = {}, live = () => days[G.ch] ?? homes; // 셋째 날(linear): js/world-linear.js, 넷째 날(extendible): js/world-extend.js. 지금 날의 흐름은 live()

// ---------- 등장인물 ----------
const hero = raccoon(), {body, headG, tail, legs, arms, wing} = hero, cargo = new THREE.Group(); scene.add(hero.root); body.add(cargo); cargo.position.set(0, 1.92, 0.05); envelope(cargo, 1.25);
const glowMat = new THREE.SpriteMaterial({map: (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'), q = g.createRadialGradient(32, 32, 0, 32, 32, 32); q.addColorStop(0, '#fff'); q.addColorStop(0.25, 'rgba(255,255,255,.6)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })(), color: new THREE.Color(1.5, 1.05, 0.6), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true});
const cast = [], visitors = []; // cast: {m: 모델, x, z, ry, name, say}, visitors: 놀이가 끝나고 곁에 와 있는 이웃
function stand(m, x, z, ry, o) { m.root.position.set(x, floorAt(x, z), z); m.root.rotation.y = ry; scene.add(m.root); const c = {m, x, z, ry, o: {x, z, ry}, t: rnd() * 6, turn: 0, line: 0, near: false, ...o}; cast.push(c); return c; }
const hostAt = i => { const s = spots[i], a = s.home; return {x: s.x + Math.cos(a) * 6.4, z: s.z + Math.sin(a) * 6.4, ry: Math.PI / 2 - a}; }; // 우체국 쪽을 보고 기다리는 자리
const hosts = []; { const T = Array(B).fill(null); for (const k of KEYS) { const i = probe(T, k, B, 'lin').at, L = LETTERS[k], p = hostAt(i); T[i] = k; hosts[i] = stand(L.cast === 'dog' ? dog() : L.cast === 'grandpa' ? raccoon({fur: '#b0a89f', head: '#bdb5ab', mask: '#5a504b', hat: '#6a5a86', scarf: '#d2574a', bag: false, wings: false}) : person(L.cast), p.x, p.z, p.ry, {name: L.who, say: [L.ask], host: i, key: k}); } }
FOLK.forEach((two, i) => two.forEach((f, n) => { const s = spots[i], a = n ? s.home - 1.05 : 0, x = n ? s.x + Math.cos(a) * 11.5 : lerp(s.x, s.view.x, 0.9), z = n ? s.z + Math.sin(a) * 11.5 : lerp(s.z, s.view.z, 0.9); stand(person(f.look), x, z, n ? Math.PI / 2 - a : Math.atan2(s.x - x, s.z - z), {...f, isle: i, glad: f.say, grey: [GREY[i][n]]}); }));
const boriHost = hosts.findIndex(c => c.key === 15), bori = dogLife({scene, solids, floorAt, tone: (...a) => tone(...a), pos: {get x() { return pos.x; }, get z() { return pos.z; }}}, hosts[boriHost]); // 보리의 동작과 살림: js/world-dog.js
const boriHome = () => { const c = hosts[boriHost].o, a = spots[boriHost].home, u = -2.3, v = -0.9; return {x: c.x + Math.cos(a) * v - Math.sin(a) * u, z: c.z + Math.sin(a) * v + Math.cos(a) * u, ry: c.ry - 0.45}; }; // 바오밥 섬에서 기다리는 자리 옆
const granny = person('mother'); granny.root.visible = false; scene.add(granny.root); let grannyT = -1;
const chief = crane(1.5); scene.add(chief.root); const mail = {x: 2.2, y: 0, z: 1.5, from: null, t: 1}; const mailLetter = envelope(chief.root, 0.58); mailLetter.position.set(0, 0.60, 1.14);
// 가까이 있는 사람만 그림
const lookUp = () => show ? 0.62 * smoothstep(show.p, 0.18, 0.48) : 0; // 자라는 나무를 올려다보는 각도
function people(dt, T) {
  const focus = live()?.cine?.focus;
  sendHome(false); bori.go(dt); for (const c of cast) {
    if (c.off) { c.m.root.visible = false; c.near = false; continue; }
    const d = Math.hypot(c.x - pos.x, c.z - pos.z), seen = d < 130 || focus && Math.hypot(c.x - focus.x, c.z - focus.z) < 110 || show?.i === c.host && c.host != null; c.m.root.visible = seen; if (!seen) continue; c.d = d;
    const gaze = show && show.p > 0.05 && show.p < 0.97 && isles[show.i] && Math.hypot(c.x - spots[show.i].x, c.z - spots[show.i].z) < 34 ? show.i : -1, close = d < 7 && Math.abs(pos.y - c.m.root.position.y) < 4, to = gaze >= 0 ? wrap(Math.atan2(spots[gaze].x - c.x, spots[gaze].z - c.z) - c.ry) : !c.lock && (close || acting === c) ? wrap(Math.atan2(pos.x - c.x, pos.z - c.z) - c.ry) : 0; c.turn += clamp(to - c.turn, -dt * 3, dt * 3); c.gaze = (c.gaze ?? 0) + ((gaze >= 0 ? 1 : 0) - (c.gaze ?? 0)) * Math.min(1, dt * 2); c.m.root.rotation.y = c.ry + c.turn * (0.8 + 0.2 * c.gaze); // 나무가 자라는 동안에는 돌아서서 올려다봄
    c.m.headG.rotation.y = c.turn * 0.2 + Math.sin(T * 0.5 + c.t) * 0.08;
    c.m.body.position.y = Math.abs(Math.sin(T * 1.3 + c.t)) * 0.015; c.m.body.scale.y = 1 + Math.sin(T * 2 + c.t) * 0.01; c.m.arms.forEach((a, i) => { a.rotation.x = Math.sin(T * 1.1 + c.t + i * 2) * 0.09 + (c.reading ? -1.12 : c.m.hold?.[i] ?? 0); if (c.m.paper) a.rotation.z = c.reading ? (i ? -0.32 : 0.32) : a.userData.z; }); if (c.m.paper) { c.m.paper.visible = !!c.reading; for (const g of c.m.items) g.visible = !c.reading; }
    // 표정: 기다림(시무룩) → 편지를 읽음(눈물) → 대답(눈물 어린 미소) → 살아난 섬(활짝)
    const mood = c.mood ? c.mood : c.reading ? 'moved' : (c.host != null ? G.T[c.host] != null : LIFE[c.isle] > 20) ? 'glad' : c.warm ? 'warm' : 'sad', eyes = c.m.face?.set(mood, dt, T) ?? 1; c.m.headG.rotation.x += (headDown(mood) - c.gaze * lookUp() - c.m.headG.rotation.x) * Math.min(1, dt * 3);
    if (c.m.tail) c.m.tail.rotation.z = Math.sin(T * (close ? 11 : 4)) * (mood === 'sad' && !close ? 0.12 : 0.5); const b = (T + c.t) % 4.2 < 0.13 ? 0.12 : 1; for (const e of c.m.lids) e.scale.y = Math.max(0.001, b * eyes); if (c.m.halo) c.m.halo.position.y += (Math.sin(T * 1.5 + c.t)) * 0.0004;
    c.life?.pose(dt, T, close, mood); if (close && !c.near) { c.near = true; c.line = (c.line + 1) % c.say.length; } if (d > 10) c.near = false;
  }
  if (grannyT >= 0) { // 정우에게 걸어오는 할머니
    const with2 = G.ch > 1 ? homes.granny() : undefined; // 둘째 날에 정우가 이사하면 따라감
    if (with2 === null) granny.root.visible = false; else if (with2) { granny.root.visible = Math.hypot(with2.x - pos.x, with2.z - pos.z) < 130; granny.face.set('warm', dt, T); granny.root.position.set(with2.x, floorAt(with2.x, with2.z), with2.z); granny.root.rotation.y = with2.ry; } else {
    grannyT = Math.min(1, grannyT + dt / 4.5); const h = hosts[6], s = spots[6], e = 1 - (1 - grannyT) ** 2, a = s.home - 0.25, x = lerp(s.x + Math.cos(s.home - 1.6) * 9, s.x + Math.cos(a) * 6.5, e), z = lerp(s.z + Math.sin(s.home - 1.6) * 9, s.z + Math.sin(a) * 6.5, e); granny.root.visible = Math.hypot(x - pos.x, z - pos.z) < 130; granny.face.set('warm', dt, T); granny.root.position.set(x, floorAt(x, z) + Math.abs(Math.sin(grannyT * 24)) * 0.03 * (grannyT < 1), z); granny.root.rotation.y = grannyT < 1 ? Math.atan2(h.o.x - x, h.o.z - z) : Math.PI / 2 - s.home - 0.5;
    }
  }
}

// ---------- 못 다한 말(작은 불빛), 빛기둥, 길잡이 빛, 등불 ----------
const words = []; UNSAID.forEach((list, k) => list.forEach((text, n) => {
  const s = spots[k]; let x = 0, z = 0, y = 0;
  for (let t = 0; t < 60; t++) { const a = n === 0 ? Math.atan2(s.view.z - s.z, s.view.x - s.x) + (rnd() - 0.5) * 0.25 : s.home + 1.4 + n * 1.5 + rnd() * 0.9, r = coast(k, a) * (n === 0 ? 0.9 : 0.45 + rnd() * 0.4); x = s.x + Math.cos(a) * r; z = s.z + Math.sin(a) * r; y = floorAt(x, z); if (slope(x, z) < 0.7 && !solids.some(o => Math.hypot(o.x - x, o.z - z) < o.r + 1.2)) break; }
  if (n === 1) { const r = roofs.filter(o => Math.hypot(o.x - s.x, o.z - s.z) < 24 && (k === HUB ? o.kind === 'post' : o.kind === (k % 2 ? 'mark' : 'house')))[k === HUB ? 0 : k % 2 ? 0 : 3]; x = r.x; z = r.z; y = roofAt(x, z, 999); } // 한 섬에 하나는 지붕 위에 있음
  const m = new THREE.Group(), g = new THREE.Sprite(glowMat); g.scale.setScalar(2.6); m.add(g, new THREE.Mesh(new THREE.OctahedronGeometry(0.2, 1), new THREE.MeshBasicMaterial({color: new THREE.Color(1.8, 1.4, 0.95)}))); m.position.set(x, y + 1.3, z); scene.add(m); words.push({m, y: y + 1.3, text, k, got: false, p: rnd() * 6});
}));
const beam = new THREE.Mesh(new THREE.CylinderGeometry(1.1, 1.1, 110, 24, 1, true).translate(0, 55, 0), new THREE.ShaderMaterial({transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: U, vertexShader: 'varying float h; varying vec3 n; void main(){ h = position.y/110.0; n = normalMatrix*normal; vec4 p = modelViewMatrix*vec4(position,1.0); p.x += (position.x)*clamp(-p.z/260.0-0.2,0.0,4.0); gl_Position = projectionMatrix*p; }', fragmentShader: 'uniform float uT; varying float h; varying vec3 n; void main(){ float e = pow(abs(normalize(n).z),2.0); gl_FragColor = vec4(vec3(1.0,0.74,0.46)*e*pow(1.0-h,1.6)*(0.5+0.1*sin(uT*3.0)),1.0); }'})); beam.visible = false; beam.renderOrder = 5; scene.add(beam);
const TN = 90, trailP = new Float32Array(TN * 3), trail = (() => { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(trailP, 3)); g.setAttribute('aI', new THREE.Float32BufferAttribute(Float32Array.from({length: TN}, (_, i) => i / TN), 1)); const m = new THREE.Points(g, new THREE.ShaderMaterial({uniforms: U, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute float aI; varying float a; void main(){ vec4 v = viewMatrix*vec4(position,1.0); a = smoothstep(0.0,0.08,aI)*(1.0-smoothstep(0.9,1.0,aI))*smoothstep(3.0,14.0,-v.z); gl_PointSize = clamp(900.0/-v.z,2.5,26.0); gl_Position = projectionMatrix*v; }', fragmentShader: 'varying float a; void main(){ float d = length(gl_PointCoord-0.5); gl_FragColor = vec4(vec3(1.0,0.80,0.52)*(smoothstep(0.5,0.0,d)*0.5+smoothstep(0.16,0.0,d))*a,1.0); }'})); m.frustumCulled = false; m.visible = false; scene.add(m); return m; })();
const LN = 760, lamps = (() => { // 마지막 밤에 섬마다 떠오르는 등불
  const g = new THREE.InstancedBufferGeometry().copy(new THREE.CylinderGeometry(0.62, 0.42, 1.25, 10, 3)); g.instanceCount = LN; g.setAttribute('aP', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({length: LN}, (_, i) => { const s = isles[i % 3 ? HUB : (i / 3 | 0) % 8], a = rnd() * 6.283, r = Math.sqrt(rnd()) * s.R * 0.95; return [s.x + Math.cos(a) * r, s.y + 1, s.z + Math.sin(a) * r, rnd()]; }).flat()), 4));
  const u = {uRise: {value: 0}}, m = new THREE.Mesh(g, new THREE.ShaderMaterial({uniforms: {...U, ...u}, vertexShader: 'uniform float uT,uRise; attribute vec4 aP; varying float h,f; void main(){ float t = max(0.0,uRise-aP.w*22.0),near; vec3 c = aP.xyz+vec3(sin(uT*0.3+aP.w*60.0)*3.0+t*0.35,min(t*2.6,26.0+fract(aP.w*37.0)*190.0),cos(uT*0.26+aP.w*40.0)*3.0); near = smoothstep(9.0,20.0,distance(c,cameraPosition)); h = position.y; f = 0.85+0.15*sin(uT*5.0+aP.w*50.0); gl_Position = projectionMatrix*viewMatrix*vec4(c+position*2.1*step(0.01,t)*near,1.0); }', fragmentShader: 'varying float h,f; void main(){ gl_FragColor = vec4(mix(vec3(2.6,1.35,0.42),vec3(1.25,0.42,0.22),smoothstep(-0.6,0.6,h))*f,1.0); }'})); m.frustumCulled = false; m.visible = false; scene.add(m); return {m, u};
})();

// ---------- 소리: 잔잔한 화음과 오르골 (코드로 만듦) ----------
let ac = null, bus = null, wet = null, tunes = null, tuneW = null, beat = 0, tick = 0;
function audio() {
  if (ac) return; try {
    ac = new AudioContext({latencyHint: 'playback'}); const comp = ac.createDynamicsCompressor(), all = ac.createGain(); all.connect(comp).connect(ac.destination); [bus, wet, tunes, tuneW] = [0, 1, 2, 3].map(() => ac.createGain()); bus.connect(all); tunes.connect(all); audio.all = all; volume(true); // 효과음(bus)과 음악(tunes)은 따로, 울림으로 가는 길도 따로
    const len = ac.sampleRate * 3.2, ir = ac.createBuffer(2, len, ac.sampleRate); for (let c = 0; c < 2; c++) { const d = ir.getChannelData(c); for (let i = 0; i < len; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / len) ** 2.6; } const hall = ac.createConvolver(); hall.buffer = ir; const wg = ac.createGain(); wg.gain.value = 0.5; wet.connect(hall); tuneW.connect(hall); hall.connect(wg).connect(all);
    const n = ac.createBuffer(1, ac.sampleRate * 4, ac.sampleRate), d = n.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1; const s = ac.createBufferSource(), f = ac.createBiquadFilter(), g = ac.createGain(), o = ac.createOscillator(), k = ac.createGain(); s.buffer = n; s.loop = true; f.type = 'lowpass'; f.frequency.value = 420; g.gain.value = 0.035; o.frequency.value = 0.11; k.gain.value = 0.018; o.connect(k).connect(g.gain); s.connect(f).connect(g).connect(bus); s.start(); o.start(); audio.wind = g;
  } catch { ac = null; }
}
// 소리 크기. 막대를 움직이는 동안 지직거리지 않게 짧게 이어 감
function volume(now) { if (!ac) return; const a = ac.currentTime, to = (g, v) => now ? g.gain.value = v : g.gain.setTargetAtTime(v, a, 0.04), fx = loud(taste.fx / 0.8), tune = loud(taste.music / 0.8); to(audio.all, taste.muted ? 0 : 0.9 * loud(taste.all / 0.8)); to(bus, fx); to(wet, fx); to(tunes, tune); to(tuneW, tune); }
function tone(f, t = 0, v = 0.1, len = 1.6, type = 'sine', attack = 0.02) { if (!ac) return; const o = ac.createOscillator(), g = ac.createGain(), a = ac.currentTime + t; o.type = type; o.frequency.value = f; g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(v, a + attack); g.gain.exponentialRampToValueAtTime(0.0003, a + len); o.connect(g); g.connect(bus); g.connect(wet); o.start(a); o.stop(a + len); }
const SCALE = [262, 294, 330, 392, 440, 523, 587, 659, 784, 880];
// 배경 음악과 나무가 솟는 소리: js/world-music.js, js/world-bloom.js
let band = null, score = null, place = 'sky';
function music(dt) {
  if (!ac) return; if (!band) { band = buildMusic(ac, tunes, tuneW); score = buildScore(ac, bus, wet, band); }
  const aim = ride && ride.t > 0.3 ? ride.c.points[ride.c.points.length - 1] : ride ? null : pos, up = aim ?? pos; // 바람을 타면 지나가는 섬은 건너뛰고, 도착할 섬의 곡이 가까워지면서 들려옴
  const k = isleAt(up.x, up.z), high = k >= 0 && up.y - isles[k].y > (place === k ? 90 : 62); // 아주 높이 지나갈 때는 하늘의 곡 그대로
  if (G.state === 'scene' && G.ch === 1) place = 'letter'; else if (G.ch > 2 && (up.y > SKY - 25 && Math.hypot(up.x, up.z) < 175 || G.state === 'over')) place = live().song; else if (G.state === 'title' || G.state === 'intro' || G.state === 'over' && G.vista) place = 'sky'; else if (!aim); else if (k >= 0 && !high) place = k === HUB ? 'sky' : k; else if (flying && live().cine == null) place = 'sky';
  if (ac.state === 'running') band.update(dt, place, typeof place === 'string' || LIFE[place] > 20);
}
const muteText = () => { for (const b of document.querySelectorAll('.mute')) b.textContent = taste.muted ? '소리 켜기' : '소리 끄기'; }; muteText();
$('#mute').onclick = $('#mute2').onclick = () => { audio(); taste.muted = !taste.muted; keep(); volume(); muteText(); };
// 설정: 제목 화면과 메뉴에서 열림. 고른 그래픽은 뒤에 있는 화면에 바로 나타남
const setting = panel($('#setbox'), {gfx: () => { tier = pickLevel(); tight = 1; frames = 0; slow = 0.016; $('#veil').classList.add('on'); setTimeout(() => { applyLook(); draw(9); $('#veil').classList.remove('on'); }, 220); }, sound: k => { audio(); volume(); muteText(); if (k !== 'music') { const t = T0(); if (t - beep > 140) { beep = t; tone(659, 0, 0.09, 0.9); } } }}); let beep = 0, from = null;
function settings(on) { if (on === !$('#set').hidden) return; $('#set').hidden = !on; document.body.classList.toggle('setting', on); if (on) { from = document.activeElement; setting(); $('#set [aria-checked=true]').focus({preventScroll: true}); } else from?.focus({preventScroll: true}); }
for (const b of document.querySelectorAll('.setb')) b.onclick = () => settings(true); $('#setx').onclick = () => settings(false); $('#set').addEventListener('pointerdown', e => { if (e.target === e.currentTarget) settings(false); });

// 하늘길의 바람 고리: 지나가면 잠깐 빨라지고 한 음씩 이어짐
let gust = 0; const rings = buildRings(scene, n => { gust = Math.min(46, gust + 26); tone(SCALE[n % 10] * (n > 9 ? 2 : 1), 0, 0.07, 1.8); tone(SCALE[(n + 2) % 10] * 2, 0.05, 0.025, 1.4); if (n === 6) toast('바람 고리 일곱 개를 이어서 통과했어요', '섬 번호 순서로 이어진 바람길'); });

// ---------- 게임 ----------
const tweens = [], tween = (s, f) => new Promise(done => { tweens.push({t: 0, s: calm ? Math.min(s, 0.6) : s, f, done}); f(0); }), wait = s => tween(s, () => {});
const pos = V3(0, floorAt(0, 7), 7), vel = V3(); let grounded = true, flying = false, heading = Math.PI, show = null, acting = null, T = 0, ride = null, cloudMsg = 0;
const busy = on => { // 대화·지도에서는 커서를 돌려주고, 끝나면 다시 숨김
  document.body.classList.toggle('busy', on); edgeTurn = 0; if (on && locked()) { relock = true; document.exitPointerLock(); } else if (!on && relock) { relock = false; grab(); }
};
function say(a, b, btn, act) { $('#ask').textContent = a; $('#sub').textContent = b; const g = $('#go'); g.hidden = !btn; g.textContent = btn ? btn + (MOBILE ? '' : ' (F)') : ''; g.onclick = act ?? null; const d = $('#dock'); d.classList.remove('in'); void d.offsetWidth; d.classList.add('in'); }
let toastT = 0; function toast(t, small = '') { $('#toast').textContent = t; if (small) { const s = document.createElement('small'); s.textContent = small; $('#toast').append(s); } $('#toast').classList.add('on'); toastT = 5; }
const save = () => { try { localStorage.setItem('hashisland.letters', JSON.stringify({n: G.ch > 1 ? load()?.n ?? 0 : G.n, w: words.map(w => +w.got)})); } catch { /* 저장이 막힌 곳 */ } if (G.ch > 1) live().save(); };
const load = () => { try { return JSON.parse(localStorage.getItem('hashisland.letters')); } catch { return null; } };
const tags = isles.slice(0, B).map(() => { const el = document.createElement('div'); el.className = 'tag'; $('#tags').append(el); return {el}; });
const ticks = Array.from({length: B + 1}, (_, i) => { const e = document.createElement('span'); if (i === B) e.className = 'goal'; $('#compass').append(e); return e; });
const SHORT = [...'눈벚단바별밀은']; // 셋째 날부터는 섬 번호를 쓰지 않으므로 나침반과 지도에 한 글자로
const nums = i => G.ch > 2 ? '' : G.ch === 2 ? homes.nums(i) : G.T[i] ?? '';
function hud() {
  $('#num').textContent = G.ch === 2 ? homes.key() : KEYS[Math.min(G.n, KEYS.length - 1)]; $('#num').hidden = !['carry', 'seek'].includes(G.state); $('#count').textContent = `${G.words} / ${words.length}`;
  tags.forEach((t, i) => { t.el.innerHTML = `<b>${G.ch > 2 ? '' : i + '번 '}${ISLE_NAME[i]}</b>` + (nums(i) ? `<em style="background:${TINT[i]}">${nums(i)}</em>` : '') + '<small></small>'; ticks[i].innerHTML = (G.ch > 2 ? SHORT[i] : i) + (nums(i) ? `<u style="background:${TINT[i]}"></u>` : ''); });
}

// 눌러서 넘기는 대화
let next = null; const press = () => new Promise(r => { next = r; }), go = () => { if (next) { const f = next; next = null; f(); } };
$('#talk').onclick = $('#letter').onclick = go;
async function talk(who, lines, each) { busy(true); if ($('#caption').classList.contains('place')) caption(''); $('#talk').hidden = false; for (const [i, l] of lines.entries()) { const act = l.startsWith('('), m = l.match(/^(어머니): (.*)/); $('#who').textContent = act ? '' : m ? m[1] : who; $('#line').textContent = m ? m[2] : act ? l.slice(1, -1) : l; $('#line').className = act ? 'act' : ''; tone(SCALE[4 + i % 4], 0, 0.02, 1.2); each?.(i); await press(); } $('#talk').hidden = true; }
async function read(L) { // 편지: 한 줄씩 나타남
  const box = $('#letter'); box.innerHTML = `<article class="${L.paper}"><header><span>받는 이: ${L.to}</span><span>보내는 이: ${L.from}</span></header>${L.letter.map(l => `<p>${l}</p>`).join('')}<footer></footer></article>`; box.hidden = false; box.scrollTop = 0; const foot = box.querySelector('footer');
  for (const [i, p] of [...box.querySelectorAll('p')].entries()) { p.classList.add('on'); p.scrollIntoView?.({block: 'nearest'}); foot.textContent = i < L.letter.length - 1 ? '눌러서 다음 줄' : '눌러서 편지 접기'; tone([523, 659, 784, 587, 698][i % 5], 0, 0.03, 2.6); await press(); } box.hidden = true;
}

// 지도: 나머지로 섬 고르기 → 차 있으면 편지가 다음 섬으로 옮겨 가는 모습을 보여 줌
const PT = i => [50 + Math.cos(angle(i)) * 39, 50 + Math.sin(angle(i)) * 39]; let mapRun = 0;
function drawMap(k, pick) {
  const arc = Array.from({length: B}, (_, i) => { const p = PT(i), q = PT((i + 1) % B); return `<path d="M${p[0]} ${p[1]}Q${50 + (p[0] + q[0] - 100) * 0.62} ${50 + (p[1] + q[1] - 100) * 0.62} ${q[0]} ${q[1]}" fill="none" stroke="#fff" stroke-opacity=".28" stroke-width=".7" stroke-dasharray="1.6 1.8"/>`; }).join('');
  $('#ring').className = ''; $('#mapopt').hidden = true; $('#ring').innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${arc}</svg><div class="mid">${k != null ? `<div class="env n">${k}</div><span id="who2"></span>` : ''}</div>` + isles.slice(0, B).map((_, i) => { const [x, y] = PT(i); return `<button data-i="${i}" class="${G.T[i] != null ? 'full' : ''}" style="left:${x}%;top:${y}%" aria-label="${i}번 ${ISLE_NAME[i]}${G.ch === 2 ? `, 사는 이웃 ${nums(i) || '없음'}` : G.T[i] != null ? `, ${G.T[i]}번 편지가 있음` : ', 빈 편지함'}"><span class="disc" style="background:${TINT[i]}">${i}</span><small>${ISLE_NAME[i]}</small>${G.ch === 2 ? homes.rooms(i) : `<span class="slot">${G.T[i] ?? '비었음'}</span>`}</button>`; }).join('');
  for (const b of $('#ring').querySelectorAll('button')) { b.disabled = !pick; b.onclick = () => pick?.(+b.dataset.i, b); }
}
// 셋째 날부터의 지도: 섬을 누르면 바람을 타고 바로 감. marks: [{isle, text, color, go}], hub: [가운데 이름, 가는 일]
function roamMap(marks, hub, msg) {
  busy(true); $('#map').hidden = false; const shut = f => { $('#map').hidden = true; busy(false); f?.(); }, to = i => { const s = spots[i], a = s.home; const p = V3(s.x + Math.cos(a) * 12, 0, s.z + Math.sin(a) * 12); p.y = floorAt(p.x, p.z); rideTo(p, ISLE_NAME[i]); };
  drawMap(null, i => { const m = marks.find(q => q.isle === i); shut(m ? m.go : () => to(i)); }); $('#mapq').textContent = '어디로 갈까요?'; $('#mapm').textContent = msg;
  for (let i = 0; i < B; i++) { const c = cell(i), m = marks.find(q => q.isle === i); c.querySelector('.slot,.rooms')?.remove(); c.querySelector('.disc').textContent = SHORT[i]; if (m) c.insertAdjacentHTML('beforeend', `<span class="mark" style="background:${m.color}">${m.text}</span>`); }
  const h = document.createElement('button'); h.className = 'main'; h.textContent = hub[0]; h.onclick = () => shut(hub[1]); $('#ring .mid').append(h); const b = $('#mapgo'); b.hidden = false; b.textContent = '지도 접기'; b.onclick = () => shut();
}
const cell = i => $(`#ring button[data-i="${i}"]`);
function askMap() {
  if (G.state !== 'seek') return; if (G.ch === 2) { homes.ask(); return; } const k = KEYS[G.n], L = LETTERS[k], run = ++mapRun; G.state = 'ask'; G.path = probe(G.T, k, B, 'lin').path; G.wrong = 0; busy(true); next = null; [5, 7, 9].forEach((s, i) => tone(SCALE[s], i * 0.09, 0.07));
  $('#map').hidden = false; $('#mapgo').hidden = true; $('#mapq').textContent = `${k}번 편지는 몇 번 섬으로 갈까요?`; $('#mapm').textContent = `번호(키) ${k} ÷ ${B}의 나머지가 섬(버킷) 번호예요. 섬을 눌러 보세요.`;
  const home = G.path[0], end = G.path[G.path.length - 1], pick = (i, b) => {
    if (i !== home) { G.wrong++; b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); tone(196, 0, 0.07, 0.5); $('#mapm').textContent = k < B ? `${k}은(는) 7보다 작아서 7로 나누면 ${k}이(가) 그대로 남아요.` : `${k} = 7 × ${Math.floor(k / B)} + ? 남는 수를 찾아 보세요.`; return; }
    tone(659, 0, 0.08); tone(784, 0.1, 0.08); cell(i).classList.add('hit');
    if (home === end) return found(`${k} % ${B} = ${i}, 편지함이 비어 있어요.`);
    if (G.n >= 4) { // 익숙해지면 도착할 섬을 먼저 짐작해 봄
      $('#mapq').textContent = `${i}번 편지함은 이미 찼어요. 어느 섬에 도착할까요?`; $('#mapm').textContent = '차 있으면 바로 다음 번호 섬이에요. 빈 편지함을 짐작해서 눌러 보세요.';
      for (const c of $('#ring').querySelectorAll('button')) c.onclick = () => hop(+c.dataset.i === end ? '맞았어요!' : '같이 따라가 볼까요?');
    } else hop('');
  };
  async function hop(word) {
    for (const c of $('#ring').querySelectorAll('button')) c.disabled = true; $('#mapq').textContent = word || `앗, ${home}번 편지함은 이미 찼어요`;
    const f = document.createElement('div'); f.id = 'fly'; f.className = 'env'; f.textContent = k; $('#ring').append(f); const at = i => { const c = cell(i), s = c.querySelector('.slot'); f.style.left = PT(i)[0] + '%'; f.style.top = c.offsetTop - c.offsetHeight / 2 + s.offsetTop + s.offsetHeight / 2 + 'px'; }; at(home); // 섬 번호를 가리지 않게 편지함 칸 위로 옮겨 다님
    for (const [n, i] of G.path.entries()) {
      at(i); await wait(n ? 0.36 : 0.12); if (run !== mapRun) return;
      if (i !== end) { cell(i).classList.remove('no'); void cell(i).offsetWidth; cell(i).classList.add('no'); tone(220, 0, 0.09, 0.5); tone(233, 0.02, 0.07, 0.5); $('#mapm').textContent = `${i}번에는 ${G.T[i]}번 편지가 있어요. 충돌! 다음은 ${(i + 1) % B}번 섬${i === B - 1 ? ' (6번 다음은 다시 0번)' : ''}`; await wait(n ? 0.42 : 0.75); if (run !== mapRun) return; }
    }
    cell(home).classList.remove('hit'); cell(end).classList.add('hit'); [5, 7, 8].forEach((s, i) => tone(SCALE[s], i * 0.1, 0.08)); found(`편지함 ${G.path.length}곳을 확인하고 빈자리를 찾았어요. 받는 분이 거기서 기다려요.`);
  }
  function found(msg) { $('#fly')?.remove(); const slot = cell(end).querySelector('.slot'); slot.textContent = k; slot.classList.add('new'); cell(end).classList.add('full'); for (const c of $('#ring').querySelectorAll('button')) c.disabled = true; $('#mapq').textContent = `${end}번 ${ISLE_NAME[end]}으로 가요`; $('#mapm').textContent = msg; $('#mapgo').hidden = false; $('#mapgo').textContent = '편지 들고 출발하기'; $('#mapgo').onclick = depart; $('#mapgo').focus({preventScroll: true}); }
  drawMap(k, pick); $('#who2').textContent = `받는 이: ${L.to}`;
}
function depart() { const k = KEYS[G.n], L = LETTERS[k]; $('#map').hidden = true; busy(false); G.at = G.path[G.path.length - 1]; G.steps += G.path.length; G.state = 'carry'; cargo.visible = true; mailLetter.visible = false; beam.visible = trail.visible = true; const p = hosts[G.at]; beam.position.set(p.x, floorAt(p.x, p.z), p.z); hud(); say(`${L.to}에게 가는 편지`, `${G.at}번 ${ISLE_NAME[G.at]}. ${MOBILE ? '날기 버튼을 누르고 있으면 떠올라요.' : 'Space를 누르고 있으면 날아올라요.'} 빛을 따라가요.`, '바람 타고 가기', glide); }
$('#mapb').onclick = () => { if (!['seek', 'carry', 'over', 'roam'].includes(G.state) || document.body.classList.contains('busy')) return; // 엔딩 장면에서 M을 눌러 화면이 풀리지 않게
  if (G.ch > 2) { live().map(roamMap); return; }
  busy(true); $('#map').hidden = false; drawMap(null, null); $('#mapq').textContent = '하늘 섬 지도'; $('#mapm').textContent = G.ch === 2 ? '섬(버킷)마다 집은 한 채예요. 점선으로 이어진 칸은 부속 섬(체인), 흐린 칸은 밀려나서 사는 분이에요.' : '숫자는 섬(버킷) 번호, 아래 칸은 편지함이에요.'; const b = $('#mapgo'); b.hidden = false; b.textContent = '지도 접기'; b.onclick = () => { $('#map').hidden = true; busy(false); }; };

// 바람 타고 가기: 받는 분 앞까지 바람길을 따라 저절로 날아감. 움직이면 바로 직접 날기로 바뀜
const who = () => G.ch > 1 ? live().who() : LETTERS[KEYS[G.n]].to + '에게 가는 편지', dest = () => G.ch > 1 ? live().goal : hosts[G.at];
function glide() {
  const s = spots[G.at], a = s.home, end = V3(s.x + Math.cos(a) * 11.5, 0, s.z + Math.sin(a) * 11.5); end.y = floorAt(end.x, end.z); const L = pos.distanceTo(end); if (G.ch === 2 && (homes.near() || L < 24)) { auto = homes.path(); return; } if (L < 24) { auto = {x: end.x, z: end.z}; return; }
  const up = Math.max(pos.y, end.y) + 24 + L * 0.05, d = V3().subVectors(end, pos).setY(0).normalize(), side = V3(-d.z, 0, d.x).multiplyScalar(L * 0.10 * (G.n % 2 ? 1 : -1));
  const c = new THREE.CatmullRomCurve3([pos.clone(), pos.clone().addScaledVector(d, Math.min(26, L * 0.12)).setY(pos.y + 17), pos.clone().lerp(end, 0.36).add(side).setY(up + 5), pos.clone().lerp(end, 0.7).add(side).setY(up), end.clone().addScaledVector(d, -Math.min(34, L * 0.16)).setY(end.y + 13), end], false, 'centripetal'); ride = {c, t: 0, len: c.getLength(), v: 16}; auto = null; say(who(), `${G.at}번 ${ISLE_NAME[G.at]}으로 바람을 타고 가는 중. 움직이면 직접 날 수 있어요.`, '바로 도착하기', arriveNow); flying = true; grounded = false; [4, 5, 7, 8].forEach((q, i) => tone(SCALE[q], i * 0.12, 0.05, 2));
}

// 타고 가는 중에 F를 한 번 더 누르면 눈부신 빛 속으로 들어갔다가 받는 분 앞에 내려앉음
// 어디로든 바람 타고 가기(셋째 날부터). 우체국 위 하늘 섬으로는 섬 바닥에 부딪히지 않게 바깥으로 돌아서 올라감
function rideTo(end, title, sub = '바람을 타고 가는 중. 움직이면 직접 날 수 있어요.') {
  const L = pos.distanceTo(end), high = q => q.y > SKY - 25, P = [pos.clone()], out = (q, r, y, da = 0) => { const a = Math.atan2(q.z, q.x) + da; return V3(Math.cos(a) * r, y, Math.sin(a) * r); }, hub = Math.hypot(pos.x, pos.z) < 75; if (L < 6) return;
  if (high(end) && !high(pos)) { const a = hub ? V3(end.x + 20, 0, end.z + 30) : pos; if (hub) P.push(out(a, 48, pos.y + 34, -0.5), out(a, 50, SKY + 4, 0.1), out(a, 40, SKY + 22, 0.5)); else P.push(pos.clone().lerp(end, 0.35).setY(lerp(pos.y, SKY, 0.7) + 20), out(pos, 132, SKY + 40)); P.push(end.clone().add(out(a, 11, 9))); }
  else if (high(pos) && !high(end)) P.push(pos.clone().add(out(end, 14, 16)), out(end, 128, SKY + 26), pos.clone().lerp(end, 0.72).setY(lerp(SKY, end.y, 0.7) + 18));
  else if (high(pos)) P.push(pos.clone().lerp(end, 0.3).setY(Math.max(pos.y, end.y) + 12), pos.clone().lerp(end, 0.75).setY(Math.max(pos.y, end.y) + 11));
  else { const up = Math.max(pos.y, end.y) + 22 + L * 0.04, d = V3().subVectors(end, pos).setY(0).normalize(); P.push(pos.clone().addScaledVector(d, Math.min(26, L * 0.12)).setY(pos.y + 15), pos.clone().lerp(end, 0.5).setY(up), end.clone().addScaledVector(d, -Math.min(34, L * 0.16)).setY(end.y + 12)); }
  P.push(end.clone()); const c = new THREE.CatmullRomCurve3(P, false, 'centripetal'); ride = {c, t: 0, len: c.getLength(), v: 16}; auto = null; flying = true; grounded = false; say(title, sub, '바로 도착하기', arriveNow); [4, 5, 7, 8].forEach((q, i) => tone(SCALE[q], i * 0.12, 0.05, 2));
}
function warp(to, look, after) { // 하늘 문 지나가기: 눈부신 빛 속에서 옮겨 감
  $('#veil').classList.add('on'); vel.set(0, 0, 0); tone(784, 0, 0.05, 1.6); tone(1175, 0.08, 0.04, 1.6); const run = G.run; setTimeout(() => { $('#veil').classList.remove('on'); if (run !== G.run) return; pos.copy(to); vel.set(0, 0, 0); ride = auto = null; flying = false; grounded = true; heading = look; yaw = look + Math.PI; pitch = 0.18; snapNext = true; after?.(); }, 230);
}
function arriveNow() { if (!ride) return; const q = ride; $('#go').hidden = true; $('#veil').classList.add('on'); tone(784, 0, 0.05, 1.6); tone(1175, 0.08, 0.04, 1.6); setTimeout(() => { if (ride === q) { q.t = Math.max(q.t, 1 - 16 / q.len); q.v = 14; q.c.getPointAt(q.t, pos); q.c.getTangentAt(q.t, v3); yaw = Math.atan2(-v3.x, -v3.z); pitch = 0.2; snapNext = true; } $('#veil').classList.remove('on'); }, 230); }

async function deliver() {
  if (G.ch === 2) { homes.arrive(); return; }
  const run = G.run, i = G.at, k = KEYS[G.n], L = LETTERS[k], c = hosts[i], s = spots[i], a = s.home; G.state = 'scene'; caption(''); ride = auto = null; flying = false; beam.visible = trail.visible = false; busy(true); acting = c; next = null;
  const from = pos.clone(), to = V3(c.x + Math.cos(a) * 1.95, 0, c.z + Math.sin(a) * 1.95); to.y = floorAt(to.x, to.z); shot = {i, t: 0, side: 1, close: 0};
  await tween(0.9, t => { const e = t * t * (3 - 2 * t); pos.lerpVectors(from, to, e); vel.set(0, 0, 0); heading = Math.atan2(c.x - pos.x, c.z - pos.z); }); if (run !== G.run) return; grounded = true;
  await talk('너구리', [k === 13 ? '…할아버지? 저, 편지 가져왔어요.' : k === 15 ? '보리야, 누나한테서 편지 왔어!' : `${L.who === '학도병 정우' ? '정우 님' : L.who.replace('민재 형', '형님')}, 세상에서 편지가 왔어요.`]); if (run !== G.run) return;
  cargo.visible = false; c.reading = true; shot.close = 1; await read(L); if (run !== G.run) return; c.reading = false; c.warm = true; shot.close = 0.6;
  await talk(L.who, L.reply, n => { if (L.acts) c.life.act(L.acts[n]); if (k === 10 && n === 3) grannyT = 0; if (k === 10 && n >= 3) shot.close = 0.1; }); if (run !== G.run) return;
  if (c.life) { c.life.act(null); c.fond = 'proud'; } acting = null; shot = null; G.T[i] = k; G.n++; G.state = 'bloom'; c.say = [AFTER[k]]; c.line = 0; hud(); save(); const frame = raise(i, hour); score?.start();
  caption(`${ISLE_NAME[i]}에 어린 ${TREE_NAME[i]}가 자라요` + (G.n > 1 && !MOBILE ? ' (Space를 누르고 있으면 빨리)' : ''));
  let said = false, quiet = false; await tween(16, t => { frame(t); score?.set(t); if (t > 0.27 && !quiet) { quiet = true; caption(''); } if (t > BEAT.peak + 0.05 && !said) { said = true; caption(`잿빛이던 ${ISLE_NAME[i]}이 다시 살아나요`); } }); if (run !== G.run) return; U.uPulse.value.w = 0; show = null; yaw = Math.PI / 2 - a; calmDown(); revive(); caption('');
  if (G.n < KEYS.length) { newMail(i); busy(false); return; }
  finish();
}
function raise(i, h0) { // 큰 나무가 자라는 장면. 돌려주는 함수에 진행(0→1)을 넣으면 그때의 모습이 됨: 저녁처럼 고요해짐 → 씨앗이 흙에 내려앉음 → 새싹 → 어린나무 → 큰 나무 → 꽃이 핌(BEAT.peak) → 섬이 살아남
  const s = spots[i], g = giants[i], p = U.uPulse.value; show = {i, t: 0, p: 0}; p.set(s.x, s.z, 0, 0); g.g.visible = true; g.size = 0.001; rite.start(s.x, H(s.x, s.z), s.z, g.top, TINT[i]); return t => {
    const w = clamp((t - BEAT.peak) / 0.40, 0, 1), e = 1 - (1 - w) ** 2.2; g.size = Math.max(0.001, growth(t)); rite.set(t, eye); SEED.value.set(s.x, H(s.x, s.z) + 0.42, s.z, smoothstep(t, 0.015, 0.045) * (1 - smoothstep(t, 0.09, 0.15))); if (show) show.p = t; jolt(quake(t), true);
    hush = 0.55 * smoothstep(t, 0, 0.09) * (1 - smoothstep(t, BEAT.peak, BEAT.peak + 0.16)); renderer.toneMappingExposure = 1.2 + (t < BEAT.peak ? -0.10 * smoothstep(t, 0.44, BEAT.low) : 0.28 * Math.exp(-(t - BEAT.peak) * 26));
    LIFE[i] = 5 * smoothstep(t, 0.02, 0.05) + 11 * smoothstep(t, 0.08, 0.26) + e * 170; LIFE[HUB] = lerp(hubLife(G.n - 1), 34 + 14 * G.n, w); p.z = LIFE[i] - 9; p.w = Math.sin(Math.min(1, w * 1.05) * Math.PI) ** 0.6; hour = lerp(h0, G.n, smoothstep(t, 0.4, 1));
  };
}
function calmDown() { hush = 0; renderer.toneMappingExposure = 1.2; rite.stop(); score?.stop(); shake = 0; }
function revive() { for (let i = 0; i < B; i++) LIFE[i] = G.T[i] != null ? 999 : 0; LIFE[HUB] = hubLife(G.n); for (const c of cast) if (c.glad) { c.say = LIFE[c.isle] ? c.glad : c.grey; c.line = 0; } }
function newMail(i) { // 종이학이 다음 편지를 물고 옴
  const s = spots[i], a = s.home + 0.5; mail.from = V3(pos.x + 60, pos.y + 55, pos.z - 40); mail.t = 0; mail.x = s.x + Math.cos(a) * 10.5; mail.z = s.z + Math.sin(a) * 10.5; mailLetter.visible = true; G.state = 'seek'; hud(); say(`${KEYS[G.n]}번 편지가 도착했어요`, '종이학에게 편지를 받아요. 섬을 더 구경해도 괜찮아요.', '편지 받기', askMap);
}
async function finish() {
  const run = G.run; G.state = 'over'; busy(true); lamps.m.visible = true; lamps.u.uRise.value = 0; G.vista = true; caption('하고 싶었던 말들이 등불이 되어 하늘로 올라가요'); await wait(11); if (run !== G.run) return; caption(''); $('#end').hidden = false; $('#endh').textContent = ENDING; $('#result').textContent = '오늘 밤 세상에서는 별이 조금 더 많이 보일 거예요.' + (G.words ? ` 너구리는 못 다한 말도 ${G.words}개 들어 주었어요.` : '');
  $('#table').hidden = true; $('#day2').hidden = false; $('#day2').textContent = '둘째 날로: 이사하는 날'; $('#again').textContent = '처음부터 다시'; $('#lesson').textContent = `오늘 배운 것: 편지 7통을 넣으며 편지함을 ${G.steps}번 확인했어요. 1, 4, 5번은 한 번에 들어갔지만 10번은 네 번이나 확인했죠. 찬 칸이 한데 뭉칠수록 빈자리를 찾는 길이 길어지는 것, 이것이 선형 탐사의 클러스터링이에요.`;
}
function caption(t, place = false) { const c = $('#caption'); if (t) { c.textContent = t; c.classList.toggle('place', place); } c.style.opacity = t ? 1 : 0; } // place: 섬에 들어설 때 위쪽에 뜨는 섬 이름
function setup(n = 0, got = []) { // n통까지 배달한 상태로 시작
  sendHome(true);
  for (const d of Object.values(days)) d.clear(); bagBar(''); G.ch = 1; homes.clear(); for (const c of cast) { Object.assign(c, c.o, {mood: null, lock: false}); c.m.root.position.set(c.x, floorAt(c.x, c.z), c.z); } G.run++; mapRun++; tweens.length = 0; next = null; Object.assign(G, {T: Array(B).fill(null), n: 0, steps: 0, at: -1, words: 0, vista: false}); for (const k of KEYS.slice(0, n)) { const r = probe(G.T, k, B, 'lin'); G.T[r.at] = k; G.steps += r.path.length; G.n++; }
  bori.reset(); bori.camp(boriHome()); if (G.T[boriHost] != null) hosts[boriHost].fond = 'proud'; giants.forEach((g, i) => { g.tall(YOUNG); g.size = G.T[i] != null ? 1 : 0; g.g.visible = !!g.size; }); hosts.forEach((c, i) => { const k = c.key; c.say = [G.T[i] != null ? AFTER[k] : LETTERS[k].ask]; c.line = 0; c.reading = c.warm = false; }); grannyT = G.T[6] != null ? 1 : -1; granny.root.visible = false; words.forEach((w, i) => { w.got = !!got[i]; w.m.visible = !w.got; G.words += w.got; });
  hour = Math.min(n, 7); show = shot = acting = ride = auto = null; U.uPulse.value.w = 0; pos.set(0, floorAt(0, 7), 7); vel.set(0, 0, 0); heading = Math.PI; yaw = 0; pitch = 0.16; flying = false; grounded = true; cargo.visible = beam.visible = trail.visible = lamps.m.visible = false; mail.x = 1.9; mail.z = 1.2; mail.t = 1; mail.up = mail.from = null; mailLetter.visible = true; calmDown(); revive(); for (const q of ['#map', '#talk', '#letter', '#end']) $(q).hidden = true; caption(''); hud();
}
// 시작 장면 넘기기: 화면을 누르거나 Space를 누르면 다음 줄로, 건너뛰기 버튼이나 Esc는 우체국장 이야기까지 한꺼번에
let ready = null, hurry = false;
const opening = f => { ready = f; hurry = false; document.activeElement?.blur(); const b = $('#skip'); b.hidden = !f; b.textContent = MOBILE ? '건너뛰기' : '건너뛰기 (Esc)'; };
function skip() { const f = ready; if (!f) return; opening(null); G.run++; mapRun++; tweens.length = 0; next = null; $('#talk').hidden = true; caption(''); if (G.ch === 1) revive(); intro = 1; f(); moveCamera(0, true); }
async function narrate(line, s, gap) { let hit = false; caption(line); await Promise.race([wait(s), press().then(() => { hit = hurry = true; })]); next = null; caption(''); await wait(hit ? 0.3 : gap); }
const landing = s => wait(hurry ? Math.max(s, (1 - intro) * introTime() / 5 + 0.5) : s); // 줄을 빨리 넘겼으면 카메라도 서둘러 내려옴
$('#skip').onclick = skip;
const leaveTitle = () => { $('#title').classList.add('gone'); setTimeout(() => { if (G.state !== 'title') $('#title').hidden = true; }, 1300); };
async function begin(n, got) {
  audio(); setup(n, got); const run = G.run; leaveTitle(); busy(true); G.state = 'intro'; intro = 0;
  const start = () => { opening(null); G.state = 'seek'; busy(false); hud(); say(`${KEYS[G.n]}번 편지가 있어요`, MOBILE ? '왼쪽을 밀면 걷고, 오른쪽을 밀면 둘러봐요. 날기 버튼을 두 번 누르면 날아요.' : 'WASD로 걷고 마우스로 둘러봐요(클릭하면 커서 숨김, Esc 해제). Space 두 번이면 날고, E로 내려요.', '편지 받기', askMap); }; opening(start);
  if (!n) for (const [i, l] of INTRO.entries()) { if (i === 0) LIFE.fill(210); if (i === 2) tween(5, t => { for (let k = 0; k < B; k++) LIFE[k] = 210 * (1 - t); LIFE[HUB] = lerp(210, hubLife(0), t); }); await narrate(l, 4.1, 0.9); if (run !== G.run) return; } else await wait(2.5); if (run !== G.run) return;
  await landing(2.6); if (run !== G.run) return; if (!n) { await talk('종이학 우체국장', CHIEF); if (run !== G.run) return; } start();
}
async function begin2(n = 0) { // 둘째 날: n번째 일(이사 셋, 찾기 일곱)까지 마친 상태로 시작
  audio(); setup(B, load()?.w ?? []); G.ch = 2; G.n = n; if (n) homes.reset(n); hour = n / homes.total * 7; const run = G.run; leaveTitle(); busy(true); hud(); G.state = 'intro'; intro = 0; const start = () => { opening(null); if (!n) { homes.reset(0); hour = 0; } homes.next(); }; opening(start);
  if (!n) { await homes.prologue(); if (run !== G.run) return; homes.reset(0); hour = 0; intro = 0.62; snapNext = true; await landing(2.8); } else await wait(4.5); if (run !== G.run) return;
  if (!n) { await talk('종이학 우체국장', CHIEF2); if (run !== G.run) return; } start();
}
// 셋째·넷째 날: 이웃이 모두 입주한 세상에서 자유롭게 다님. d: 저장된 진행
async function beginDay(ch, d = null) {
  const [build, INTRO_N, CHIEF_N] = DAYS[ch]; audio(); $('#veil').classList.add('on'); if (!days[ch]) { await new Promise(f => setTimeout(f, 260)); days[ch] = build(tools); fresh = true; } setup(B, load()?.w ?? []); G.ch = 2; G.n = B; homes.reset(homes.total); G.ch = ch; const D = days[ch]; D.reset(d); hud(); if (fresh) { fresh = false; warm(); } $('#veil').classList.remove('on');
  const run = G.run; leaveTitle(); busy(true); G.state = 'intro'; intro = 0; mailLetter.visible = false; const start = () => { opening(null); D.begin(); }; opening(start);
  if (!d) { for (const l of INTRO_N) { await narrate(l, 3.2, 0.7); if (run !== G.run) return; } if (hurry) await landing(0); } else await wait(3.5); if (run !== G.run) return;
  if (!d) { await talk('종이학 우체국장', CHIEF_N); if (run !== G.run) return; } start();
}
let fresh = false; const DAYS = {3: [buildStars, INTRO3, CHIEF3], 4: [buildDoors, INTRO4, CHIEF4]};
$('#day2').onclick = () => { if (G.ch === 1) begin2(); else beginDay(G.ch + 1); };
$('#again').onclick = () => { if (G.ch > 2) { beginDay(G.ch); return; } if (G.ch === 2) { begin2(); return; } try { localStorage.removeItem('hashisland.letters'); } catch { /* 저장이 막힌 곳 */ } begin(0, []); };
$('#stay').onclick = () => { G.vista = false; $('#end').hidden = true; busy(false); hud(); if (G.ch > 2) { live().stay(); return; } say(...G.ch === 2 ? ['모두 제 섬에서 다시 만났어요', '다리로 이어진 부속 섬에도 놀러 가 보세요. 집마다 새로운 이야기가 있어요.'] : ['편지를 모두 전했어요', '섬을 돌아다니며 받은 분들과 못 다한 말들을 만나 보세요.']); };

// ---------- 입력 ----------
const MOBILE = matchMedia('(pointer: coarse)').matches; if (MOBILE) document.body.classList.add('touch');
// 누른 키의 자리. 한글 입력 상태에서는 e.key가 자모나 'Process'로 오고, 기기에 따라 e.code가 비어 있기도 해서 차례로 확인함
const JAMO = {ㅈ: 'KeyW', ㅉ: 'KeyW', ㅁ: 'KeyA', ㄴ: 'KeyS', ㅇ: 'KeyD', ㄹ: 'KeyF', ㄷ: 'KeyE', ㄸ: 'KeyE', ㅡ: 'KeyM'}, NAMED = {' ': 'Space', Spacebar: 'Space', Shift: 'ShiftLeft', Esc: 'Escape'};
const code = e => { if (e.code && e.code !== 'Unidentified') return e.code; const k = e.key ?? '', n = e.keyCode; if (JAMO[k]) return JAMO[k]; if (/^[a-z]$/i.test(k)) return 'Key' + k.toUpperCase(); if (/^\d$/.test(k)) return 'Digit' + k; if (NAMED[k]) return NAMED[k]; if (n >= 65 && n <= 90) return 'Key' + String.fromCharCode(n); if (n >= 48 && n <= 57) return 'Digit' + (n - 48); return {32: 'Space', 27: 'Escape', 13: 'Enter', 16: 'ShiftLeft'}[n] ?? k; };
const keys = new Set(), held = (...c) => c.some(k => keys.has(k)) ? 1 : 0; let yaw = 0, pitch = 0.16, zoom = 7.2, intro = 0, idleLook = 0, stick = null, lookP = null, hop = false, fold = false, shot = null, auto = null;
// 마우스 시선: 움직이면 돌아가고, 클릭하면 커서를 숨겨 끝없이 돌릴 수 있음. 커서가 보일 때는 화면 가장자리에서 계속 돎
const LOOK = 0.0023, locked = () => document.pointerLockElement === canvas, grab = () => { try { canvas.requestPointerLock?.()?.catch?.(() => {}); } catch { /* 잠금을 막은 브라우저 */ } }; let edgeTurn = 0, relock = false;
canvas.addEventListener('pointerdown', e => { audio(); if (G.state === 'intro') { go(); return; } if (e.pointerType === 'mouse') { if (!document.body.classList.contains('busy') && !locked()) grab(); return; } try { canvas.setPointerCapture(e.pointerId); } catch { /* 합성 이벤트 */ } if (e.pointerType === 'touch' && e.clientX < innerWidth * 0.45 && !stick) { stick = {id: e.pointerId, x: e.clientX, y: e.clientY, dx: 0, dy: 0}; $('#stick').style.cssText = `display:block;left:${e.clientX}px;top:${e.clientY}px`; } else lookP = {id: e.pointerId, x: e.clientX, y: e.clientY}; });
canvas.addEventListener('pointermove', e => {
  if (e.pointerType === 'mouse') {
    if (document.body.classList.contains('busy')) { edgeTurn = 0; return; } yaw -= clamp(e.movementX, -120, 120) * LOOK; pitch = clamp(pitch + clamp(e.movementY, -120, 120) * LOOK * 0.7, -0.5, 1.15); idleLook = 0;
    const q = e.clientX / innerWidth * 2 - 1; edgeTurn = locked() ? 0 : Math.sign(q) * smoothstep(Math.abs(q), 0.8, 1); return;
  }
  if (stick?.id === e.pointerId) { const dx = e.clientX - stick.x, dy = e.clientY - stick.y, d = Math.max(1, Math.hypot(dx, dy) / 52); stick.dx = dx / d / 52; stick.dy = dy / d / 52; $('#stick i').style.transform = `translate(${stick.dx * 34}px,${stick.dy * 34}px)`; }
  else if (lookP?.id === e.pointerId) { yaw -= (e.clientX - lookP.x) * 0.0052; pitch = clamp(pitch + (e.clientY - lookP.y) * 0.0036, -0.5, 1.15); lookP.x = e.clientX; lookP.y = e.clientY; idleLook = 0; }
});
for (const t of ['pointerup', 'pointercancel']) canvas.addEventListener(t, e => { if (stick?.id === e.pointerId) { stick = null; $('#stick').style.display = 'none'; } if (lookP?.id === e.pointerId) lookP = null; });
canvas.addEventListener('pointerleave', () => { edgeTurn = 0; });
canvas.addEventListener('wheel', e => { e.preventDefault(); zoom = clamp(zoom * (1 + e.deltaY * 0.0009), 3.6, 19); }, {passive: false});
addEventListener('keydown', e => {
  if (e.ctrlKey || e.metaKey || e.altKey) return; const c = code(e); if (!$('#set').hidden) { if (c === 'Escape') { opened = T0(); settings(false); } return; } if (c === 'Escape') { if (ready) skip(); else if (!e.repeat && T0() - opened > 400) menu(!paused); return; } if (paused) return; const btn = document.activeElement?.tagName === 'BUTTON'; audio();
  if (next && ['Space', 'Enter', 'KeyE', 'KeyF'].includes(c)) { e.preventDefault(); if (!e.repeat) go(); return; }
  if (!$('#map').hidden) { const i = 'Digit0 Digit1 Digit2 Digit3 Digit4 Digit5 Digit6 Digit7'.split(' ').indexOf(c.replace('Numpad', 'Digit')); if (i >= 0) cell(i)?.click(); else if (c === 'KeyF' && !e.repeat && !$('#mapgo').hidden) $('#mapgo').click(); return; }
  if (c === 'KeyF' && !e.repeat && !$('#go').hidden && !document.body.classList.contains('busy')) { $('#go').click(); return; }
  if (c === 'KeyM' && !e.repeat) $('#mapb').click(); if (c === 'KeyE' && !e.repeat) { if (flying) fold = true; else if (!$('#go').hidden && !document.body.classList.contains('busy')) $('#go').click(); }
  if (btn && c === 'Space') { if (document.body.classList.contains('busy')) return; document.activeElement.blur(); } if (c === 'Space' && !e.repeat) hop = true; keys.add(c); if (c.startsWith('Arrow') || c === 'Space') e.preventDefault();
});
addEventListener('keyup', e => keys.delete(code(e))); addEventListener('blur', () => { keys.clear(); edgeTurn = 0; stick = lookP = null; });
// 게임 메뉴: 메뉴 버튼이나 Esc. 열려 있는 동안 시간이 멈춤
let opened = 0; const T0 = () => performance.now();
function menu(on) {
  if (on && G.state === 'title' || paused === on) return; opened = T0(); paused = on; $('#menu').hidden = !on; keys.clear(); if (on) { relock = locked() || relock && document.body.classList.contains('busy'); if (locked()) document.exitPointerLock(); $('#resume2').focus({preventScroll: true}); } else if (relock && !document.body.classList.contains('busy')) { relock = false; grab(); }
}
document.addEventListener('pointerlockchange', () => { if (!locked() && !relock && !paused && G.state !== 'title' && !document.body.classList.contains('busy') && document.hasFocus()) { menu(true); relock = true; } }); // 커서가 잠긴 채 Esc를 누르면 브라우저가 키를 알려 주지 않으므로 잠금이 풀리는 것으로 앎
$('#menub').onclick = () => menu(true); $('#resume2').onclick = () => menu(false);
$('#home').onclick = () => { // 메인 메뉴로. 배달한 편지까지는 저장되어 있음
  menu(false); relock = false; opening(null); G.state = 'title'; const was = load(); setup(G.ch > 1 ? B : was?.n ?? 0, was?.w ?? []); G.state = 'title'; LIFE.fill(999); hour = 5.2; $('#dock').classList.remove('in'); starts(); busy(true); const t = $('#title'); t.hidden = false; void t.offsetWidth; t.classList.remove('gone'); snapNext = true; $('#start').focus({preventScroll: true});
};
const jb = $('#jump'); jb.addEventListener('pointerdown', e => { e.preventDefault(); audio(); hop = true; keys.add('Space'); }); for (const t of ['pointerup', 'pointercancel', 'pointerleave']) jb.addEventListener(t, () => keys.delete('Space')); $('#land').addEventListener('pointerdown', e => { e.preventDefault(); fold = true; });

// ---------- 걷기, 달리기, 헤엄, 날기 ----------
const want = V3(), v3 = V3(); let folded = false, phase = 0, spread = 0, bank = 0;
function walk(dt) {
  const free = ['seek', 'carry', 'over', 'roam'].includes(G.state) && !document.body.classList.contains('busy');
  let x = held('KeyD', 'ArrowRight') - held('KeyA', 'ArrowLeft'), z = held('KeyS', 'ArrowDown') - held('KeyW', 'ArrowUp'), run = held('ShiftLeft', 'ShiftRight'); if (stick) { x = stick.dx; z = stick.dy; run = Math.hypot(x, z) > 0.86; }
  if (!free) x = z = 0; if (x || z) { if (ride) { ride = null; if (G.ch > 2) live().prompt(); else say(who(), `${G.at}번 ${ISLE_NAME[G.at]}. 보는 쪽으로 날아가요. ${MOBILE ? '내리기 버튼' : 'E'}로 내려요.`, '바람 타고 가기', glide); } auto = null; }
  want.set(x * Math.cos(yaw) + z * Math.sin(yaw), 0, -x * Math.sin(yaw) + z * Math.cos(yaw)); if (want.length() > 1) want.normalize();
  if (auto) { want.set(auto.x - pos.x, 0, auto.z - pos.z); if (want.length() < 1) { auto = auto.next ?? null; want.set(0, 0, 0); } else want.normalize(); run = 1; }
  if (ride && free) { // 바람길
    ride.v = Math.min(Math.max(62, ride.len * 0.42), ride.v + dt * 58, 9 + (1 - ride.t) * ride.len * 1.15); ride.t = Math.min(1, ride.t + ride.v * dt / ride.len); ride.c.getPointAt(ride.t, v3); vel.subVectors(v3, pos).divideScalar(Math.max(dt, 1e-3)); pos.copy(v3); flying = true; if (ride.t >= 1) { ride = null; flying = false; vel.set(0, 0, 0); if (G.ch === 2) auto = homes.path(); if (G.ch > 2) { grounded = false; live().prompt(); } }
  } else if (G.state === 'scene' || G.state === 'bloom') { vel.set(0, 0, 0); flying = false; pos.y = floorAt(pos.x, pos.z, pos.y + 2); }
  else {
    const here = floorAt(pos.x, pos.z, pos.y, true), swim = level(pos.x, pos.z) > H(pos.x, pos.z) + 0.6 && pos.y < level(pos.x, pos.z);
    if (hop && free) { if (grounded) { vel.y = 9; grounded = false; tone(330, 0, 0.03, 0.2); } else if (!flying) { flying = true; tone(523, 0, 0.04, 1); tone(784, 0.08, 0.04, 1.2); } } hop = false; if (fold) { flying = false; fold = false; folded = true; } if (grounded || here === -Infinity) folded = false;
    if (!grounded && !flying && (keys.has('Space') && vel.y < 1.5 || !folded && vel.y < -9 && pos.y - here > 7)) flying = true;
    const sp = swim ? 8 : flying ? (run ? 66 : 38) + gust : run ? 17 : 9, k = 1 - Math.exp(-dt * (flying ? 2.8 : grounded ? 7.5 : 2.8)); want.multiplyScalar(sp); vel.x = lerp(vel.x, want.x, k); vel.z = lerp(vel.z, want.z, k);
    const ox = pos.x, oz = pos.z; pos.x += vel.x * dt; pos.z += vel.z * dt;
    let gy = floorAt(pos.x, pos.z, pos.y, true);
    if (grounded && gy > here && isleAt(pos.x, pos.z) >= 0 && H(pos.x, pos.z) > gy - 0.5 && slope(pos.x, pos.z) > 1.3 && !swim) { pos.x = ox; pos.z = oz; vel.x *= 0.5; vel.z *= 0.5; gy = here; } // 절벽은 못 오름
    if (!grounded && gy > pos.y + 2.5) { pos.x = ox; pos.z = oz; vel.x *= 0.6; vel.z *= 0.6; gy = floorAt(ox, oz, pos.y, true); if (flying) pos.y += 26 * dt; } // 절벽에 막히면 위로 떠오름
    for (const o of solids) { const dx = pos.x - o.x, dz = pos.z - o.z, m = o.r + 0.45; if (Math.abs(dx) > m || Math.abs(dz) > m || pos.y > o.y + o.h || pos.y < o.y - 3 || o.roof && roofAt(pos.x, pos.z, pos.y) > o.y) continue; const d = Math.hypot(dx, dz); if (d < m && d > 1e-4) { const s = Math.sign(dx * vel.z - dz * vel.x) || 1, q = Math.hypot(vel.x, vel.z) * dt * 0.6; pos.x = o.x + dx / d * m - dz / d * q * s; pos.z = o.z + dz / d * m + dx / d * q * s; } }
    const R = Math.hypot(pos.x, pos.z); if (R > 760) { pos.x *= 760 / R; pos.z *= 760 / R; }
    if (flying) {
      const sp2 = Math.hypot(vel.x, vel.z); let vy = z < 0 ? -Math.sin(pitch - 0.14) * sp * 0.95 : z > 0 ? 0 : -2.4; if (free && keys.has('Space')) vy = Math.max(vy, 13); if (sp2 > 8) { const q = 0.9, fx = pos.x + vel.x * q, fz = pos.z + vel.z * q, f = Math.max(floorAt(fx, fz), roofAt(fx, fz, 999)); if (f > pos.y - 1 && f < pos.y + 70 && f > here + 2.5) vy = Math.max(vy, 16); }
      vel.y = lerp(vel.y, vy, 1 - Math.exp(-dt * 3.4)); pos.y += vel.y * dt; const top = G.ch > 2 ? 235 : 190; if (pos.y > top) pos.y = top; if (pos.y - gy < 0.5 && vel.y <= 0.5 && gy > -1e3) { pos.y = gy; vel.y = 0; grounded = true; flying = false; }
      if (pos.y < CLOUD + 16) { vel.y = 30; pos.y = CLOUD + 16; if (T > cloudMsg) { cloudMsg = T + 20; toast('구름이 폭신하게 받쳐 줘요'); } }
    } else if (!grounded) { vel.y = Math.max(vel.y - 21 * dt, -18); pos.y += vel.y * dt; if (pos.y <= gy) { pos.y = gy; vel.y = 0; grounded = true; } }
    else if (pos.y - gy > 0.9) { grounded = false; vel.y = 0; } else pos.y = lerp(pos.y, gy, 1 - Math.exp(-dt * 22));
  }
  if (free) {
    if (G.state === 'carry') { const c = dest(); if (!ride && Math.hypot(pos.x - c.x, pos.z - c.z) < 5.6 && Math.abs(pos.y - floorAt(c.x, c.z)) < 3) deliver(); }
    if (G.state === 'seek' && mail.t >= 1 && Math.hypot(pos.x - mail.x, pos.z - mail.z) < 2.3 && Math.abs(pos.y - floorAt(mail.x, mail.z)) < 2) { if (!mail.hit) { mail.hit = true; askMap(); } } else mail.hit = false;
    const k = isleAt(pos.x, pos.z); if (k >= 0 && k < B && giants[k].size > 0.3 && pos.y < H(spots[k].x, spots[k].z) + 14) { const s = spots[k], r = k === 3 ? 4 : 2.7, d = Math.hypot(pos.x - s.x, pos.z - s.z); if (d < r && d > 0.01) { pos.x = s.x + (pos.x - s.x) / d * r; pos.z = s.z + (pos.z - s.z) / d * r; } }
    for (const w of words) if (!w.got && w.m.position.distanceTo(v3.set(pos.x, pos.y + 1, pos.z)) < 2.5) { w.got = true; w.m.visible = false; G.words++; hud(); save(); toast(`“${w.text}”`, '못 다한 말'); [5, 8, 9].forEach((s, i) => tone(SCALE[s], i * 0.13, 0.06, 2.6)); }
  }
  // 몸짓
  const v = Math.hypot(vel.x, vel.z), gait = Math.min(1, v / 8), root = hero.root; if (v > 0.4) heading = Math.atan2(vel.x, vel.z); if (show && show.p > 0.03) heading = Math.atan2(spots[show.i].x - pos.x, spots[show.i].z - pos.z); root.position.copy(pos); U.uHero.value.copy(pos); const dy = wrap(heading - root.rotation.y); root.rotation.y += dy * Math.min(1, dt * (flying ? 4 : 8));
  phase += dt * (5 + v * 0.85) * (flying ? 0.25 : 1); const sw = grounded ? Math.sin(phase) * gait : 0, cheer = G.state === 'bloom' && show?.p > BEAT.peak + 0.02, lift = cargo.visible && !flying || cheer; spread = lerp(spread, flying ? 1 : 0, 1 - Math.exp(-dt * 7)); bank = lerp(bank, flying ? clamp(-dy * 0.9, -0.6, 0.6) : 0, dt * 4);
  legs.forEach((l, i) => { l.rotation.x = flying ? 0.75 + Math.sin(T * 2 + i) * 0.1 : grounded ? (i ? -sw : sw) * 0.95 : i ? 0.6 : -0.5; }); arms.forEach((a, i) => { a.rotation.x = lerp(a.rotation.x, flying ? (cargo.visible ? -2.2 : 0.7) : lift ? -2.95 : (i ? sw : -sw) * 0.9, 0.3); a.rotation.z = lerp(a.rotation.z, (i ? 1 : -1) * (lift ? -0.2 : flying && !cargo.visible ? 0.7 : 0.14), 0.3); });
  const flap = Math.sin(T * (vel.y > 3 ? 9 : 2.6)) * (vel.y > 3 ? 0.55 : 0.13); wing.forEach((w, i) => { const s = i ? 1 : -1; w.visible = spread > 0.03; w.scale.setScalar(Math.max(0.01, spread * 1.12)); w.rotation.z = s * (0.22 + flap); w.rotation.x = 0.1; for (const f of w.children) f.rotation.y = f.userData.a * (0.25 + spread * 0.75); });
  cargo.position.set(0, flying ? 1.55 : 1.92, flying ? 0.72 : 0.05); body.position.y = Math.abs(Math.cos(phase)) * 0.09 * gait * grounded + (cheer && !calm ? Math.abs(Math.sin(T * 5)) * 0.35 : 0); body.rotation.x = flying ? lerp(body.rotation.x, clamp(0.25 + v * 0.022 - vel.y * 0.022, -0.1, 1.15), dt * 5) : lerp(body.rotation.x, gait * (v > 10 ? 0.24 : 0.1), Math.min(1, dt * 12)); body.rotation.z = flying ? bank : clamp(-dy * 0.35, -0.3, 0.3); body.scale.y = 1 + Math.sin(T * 2.2) * 0.012;
  tail.rotation.set(-0.25 + Math.sin(phase * 0.5) * 0.12, Math.sin(phase * 0.5 + T * (flying ? 1.5 : 0)) * (0.2 + gait * 0.25), 0); headG.rotation.y = clamp(dy * 0.5, -0.5, 0.5) + Math.sin(T * 0.6) * 0.12 * (1 - gait); headG.rotation.x = show ? lerp(headG.rotation.x, -lookUp(), Math.min(1, dt * 3)) : flying ? -body.rotation.x * 0.7 : lerp(headG.rotation.x, -gait * 0.08, Math.min(1, dt * 6)); const b = T % 3.7 < 0.13 ? 0.12 : 1; for (const e of hero.lids) e.scale.y = b;
  if (audio.wind) audio.wind.gain.value = 0.03 + (flying ? Math.min(0.07, v * 0.0016) : 0);
}

// ---------- 화면 ----------
const target = new THREE.WebGLRenderTarget(1, 1, {type: THREE.HalfFloatType, samples: 4, depthTexture: new THREE.DepthTexture(1, 1)}), composer = new EffectComposer(renderer, target); composer.renderTarget2.depthTexture = new THREE.DepthTexture(1, 1); // 복제본은 깊이 그림을 함께 쓰므로 따로 만들어 줌(함께 쓰면 낮은 단계에서 화면이 까매짐)
composer.addPass(new RenderPass(scene, camera));
const VS = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy,0.0,1.0); }', lens = new Lens(camera); lens.sun = sun; composer.addPass(lens);
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.22, 0.8, 1.0); composer.addPass(bloom);
// 해가 보일 때 빛줄기, 그늘은 보랏빛·밝은 곳은 복숭앗빛으로 물들이기, 가장자리 어둡게
const rays = new ShaderPass({uniforms: {tDiffuse: {value: null}, uS: {value: V3()}}, vertexShader: VS, fragmentShader: `uniform sampler2D tDiffuse; uniform vec3 uS; varying vec2 v;
  void main(){ vec4 c = texture2D(tDiffuse,v); float rn = fract(sin(dot(gl_FragCoord.xy,vec2(12.9,78.2)))*43758.5);
  if(uS.z>0.01){ vec2 d = (uS.xy-v)/26.0, p = v+d*rn; vec3 g = vec3(0.0); float w = 1.0; for(int i=0;i<24;i++){ p += d; if(p.x<0.0||p.x>1.0||p.y<0.0||p.y>1.0) break; vec3 s = min(texture2D(tDiffuse,p).rgb,vec3(3.0)); g += max(s-1.5,0.0)*w; w *= 0.95; } c.rgb += min(g*0.022,vec3(0.15))*uS.z; }
  float l = dot(c.rgb,vec3(0.25,0.65,0.1)); c.rgb *= 1.0+0.50*exp(-l*11.0); c.rgb = max(mix(vec3(l),c.rgb,1.10),0.0); c.rgb += vec3(0.010,0.006,0.016)*(1.0-smoothstep(0.0,0.35,l)); c.rgb *= mix(vec3(1.0),vec3(1.03,1.0,0.97),smoothstep(0.25,0.9,l));
  vec2 q = v-0.5; c.rgb *= 1.0-dot(q,q)*0.36; c.rgb += (rn-0.5)*0.006; gl_FragColor = c; }`}); composer.addPass(rays); composer.addPass(new OutputPass());
let ratio = 1, slow = 0.016, frames = 0, tier = pickLevel(), fov = 52, tight = 1; const L = () => LEVEL[tier];
// 그래픽 단계 적용. 무엇이 얼마나 되는지는 js/world-gfx.js의 LEVEL
function applyLook() {
  const q = L(); ratio = (q.ratio < 1 ? Math.min(devicePixelRatio, 1) * q.ratio : Math.min(devicePixelRatio, q.ratio)) * tight;
  for (const t of [composer.renderTarget1, composer.renderTarget2]) if (t.samples !== q.msaa) { t.samples = q.msaa; t.dispose(); }
  if (sun.shadow.mapSize.x !== q.near) { sun.shadow.mapSize.set(q.near, q.near); sun.shadow.map?.dispose(); sun.shadow.map = null; }
  distant.resize(q.distant); mirror.resize(q.mirror); lens.tune(q.ao, q.shafts); bloom.enabled = q.bloom; for (const g of crowns) g.setDrawRange(0, Math.ceil(g.index.count / 6 * q.leaf) * 6);
  for (const m of flora.meadow) { const k = m.kind === 'grass' ? q.grass : m.kind === 'litter' ? q.litter : 0.3 + q.grass * 0.7; m.g.instanceCount = Math.floor(m.count * k); m.thick.value = Math.min(2.1, k ** -0.42); }
  resize(); clouds.resize(q.sky); clouds.all();
}
function resize() { renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); composer.setPixelRatio(ratio); composer.setSize(innerWidth, innerHeight); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); }
addEventListener('resize', resize);
let shake = 0, snapNext = false; const jolt = (v, hold) => { if (!calm) shake = hold ? v : Math.min(0.12, shake + v); }; // 땅울림
const eye = V3(0, 90, 260), look = V3(0, 30, 0), eyeTo = V3(), lookTo = V3();
function follow(a, b, k, k2 = k) { eye.lerp(a, k); look.lerp(b, k2); }
const introTime = () => G.ch > 1 ? 9 : G.n ? 5 : 21;
function room(a, d) { // a 쪽으로 카메라가 물러날 수 있는 거리. 나무나 집이 가리면 그 앞까지
  const cx = Math.sin(a), cz = Math.cos(a), onRoof = roofAt(pos.x, pos.z, pos.y) > -1e3; for (const o of solids) { if (onRoof && o.roof) continue; const ox = o.x - pos.x, oz = o.z - pos.z, t = ox * cx + oz * cz; if (t < 0.8 || t > d + o.r || pos.y > o.y + o.h || pos.y < o.y - 4) continue; const s = Math.abs(ox * cz - oz * cx), r = o.r + 0.25; if (s < r) d = Math.min(d, Math.max(3.6, (t - Math.sqrt(r * r - s * s)) / Math.cos(pitch))); } return d;
}
let staged = false;
function clearTrunk() { // 장면 카메라가 큰 나무나 집 속을 지나가지 않게 밖으로 비켜 감
  const k = isleAt(eye.x, eye.z), out = (x, z, r) => { const dx = eye.x - x, dz = eye.z - z, d = Math.hypot(dx, dz) || 1; if (d < r) { eye.x = x + dx / d * r; eye.z = z + dz / d * r; } };
  if (k >= 0 && k < B && giants[k].size > 0.3 && eye.y < H(spots[k].x, spots[k].z) + 12) out(spots[k].x, spots[k].z, (k === 3 ? 7.2 : 5) * giants[k].v); for (const o of solids) if (o.h >= 7 && o.r > 2 && eye.y > o.y - 3 && eye.y < o.y + o.h) out(o.x, o.z, o.r + 0.4);
}
function moveCamera(dt, snap) {
  if (snapNext) { snap = true; snapNext = false; }
  const flyFov = flying ? Math.min(12, Math.hypot(vel.x, vel.z) * 0.26) : 0, wide = camera.aspect < 1 ? 66 : 52; fov = lerp(fov, (shot || live().cine?.tight ? wide - 12 : show && camera.aspect > 1 ? wide + 11 * smoothstep(show.p, 0.2, 0.46) * (1 - smoothstep(show.p, 0.7, 0.95)) : wide) + flyFov, snap ? 1 : dt * 2.5); if (Math.abs(camera.fov - fov) > 0.02) { camera.fov = fov; camera.updateProjectionMatrix(); }
  if (G.state === 'title') { const a = 0.55 + Math.sin(T * 0.03) * 0.25; eyeTo.set(Math.sin(a) * 300 - 20, 76, Math.cos(a) * 300); lookTo.set(-30, 40, -60); follow(eyeTo, lookTo, 1); }
  else if (G.state === 'intro' && !live().cine) { // 섬들을 훑고 너구리에게 내려옴
    intro = Math.min(1, intro + dt * (hurry ? 5 : 1) / introTime()); const e = intro * intro * (3 - 2 * intro), a = 1.9 * (1 - e), d = lerp(330, zoom, e ** 0.8); lookTo.set(0, lerp(34, pos.y + 1.6, e), lerp(-60, pos.z, e)); eyeTo.set(Math.sin(a) * d, lerp(100, pos.y + 1.6 + Math.sin(0.16) * zoom, e), Math.cos(a) * d + pos.z * e); eyeTo.y = Math.max(eyeTo.y, isleAt(eyeTo.x, eyeTo.z) >= 0 ? H(eyeTo.x, eyeTo.z) + 2 : -99); follow(eyeTo, lookTo, snap ? 1 : 1 - Math.exp(-dt * 3));
  } else if (live().cine) { live().cine.f(eyeTo, lookTo, dt); eyeTo.y = Math.max(eyeTo.y, floorAt(eyeTo.x, eyeTo.z) + 0.7); follow(eyeTo, lookTo, snap || live().cine.cut ? 1 : 1 - Math.exp(-dt * (live().cine.k ?? 1.9) * speed())); live().cine.cut = false; if (eye.y < SKY - 40) clearTrunk(); staged = true;
  } else if (shot) { // 편지 장면: 두 사람 옆에서 천천히 다가감
    shot.t += dt; const c = hosts[shot.i], s = spots[shot.i], a = s.home + shot.side * (1.02 - shot.t * 0.006), near = shot.close ?? 0, low = ['dog', 'grandpa'].includes(LETTERS[KEYS[G.n]]?.cast), mx = lerp((c.x + pos.x) / 2, c.x, 0.35 + near * 0.5), mz = lerp((c.z + pos.z) / 2, c.z, 0.35 + near * 0.5), d = Math.max(2.9, 5.2 - near * 1.7 - shot.t * 0.012) * (camera.aspect < 1 ? 1.35 : 1), y = floorAt(c.x, c.z);
    const under = $('#letter').hidden ? 0.28 : 0; const o = under || camera.aspect < 1.1 ? 0 : 1.15, ox = -Math.sin(a) * o, oz = Math.cos(a) * o; // 편지지는 오른쪽에 뜨므로 인물을 왼쪽에 둠
    lookTo.set(mx - ox, y + (low ? 0.95 : 1.22) - under, mz - oz); const up = !under && camera.aspect < 0.9 ? 1 : 0; lookTo.y -= up * 1.65; eyeTo.set(mx - ox + Math.cos(a) * d, y + (low ? 1.3 : 1.55) + up * 0.5, // 세로 화면에서는 편지지가 아래에 뜨므로 인물을 위쪽에 둠
      mz - oz + Math.sin(a) * d); follow(eyeTo, lookTo, snap ? 1 : 1 - Math.exp(-dt * 1.9)); clearTrunk();
  } else if (show) { // 끊지 않고 한 번에: 흙에 내려앉는 씨앗 곁에서 시작해 → 자라는 만큼 물러서며 올려다보고 → 밑에서 꽃이 피는 것을 본 뒤 → 열린 쪽(우체국 쪽)으로 높이 물러나 살아나는 섬을 내려다봄. 집은 광장 둘레(16m 밖)에만 있으므로 그 안에 머묾
    const s = spots[show.i], q = show.p, g = giants[show.i], y0 = H(s.x, s.z), tip = g.top * Math.min(1, g.size / 0.62) ** 1.3, home = Math.PI / 2 - s.home, far = smoothstep(q, 0.13, 0.43) ** 0.85, low = smoothstep(q, BEAT.low - 0.05, BEAT.peak), m = smoothstep(q, BEAT.peak + 0.07, 0.98), tall = camera.aspect < 1 ? 1.3 : 1;
    const a = home + lerp(-0.85, -0.25, smoothstep(q, 0.02, 0.5)) + m * 0.65, d = lerp(lerp(3.0, 17.5, far) * tall, 66, m), h = lerp(lerp(1.35, 2.3, far) - low * 0.6, 42, m); lookTo.set(s.x, y0 + lerp(0.5 + Math.max(tip * 0.42, 0.12), g.top * 0.30, m), s.z);
    eyeTo.set(s.x + Math.sin(a) * d, y0 + h, s.z + Math.cos(a) * d); eyeTo.y = Math.max(eyeTo.y, floorAt(eyeTo.x, eyeTo.z) + 1.1); const jump = !show.on; show.on = true; follow(eyeTo, lookTo, jump ? 1 : 1 - Math.exp(-dt * 3.4 * speed()));
  }
  else if (G.state === 'over' && G.vista) { const a = T * 0.022 + 2.6; lookTo.set(0, 84, 0); eyeTo.set(Math.sin(a) * 185, 66, Math.cos(a) * 185); follow(eyeTo, lookTo, 1 - Math.exp(-dt * 0.9)); }
  else {
    if (staged) { staged = false; const far = d => room(d, zoom); if (far(yaw) < zoom * 0.8) { const w = Math.hypot(eye.x - pos.x, eye.z - pos.z) < 16 ? Math.atan2(eye.x - pos.x, eye.z - pos.z) : yaw; let best = 0; for (const o of [0, 0.4, -0.4, 0.8, -0.8, 1.2, -1.2, 1.7, -1.7, 2.3, -2.3, 3]) { const r = far(w + o); if (r > best + 0.3) { best = r; yaw = w + o; } if (best > zoom * 0.95) break; } } } // 장면이 끝났을 때 등 뒤가 막혀 있으면 트인 쪽에서 봄
    idleLook += dt; if (edgeTurn) { yaw -= edgeTurn * dt * 1.5; idleLook = 0; } const v = Math.hypot(vel.x, vel.z); if ((MOBILE || ride) && v > 3 && idleLook > (ride ? 1 : 1.6) && !lookP) { const d = wrap(heading + Math.PI - yaw); if (Math.abs(d) < 2.4 || ride) yaw += d * dt * (ride ? 1.5 : 0.9); if (ride) pitch = lerp(pitch, 0.24, dt); } // 가는 쪽으로 천천히 따라 돎
    const cx = Math.sin(yaw), cz = Math.cos(yaw), d = room(yaw, zoom * (flying ? 1.25 : 1) + v * 0.1), onRoof = roofAt(pos.x, pos.z, pos.y) > -1e3;
    lookTo.set(pos.x, pos.y + 1.75, pos.z); eyeTo.set(pos.x + cx * Math.cos(pitch) * d, pos.y + 1.75 + Math.sin(pitch) * d + Math.max(0, 5 - d) * 0.5, pos.z + cz * Math.cos(pitch) * d); const f = floorAt(eyeTo.x, eyeTo.z, eyeTo.y, onRoof); eyeTo.y = Math.max(eyeTo.y, f + 0.7, level(eyeTo.x, eyeTo.z) + 0.6, CLOUD + 12); follow(eyeTo, lookTo, snap ? 1 : 1 - Math.exp(-dt * 9), snap ? 1 : 1 - Math.exp(-dt * 14));
  }
  camera.position.copy(eye); camera.lookAt(look); if (shake > 0.001) { const w = T * 34; camera.position.x += Math.sin(w * 1.1) * shake; camera.position.y += Math.sin(w * 1.7 + 1) * shake * 0.8; camera.rotateZ(Math.sin(w * 0.9 + 2) * shake * 0.06); camera.rotateX(Math.sin(w * 1.3) * shake * 0.03); } shake *= Math.exp(-dt * 7); camera.updateMatrixWorld(); const soft = lens.mix.uniforms; soft.uBlur.value = lerp(soft.uBlur.value, L().blur && (shot || live().cine?.tight) ? 1 : 0, Math.min(1, dt * 2.5)); soft.uFocus.value = eye.distanceTo(look);
}
const goal = () => G.state === 'carry' ? dest() : G.state === 'seek' ? mail : G.state === 'roam' ? live().goal : null; let lastK = -2;
// 말풍선: 카메라가 너구리 뒤에 자리 잡았을 때만 뜸. 뜨는 거리(5.5)보다 사라지는 거리(8.5)를 멀게 해서 경계에서 깜박이지 않게 함
const chat = {c: null, last: null, t: 0, calm: 0, gap: 0}, mother = {m: granny, name: '정우 어머니', say: [GRANDMA_AFTER.replace(/[()]/g, '')], line: 0, up: 2, d: 99};
function bubble(dt, on, w, h) {
  const b = $('#bubble'), open = on && !G.vista && !($('#caption').style.opacity > 0 && $('#caption').classList.contains('place')) && !live().cine && !shot && !show && !ride && G.state !== 'title' && G.state !== 'intro' && eye.distanceTo(eyeTo) < 4; chat.calm = !open ? 0 : flying ? Math.max(0, chat.calm - dt) : Math.min(0.9, chat.calm + dt); mother.d = grannyT >= 1 ? Math.hypot(granny.root.position.x - pos.x, granny.root.position.z - pos.z) : 99;
  const at = c => v3.copy(c.m.root.position).setY(c.m.root.position.y + (c.up ?? 2.15)).project(camera), text = c => c.say[c.line % c.say.length], able = (c, d, edge) => !c.off && !c.hush && c.d < d && Math.abs(c.m.root.position.y - pos.y) < 4 && !(G.state === 'carry' && c === dest()) && at(c).z < 1 && Math.abs(v3.x) < edge && v3.y > -0.9;
  let best = null; if (chat.calm > 0.6) for (const c of [...cast, mother]) if ((!best || c.d < best.d) && able(c, 5.5, 0.85)) best = c; const c = chat.c; chat.t += dt; chat.gap -= dt;
  if (c && (chat.calm < 0.3 || !able(c, 8.5, 1) || best && best !== c && best.d < c.d - 1.5 && chat.t > 2.5)) { chat.c = null; chat.gap = 0.35; } else if (!c && best && chat.gap <= 0) { chat.c = chat.last = best; chat.t = 0; }
  if (chat.c && b.dataset.t !== chat.c.name + text(chat.c)) { b.dataset.t = chat.c.name + text(chat.c); b.innerHTML = '<b></b>'; b.firstChild.textContent = chat.c.name; b.append(text(chat.c).replace(/^\((.*)\)$/, '$1')); }
  if (chat.last && (chat.c || chat.gap > 0) && at(chat.last).z < 1) b.style.transform = `translate(${clamp((v3.x * 0.5 + 0.5) * w, 150, w - 150).toFixed(1)}px,${Math.max(190, (0.5 - v3.y * 0.5) * h).toFixed(1)}px) translate(-50%,-100%)`; b.style.opacity = chat.c ? 1 : 0;
}
function behind(x, y, z) { // 땅에서 볼 때 앞의 건물에 가리는 이름표는 띄우지 않음
  const dx = x - eye.x, dz = z - eye.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d; for (const o of solids) { if (o.h < 6 || o.r < 2) continue; const ox = o.x - eye.x, oz = o.z - eye.z, t = ox * ux + oz * uz; if (t > 1 && t < 90 && Math.abs(ox * uz - oz * ux) < o.r + 1 && (o.y + o.h + 3 - eye.y) / t > (y - eye.y) / d) return true; } return false;
}
function overlay(dt) {
  const w = innerWidth, h = innerHeight, on = !document.body.classList.contains('busy'); camera.getWorldDirection(v3); const face = Math.atan2(v3.x, -v3.z), half = $('#compass').clientWidth / 2, gl = goal();
  const mark = (e, x, z, vis) => { const p = wrap(Math.atan2(x - pos.x, -(z - pos.z)) - face) / 1.75; e.style.opacity = vis && Math.abs(p) < 1 ? Math.min(1, (1 - Math.abs(p)) * 3) : 0; e.style.transform = `translateX(${(p * half).toFixed(1)}px) translateX(-50%)`; };
  if (on) { for (let i = 0; i < B; i++) mark(ticks[i], spots[i].x, spots[i].z, true); mark(ticks[B], gl?.x ?? 0, gl?.z ?? 0, !!gl); }
  tags.forEach((t, i) => { const s = spots[i], d = Math.hypot(pos.x - s.x, pos.z - s.z); v3.set(s.x, H(s.x, s.z) + lerp(14, 41, Math.min(1, giants[i].size) * giants[i].v), s.z).project(camera); const ok = on && v3.z < 1 && Math.abs(v3.x) < 1.05 && d > 30 && (flying || !behind(s.x, H(s.x, s.z) + 20, s.z)); t.el.style.opacity = ok ? 1 : 0; if (ok) { t.el.style.transform = `translate(${((v3.x * 0.5 + 0.5) * w).toFixed(1)}px,${Math.max(MOBILE ? 150 : 104, (0.5 - v3.y * 0.5) * h).toFixed(1)}px) translate(-50%,-100%)`; const m = Math.round(d / 10) * 10 + 'm', q = t.el.lastChild; if (q.textContent !== m) q.textContent = m; } });
  bubble(dt, on, w, h);
  // 섬에 처음 들어설 때 이름
  const k = isleAt(pos.x, pos.z); if (on && k !== lastK) { if (k >= 0 && k < B) { caption(LIFE[k] ? `${ISLE_NAME[k]}, ${ISLE_LINE[k]}` : `${ISLE_NAME[k]}, 편지가 끊겨 색을 잃은 섬`, true); setTimeout(() => { if ($('#caption').classList.contains('place')) caption(''); }, 3600); } lastK = k; }
  if (toastT > 0 && (toastT -= dt) <= 0) $('#toast').classList.remove('on'); if (MOBILE) { $('#land').hidden = !flying; $('#jump').textContent = flying ? '위로' : '날기'; }
}
function guide() { // 받는 분까지 이어지는 빛의 길
  if (!trail.visible) return; const c = dest(), y = floorAt(c.x, c.z), L = Math.hypot(c.x - pos.x, c.z - pos.z), up = Math.min(42, L * 0.16); trail.material.visible = !flying || L > 40; for (let i = 0; i < TN; i++) { const t = ((i + (T * 2.4) % 1) / TN) ** 1.35; trailP[i * 3] = lerp(pos.x, c.x, t) + Math.sin(t * 9 + T * 0.6) * 1.6 * Math.sin(t * Math.PI); trailP[i * 3 + 1] = lerp(pos.y + 1.4, y + 1.5, t) + Math.sin(t * Math.PI) * up; trailP[i * 3 + 2] = lerp(pos.z, c.z, t) + Math.cos(t * 8 + T * 0.5) * 1.6 * Math.sin(t * Math.PI); } trail.geometry.attributes.position.needsUpdate = true;
}
const speed = () => (G.state === 'bloom' && G.n > 1 || G.state === 'intro' && live().cine) && held('Space') ? 5 : 1; // 두 번째 나무부터는, 그리고 둘째 날 첫 장면은 빨리 넘길 수 있음
const good = V3(0, 40, 7); // 자리나 카메라 값이 깨지면(땅이 없는 곳 등) 화면이 까맣게 굳으므로, 마지막으로 멀쩡했던 자리로 되돌림
function heal() {
  if (Number.isFinite(pos.x + pos.y + pos.z)) good.copy(pos); else { console.warn('자리 값이 깨져서 되돌림'); pos.copy(good); vel.set(0, 0, 0); ride = auto = null; flying = false; grounded = false; snapNext = true; }
  if (!Number.isFinite(eye.x + eye.y + eye.z + look.x + look.y + look.z)) { eye.copy(pos).setY(pos.y + 4); look.copy(pos); snapNext = true; }
}
function step(dt, snap, real = dt) { // real: 실제로 흐른 시간. 화면이 잠깐 느려져도 연출은 소리와 같은 빠르기로 감
  T += dt; U.uT.value = T; const td = real * speed(); for (const w of [...tweens]) { w.t = Math.min(1, w.t + td / w.s); w.f(w.t); if (w.t >= 1) { tweens.splice(tweens.indexOf(w), 1); w.done(); } }
  light(); fill.intensity = lerp(fill.intensity, shot || live().cine?.tight ? 0.8 + U.uGlow.value * 8 : 0, Math.min(1, dt * 2)); if (shot || live().cine?.tight) fill.position.copy(eye).lerp(look, 0.25).setY(eye.y + 1.2); walk(dt); rings.show(!shot && !live().cine); rings.update(dt, T, pos, flying && ['seek', 'carry', 'over', 'roam'].includes(G.state)); gust = Math.max(0, gust - dt * 14); homes.update(dt, T); if (G.ch > 2) live().update(dt, T); heal(); moveCamera(dt, snap); people(dt, T); guide(); birds(T); villages(dt); music(dt);
  const far = G.state === 'title' || G.state === 'intro' && intro < 0.7 || G.state === 'over' && G.vista, c = show ? v3.set(spots[show.i].x, H(spots[show.i].x, spots[show.i].z), spots[show.i].z) : live().cine?.focus ? v3.copy(live().cine.focus) : far ? v3.set(0, 30, 0) : v3.copy(pos), q = 124 / sun.shadow.mapSize.x * 4; sun.target.position.set(Math.round(c.x / q) * q, Math.round(c.y), Math.round(c.z / q) * q); sun.position.copy(sun.target.position).addScaledVector(U.uSun.value, 230); sun.target.updateMatrixWorld(); if (G.ch > 2) { const up = c.y > SKY - 40; for (const o of live().shades ?? []) o.castShadow = up; }
  camera.getWorldDirection(v3); for (const m of flora.meadow) { const o = show || shot || live().cine || far ? eye : pos; m.uC.value.set(o.x + v3.x * m.S * 0.3, o.z + v3.z * m.S * 0.3); }
  giants.forEach((g, i) => { if (g.size) { g.u.value = g.size; g.bulbs.visible = g.size > 0.9; g.g.rotation.z = Math.sin(T * 0.7 + i) * 0.004; g.bulbs.material.color.setRGB(1.0 + U.uGlow.value * 1.3, 0.62 + U.uGlow.value * 0.42, 0.28 + U.uGlow.value * 0.12); } }); treeLight(); hero.root.visible = G.state !== 'title';
  { mail.t = Math.min(1, mail.t + dt / 3.4); const y = (mail.up ?? floorAt(mail.x, mail.z)) + 0.55, e = 1 - (1 - mail.t) ** 3, r = chief.root; r.visible = G.ch > 2 || !['ask', 'carry', 'scene', 'bloom'].includes(G.state); if (mail.from && mail.t < 1) { r.position.set(lerp(mail.from.x, mail.x, e), lerp(mail.from.y, y, e), lerp(mail.from.z, mail.z, e)); r.rotation.y = Math.atan2(mail.x - mail.from.x, mail.z - mail.from.z); } else { r.position.set(mail.x, y + Math.sin(T * 1.6) * 0.12, mail.z); r.rotation.y += wrap(Math.atan2(pos.x - mail.x, pos.z - mail.z) - r.rotation.y) * dt * 2; } chief.wing.forEach((w, i) => { w.rotation.z = (i ? 1 : -1) * (0.25 + Math.sin(T * (mail.t < 1 ? 11 : 2.4)) * (mail.t < 1 ? 0.6 : 0.16)); }); }
  for (const w of words) if (!w.got) { w.m.position.y = w.y + Math.sin(T * 1.3 + w.p) * 0.2; w.m.children[1].rotation.y = T; } if (lamps.m.visible) lamps.u.uRise.value += dt;
  { const x = show ? spots[show.i].x : U.uHero.value.x, z = show ? spots[show.i].z : U.uHero.value.z, k = isleAt(x, z); sky.drift(k >= 0 && !(show ? show.p > 0.56 : lifeAt(x, z)) ? 9 : k, dt); } if (far) U.uHero.value.copy(eye); else if (show) U.uHero.value.copy(eye).lerp(look, 0.35);
  v3.copy(camera.position).addScaledVector(U.uSun.value, 1000).project(camera); const out = Math.max(Math.abs(v3.x), Math.abs(v3.y)); rays.uniforms.uS.value.set(v3.x * 0.5 + 0.5, v3.y * 0.5 + 0.5, v3.z < 1 ? 1 - smoothstep(out, 1, 1.7) : 0); overlay(dt);
}
// 큰 나무 아래의 빛 하나를 가장 가까운 나무로 옮겨 둠
const WARM = new THREE.Color('#fff0dc');
function treeLight() {
  let i = show?.i ?? -1, best = 1e9; const c = live().cine?.focus ?? pos; if (i < 0) giants.forEach((g, k) => { const d = g.size > 0.1 ? Math.hypot(spots[k].x - c.x, spots[k].z - c.z) : 1e9; if (d < best) { best = d; i = k; } });
  const l = giants.light; if (i < 0) { l.intensity = 0; return; } const s = spots[i]; l.position.set(s.x, H(s.x, s.z) + 9, s.z); l.color.set(TINT[i]); if (show) { l.position.x += (eye.x - s.x) * 0.8; l.position.z += (eye.z - s.z) * 0.8; l.position.y += 1 - 5 * (1 - Math.min(1, giants[i].size * 1.6)); l.color.lerp(WARM, 0.9); } l.intensity = Math.min(1, giants[i].size * 1.6) * (12 + U.uGlow.value * 90) + (show ? hush * 36 : 0);
}
// 시작하기 전에 숨겨 둔 것까지 한 번 모두 그려서 셰이더와 도형을 그래픽 카드에 올려 둠. 하지 않으면 처음 나타나는 순간마다 화면이 멈춤
function warm() {
  const leaf = new THREE.Mesh(new THREE.PlaneGeometry(0.01, 0.01), new THREE.MeshLambertMaterial({side: THREE.DoubleSide})); leaf.castShadow = true; leaf.position.copy(pos); scene.add(leaf); // 둘째 날에 만드는 양면 물건의 그림자 재질
  distant.touch(); distant.update(9); const was = []; scene.traverse(o => { was.push([o, o.visible, o.frustumCulled]); o.visible = true; o.frustumCulled = false; }); composer.render(); composer.render(); // 그림자 재질은 빛 정보가 채워진 두 번째 그림에서 준비됨
  for (const [o, v, f] of was) { o.visible = v; o.frustumCulled = f; } scene.remove(leaf); leaf.geometry.dispose(); leaf.material.dispose(); distant.touch();
}
const clock = new THREE.Clock(); let paused = false;
function draw(dt = 0.016) { distant.update(dt, !!show && show.p < 0.98 && show.p > 0.02); clouds.update(dt); mirror.render(camera); composer.render(); }
function loop() {
  requestAnimationFrame(loop); const raw = clock.getDelta(); if (!paused) step(Math.min(raw, 0.05), false, Math.min(raw, 0.4)); else music(0); draw(raw);
  // 자동일 때: 느리면 해상도를 조금 줄여 보고, 그래도 느리면 한 단계 낮춤. 찾은 단계는 기억해 둠
  if (++frames > 40 && document.visibilityState === 'visible') { slow = lerp(slow, Math.min(raw, 0.2), 0.05); if (taste.gfx === 'auto' && slow > 0.026) { const i = ORDER.indexOf(tier); if (tight > 0.8 && slow < 0.045) tight = 0.78; else if (i > 0) { tier = ORDER[slow > 0.08 ? 0 : i - 1]; tight = 1; taste.found = tier; keep(); } else if (tight > 0.6) tight = 0.6; else { frames = -1e9; return; } applyLook(); frames = 0; slow = 0.016; } }
}
function starts() { // 제목 화면의 버튼: 저장된 진행에 맞춤
  const d = load(), n = d?.n ?? 0, m = homes.saved(), mid = n > 0 && n < KEYS.length; $('#resume').hidden = !mid; $('#resume').textContent = `이어서 하기 (${n}통 배달함)`; $('#resume').onclick = () => begin(n, d.w ?? []); $('#start').onclick = () => begin(0, []); $('#start').textContent = mid ? '첫째 날 처음부터' : '배달 시작하기'; $('#start').className = mid ? 'alt' : 'main'; $('#resume').className = mid ? 'main' : 'alt'; if (mid) $('#start').before($('#resume')); else $('#resume').before($('#start'));
  const on = m > 0 && m < homes.total; $('#start2').textContent = on ? `둘째 날 이어서 하기 (${m} / ${homes.total})` : '둘째 날: 이사하는 날'; $('#start2').onclick = () => begin2(on ? m : 0);
  for (const [ch, key, name, count] of [[3, 'stars', '셋째 날: 별 등대', '별'], [4, 'doors', '넷째 날: 하늘 문', '꿈']]) { const b = $('#start' + ch); if (!b) continue; let q = null; try { q = JSON.parse(localStorage.getItem('hashisland.' + key)); } catch { /* 저장이 막힌 곳 */ } const c = q ? q.placed.length : 0, go = q && (c || q.bag.length) && c < (ch === 3 ? 7 : 6); b.textContent = go ? `${name.slice(0, 4)} 이어서 하기 (${count} ${c}개)` : name; b.onclick = () => beginDay(ch, go ? q : null); }
}
const bagBar = html => { const b = $('#bag'); b.hidden = !html; b.innerHTML = html; };
// 두 사람을 옆에서 잡는 대화 화면(너구리와 c)
const pairShot = (c, way = 0, wide = 0) => { // way: 카메라가 서는 쪽, wide: 세 번째 사람까지 담을 만큼 물러남. 너구리를 두 걸음 앞에 세우고, 등대나 달이 뒤에 보이는 쪽에서 잡음
  let t = 0; const d = Math.hypot(c.x - pos.x, c.z - pos.z) || 1, ux = (c.x - pos.x) / d, uz = (c.z - pos.z) / d, px = c.x - ux * 2.3, pz = c.z - uz * 2.3, from = pos.clone(), to = V3(px, floorAt(px, pz, pos.y + 1), pz), mx = c.x - ux * 1.1, mz = c.z - uz * 1.1, side = way || (Math.hypot(mx - uz * 4, mz + ux * 4) > Math.hypot(mx + uz * 4, mz - ux * 4) ? 1 : -1), sx = mx + ux * 0.55 * wide, sz = mz + uz * 0.55 * wide; heading = Math.atan2(ux, uz); c.ry = heading + Math.PI; vel.set(0, 0, 0); tween(0.7, q => pos.lerpVectors(from, to, q * q * (3 - 2 * q)));
  return {tight: true, k: 2.4, focus: to, f(e, l, dt) { t += dt; const w = (camera.aspect < 1 ? 6.9 + wide * 3.2 : 4.3 + wide * 0.7) - t * 0.03; e.set(sx - uz * w * side - ux * 1.1, to.y + 1.75, sz + ux * w * side - uz * 1.1); l.set(sx, to.y + 1.05, sz); }};
};
// 놀이가 끝나면 이웃이 곁으로 옴. 하늘이나 지붕, 봉우리에 있었으면 가까운 풀밭으로 내려와서 이야기함. names: 말하는 이웃, thing: 찾은 별이나 꿈
const sendHome = all => { for (let i = visitors.length; i--;) { const {c, was} = visitors[i]; if (!all && Math.hypot(c.x - pos.x, c.z - pos.z) < 90) continue; Object.assign(c, was); c.m.root.position.set(c.x, floorAt(c.x, c.z), c.z); visitors.splice(i, 1); } };
function meadowNear(i) { // 대화할 만한 평평한 빈터. {x, z, a: 이웃이 서는 쪽, side: 카메라가 서는 쪽}
  const s = spots[i], flat = (x, z, y) => isleAt(x, z) === i && Math.abs(H(x, z) - y) < 0.55 && level(x, z) < H(x, z) + 0.05, clear = (x, z, r) => !solids.some(o => o.r > 0 && Math.hypot(o.x - x, o.z - z) < o.r + r);
  const open = (x, z, r) => clear(x, z, r) && !flora.bushes.some(b => Math.hypot(b.x - x, b.z - z) < b.s * 2.6 + r * 0.6); // 덤불이 앞을 가리지 않게
  for (let r = 0; r < 80; r += 2.5) for (let k = 0; k < (r ? 10 : 1); k++) { const b = k * 0.628 + r, x = pos.x + Math.cos(b) * r, z = pos.z + Math.sin(b) * r, y = H(x, z); if (isleAt(x, z) !== i || Math.hypot(x - s.x, z - s.z) < 11 || slope(x, z) > 0.4 || !open(x, z, 1.4)) continue; for (let j = 0; j < 8; j++) { const a = heading + j * 0.785, ux = Math.sin(a), uz = Math.cos(a); if (!flat(x + ux * 3, z + uz * 3, y) || !open(x + ux * 2.6, z + uz * 2.6, 2)) continue; for (const side of [1, -1]) if (flat(x + ux * 1.2 - uz * 4.4 * side, z + uz * 1.2 + ux * 4.4 * side, y) && [1.8, 3.4, 5, ...camera.aspect < 1 ? [7, 9] : []].every(q => open(x + ux * 1.2 - uz * q * side, z + uz * 1.2 + ux * q * side, 1.8))) return {x, z, ux, uz, side}; } }
  return null;
}
async function gather(i, names, thing) {
  const who = [...new Set(names)].map(n => cast.find(c => c.name === n)).filter(Boolean), p = who.length && meadowNear(i), run = G.run; if (!p) return null; vel.set(0, 0, 0); ride = auto = null; $('#veil').classList.add('on'); await new Promise(f => setTimeout(f, 240)); if (run !== G.run) { $('#veil').classList.remove('on'); return null; }
  pos.set(p.x, floorAt(p.x, p.z), p.z); flying = false; grounded = true; const ry = Math.atan2(-p.ux, -p.uz); who.forEach((c, n) => { const f = 2.3 + n * 1.35, t = n * 0.45 * p.side; if (!visitors.some(v => v.c === c) && !c.life) visitors.push({c, was: {x: c.x, z: c.z, ry: c.ry, lock: c.lock, mood: c.mood, away: c.away}}); c.x = p.x + p.ux * f + p.uz * t; c.z = p.z + p.uz * f - p.ux * t; c.ry = ry; c.turn = 0; c.lock = true; c.mood = 'glad'; c.away = true; c.m.root.position.set(c.x, floorAt(c.x, c.z), c.z); c.life?.stop(); });
  thing?.at.set(p.x + p.ux * 1.15, pos.y + 1.9, p.z + p.uz * 1.15); if (thing) { thing.g.visible = true; thing.g.scale.setScalar(0.36); } $('#toast').classList.remove('on'); $('#veil').classList.remove('on'); const bo = who.find(c => c.life);
  return {cine: {...pairShot(who[0], p.side, who.length - 1), cut: true}, act: a => bo?.life.act(a), done() { if (thing) { thing.g.visible = false; thing.g.scale.setScalar(1); } if (bo) bo.lock = false; }};
}
function endCard({title, result, table, lesson, next: n, again}) { $('#endh').textContent = title; $('#result').textContent = result; $('#table').innerHTML = table; $('#table').hidden = !table; $('#lesson').textContent = lesson; $('#day2').hidden = !n; $('#day2').textContent = n ?? ''; $('#again').textContent = again; $('#end').hidden = false; }
const tools = {bori, boriHome, G, scene, renderer, flora, reland: () => { for (const w of words) w.y = floorAt(w.m.position.x, w.m.position.z) + 1.3; }, solids, under: flora.under, cast, stand, hosts, pos, vel, mail, mailLetter, cargo, beam, trail, rite, lamps, tween, wait, talk, say, caption, busy, tone, SCALE, hud, drawMap, cell, save, floorAt, giants, young: YOUNG, press, glide, jolt, thud: v => { band?.hit('drum', 0, v); band?.hit('slap', 0, v * 0.35); },
  walkTo: p => { auto = p; }, face: a => { heading = a; }, view: a => { yaw = a; pitch = 0.2; idleLook = 0; }, land: () => { ride = auto = null; flying = false; grounded = true; }, air: () => flying, heading: () => heading, run: () => ++mapRun, mapRun: () => mapRun, hour: (...v) => v.length ? hour = v[0] : hour, stopNext: () => { next = null; }, mobile: MOBILE, calm, level, toast, rideTo, pairShot, gather, warp, bag: bagBar, end: endCard, trailOff: () => { beam.visible = trail.visible = false; caption(''); }};
homes = buildHomes(tools);
starts();
setup(); LIFE.fill(999); hour = 5.2; step(0.001, true); applyLook(); step(0.001, true); warm(); window.__ready = true; $('#title').classList.remove('wait'); $('#loadmsg').textContent = '못 다한 말을, 하늘 섬에 있는 그 사람에게 전해 드립니다.'; $('#starts').hidden = false;
window.__world = {bori, place: () => place, G, scene, renderer, camera, rings, music: () => band?.state(), roofAt, warm, step, pos, spots, hosts, words, mail, islets, H, slope, floorAt, giants, LIFE, render: () => draw(9), look: () => ({tier, ratio}), raise, tier: t => { tier = t; applyLook(); }, go: (x, z) => { auto = {x, z}; }, begin, begin2, beginDay, days, live, rideTo, setup, homes, path: () => auto, press: go, glide, cam: (e, l) => { eye.set(...e); look.set(...l); camera.position.copy(eye); camera.lookAt(look); camera.updateMatrixWorld(); U.uHero.value.copy(eye); for (const m of flora.meadow) { camera.getWorldDirection(v3); m.uC.value.set(eye.x + v3.x * m.S * 0.4, eye.z + v3.z * m.S * 0.4); } sky.drift(isleAt(eye.x, eye.z), 9); sky.drift(isleAt(eye.x, eye.z), 9); }, askMap, set: o => { if ('yaw' in o) yaw = o.yaw; if ('pitch' in o) pitch = o.pitch; if ('zoom' in o) zoom = o.zoom; if ('hour' in o) hour = o.hour; if ('intro' in o) intro = o.intro; if ('flying' in o) { flying = o.flying; grounded = !flying; } idleLook = -99; }, info: () => renderer.info.render, state: () => ({quality: tier, ratio, slow, flying, grounded, ride: ride?.t})}; // 브라우저 확인·디버깅용
if (!/[?&]manual/.test(location.search)) loop();
