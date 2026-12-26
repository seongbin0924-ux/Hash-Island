// 배경 음악: 섬마다 가락·음계·악기가 다른 곡을 코드로 연주한다(녹음 파일 없음, 가락은 모두 새로 지음).
// 우체국과 하늘에서는 "편지의 노래", 편지를 읽을 때는 같은 가락의 느린 피아노. 색을 잃은 섬에서는 반주만 띄엄띄엄 들리고, 살아나면 모든 악기가 들어온다.
// 가락 적는 법: '음:박'을 마디마다 |로 나눔. 음은 음계의 몇 번째인지(0이 으뜸음, 7이 한 옥타브 위), -는 쉼표

const MODE = {major: [0, 2, 4, 5, 7, 9, 11], lydian: [0, 2, 4, 6, 7, 9, 11], dorian: [0, 2, 3, 5, 7, 9, 10], mixo: [0, 2, 4, 5, 7, 9, 10], hijaz: [0, 1, 4, 5, 7, 8, 10]};
const THEME = '2:2 4:1|7:3|5:1 6:1 4:1|2:3|3:2 4:1|5:2 3:1|4:3|4:2 -:1', THEME2 = '2:2 4:1|7:2 8:1|9:2 7:1|5:3|4:2 5:1|4:1 2:1 1:1|0:3|0:2 -:1';
// arp: 반주가 짚는 화음 자리(null은 쉼), step: 반주 한 음의 박, form: 구간 순서. 소문자 i는 가락 없는 구간
export const SONGS = {
  sky: {vol: 0.75, bpm: 92, beats: 3, root: 62, mode: 'major', a: THEME, b: THEME2, ca: [0, 5, 3, 0, 1, 3, 4, 4], cb: [0, 5, 3, 1, 0, 4, 0, 0], lead: ['flute', 0], two: ['box', 7], arp: ['felt', 0.5, [0, 2, 3, 4, 3, 2]], pad: 0.40, bass: ['felt', [[0, 0]]], form: 'iabABi'},
  letter: {vol: 1.05, bpm: 63, beats: 3, root: 62, mode: 'major', a: THEME, b: THEME2, ca: [0, 5, 3, 0, 1, 3, 4, 4], cb: [0, 5, 3, 1, 0, 4, 0, 0], lead: ['felt', 0], two: ['box', 7], arp: ['felt', 1, [0, 2, 3]], pad: 0.49, bass: ['felt', [[0, 0]]], form: 'iab', soft: 0.75},
  // 별 등대: 태엽이 풀리듯 느린 자장가 / 하늘 문: 문이 하나씩 열리는 듯한 왈츠
  star: {vol: 1.15, bpm: 72, beats: 4, root: 62, mode: 'lydian', a: '4:1.5 7:.5 6:1 4:1|5:1.5 4:.5 2:2|1:1 2:1 4:1.5 6:.5|5:3 -:1|4:1.5 7:.5 8:1 9:1|8:1.5 6:.5 4:2|5:1 4:1 2:1 1:1|0:3 -:1', b: '9:2 11:1 9:1|8:1.5 9:.5 7:2|6:2 8:1 6:1|7:3 -:1|9:1 8:.5 7:.5 6:1 4:1|5:2 7:2|6:1 4:1 3:.5 2:.5 1:1|0:3 -:1', ca: [0, 5, 1, 4, 0, 2, 5, 0], cb: [5, 2, 1, 0, 5, 3, 4, 0], lead: ['box', 7], two: ['flute', 0], arp: ['harp', 0.5, [0, 2, 4, 5, 4, 2, 3, 2], -12], pad: 0.55, bass: ['felt', [[0, 0], [2, 4]]], drum: [['jingle', [2], 0.22]], form: 'iaAbBi'},
  gate: {vol: 1.1, bpm: 132, beats: 6, root: 64, mode: 'major', a: '2:2 3:1 4:3|7:2 6:1 4:3|5:2 7:1 9:2 8:1|7:5 -:1|9:2 8:1 7:2 5:1|4:2 5:1 7:3|3:2 5:1 4:2 1:1|2:5 -:1', b: '9:2 11:1 11:3|10:2 9:1 8:3|7:2 9:1 8:2 5:1|6:5 -:1|5:2 6:1 7:2 9:1|8:2 7:1 4:3|5:2 3:1 1:2 -1:1|0:5 -:1', ca: [0, 2, 3, 4, 5, 0, 3, 4], cb: [5, 2, 3, 4, 3, 0, 1, 0], lead: ['flute', 0], two: ['box', 7], arp: ['nylon', 1, [0, 2, 4, 3, 4, 2], -12], pad: 0.5, bass: ['felt', [[0, 0], [3, 4]]], drum: [['jingle', [3], 0.2], ['shaker', [2, 5], 0.2]], form: 'iabABi'},
  0: {vol: 1.05, bpm: 84, beats: 3, root: 67, mode: 'lydian', a: '4:1 7:1 6:1|5:2 3:1|4:1 2:1 4:1|6:3|7:1 6:1 5:1|3:2 1:1|2:2 1:1|0:3', b: '9:2 8:1|6:2 4:1|5:1 7:1 5:1|4:3|9:1 11:1 9:1|8:2 6:1|8:1 5:1 3:1|1:3', ca: [0, 1, 0, 2, 5, 1, 0, 0], cb: [5, 2, 1, 0, 5, 2, 1, 1], lead: ['box', 0], two: ['flute', -7], arp: ['harp', 0.5, [0, 2, 4, 3, 5, 3], -12], pad: 0.36, bass: ['felt', [[0, 0]]], drum: [['jingle', [1, 2], 0.35]], form: 'iaAbAi'},
  1: {vol: 1.25, bpm: 94, beats: 4, root: 65, mode: 'major', a: '4:1.5 5:.5 4:1 2:1|1:2 4:2|5:1.5 4:.5 5:1 7:1|6:3 4:1|3:1.5 4:.5 5:1 3:1|2:2 0:1 1:1|3:1.5 2:.5 1:1 3:1|4:3 -:1', b: '7:2 9:1 8:1|8:2 6:2|6:1.5 5:.5 6:1 8:1|7:3 -:1|5:1 3:1 5:1 7:1|6:1.5 5:.5 4:2|4:1 2:1 1:1 2:1|0:3 -:1', ca: [0, 4, 5, 2, 3, 0, 1, 4], cb: [3, 4, 2, 5, 1, 4, 0, 0], lead: ['flute', 0], two: ['felt', 7], arp: ['nylon', 0.5, [0, 2, 3, 4, 5, 4, 3, 2], -12], pad: 0.6, bass: ['nylon', [[0, 0], [2, 4]]], drum: [['shaker', [1, 3], 0.5], ['shaker', [0.5, 1.5, 2.5, 3.5], 0.22]], form: 'iabABai'},
  2: {vol: 1.45, bpm: 176, beats: 6, root: 57, mode: 'dorian', a: '4:2 5:1 4:2 2:1|3:2 5:1 7:3|7:2 6:1 4:3|6:2 4:1 1:3|2:2 3:1 4:2 2:1|5:2 3:1 5:3|6:2 4:1 3:2 1:1|0:5 -:1', b: '8:2 7:1 6:3|7:2 8:1 9:3|10:2 9:1 8:3|7:5 -:1|10:2 7:1 5:3|4:2 5:1 7:3|6:2 4:1 3:3|0:5 -:1', ca: [0, 3, 0, 6, 0, 3, 6, 0], cb: [6, 0, 6, 0, 3, 0, 6, 0], lead: ['cello', 7], two: ['flute', 14], arp: ['nylon', 1, [0, 3, 4, 2, 4, 3]], pad: 0.5, bass: ['nylon', [[0, 0], [3, 4]]], drum: [['tap', [0, 3], 0.5], ['shaker', [2, 5], 0.35]], form: 'iaAbBai'},
  3: {vol: 1.0, bpm: 108, beats: 4, root: 60, mode: 'major', a: '4:.5 5:.5 7:1 5:.5 4:1.5|2:.5 4:.5 4:1 -:2|5:.5 7:.5 7:1 5:.5 3:1.5|4:2 -:2|9:1 7:.5 9:1 7:.5 4:1|8:1.5 4:.5 4:2|7:.5 5:.5 5:1 3:.5 5:1.5|4:1 2:.5 0:2.5', b: '7:1 10:.5 9:1 7:.5 5:1|4:.5 4:.5 7:1 4:2|5:1 7:.5 5:1 3:.5 5:1|4:3 -:1|5:.5 7:.5 10:1 9:.5 7:1.5|8:1 9:.5 8:1 4:1.5|7:1 4:.5 2:1 4:1.5|0:3 -:1', ca: [0, 0, 3, 0, 0, 4, 3, 0], cb: [3, 0, 3, 0, 3, 4, 0, 0], lead: ['kalimba', 7], two: ['flute', 7], arp: ['marimba', 0.5, [0, 3, null, 2, 4, null, 3, 2], -12], pad: 0.35, bass: ['marimba', [[0, 0], [1.5, 0], [2.5, 4]]], drum: [['drum', [0, 1.5, 2.5], 1], ['slap', [1, 3, 3.5], 0.5], ['shaker', [0, 0.5, 1, 1.5, 2, 2.5, 3, 3.5], 0.35]], form: 'iaAbBAi'},
  4: {vol: 1.35, bpm: 80, beats: 4, root: 62, mode: 'hijaz', a: '0:1.5 1:.25 0:.25 2:2|3:.5 2:.5 1:.5 0:.5 2:2|3:1 4:.5 5:.5 3:2|4:3 -:1|5:.75 4:.25 3:1 5:2|3:.5 2:.5 1:1 3:2|1:1 3:.5 2:.5 1:2|0:3 -:1', b: '7:2 6:1 5:1|5:1 6:.5 5:.5 3:2|4:1.5 5:.25 4:.25 2:2|4:3 -:1|5:1 7:1 8:2|8:.5 7:.5 6:1 3:2|4:.5 3:.5 2:.5 1:.5 2:2|0:3 -:1', ca: [0, 0, 1, 0, 3, 1, 6, 0], cb: [3, 3, 0, 0, 1, 6, 0, 0], lead: ['ney', 0], two: ['oud', 0], arp: ['oud', 0.5, [0, null, 2, 3, null, 2, 1, 2], -12], pad: 0.55, open: true, bass: ['oud', [[0, 0], [2.5, 0]]], drum: [['drum', [0, 2.5], 0.8], ['slap', [1, 1.75, 3], 0.4], ['jingle', [3.5], 0.25]], form: 'iaBbAi'},
  5: {vol: 1.0, bpm: 102, beats: 4, root: 67, mode: 'mixo', a: '4:1 6:.5 4:.5 2:1 4:1|3:1.5 1:.5 3:2|5:1 3:.5 5:.5 7:2|4:3 -:1|7:1 8:.5 7:.5 4:2|6:1.5 3:.5 3:2|5:.5 4:.5 3:1 5:2|4:1 1:1 1:2', b: '10:1.5 9:.5 7:2|9:2 7:1 4:1|8:1.5 6:.5 6:2|5:3 -:1|7:.5 8:.5 10:1 7:2|9:1 7:1 4:2|6:.5 5:.5 3:1 1:2|0:3 -:1', ca: [0, 6, 3, 0, 0, 6, 3, 4], cb: [3, 0, 6, 3, 3, 0, 6, 0], lead: ['pan', 0], two: ['kalimba', 7], arp: ['marimba', 0.5, [0, 2, 4, 2, 3, 2, 4, 5], -12], pad: 0.4, bass: ['marimba', [[0, 0], [1.5, 4], [3, 0]]], drum: [['shaker', [0, 1, 2, 3], 0.45], ['shaker', [0.5, 1.5, 2.5, 3.5], 0.2], ['block', [1.5, 3], 0.4], ['drum', [0, 2.5], 0.55]], form: 'iaAbBi', birds: 1},
  6: {vol: 1.7, bpm: 156, beats: 12, root: 65, mode: 'major', a: '4:4.5 5:1.5 7:6|8:3 7:3 5:6|4:3 5:1.5 4:1.5 2:6|1:3 2:3 0:6|1:3 4:3 8:6|9:3 8:1.5 7:1.5 5:6|8:3 5:3 4:3 1:3|2:3 1:3 0:6', b: '7:3 8:1.5 9:1.5 11:6|12:3 11:3 9:6|8:3 9:3 8:6|5:3 7:3 5:6|4:3 5:3 7:6|8:4.5 7:1.5 5:6|4:3 2:3 1:6|0:9 -:3', ca: [0, 0, 5, 0, 4, 5, 1, 0], cb: [0, 5, 4, 5, 0, 1, 4, 0], lead: ['daegeum', 0], two: ['gaya', 0], arp: ['gaya', 1.5, [0, 2, 1, 2, 3, 2, 1, null], -12], pad: 0.4, open: true, bass: ['gaya', [[0, 0], [6, 0]]], drum: [['drum', [0, 6], 0.7], ['slap', [3, 8, 9, 11], 0.35], ['block', [6], 0.2]], form: 'iaBbi'},
};
const read = s => s.split('|').map(bar => { let t = 0; return bar.trim().split(/\s+/).map(q => { const [n, l] = q.split(':'), e = {n: n === '-' ? null : +n, t, l: +l}; t += +l; return e; }); });
for (const s of Object.values(SONGS)) { s.ta = read(s.a); s.tb = read(s.b); }
const midi = (s, n) => s.root + MODE[s.mode][(n % 7 + 7) % 7] + 12 * Math.floor(n / 7), hz = m => 440 * 2 ** ((m - 69) / 12);

// ---------- 악기 소리 만들기: 뜯고 치는 악기는 한 음씩 미리 계산해 두고 조금씩 높낮이를 바꿔 씀 ----------
const bell = (parts, sec, knock = 0) => (f, sr) => { // parts: [배음, 크기, 울리는 시간]
  const n = Math.floor(sec * sr), d = new Float32Array(n); for (const [h, a, T] of parts) { const w = f * h; if (w > sr * 0.45) continue; const c = 2 * Math.cos(2 * Math.PI * w / sr), k = Math.exp(-1 / (T * (260 / f) ** 0.35 * sr)); let y1 = 0, y2 = -Math.sin(2 * Math.PI * w / sr), e = a; for (let i = 0; i < n; i++) { const y = c * y1 - y2; y2 = y1; y1 = y; d[i] += y * e; e *= k; } }
  if (knock) { let l = 0; for (let i = 0; i < sr * 0.03; i++) { l += (Math.random() * 2 - 1 - l) * 0.12; d[i] += l * knock * Math.exp(-i / (sr * 0.006)); } } return d;
};
const string = (bright, T, pos = 0.18) => (f, sr) => { // 줄을 뜯는 소리: 잡음이 줄 길이만큼 돌면서 부드러워짐
  const n = Math.floor(sr * Math.min(3.2, T * 1.6)), d = new Float32Array(n), L = sr / f - 0.5, N = Math.floor(L), fr = L - N, line = new Float32Array(N + 2), k = 0.001 ** (1 / (T * (220 / f) ** 0.45 * f)); let l = 0, prev = 0, dc = 0;
  for (let i = 0; i <= N + 1; i++) { l += (Math.random() * 2 - 1 - l) * bright; line[i] = l; } const pick = Math.max(1, Math.floor(N * pos)), src = line.slice(); for (let i = 0; i <= N + 1; i++) line[i] = src[i] - src[(i + pick) % (N + 2)]; let m = 0; for (const v of line) m = Math.max(m, Math.abs(v));
  let p = 0; const M = N + 2; for (let i = 0; i < n; i++) { const a = line[p], b = line[(p + 1) % M], x = a * fr + b * (1 - fr), y = (x + prev) * 0.5 * k; prev = x; line[p] = y; p = (p + 1) % M; dc += (x - dc) * 0.002; d[i] = (x - dc) / (m || 1) * 0.8; } return d;
};
const TONE = {
  felt: bell([[1, 0.62, 1.5], [2.001, 0.26, 1.0], [3.004, 0.12, 0.7], [4.01, 0.055, 0.5], [5.02, 0.03, 0.35], [1.0012, 0.3, 1.9]], 3.6, 0.7), box: bell([[1, 0.6, 1.0], [2, 0.10, 0.6], [3.98, 0.10, 0.25], [6.3, 0.07, 0.10]], 2.8, 0.15), kalimba: bell([[1, 0.75, 0.55], [2, 0.08, 0.3], [5.6, 0.12, 0.06]], 1.7, 0.8), marimba: bell([[1, 0.85, 0.22], [3.98, 0.20, 0.07], [9.8, 0.05, 0.02]], 0.9, 0.7),
  nylon: string(0.32, 2.2, 0.22), harp: string(0.42, 3.0, 0.4), oud: string(0.22, 1.1, 0.12), gaya: string(0.6, 1.9, 0.1),
};
const LOUD = {felt: 0.30, box: 0.25, kalimba: 0.30, marimba: 0.32, nylon: 0.57, harp: 0.52, oud: 0.50, gaya: 0.65};
const HIT = {
  drum: sr => { const n = sr * 0.5, d = new Float32Array(n); let a = 0; for (let i = 0; i < n; i++) { const t = i / sr; a += 2 * Math.PI * (62 + 70 * Math.exp(-t * 34)) / sr; d[i] = Math.sin(a) * Math.exp(-t * 9) * 0.8 + (Math.random() * 2 - 1) * Math.exp(-t * 130) * 0.12; } return d; },
  slap: sr => { const n = sr * 0.16, d = new Float32Array(n); let l = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = Math.random() * 2 - 1; l += (w - l) * 0.35; d[i] = (l * 0.7 + Math.sin(2 * Math.PI * 310 * t) * 0.4) * Math.exp(-t * 42); } return d; },
  tap: sr => { const n = sr * 0.12, d = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = Math.sin(2 * Math.PI * 175 * t) * Math.exp(-t * 50) * 0.7; } return d; },
  block: sr => { const n = sr * 0.12, d = new Float32Array(n); for (let i = 0; i < n; i++) { const t = i / sr; d[i] = (Math.sin(2 * Math.PI * 820 * t) + Math.sin(2 * Math.PI * 1310 * t) * 0.4) * Math.exp(-t * 60) * 0.4; } return d; },
  shaker: sr => { const n = sr * 0.11, d = new Float32Array(n); let p = 0; for (let i = 0; i < n; i++) { const t = i / sr, w = Math.random() * 2 - 1; d[i] = (w - p) * 0.35 * Math.min(1, t * 70) * Math.exp(-t * 38); p = w; } return d; },
  jingle: sr => { const n = sr * 0.5, d = new Float32Array(n); for (const f of [5230, 6110, 7480, 8890]) for (let i = 0; i < n; i++) d[i] += Math.sin(2 * Math.PI * f * i / sr) * Math.exp(-i / sr * 12) * 0.07; return d; },
};
// 불고 켜는 악기: [파형 배음, 시작 빠르기, 떨림 크기(센트), 떨림 빠르기, 숨소리, 크기, 밝기]
const WIND = {flute: [[1, 0.28, 0.10, 0.03], 0.07, 9, 5.1, 0.05, 0.085, 3200], pan: [[1, 0.10, 0.16], 0.035, 7, 5.4, 0.13, 0.10, 2600], ney: [[1, 0.42, 0.22, 0.10, 0.04], 0.10, 20, 4.8, 0.12, 0.075, 2400], daegeum: [[1, 0.50, 0.34, 0.14, 0.09, 0.05], 0.09, 34, 4.4, 0.13, 0.07, 3000], cello: [[1, 0.62, 0.44, 0.30, 0.22, 0.15, 0.10, 0.07], 0.12, 13, 5.2, 0.012, 0.075, 1500]};

export function buildMusic(ac, out, wet) {
  const sr = ac.sampleRate, bank = {}, waves = {}, todo = []; let song = null, key = null, bus = null, bar = 0, at = 0, full = 0, sect = '', wish = null, hold = 0, noise = null, line = null, entry = 0, born = -99, lead = null; const gone = [], left = {};
  const master = ac.createGain(); master.gain.value = 0.62; master.connect(out); const send = ac.createGain(); send.gain.value = 0.55; master.connect(send); send.connect(wet);
  const buffer = d => { const b = ac.createBuffer(1, d.length, sr); for (let i = Math.max(0, d.length - 1500), n = d.length; i < n; i++) d[i] *= (n - i) / 1500; b.copyToChannel(d, 0); return b; };
  const near = m => Math.round(m / 3) * 3, sample = (kind, m) => { const id = kind + near(m); return bank[id] ??= buffer(TONE[kind](hz(near(m)), sr)); };
  const hit = (name, t, v, to) => { const s = ac.createBufferSource(), g = ac.createGain(); s.buffer = bank['*' + name] ??= buffer(HIT[name](sr)); s.playbackRate.value = 0.97 + Math.random() * 0.06; g.gain.value = v; s.connect(g).connect(to); s.start(t); };
  function pluck(kind, m, t, v, to, len) {
    const s = ac.createBufferSource(), g = ac.createGain(), p = ac.createStereoPanner(); s.buffer = sample(kind, m); s.playbackRate.value = 2 ** ((m - near(m)) / 12); p.pan.value = Math.max(-0.5, Math.min(0.5, (m - 66) / 40)); g.gain.setValueAtTime(v * LOUD[kind], t); g.gain.setTargetAtTime(0, t + len + 0.6, 0.35);
    if (kind === 'gaya' && len > 1) { s.detune.setValueAtTime(-90, t); s.detune.linearRampToValueAtTime(0, t + 0.07); for (let i = 0; i < 8; i++) s.detune.linearRampToValueAtTime(i % 2 ? 24 : -24, t + 0.45 + i * 0.1); s.detune.linearRampToValueAtTime(0, t + 1.35); }
    s.connect(g).connect(p).connect(to); s.start(t); s.stop(t + Math.min(s.buffer.duration * 1.3, len + 2.4));
  }
  const wave = k => waves[k] ??= (() => { const h = WIND[k][0], re = new Float32Array(h.length + 1), im = new Float32Array(h.length + 1); h.forEach((a, i) => { im[i + 1] = a; }); return ac.createPeriodicWave(re, im); })();
  function blow(kind, m, t, v, to, len, from) {
    const [, att, vib, rate, breath, loud, cut] = WIND[kind], o = ac.createOscillator(), g = ac.createGain(), f = ac.createBiquadFilter(), l = ac.createOscillator(), d = ac.createGain(), end = t + len * 0.96, a = Math.min(att, len * 0.35), pk = v * loud; o.setPeriodicWave(wave(kind)); o.frequency.setValueAtTime(hz(m), t);
    if (from != null && Math.abs(from - m) < 8) { o.detune.setValueAtTime((from - m) * 45, t); o.detune.linearRampToValueAtTime(0, t + 0.06); } else if (kind === 'daegeum' || kind === 'ney') { o.detune.setValueAtTime(-110, t); o.detune.linearRampToValueAtTime(0, t + 0.11); }
    l.frequency.value = rate; d.gain.setValueAtTime(0, t); d.gain.linearRampToValueAtTime(0, t + Math.min(0.28, len * 0.4)); d.gain.linearRampToValueAtTime(vib, t + Math.min(0.9, len * 0.8)); l.connect(d).connect(o.detune); f.type = 'lowpass'; f.frequency.value = cut; f.Q.value = 0.3;
    g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(pk, t + a); g.gain.linearRampToValueAtTime(pk * 0.78, t + a + Math.min(0.25, len * 0.3)); g.gain.setValueAtTime(pk * 0.78, Math.max(t + a + Math.min(0.25, len * 0.3), end - 0.05)); g.gain.linearRampToValueAtTime(0.0001, end + 0.10);
    o.connect(f).connect(g).connect(to); o.start(t); l.start(t); o.stop(end + 0.12); l.stop(end + 0.12);
    noise ??= buffer(new Float32Array(sr * 2).map(() => Math.random() * 2 - 1)); const n = ac.createBufferSource(), b = ac.createBiquadFilter(), q = ac.createGain(); n.buffer = noise; n.loop = true; b.type = 'bandpass'; b.frequency.value = hz(m) * 2; b.Q.value = 1.6; q.gain.setValueAtTime(0.0001, t); q.gain.linearRampToValueAtTime(pk * breath * 9, t + 0.03); q.gain.linearRampToValueAtTime(pk * breath * 2.2, t + 0.16); q.gain.linearRampToValueAtTime(0.0001, end); n.connect(b).connect(q).connect(to); n.start(t, Math.random()); n.stop(end + 0.02);
  }
  function strings(ms, t, v, to, len) { // 여러 대의 현악기가 부드럽게 겹치는 화음
    const f = ac.createBiquadFilter(), g = ac.createGain(); f.type = 'lowpass'; f.Q.value = 0.2; f.frequency.setValueAtTime(420, t); f.frequency.linearRampToValueAtTime(1050, t + len * 0.5); f.frequency.linearRampToValueAtTime(480, t + len + 0.8); g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(v * 0.021, t + Math.min(1.1, len * 0.45)); g.gain.setValueAtTime(v * 0.021, t + len * 0.8); g.gain.linearRampToValueAtTime(0.0001, t + len + 0.9); f.connect(g).connect(to);
    for (const m of ms) for (const c of [-7, 6]) { const o = ac.createOscillator(); o.type = 'sawtooth'; o.frequency.value = hz(m); o.detune.value = c + Math.random() * 3; o.connect(f); o.start(t); o.stop(t + len + 1); }
  }
  const play = (kind, m, t, v, to, len, from) => WIND[kind] ? blow(kind, m, t, v, to, len, from) : pluck(kind, m, t, v, to, len);
  const chord = (s, d) => s.open ? [d, d + 4, d + 7, d + 11, d + 14, d + 7] : [d, d + 2, d + 4, d + 7, d + 9, d + 11];
  // 한 마디를 미리 예약함
  function writeBar(t) {
    const s = song, B = 60 / (s.bpm * ([0.93, 0.97][entry] ?? 1)), F = s.form, now = F[Math.floor(bar / 8) % F.length], n = bar % 8, second = now.toLowerCase() === 'b', rich = now === now.toUpperCase() && entry > 1, tune = now !== 'i', ds = second ? s.cb : s.ca, d = ds[n], c = chord(s, d), jig = () => (Math.random() - 0.5) * 0.014, soft = s.soft ?? 1, turn = n === 7; sect = now;
    const low = d > 3 ? -21 : -14, [bk, bs] = s.bass; for (const [b, x] of bs) if (full || b === 0) pluck(bk, midi(s, d + low + 7 + x), t + b * B + 0.004, 0.72 * soft, bus, B * 2);
    const [ak, st, pat, sh = 0] = s.arp, cnt = Math.round(s.beats / st), drop = full ? (tune ? 0.05 : 0) : 0.38; for (let i = 0; i < cnt; i++) { const x = pat[i % pat.length]; if (x == null || Math.random() < drop && i) continue; const up = turn && i > cnt / 2 ? 1 : 0; pluck(ak, midi(s, c[Math.min(5, x + up)]) + sh, t + i * st * B + Math.max(0, jig()), (i ? 0.40 + Math.random() * 0.12 : 0.56) * soft, bus, st * B * 2); }
    if (s.pad) strings([c[0], c[1], c[2], c[3]].map(x => midi(s, x - (x > 6 ? 7 : 0))), t, s.pad * (full ? tune ? 0.85 : 1 : 0.7) * (rich ? 1.35 : 1), bus, s.beats * B);
    if (tune && full) { let from = null; for (const e of (second ? s.tb : s.ta)[n]) { if (e.n == null) { from = null; continue; } const m = midi(s, e.n + s.lead[1]), T = t + e.t * B + Math.abs(jig()) * 0.6; play(s.lead[0], m, T, (e.t ? 0.86 : 1) * soft, bus, e.l * B, from); from = m; if (rich) { if (e.l >= B && !e.t || second) play(s.two[0], midi(s, e.n + s.two[1]), T + 0.012, 0.5 * soft, bus, e.l * B); } } }
    else if (full && n % 4 === 2) for (let i = 0; i < 3; i++) play(s.two[0], midi(s, c[(i + 2) % 6] + s.two[1] * 0.5 | 0), t + (s.beats * (i + 1) / 4) * B, 0.4 * soft, bus, B); // 쉬어 가는 구간의 대꾸
    if (full && s.drum && entry > 1 && (tune || bar > 11)) for (const [k, l, v] of s.drum) for (const b of l) if (Math.random() < 0.93) hit(k, t + b * B + Math.abs(jig()), v * (0.8 + Math.random() * 0.3) * (rich ? 0.42 : 0.32), bus);
    if (s.birds && Math.random() < 0.5 || key === '1' && full && Math.random() < 0.25) chirp(t + Math.random() * s.beats * B, bus);
    bar++; entry++; return s.beats * B;
  }
  function chirp(t, to) { const f = 2300 + Math.random() * 1700, p = ac.createStereoPanner(); p.pan.value = Math.random() * 1.6 - 0.8; p.connect(to); for (let i = 0, n = 2 + Math.floor(Math.random() * 4); i < n; i++) { const o = ac.createOscillator(), g = ac.createGain(), a = t + i * 0.13; o.frequency.setValueAtTime(f, a); o.frequency.exponentialRampToValueAtTime(f * (Math.random() < 0.5 ? 1.35 : 0.78), a + 0.08); g.gain.setValueAtTime(0.0001, a); g.gain.linearRampToValueAtTime(0.012, a + 0.02); g.gain.linearRampToValueAtTime(0.0001, a + 0.1); o.connect(g).connect(p); o.start(a); o.stop(a + 0.12); } }
  const prepare = s => { const ms = new Set(), put = (k, m) => { if (TONE[k]) ms.add(k + '/' + near(m)); }; for (const [T, C] of [[s.ta, s.ca], [s.tb, s.cb]]) { T.flat().forEach(e => { if (e.n != null) { put(s.lead[0], midi(s, e.n + s.lead[1])); put(s.two[0], midi(s, e.n + s.two[1])); } }); C.forEach(d => { chord(s, d).forEach(x => put(s.arp[0], midi(s, x) + (s.arp[3] ?? 0))); s.bass[1].forEach(([, x]) => put(s.bass[0], midi(s, d + (d > 3 ? -14 : -7) + x))); }); } todo.length = 0; todo.push(...ms); };
  // ---------- 곡에서 곡으로: 뚝 끊지 않고 이어 줌 ----------
  // ① 지금 곡은 박자에 맞춰 멀어지며 울림 속으로 사라지고 ② 두 곡에 다 있는 음으로만 만든 화음이 그 사이를 받치고
  // ③ 새 섬의 악기가 짧은 오르막 가락으로 먼저 인사한 뒤 ④ 새 곡이 첫 박에 맞춰 반주부터 조용히 들어옴. 조금 전에 떠난 섬이면 듣던 데서 이어짐
  const pin = (p, t) => { const v = p.value; p.cancelScheduledValues(t); p.setValueAtTime(v, t); };
  function channel() { const i = ac.createGain(), f = ac.createBiquadFilter(), g = ac.createGain(), w = ac.createGain(); f.type = 'lowpass'; f.Q.value = 0.2; f.frequency.value = 18000; w.gain.value = 0; i.connect(f).connect(g).connect(master); f.connect(w).connect(wet); return {i, f: f.frequency, g: g.gain, w: w.gain, nodes: [i, f, g, w]}; }
  function seam(now, quick) { // 지금 곡이 끝날 박: 마디 끝이 가까우면 마디 끝, 아니면 가장 가까운 박
    const beat = 60 / song.bpm, least = quick ? 0.9 : 1.6; if (at - now >= least && at - now < (quick ? 1.6 : 3)) return at; let e = at; while (e - beat >= now + least) e -= beat; return e < now + least ? now + least : e;
  }
  const pcs = s => new Set(MODE[s.mode].map(n => (s.root + n) % 12)), shared = (a, b) => { const A = pcs(a), Bs = pcs(b); return [...Bs].filter(n => A.has(n)); };
  function change() {
    const now = ac.currentTime, was = song, wasKey = key, next = SONGS[wish], same = was && was.a === next.a, end = was ? seam(now, wish === 'letter' || key === 'letter') : now + 0.12;
    if (was) {
      left[key] = {bar: Math.max(0, bar - 1), t: now}; const L = line, m = (now + end) / 2; pin(L.g, now); L.g.linearRampToValueAtTime(was.vol * 0.62, m); L.g.linearRampToValueAtTime(0, end + 0.7); pin(L.f, now); L.f.exponentialRampToValueAtTime(420, end + 0.6); pin(L.w, now); L.w.linearRampToValueAtTime(was.vol * 0.75, m); L.w.linearRampToValueAtTime(0, end + 0.9); L.end = end; gone.push(L);
      const both = shared(was, next), home = new Set([0, 2, 4].map(d => (next.root + MODE[next.mode][d]) % 12)), good = both.filter(n => home.has(n)), pool = good.length > 1 ? good : both, ms = []; for (let n = 50; n < 72 && ms.length < 4; n++) if (pool.includes(n % 12) && n - (ms.at(-1) ?? 0) > 2) ms.push(n);
      const k = channel(); k.g.value = 1; k.w.value = 0.35; k.end = end + 4; gone.push(k); strings(ms, now + 0.2, same ? 0.6 : 1.15, k.i, end - now + 2.4);
      if (!same) { const step = (60 / was.bpm + 60 / next.bpm) / 4, S = Math.min(0.34, Math.max(0.17, step)), top = midi(next, 4 + 7 * (next.root < 60)), up = []; for (let n = top - 1; up.length < 4 && n > 40; n--) if (both.includes(n % 12)) up.unshift(n); lead = {to: k.i, kind: next.arp[0], list: up.map((n, i) => [n, end - (up.length - i) * S, 0.30 + i * 0.05])}; }
    }
    key = wish; song = next; prepare(song); line = channel(); bus = line.i; entry = was ? 0 : 2; born = end; at = end; const vol = song.vol, mem = left[key];
    if (was) { line.g.value = 0; line.g.setValueAtTime(0, now); line.g.setValueAtTime(vol * 0.62, end - 0.02); line.g.linearRampToValueAtTime(vol, end + 2.8); line.f.value = 900; line.f.setValueAtTime(900, now); line.f.setValueAtTime(1500, end - 0.02); line.f.exponentialRampToValueAtTime(16000, end + 3.2); line.w.setValueAtTime(vol * 0.4, now); line.w.linearRampToValueAtTime(0, end + 3.4); } else line.g.value = vol;
    bar = same && key === 'letter' ? 8 + (left[wasKey].bar % 8 >> 2) * 4 : mem && now - mem.t < 180 ? mem.bar >> 2 << 2 : was ? 4 : 0;
  }
  return {
    // place: 곡 이름, alive: 살아난 섬이면 모든 악기
    update(dt, place, alive) {
      place = String(place); if (place !== wish) { wish = place; hold = key == null || place === 'letter' || key === 'letter' ? 0 : 1.2; } // 섬 경계를 스치기만 하면 바꾸지 않음
      full = alive ? 1 : 0; const t = ac.currentTime; if (key !== wish && (hold -= dt) <= 0 && (t > born + 2.5 || wish === 'letter')) change(); if (!song) return;
      while (gone.length && t > gone[0].end + 6) gone.shift().nodes.forEach(n => n.disconnect()); if (lead && t > lead.list[0][1] - 0.45) { for (const [m, a, v] of lead.list) if (a > t) (TONE[lead.kind] ? pluck : blow)(lead.kind, m, a, v, lead.to, 0.5); lead = null; }
      if (todo.length) { const [k, m] = todo.shift().split('/'); sample(k, +m); if (todo.length > 6) return; }
      if (at < t) at = t + 0.12; while (at < t + 0.6) at += writeBar(at);
    },
    duck(v, s = 0.6) { master.gain.setTargetAtTime(0.62 * v, ac.currentTime, s); },
    state: () => ({key, bar, sect, full, born}), strings: (n, t, v, len) => strings(n, ac.currentTime + t, v, out, len), play: (k, m, t, v, len) => play(k, m, ac.currentTime + t, v, out, len), hit: (k, t, v) => hit(k, ac.currentTime + t, v, out), theme: SONGS.sky, midi,
  };
}
