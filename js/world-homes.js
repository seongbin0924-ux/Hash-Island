// 둘째 날 "새 이웃": 체이닝을 이사로 배운다. 이웃 번호 % 7 섬에 살고, 집 두 채가 차면 그 섬 뒤에 부속 섬을 지어 이어 붙인다.
// 자리는 js/hashing.js의 chainPut(), 찾을 때 두드리는 문은 chainFind()로만 구한다. 글은 world-story2.js, 부속 섬 모양은 world-annex.js
import * as THREE from 'three';
import {probe, chainPut, chainFind} from './hashing.js';
import {B, U, isles, spots, angle, ANNEX, DOOR} from './world-map.js';
import {TINT} from './world-flora.js';
import {person} from './world-cast.js';
import {buildAnnex, doorSign, paperPlane} from './world-annex.js';
import {buildGrowth} from './world-grow.js';
import {KEYS, ISLE_NAME} from './world-story.js';
import {HOMES, LAST, PARTY, ENDING2} from './world-story2.js';

const {lerp, clamp, smoothstep} = THREE.MathUtils, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), $ = s => document.querySelector(s);
const SLOTS = 2; // 섬마다 새 이웃을 받는 집 수
const LOTS = Array.from({length: B}, (_, i) => i).map(i => DOOR.map((da, n) => ({i, n, a: angle(i) + da})));
const ORD = ['첫째', '둘째'];

export function buildHomes(X) {
  const {G, scene, cast, hosts, pos, vel, mail, tween, wait, talk, say, caption, busy, tone, SCALE, hud, cell, floorAt} = X;
  // 집 앞 좌표: at(r, t)에서 r이 클수록 문에 가깝고 t는 옆으로
  const frame = (ox, oz, ux, uz) => ({ux, uz, at: (r, t = 0) => ({x: ox + ux * r - uz * t, z: oz + uz * r + ux * t}), out: Math.atan2(ux, uz), side: Math.atan2(-uz, ux)});
  const annexes = ANNEX.map(q => buildAnnex(scene, X.under, X.solids, q)), annexOf = i => annexes.find(a => a.q.i === i);
  const lots = LOTS.map((two, i) => { const s = spots[i], list = two.map(l => frame(s.x, s.z, Math.cos(l.a), Math.sin(l.a))), an = annexOf(i); if (an) for (const h of an.houses) list.push(frame(h.x + h.u[0] * 17.2, h.z + h.u[1] * 17.2, -h.u[0], -h.u[1])); return list; });
  const signs = lots.map((list, i) => list.map((f, n) => { const p = f.at(13.4, 2.1), an = annexOf(i); return doorSign(scene, p.x, n < SLOTS ? floorAt(p.x, p.z) : an.y - 0.1, p.z, f.out + Math.PI, TINT[i]); }));
  const growth = buildGrowth(scene, X.renderer, X.flora, X.solids), plotOf = (i, n) => growth.plots[i]?.[n];
  // 부속 섬은 넓어지는 대신 줄등과 깃발로 꾸밈
  const party2 = annexes.map(an => { const top = (h, u) => V3(h.x + h.u[0] * u, an.y + 4.9, h.z + h.u[1] * u), t = an.at(9.8, 0), mid = V3(t.x, an.y + 5.2, t.z), p = an.on(1), gate = V3(p.x, p.y + 1.9, p.z); return [growth.garland(mid, top(an.houses[0], 2.2), 1.0), growth.garland(mid, top(an.houses[1], 2.2), 1.0), growth.garland(top(an.houses[0], 2.4), gate, 1.2), growth.garland(top(an.houses[1], 2.4), gate, 1.2)]; });
  const dress = (i, t) => annexes.forEach((an, k) => { if (an.q.i === i) party2[k].forEach((f, n) => f(clamp(t * 1.6 - n * 0.15, 0, 1))); });
  const plane = paperPlane(scene); plane.visible = false;
  let T = Array(B).fill(null), folk = {}, guest = null, moves = [], clock = 0, stage = '', here = null;
  const homes = {cine: null, goal: null};

  // ---------- 이웃 ----------
  const spotOf = k => { const h = k % B, at = T[h]?.indexOf(k) ?? -1; return {h, at, f: lots[h][at]}; };
  const nextSpot = k => ({h: k % B, at: T[k % B]?.length ?? 0});
  const set = (c, p, ry) => { c.x = p.x; c.z = p.z; if (ry != null) c.ry = ry; c.m.root.position.set(p.x, floorAt(p.x, p.z), p.z); };
  function neighbor(k) { const S = HOMES[k]; if (!S.look) return null; if (!folk[k]) { folk[k] = X.stand(person(S.look), 0, 0, 0, {name: S.who, say: [S.ask], key: k}); } const c = folk[k]; c.off = false; return c; }
  function move(c, to, s, hop = 0.12) { return new Promise(done => { moves.push({c, from: {x: c.x, z: c.z}, to, s, t: 0, hop, done}); }); }
  function settled(k) { // 입주를 마친 모습: 이웃과 마중 나온 사람이 집 앞에 서 있음
    const S = HOMES[k], {f} = spotOf(k), c = neighbor(k), m = hosts[S.meet]; if (c) { set(c, f.at(11.6, -0.85), f.out + Math.PI); c.say = [S.say]; c.line = 0; c.mood = 'glad'; c.lock = false; }
    set(m, f.at(11.6, 0.9), f.out + Math.PI); m.say = [S.mateSay]; m.line = 0; m.mood = 'glad'; m.lock = false;
  }

  Object.assign(homes, {
    floor: (x, z, y) => annexes.reduce((f, a) => Math.max(f, a.floor(x, z, y)), -Infinity),
    nums: i => (T[i] ?? []).join(' · '),
    rooms(i) { const row = (T[i] ?? []).concat(Array(SLOTS).fill(null)), n = Math.max(1, Math.ceil((T[i]?.length ?? 0) / SLOTS)); return Array.from({length: n}, (_, p) => `<span class="rooms${p ? ' more' : ''}">${Array.from({length: SLOTS}, (_, q) => { const k = row[p * SLOTS + q]; return k == null ? '<i></i>' : `<i class="on" data-k="${k}">${k}</i>`; }).join('')}</span>`).join(''); },
    who: () => stage === 'cross' ? '다리 건너 새 집으로' : KEYS[G.n] === 13 ? '13번 집에 가는 길' : `${HOMES[KEYS[G.n]].who}의 새 집으로`,
    save() { try { localStorage.setItem('hashisland.homes', JSON.stringify({n: G.n})); } catch { /* 저장이 막힌 곳 */ } },
    saved() { try { return JSON.parse(localStorage.getItem('hashisland.homes'))?.n ?? 0; } catch { return 0; } },
    clear() { // 첫째 날로 돌아감
      T = Array(B).fill(null); guest = null; for (const m of moves.splice(0)) m.done(); homes.cine = null; homes.goal = null; stage = ''; plane.visible = false; for (const a of annexes) { a.set(0); dress(a.q.i, 0); } growth.clear(); X.reland(); for (const l of signs) for (const s of l) { s.g.visible = false; s.set(null); } for (const k in folk) { folk[k].off = true; folk[k].m.root.visible = false; }
    },
    reset(n) {
      for (const k of KEYS.slice(0, n)) chainPut(T, k, B); for (const a of annexes) a.set((T[a.q.i]?.length ?? 0) > SLOTS ? 1 : 0); showSigns(); T.forEach((l, i) => l?.forEach((_, n2) => plotOf(i, n2)?.set(1))); for (const a of annexes) dress(a.q.i, (T[a.q.i]?.length ?? 0) > SLOTS ? 1 : 0); X.reland(); for (const k of KEYS.slice(0, n)) settled(k);
      G.steps = KEYS.slice(0, n).reduce((s, k) => s + chainFind(T, k, B).path.length, 0); mail.x = 1.9; mail.z = 1.2; here = null;
      if (n < B) { guest = neighbor(KEYS[n]); if (guest) { set(guest, {x: 4.4, z: 0.6}, 0); guest.say = [HOMES[KEYS[n]].ask]; guest.mood = 'warm'; } }
    },
    next, ask, arrive, path, update,
    near: () => { const s = isles[G.at]; return Math.hypot(pos.x - s.x, pos.z - s.z) < s.R + 8 || stage === 'cross'; },
  });
  function showSigns() { signs.forEach((l, i) => l.forEach((s, n) => { s.g.visible = n < SLOTS || annexOf(i).up >= 1; const k = T[i]?.[n] ?? null; if (s.g.userData.k !== k) s.set(k); })); }

  // 종이학이 다음 이웃을 종이비행기에 태워 옴
  function next() {
    if (G.n >= B) { party(); return; } const k = KEYS[G.n]; G.state = 'seek'; stage = ''; homes.goal = null; homes.cine = null;
    if (here) { const p = here.at(7.6, -6.2), g = here.at(7.4, -3.4); mail.from = V3(pos.x + 60, pos.y + 55, pos.z - 40); mail.t = 0; mail.x = p.x; mail.z = p.z; guest = neighbor(k); if (guest) { guest.home = g; guest.mood = 'warm'; guest.say = [HOMES[k].ask]; guest.near = false; } X.view(Math.atan2(pos.x - (p.x + g.x) / 2, pos.z - (p.z + g.z) / 2)); }
    X.mailLetter.visible = true; busy(false); hud(); say(k === 13 ? '마지막 입주 신청서가 왔어요' : `${k}번 이웃, ${HOMES[k].who}`, !G.n ? '옆에 가면 이야기를 들을 수 있어요. 준비되면 새 집을 찾아 주세요.' : '이야기를 듣고, 새 집을 찾아 주세요.', '새 집 찾기', ask);
  }

  // ---------- 지도: 섬 고르기 → 빈집이 없으면 어떻게 할지 고르기 ----------
  const opts = list => { const o = $('#mapopt'); o.innerHTML = ''; o.hidden = !list; for (const [t, f] of list ?? []) { const b = document.createElement('button'); b.className = 'alt'; b.textContent = t; b.onclick = () => f(b); o.append(b); } };
  const lockMap = () => { for (const c of $('#ring').querySelectorAll('button')) c.disabled = true; };
  const shake = el => { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); tone(196, 0, 0.07, 0.5); };
  async function ask() {
    if (G.state !== 'seek') return; const k = KEYS[G.n], S = HOMES[k], run = X.run(), life = G.run; G.state = 'ask'; busy(true); X.stopNext(); if (k === 13) { await talk('종이학 우체국장', LAST); if (life !== G.run) return; }
    [5, 7, 9].forEach((s, i) => tone(SCALE[s], i * 0.09, 0.07)); const {h, at} = nextSpot(k), num = T[h] ?? [];
    $('#map').hidden = false; $('#mapgo').hidden = true; $('#mapq').textContent = `${k}번 ${S.who}의 집은 몇 번 섬일까요?`; $('#mapm').textContent = `${k} ÷ ${B}의 나머지가 섬 번호예요. 섬을 눌러 보세요.`;
    X.drawMap(k, (i, b) => {
      if (i !== h) { shake(b); $('#mapm').textContent = k < B ? `${k}은(는) 7보다 작아서 7로 나누면 ${k}이(가) 그대로 남아요.` : `${k} = 7 × ${Math.floor(k / B)} + ? 남는 수를 찾아 보세요.`; return; }
      tone(659, 0, 0.08); tone(784, 0.1, 0.08); lockMap(); cell(h).classList.add('hit');
      if (at < SLOTS) return found(num.length ? `${num[0]}번 이웃이 먼저 살고 있지만, 둘째 집이 비어 있어요.` : `${k} % ${B} = ${h}, ${ORD[at]} 집이 비어 있어요.`, `${h}번 ${ISLE_NAME[h]} ${ORD[at]} 집`);
      $('#mapq').textContent = `${h}번 섬은 집 두 채가 모두 찼어요. 어떻게 할까요?`; $('#mapm').textContent = `${num.join('번, ')}번 이웃이 살고 있어요. 충돌!`; tone(220, 0, 0.09, 0.5); tone(233, 0.02, 0.07, 0.5);
      opts([[`${(h + 1) % B}번 섬으로 보내기`, b2 => { shake(b2); b2.disabled = true; $('#mapm').textContent = `그건 첫째 날 쓴 방법이에요. ${(h + 1) % B}번 섬에 보내면 나중에 ${(h + 1) % B}번 섬에 살 이웃까지 밀려나요. 오늘은 제 섬에 살게 해 주기로 했어요.`; }],
        [`${h}번 섬 뒤에 부속 섬 짓기`, () => { opts(null); const c = cell(h), more = document.createElement('span'); more.className = 'rooms more new'; more.innerHTML = `<i class="on">${k}</i><i></i>`; c.append(more); [4, 5, 7, 9].forEach((s, i) => tone(SCALE[s], i * 0.1, 0.08)); found('부속 섬을 다리로 이으면, 다른 섬은 그대로 두고 자리를 늘릴 수 있어요.', `${h}번 ${ISLE_NAME[h]}의 부속 섬`); }]]);
    });
    if (run !== X.mapRun()) return; const w = $('#who2'); if (w) w.textContent = S.who;
    function found(msg, where) { $('#mapq').textContent = `${where}으로 가요`; $('#mapm').textContent = msg; const g = $('#mapgo'); g.hidden = false; g.textContent = k === 13 ? '집 보러 출발하기' : '이웃 태우고 출발하기'; g.onclick = depart; g.focus({preventScroll: true}); }
  }
  function depart() {
    const k = KEYS[G.n], S = HOMES[k], {h, at} = nextSpot(k), f = lots[h][at], s = spots[h]; $('#map').hidden = true; busy(false); G.at = h; G.state = 'carry'; X.mailLetter.visible = false; X.beam.visible = X.trail.visible = true; if (guest) { guest.home = null; guest.near = false; }
    if (at < SLOTS) { stage = 'home'; homes.goal = f.at(10.2, 0); const m = hosts[S.meet]; set(m, f.at(11.2, 8.5), f.side + Math.PI); m.lock = true; m.mood = 'sad'; m.near = false; }
    else { stage = 'full'; const a = annexOf(h).q; homes.goal = {x: s.x + a.c * 14.5, z: s.z + a.d * 14.5}; }
    light(); hud(); say(homes.who(), `${h}번 ${ISLE_NAME[h]}. ${X.mobile ? '날기 버튼을 누르고 있으면 떠올라요.' : 'Space를 누르고 있으면 날아올라요.'} 빛을 따라가요.`, '바람 타고 가기', X.glide);
  }
  const light = () => { const g = homes.goal; X.beam.position.set(g.x, floorAt(g.x, g.z), g.z); };
  // 광장의 큰 나무를 돌아서 집 앞까지 가는 길. {x, z, next}로 이어짐
  function path() {
    const g = homes.goal, list = []; if (!g) return null; const an = annexOf(G.at);
    if (stage === 'cross') { const p = an.on(0), q = an.on(1); if ((pos.x - q.x) * an.q.c + (pos.z - q.z) * an.q.d < 0) list.push({x: p.x, z: p.z}, {x: q.x + an.q.c * 1.5, z: q.z + an.q.d * 1.5}); }
    else { const s = spots[G.at], a0 = Math.atan2(pos.z - s.z, pos.x - s.x), da = wrap(Math.atan2(g.z - s.z, g.x - s.x) - a0), n = Math.ceil(Math.abs(da) / 0.7); for (let i = 0; i < n; i++) { const a = a0 + da * i / n; list.push({x: s.x + Math.cos(a) * 7.4, z: s.z + Math.sin(a) * 7.4}); } }
    list.push(g); return list.reduceRight((next, p) => ({x: p.x, z: p.z, next}), null);
  }
  function arrive() { if (stage === 'full') build(); else settle(); }
  function stop() { X.land(); vel.set(0, 0, 0); caption(''); X.beam.visible = X.trail.visible = false; busy(true); X.stopNext(); plane.visible = false; }
  const aim = (h, s = 0.9) => { const a = V3().copy(pos), b = V3(h.x, 0, h.z); b.y = floorAt(b.x, b.z); return tween(s, t => { pos.lerpVectors(a, b, t * t * (3 - 2 * t)); vel.set(0, 0, 0); }); };

  // ---------- 부속 섬 짓기 ----------
  async function build() {
    const run = G.run, k = KEYS[G.n], S = HOMES[k], h = G.at, an = annexOf(h), q = an.q, s = spots[h], c = guest, p = (r, t) => ({x: s.x + q.c * r - q.d * t, z: s.z + q.d * r + q.c * t}); G.state = 'scene'; stop();
    const out = Math.atan2(q.c, q.d), side = Math.atan2(-q.d, q.c); c.lock = true; c.mood = 'sad'; move(c, p(15.6, 0.9), 0.8); c.ry = side + Math.PI; X.face(side); homes.cine = pair(p, 15.6); await aim(p(15.6, -0.9)); if (run !== G.run) return;
    for (const [who, line] of S.full) { await talk(who, [line]); if (run !== G.run) return; }
    // 섬이 구름에서 솟고, 집과 나무가 자라고, 다리가 이어지는 장면
    c.mood = 'warm'; c.ry = out; X.face(out); let u = 0; const mid = an.mid; caption('1번 섬 뒤에 부속 섬을 이어 붙여요'.replace('1번', h + '번')); [131, 196, 262, 330, 392].forEach((f, i) => tone(f, i * 0.5, 0.07, 5, 'triangle', 0.8)); let bell = 0;
    homes.cine = {k: 2.2, cut: true, focus: mid, f: (e, l) => { const a = q.a + 1.62 - u * 0.75, d = 56 - smoothstep(u, 0.5, 1) * 14; e.set(mid.x + Math.cos(a) * d, an.y + 9 + smoothstep(u, 0, 0.5) * 7, mid.z + Math.sin(a) * d); l.set(mid.x + q.c * 6, an.y - 4 + smoothstep(u, 0.1, 0.5) * 5, mid.z + q.d * 6); }};
    await tween(X.calm ? 0.6 : 11, t => { u = t; an.set(t); const pl = Math.floor((t - 0.58) / 0.022); if (t > 0.58 && pl > bell && bell < 15) { bell = pl; tone(SCALE[bell % 10], 0, 0.05, 1.4); } }); if (run !== G.run) return; an.set(1); showSigns(); [5, 7, 8, 9].forEach((n, i) => tone(SCALE[n], i * 0.12, 0.08, 3)); await wait(1.4); if (run !== G.run) return;
    caption(''); homes.cine = null; c.lock = false; stage = 'cross'; homes.goal = lots[h][T[h].length].at(10.2, 0); const m = hosts[S.meet], far = an.on(0.02); set(m, far, out); m.lock = true; m.mood = 'sad'; m.near = false; c.say = [S.cross]; c.near = false; X.view(out + Math.PI); G.state = 'carry'; X.beam.visible = X.trail.visible = true; light(); busy(false); say('부속 섬이 생겼어요!', '다리를 건너 새 집으로 가요.', '다리 건너기', () => X.walkTo(path()));
  }
  // 두 사람을 옆에서 잡는 카메라. 뒤로 집과 문패가 보임
  const pair = (at, r) => { let t = 0; return {tight: true, back: 0, f(e, l, dt) { t += dt; const o = homes.cine.back, a = at(r - 5.1 - o * 4 - (innerWidth < innerHeight ? 1.6 : 0), -1.3 + t * 0.05 - o * 5.5), m = at(r + 0.2 + o * 3, o * 0.6), y = floorAt(m.x, m.z); e.set(a.x, y + 1.62 + o * 3.4, a.z); l.set(m.x, y + 1.0 + o * 1.5, m.z); }}; };

  // ---------- 입주 ----------
  async function settle() {
    const run = G.run, k = KEYS[G.n], S = HOMES[k], {h, at} = nextSpot(k), f = lots[h][at], an = at >= SLOTS ? annexOf(h) : null, c = guest, m = hosts[S.meet], dog = S.meet === 3; G.state = 'scene'; stop(); here = f;
    if (c) { c.lock = true; c.mood = 'warm'; c.ry = f.side; move(c, f.at(11.6, -0.85), 0.8); } homes.cine = pair(f.at, 11.6); X.face(f.side); if (!an) set(m, f.at(11.2, 7.5), f.side + Math.PI);
    if (S.friends) [[folk[15], 12.6, 2.6], [hosts[3], 12.0, 3.4], [folk[1], 13.0, 4.2], [hosts[1], 12.4, 5.0]].forEach(([q, r, t]) => { set(q, f.at(r, t), f.side + Math.PI); q.lock = true; q.mood = 'glad'; q.away = true; });
    await aim(c ? f.at(11.2, -2.6) : f.at(11.6, -0.85)); if (run !== G.run) return;
    for (const [i, [who, line]] of S.lines.entries()) {
      if (i === S.come) { const s = an ? 3.2 : 1.7; m.mood = 'warm'; if (dog) { m.ry = Math.atan2(f.at(11.6, 0.9).x - m.x, f.at(11.6, 0.9).z - m.z); for (let j = 0; j < 9; j++) tone(140, j * 0.3, 0.05, 0.12, 'triangle', 0.005); } move(m, f.at(11.6, 0.9), s, dog ? 0.3 : 0.12).then(() => { if (m.lock) m.ry = f.side + Math.PI; if (dog) { tone(523, 0, 0.06, 0.2, 'triangle'); tone(494, 0.16, 0.06, 0.2, 'triangle'); } }); }
      if (dog && who === S.mate && c) c.mood = 'glad'; await talk(who, [line]); if (run !== G.run) return;
    }
    // 문패에 번호를 달고 집에 불이 켜짐
    const r = chainPut(T, k, B); G.steps += chainFind(T, k, B).path.length; showSigns(); G.n++; G.state = 'bloom'; if (c) c.mood = 'glad'; m.mood = 'glad'; hud(); homes.save(); X.save(); const p = f.at(11.6, 0), P = U.uPulse.value, h0 = X.hour(); P.set(p.x, p.z, 0, 0); [4, 5, 7, 9, 8].forEach((n, i) => tone(SCALE[n], i * 0.14, 0.08, 3));
    caption(`${k}번 문패를 달았어요. ${h}번 섬 ${r.at < SLOTS ? ORD[r.at] + ' 집' : '부속 섬 ' + ORD[r.at - SLOTS] + ' 집'}`); const cine = homes.cine; cine.tight = false; cine.k = 1.6;
    await tween(3.4, t => { cine.back = smoothstep(t, 0, 0.7); P.z = t * 46; P.w = Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.6; X.hour(lerp(h0, G.n, smoothstep(t, 0, 1) * 0.6)); }); if (run !== G.run) return; P.w = 0;
    await flourish(h, r.at, lerp(h0, G.n, 0.6)); if (run !== G.run) return;
    P.w = 0; caption(''); if (k !== 13) settled(k); else { m.say = [S.mateSay]; m.lock = false; } if (c) guest = null; next();
  }

  // ---------- 이웃이 늘어 섬이 넓어지고 꾸며짐: 바깥에서 새 땅을 내려다보다가 광장으로 다가가고, 마을로 넘어가 줄등이 걸리는 것을 봄 ----------
  async function flourish(i, n, h0) {
    const run = G.run, plot = plotOf(i, n), an = annexOf(i), s = isles[i], more = X.mobile ? '' : ' (Space를 누르고 있으면 빨리)', y = floorAt(s.x, s.z), at = V3(s.x, y, s.z); let u = 0, bell = 0, town = false; const CUT = 0.72; if (!plot && !an) return;
    if (plot) {
      const q = plot.q, sd = q.n ? -1 : 1, R = Math.hypot(q.x - s.x, q.z - s.z), a0 = q.a + sd * 0.62, far = V3(s.x + Math.cos(a0) * (R + 62), y + 44, s.z + Math.sin(a0) * (R + 62)), near = V3(s.x + Math.cos(q.a + sd * 0.20) * (R + 25), q.y + 13, s.z + Math.sin(q.a + sd * 0.20) * (R + 25)), mid = V3(lerp(s.x, q.x, 0.72), y, lerp(s.z, q.z, 0.72));
      homes.cine = {k: 2.4, cut: true, focus: mid, f(e, l) { if (u > CUT) { if (!town) { town = true; this.cut = true; this.focus = at; } const b = spots[i].home + 0.34 - (u - CUT) * 0.9, d = 25 - (u - CUT) * 14; e.set(s.x + Math.cos(b) * d, y + 6.5 + (u - CUT) * 5, s.z + Math.sin(b) * d); l.set(s.x, y + 5.2, s.z); return; } const m = smoothstep(u, 0.30, CUT); e.lerpVectors(far, near, m); l.set(lerp(q.x, s.x, 0.25 - m * 0.10), q.y + 1 + m * 2, lerp(q.z, s.z, 0.25 - m * 0.10)); }};
      caption(`이웃이 늘어서 ${ISLE_NAME[i]}이 넓어져요` + more); [98, 131, 196, 262].forEach((f, k) => tone(f, k * 0.45, 0.08, 5, 'triangle', 1));
    } else {
      const m = an.mid; homes.cine = {k: 1.6, cut: true, focus: m, f(e, l) { const a = an.q.a + 1.0 - u * 0.6, d = 48 - u * 10; e.set(m.x + Math.cos(a) * d, an.y + 15, m.z + Math.sin(a) * d); l.set(m.x + an.q.c * 6, an.y + 2, m.z + an.q.d * 6); }}; caption('부속 섬에도 줄등과 깃발이 걸렸어요' + more);
    }
    let said = false, lit = false; await tween(X.calm ? 0.6 : plot ? 14 : 6, t => { u = t; plot ? plot.set(t, true) : dress(i, t); if (plot && t > 0.46 && !said) { said = true; caption(`새 땅에 ${plot.name}이 생겼어요`.replace('정자이', '정자가')); } if (plot && town && !lit) { lit = true; caption(n ? '마을에 줄등과 깃발이 더 걸렸어요' : '마을에도 줄등과 깃발이 걸려요'); } growth.shower(plot ? at : V3(an.x, an.y, an.z), clamp((t - (plot ? 0.62 : 0.5)) / 0.38, 0, 1)); const b = Math.floor((t - 0.5) / 0.04); if (t > 0.5 && b > bell && bell < 12) { bell = b; tone(SCALE[(bell * 2) % 10], 0, 0.05, 2); } X.hour(lerp(h0, G.n, t)); }); if (run !== G.run) return;
    plot ? plot.set(1) : dress(i, 1); X.reland(); growth.shower(at, 0); await wait(0.9);
  }

  // ---------- 집들이 초대장: 찾을 때 두드리는 문 수 ----------
  async function party() {
    const life = G.run; X.run(); G.state = 'ask'; busy(true); homes.cine = null; $('#map').hidden = false;
    for (const [n, k, max] of [[0, 15, 3], [1, 10, 4]]) {
      X.drawMap(k, null); $('#who2').textContent = HOMES[k].who; $('#mapgo').hidden = true; const path = chainFind(T, k, B).path, old = probeSteps[k];
      $('#mapq').textContent = `${k}번 ${HOMES[k].who} 집은 문을 몇 번 두드려야 찾을까요?`; $('#mapm').textContent = n ? '이번에는 이 이웃이에요. 제 섬 첫째 집부터 차례로 문패를 확인해요.' : `${PARTY}. ${k} % ${B} = ${k % B}번 섬에 가서, 첫째 집부터 차례로 문패를 확인해요.`;
      const got = await new Promise(r => opts(Array.from({length: max}, (_, i) => [`${i + 1}번`, () => r(i + 1)]))); if (life !== G.run) return; opts(null); cell(k % B).classList.add('hit');
      for (const [i, q] of path.entries()) { const e = $(`#ring [data-k="${q}"]`); e.classList.add('knock'); tone(180, 0, 0.12, 0.1, 'triangle', 0.004); tone(180, 0.16, 0.12, 0.1, 'triangle', 0.004); $('#mapm').textContent = `똑똑, ${i + 1}번째 문. ${q}번 집이에요.` + (q === k ? ' 찾았다!' : i === SLOTS - 1 ? ' 다리를 건너 부속 섬으로 가요.' : ' 다음 집으로 가요.'); await wait(1.5); if (life !== G.run) return; if (q !== k) e.classList.replace('knock', 'miss'); }
      [5, 7, 8].forEach((s, i) => tone(SCALE[s], i * 0.1, 0.08)); $('#mapq').textContent = `${got === path.length ? '맞았어요!' : '함께 세어 보니'} 문을 ${path.length}번 두드렸어요`;
      $('#mapm').textContent = n ? `첫째 날에는 다른 번호에 밀려나서 편지함을 ${old}곳이나 확인해야 했어요. 오늘은 제 섬에 있으니 바로 찾아요.` : `부속 섬이 길어질수록 더 많이 두드려야 해요. 체이닝에서는 이 줄의 길이가 찾는 시간이에요.`;
      await new Promise(r => { const g = $('#mapgo'); g.hidden = false; g.textContent = n ? '집들이 시작하기' : '다음 초대장'; g.onclick = r; }); if (life !== G.run) return;
    }
    $('#map').hidden = true; finish();
  }
  const probeSteps = (() => { const Q = Array(B).fill(null), out = {}; for (const k of KEYS) { const r = probe(Q, k, B, 'lin'); Q[r.at] = k; out[k] = r.path.length; } return out; })(); // 첫째 날(선형 탐사)에 확인한 편지함 수
  async function finish() {
    const run = G.run, an = annexes[0], mid = an.mid, a0 = an.q.a + 1.5; let t = 0; G.state = 'over'; X.lamps.m.visible = true; X.lamps.u.uRise.value = 0; for (const [k, i] of [[15, 3], [1, 1]]) { settled(k); hosts[i].away = false; }
    homes.cine = {k: 1.2, cut: true, focus: mid, f: (e, l, dt) => { t += dt; const a = a0 - t * 0.035, d = innerWidth < innerHeight ? 104 : 62; e.set(mid.x + Math.cos(a) * d, an.y + d * 0.27, mid.z + Math.sin(a) * d); const o = innerWidth < innerHeight ? 5 : -8; l.set(mid.x + an.q.c * o, an.y + 5, mid.z + an.q.d * o); }}; caption('섬마다 창문에 불이 켜지고, 집들이가 시작됐어요'); await wait(8); if (run !== G.run) return; caption('');
    const now = k => chainFind(T, k, B).path.length, sum = f => KEYS.reduce((s, k) => s + f(k), 0), row = (name, f) => `<tr><th>${name}</th>${KEYS.map(k => `<td${probeSteps[k] !== now(k) ? ' class="d"' : ''}>${f(k)}</td>`).join('')}<td><b>${sum(f)}</b></td></tr>`;
    $('#endh').textContent = ENDING2; $('#result').textContent = '모두를 한 번씩 찾아갈 때 문패를 확인하는 횟수예요.'; $('#table').innerHTML = `<table><tr><th>이웃 번호</th>${KEYS.map(k => `<td>${k}</td>`).join('')}<td>모두</td></tr>${row('첫째 날 (선형 탐사)', k => probeSteps[k])}${row('둘째 날 (체이닝)', now)}</table>`; $('#table').hidden = false; $('#day2').hidden = true; $('#again').textContent = '둘째 날 다시 하기';
    $('#lesson').textContent = '충돌한 이웃을 제 섬에 이어 붙이는 방법이 체이닝이에요. 다른 번호 때문에 밀려나지 않아서 10번과 13번을 바로 찾아요. 대신 집을 더 지어야 하고, 한 섬에만 몰리면 다리를 계속 건너야 해요.'; $('#end').hidden = false;
  }
  $('#stay').addEventListener('click', () => { homes.cine = null; });

  // ---------- 매 순간 ----------
  const at = V3(); let flew = 0;
  function update(dt, time) {
    clock = time; growth.update(time); for (const m of [...moves]) { m.t = Math.min(1, m.t + dt / m.s); const e = m.t * m.t * (3 - 2 * m.t); m.c.x = lerp(m.from.x, m.to.x, e); m.c.z = lerp(m.from.z, m.to.z, e); m.c.m.root.position.set(m.c.x, floorAt(m.c.x, m.c.z) + Math.abs(Math.sin(m.t * m.s * 9)) * m.hop * (m.t < 1), m.c.z); if (m.t >= 1) { moves.splice(moves.indexOf(m), 1); m.done(); } }
    if (G.ch !== 2) return; const c = guest; if (!c || !['seek', 'ask', 'carry'].includes(G.state)) { plane.visible = false; return; } const p = c.m.root.position;
    if (G.state !== 'carry') { // 종이비행기를 타고 내려와서 기다림
      if (c.home) { const e = 1 - (1 - mail.t) ** 3, y = floorAt(c.home.x, c.home.z), a = mail.t < 1; p.set(lerp(mail.from.x + 7, c.home.x, e), lerp(mail.from.y - 3, y, e), lerp(mail.from.z + 5, c.home.z, e)); c.x = p.x; c.z = p.z; c.ry = a ? Math.atan2(c.home.x - mail.from.x, c.home.z - mail.from.z) : here ? here.out + Math.PI : c.ry; plane.visible = a; plane.position.copy(p); plane.position.y -= 0.02; plane.rotation.set(0.1, c.ry, Math.sin(time * 2) * 0.08); } return;
    }
    const air = X.air(), a = X.heading(), b = air ? -0.6 : 1.9, w = air ? 3 : 1.1, sx = Math.sin(a), sz = Math.cos(a); at.set(pos.x - sx * b + sz * w, 0, pos.z - sz * b - sx * w); const gy = floorAt(at.x, at.z, pos.y + 2); if (!air && gy < pos.y - 4) at.set(pos.x - sx * b, 0, pos.z - sz * b); at.y = air ? pos.y + 0.2 + Math.sin(time * 1.7) * 0.25 : Math.max(floorAt(at.x, at.z, pos.y + 2), pos.y - 1.5);
    flew = lerp(flew, air ? 1 : 0, 1 - Math.exp(-dt * 6)); const k = 1 - Math.exp(-dt * (air ? 5 : 4.5)), ox = p.x, oz = p.z, far = p.distanceTo(at) > 60; if (far) p.copy(at); else p.lerp(at, k); if (!air) p.y = Math.max(p.y, floorAt(p.x, p.z, pos.y + 2)); const v = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-3); if (!air && v > 1.2) p.y += Math.abs(Math.sin(time * 11)) * 0.06; c.x = p.x; c.z = p.z; if (v > 0.8) c.ry += wrap(Math.atan2(p.x - ox, p.z - oz) - c.ry) * Math.min(1, dt * 7);
    plane.visible = flew > 0.05; plane.scale.setScalar(Math.max(0.01, flew)); plane.position.copy(p); plane.position.y -= 0.03; plane.rotation.set(-clamp(vel.y * 0.02, -0.4, 0.4), c.ry, Math.sin(time * 1.3) * 0.1);
  }
  homes.table = () => T; return homes;
}
