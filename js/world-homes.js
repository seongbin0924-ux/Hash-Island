// 둘째 날 "이사하는 날": 체이닝. 섬(버킷)마다 집은 한 채. 번호 % 7 섬에 살고, 집이 차 있으면 그 섬 뒤에 부속 섬(체인)을 이어 붙인다.
// 첫 장면(어린나무가 큰 나무로 자람, 8번 이사) → 이사 세 번(15, 10, 13 = 삽입) → 가족이 찾아옴 일곱 번(첫 집부터 문패 확인 = 탐색)
// 자리는 js/hashing.js의 chainPut(), 찾을 때 두드리는 문은 chainFind()로만 구한다. 글은 world-story2.js, 부속 섬 모양은 world-annex.js
import * as THREE from 'three';
import {probe, chainPut, chainFind} from './hashing.js';
import {B, U, isles, spots, angle, ANNEX, DOOR} from './world-map.js';
import {TINT, YOUNG} from './world-flora.js';
import {person} from './world-cast.js';
import {buildAnnex, doorSign, paperPlane} from './world-annex.js';
import {buildGrowth} from './world-grow.js';
import {KEYS, ISLE_NAME} from './world-story.js';
import {VISTA2, REASON2, FAMILY, LAST, HOSTS, HOMES, ENDING2} from './world-story2.js';

const {lerp, clamp, smoothstep} = THREE.MathUtils, V3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), wrap = a => Math.atan2(Math.sin(a), Math.cos(a)), $ = s => document.querySelector(s), ease = t => t * t * (3 - 2 * t);
const BASE = [1, 4, 5, 8]; // 첫 장면에서 이미 제 섬에 사는 분들
const PLAN = [...[15, 10, 13].map(k => ({k, move: true})), ...[4, 5, 10, 1, 8, 15, 13].map(k => ({k}))], TOTAL = PLAN.length, MOVES = PLAN.filter(p => p.move).length;
const ORD = ['첫 번째', '두 번째', '세 번째'];

export function buildHomes(X) {
  const {G, scene, hosts, pos, vel, mail, tween, wait, talk, say, caption, busy, tone, SCALE, hud, cell, floorAt} = X;
  // 집 앞 좌표: at(r, t)에서 r이 클수록 문에 가깝고 t는 옆으로
  const frame = (ox, oz, ux, uz) => ({ux, uz, at: (r, t = 0) => ({x: ox + ux * r - uz * t, z: oz + uz * r + ux * t}), out: Math.atan2(ux, uz), side: Math.atan2(-uz, ux)});
  const annexes = []; for (const q of ANNEX) annexes.push(buildAnnex(scene, X.under, X.solids, q, q.n ? annexes[annexes.length - 1].y : null));
  const annexOf = (i, n) => annexes.find(a => a.q.i === i && a.q.n === n), chainOf = i => annexes.filter(a => a.q.i === i); // n: 체인에서 몇 번째 부속 섬인지
  // 섬마다 집 자리: 0은 원래 섬의 집, 1부터는 부속 섬의 집
  const lots = isles.slice(0, B).map((_, i) => { const s = spots[i], a = angle(i) + DOOR[0]; return [frame(s.x, s.z, Math.cos(a), Math.sin(a)), ...chainOf(i).map(an => { const h = an.houses[0]; return frame(h.x + h.u[0] * 17.2, h.z + h.u[1] * 17.2, -h.u[0], -h.u[1]); })]; });
  const signs = lots.map((list, i) => list.map((f, n) => { const p = f.at(13.4, 2.1); return doorSign(scene, p.x, n ? annexOf(i, n - 1).y - 0.1 : floorAt(p.x, p.z), p.z, f.out + Math.PI, TINT[i]); }));
  const growth = buildGrowth(scene, X.renderer, X.flora, X.solids), plots = Object.values(growth.plots).flat();
  // 부속 섬은 벚꽃 섬의 종이등으로 꾸밈
  const party = annexes.map(an => growth.deco(an.q.i, 0, [[0.6, -2.6], [0.6, 2.6], [6.2, -2.4], [6.2, 2.4], [10.6, -3.2], [10.6, 3.2]].map(([u, v]) => { const p = an.at(u, v); return {...p, y: an.y - 0.12, ry: Math.atan2(-an.q.c, -an.q.d)}; })));
  const plane = paperPlane(scene); plane.visible = false;
  let T = Array(B).fill(null), folk = {}, no = 0, guest = null, moves = [], stage = '', here = null, film = false, doors = [], di = 0, guess = 0; // no: 몇 번째 일까지 마쳤는지, doors: 찾을 때 두드릴 문들
  const bori = X.bori, dogOut = f => f.at(22.2, 0), boriCamp = () => { const f = lots[1][2], p = f.at(13.2, 4.7); return {...p, ry: f.out + Math.PI - 0.6}; }; // 보리의 동작과 살림(js/world-dog.js). dogOut: 집 뒤
  const homes = {cine: null, goal: null, total: TOTAL}, now = () => PLAN[Math.min(no, TOTAL - 1)];

  // ---------- 사는 분들 ----------
  const lotOf = k => lots[k % B][T[k % B].indexOf(k)], hostOf = k => hosts[HOSTS[k].host], met = k => PLAN.findIndex(p => !p.move && p.k === k) < no;
  const set = (c, p, ry) => { c.x = p.x; c.z = p.z; if (ry != null) c.ry = ry; c.m.root.position.set(p.x, floorAt(p.x, p.z), p.z); };
  function neighbor(k) { const S = HOMES[k]; if (!S.look) return null; if (!folk[k]) folk[k] = X.stand(person(S.look), 0, 0, 0, {name: S.who, say: [S.ask], key: k}); const c = folk[k]; c.off = false; return c; }
  function move(c, to, s, hop = 0.12) { return new Promise(done => { moves.push({c, from: {x: c.x, z: c.z}, to, s, t: 0, hop, done}); }); }
  function settled(k) { // 제 집 앞에 서 있는 모습. 가족이 찾아온 뒤에는 둘이 함께
    const S = HOMES[k], f = lotOf(k), m = hostOf(k), both = met(k); set(m, f.at(11.6, 0.9), f.out + Math.PI); m.say = [both ? S.mateSay : HOSTS[k].wait]; m.line = 0; m.mood = both ? 'glad' : 'warm'; m.lock = m.away = false;
    if (k === 15) { m.fond = m.carry = null; if (both) set(m, f.at(11.05, 0.12), f.side + Math.PI); else { const e = annexOf(1, 1).on(0.8); m.ry = Math.atan2(e.x - m.x, e.z - m.z); } bori.rest(both ? 'lap' : 'guard'); }
    const c = both ? neighbor(k) : null; if (c) { set(c, f.at(11.6, -0.85), f.out + Math.PI); c.say = [S.say]; c.line = 0; c.mood = 'glad'; c.lock = c.away = false; }
  }
  // 아직 밀려난 섬에 사는 분(첫째 날 자리 그대로)
  const astray = i => PLAN.filter((p, n) => p.move && (n > no || n === no && G.state !== 'carry' && G.state !== 'scene') && HOSTS[p.k].host === i).map(p => p.k);

  Object.assign(homes, {
    floor: (x, z, y) => annexes.reduce((f, a) => Math.max(f, a.floor(x, z, y)), growth.floor(x, z, y)),
    nums: i => [...T[i] ?? [], ...astray(i)].join(' · '), key: () => now().k,
    rooms(i) { const own = T[i] ?? [], row = own.length ? own : [null], away = astray(i); return row.map((k, n) => `<span class="rooms${n ? ' more' : ''}">${k == null ? away.length ? `<i class="away">${away[0]}</i>` : '<i></i>' : `<i class="on" data-k="${k}">${k}</i>`}</span>`).join(''); },
    who: () => stage === 'cross' ? '다리 건너 새집으로' : now().move ? `${HOSTS[now().k].who}의 새집으로` : now().k === 13 ? '13번 집에 가는 길' : `${now().k}번 집을 찾는 길`,
    save() { try { localStorage.setItem('hashisland.move', JSON.stringify({n: no})); } catch { /* 저장이 막힌 곳 */ } },
    saved() { try { return JSON.parse(localStorage.getItem('hashisland.move'))?.n ?? 0; } catch { return 0; } },
    clear() { // 첫째 날의 모습으로 돌아감
      T = Array(B).fill(null); no = 0; guest = null; film = false; for (const m of moves.splice(0)) m.done(); homes.cine = null; homes.goal = null; stage = ''; plane.visible = false; annexes.forEach((a, n) => { a.set(0); party[n].set(0); }); growth.clear(); X.reland(); for (const l of signs) for (const s of l) { s.g.visible = false; s.set(null); } for (const k in folk) { folk[k].off = true; folk[k].m.root.visible = false; }
    },
    reset(n) { // n번째 일까지 마친 모습. 섬은 다 넓어졌고 나무도 다 자람
      for (const m of moves.splice(0)) m.done(); film = false; plane.visible = false; homes.cine = homes.goal = null; stage = ''; here = null; no = n; T = Array(B).fill(null); const keys = [...BASE, ...PLAN.slice(0, Math.min(n, MOVES)).map(p => p.k)]; for (const k of keys) chainPut(T, k, B);
      annexes.forEach((a, m) => { const on = (T[a.q.i]?.length ?? 0) > a.q.n + 1 ? 1 : 0; if (a.up !== on) a.set(on); party[m].set(on); }); for (const p of plots) p.set(1); for (const g of X.giants) { g.tall(1); g.size = 1; } X.reland(); showSigns(); if (keys.includes(15)) bori.camp(boriCamp()); for (const k of keys) settled(k);
      G.steps = PLAN.slice(0, n).reduce((s, p) => s + (p.move ? 0 : chainFind(T, p.k, B).path.length), 0); mail.x = 1.9; mail.z = 1.2; guest = null;
      if (n < TOTAL) { guest = caller(PLAN[n]); if (guest) set(guest, {x: 4.4, z: 0.6}, 0); }
    },
    // 정우를 따라다니는 어머니. undefined면 첫째 날 자리, null이면 보이지 않음
    granny() { if (T[3]?.includes(10)) { const f = lots[3][0], p = f.at(11.9, 2.9); return {...p, ry: f.out + Math.PI}; } return now().k === 10 && now().move && !film ? null : undefined; },
    prologue, next, ask, arrive, path, update,
    near: () => { const s = isles[G.at]; return Math.hypot(pos.x - s.x, pos.z - s.z) < s.R + 8 || zone(pos) > 0; },
  });
  function showSigns() { signs.forEach((l, i) => l.forEach((s, n) => { s.g.visible = !n || annexOf(i, n - 1).up >= 1; const k = T[i]?.[n] ?? null; if (s.g.userData.k !== k) s.set(k); })); }
  function caller(p) { const c = p.move ? hostOf(p.k) : neighbor(p.k); if (c) { c.say = [(p.move ? HOSTS : HOMES)[p.k].ask]; c.line = 0; c.mood = 'warm'; c.near = c.lock = c.away = false; if (p.k === 15 && p.move) { bori.reset(); c.carry = 'leash'; bori.act('leash'); } } return c; } // 이번에 데려다줄 손님

  // ---------- 첫 장면: 수십 년. 어린나무가 큰 나무로 자라고, 1번 섬 뒤로 부속 섬이 이어지고 8번이 이사 옴 ----------
  async function prologue() {
    const run = G.run, more = X.mobile ? '' : ' (Space를 누르고 있으면 빨리)', wide = innerWidth < innerHeight ? 1.45 : 1; film = true; let u = 0;
    // 첫째 날에 심은 어린 벚나무 곁 → 해가 몇 번 지나가는 동안 큰 나무로 자라며 물러남 → 나무가 다 자란 하늘 섬 전체. 땅이 솟는 모습은 부속 섬(체인)이 이어질 때만 보여 줌
    for (const p of plots) p.set(1); X.reland(); X.hour(0.5); for (const k of [1, 4, 5]) { chainPut(T, k, B); settled(k); } showSigns();
    const s1 = isles[1], y1 = floorAt(s1.x, s1.z), a1 = spots[1].home; let cut = -1;
    // u: 0→1. 키는 어린나무에서 다 큰 나무로, 꽃은 해마다 오므렸다가 다시 핌(세 번). 섬마다 조금씩 늦게 자라 전체 장면에서도 자라는 것이 보임
    const age = u => X.giants.forEach((g, i) => { const v = smoothstep(u, 0.10, i === 1 ? 0.60 : 0.72 + (i * 3 % 7) * 0.025); g.tall(lerp(YOUNG, 1, v)); g.size = 1 - 0.34 * Math.sin(v * Math.PI * 3) ** 2; }); age(0);
    homes.cine = {k: 1.6, cut: true, focus: V3(s1.x, y1, s1.z), f(e, l) {
      const n = u < 0.62 ? 0 : 1; if (n !== cut) { cut = n; this.cut = true; this.focus = n ? V3(0, 20, 0) : V3(s1.x, y1, s1.z); }
      if (n) { const v = (u - 0.62) / 0.38, a = 0.42 + v * 0.35, d = 300 * wide; e.set(Math.sin(a) * d - 20, 84 - v * 15, Math.cos(a) * d); l.set(-30, 34, -60); return; }
      const v = smoothstep(u, 0.08, 0.60), a = a1 + 0.3 - v * 0.45, d = lerp(34, 54, v) * wide; e.set(s1.x + Math.cos(a) * d, y1 + lerp(5, 9, v), s1.z + Math.sin(a) * d); l.set(s1.x, y1 + lerp(8, 17, v), s1.z); // 나무가 크는 것보다 적게 물러나야 집들과 견주어 커지는 것이 보임
    }};
    [131, 196, 262, 330, 392].forEach((f, i) => tone(f, i * 0.9, 0.07, 7, 'triangle', 0.8)); let line = -1, year = 0;
    await tween(14, t => {
      u = t; age(t); const y = clamp((t - 0.10) / 0.50, 0, 1); X.hour(0.5 + 4.5 * Math.sin(y * Math.PI * 2) ** 2); // 해가 두 번 기울었다가 다시 밝아 옴
      const k = Math.floor(y * 9); if (k > year) { year = k; tone(SCALE[k], 0, 0.05, 2.4); } const n = t < 0.62 ? 0 : 1; if (n !== line) { line = n; caption(VISTA2[n] + (n ? '' : more)); }
    }); if (run !== G.run) return; age(1); X.hour(0.5);
    // 8번: 2번 섬에서 1번 섬의 체인으로
    const k = 8, an = annexOf(1, 0), q = an.q, mid = an.mid, c = hostOf(k); u = 0; let near = 0, bell = 0; line = -1;
    homes.cine = {k: 2.2, cut: true, focus: mid, f: (e, l) => { const a = q.a + 1.62 - u * 0.75, d = lerp((56 - smoothstep(u, 0.5, 1) * 14) * wide, 25, near); e.set(mid.x + Math.cos(a) * d + q.c * near * 8, an.y + lerp(9 + smoothstep(u, 0, 0.5) * 7, 8, near), mid.z + Math.sin(a) * d + q.d * near * 8); l.set(mid.x + q.c * lerp(6, 13, near), an.y - 4 + smoothstep(u, 0.1, 0.5) * 5 + near, mid.z + q.d * lerp(6, 13, near)); }};
    [131, 196, 262, 330, 392].forEach((f, i) => tone(f, i * 0.5, 0.07, 5, 'triangle', 0.8));
    await tween(14, t => { u = t; an.set(smoothstep(t, 0.30, 0.40) * 0.1 + clamp((t - 0.34) / 0.62, 0, 1) * 0.9); const n = t < 0.17 ? 0 : t < 0.36 ? 1 : 2; if (n !== line) { line = n; caption(REASON2[n]); } const pl = Math.floor((t - 0.72) / 0.016); if (t > 0.72 && pl > bell && bell < 15) { bell = pl; tone(SCALE[bell % 10], 0, 0.05, 1.4); } }); if (run !== G.run) return;
    an.set(1); chainPut(T, k, B); showSigns(); const f = lotOf(k), to = f.at(11.6, 0.9), end = V3(to.x, floorAt(to.x, to.z), to.z), from = V3(lerp(end.x, spots[2].x, 0.22), end.y + 26, lerp(end.z, spots[2].z, 0.22)); plane.visible = true; plane.scale.setScalar(1); c.lock = true; c.mood = 'glad'; caption(REASON2[3]);
    await tween(5, t => { const e = 1 - (1 - t) ** 2.2, p = c.m.root.position; near = smoothstep(t, 0.1, 0.9); party[0].set(t); p.lerpVectors(from, end, e); c.x = p.x; c.z = p.z; c.ry = Math.atan2(end.x - from.x, end.z - from.z); plane.position.copy(p); plane.position.y -= 0.02; plane.rotation.set(0.1, c.ry, Math.sin(t * 9) * 0.08); }); if (run !== G.run) return;
    plane.visible = false; settled(k); [5, 7, 8, 9].forEach((n, i) => tone(SCALE[n], i * 0.12, 0.08, 3)); await wait(2.4); if (run !== G.run) return; caption('');
  }

  // 종이학이 다음 손님을 종이비행기에 태워 옴
  function next() {
    if (no >= TOTAL) { finish(); return; } const p = now(), k = p.k; G.n = no; G.state = 'seek'; stage = ''; homes.goal = null; homes.cine = null;
    if (here) { const p2 = here.at(9.2, -6.6), g = here.at(9.9, -4.0), eye = here.at(6.4, 3.6); mail.from = V3(pos.x + 60, pos.y + 55, pos.z - 40); mail.t = 0; mail.x = p2.x; mail.z = p2.z; guest = caller(p); if (guest) guest.home = g; X.view(Math.atan2(eye.x - pos.x, eye.z - pos.z)); } // 집이 등 뒤를 막지 않게 마당 쪽에서 다음 손님을 봄
    X.mailLetter.visible = true; busy(false); hud(); const S = p.move ? HOSTS[k] : HOMES[k];
    say(p.move ? `${k}번 ${S.who}, 이사하는 날` : k === 13 ? '마지막 손님이 있대요' : `${k}번 집을 찾아온 ${S.who}`, p.move ? '제 섬(버킷)을 찾아서 새집까지 데려다주세요.' : k === 13 ? '종이학에게 가서 이야기를 들어 보세요.' : '이야기를 듣고, 가족의 집을 찾아 주세요.', p.move ? '새집 찾기' : '집 찾기', ask);
  }

  // ---------- 지도: 섬 고르기 → 이사: 집이 차 있으면 어떻게 할지 / 찾기: 문을 몇 번 두드릴지 ----------
  const opts = list => { const o = $('#mapopt'); o.innerHTML = ''; o.hidden = !list; for (const [t, f] of list ?? []) { const b = document.createElement('button'); b.className = 'alt'; b.textContent = t; b.onclick = () => f(b); o.append(b); } };
  const shake = el => { el.classList.remove('no'); void el.offsetWidth; el.classList.add('no'); tone(196, 0, 0.07, 0.5); };
  async function ask() {
    if (G.state !== 'seek') return; const {k, move: mv} = now(), S = mv ? HOSTS[k] : HOMES[k], run = X.run(), life = G.run; G.state = 'ask'; busy(true); X.stopNext(); const first = no === MOVES ? FAMILY : no === TOTAL - 1 ? LAST : null; if (first) { await talk('종이학 우체국장', first); if (life !== G.run) return; }
    [5, 7, 9].forEach((s, i) => tone(SCALE[s], i * 0.09, 0.07)); const h = k % B, list = T[h] ?? [], full = list.length;
    $('#map').hidden = false; $('#mapgo').hidden = true; $('#mapq').textContent = mv ? `${k}번 ${S.who}의 제 섬은 몇 번일까요?` : `${k}번 집은 몇 번 섬에 있을까요?`; $('#mapm').textContent = `번호(키) ${k} ÷ ${B}의 나머지가 섬(버킷) 번호예요. 섬을 눌러 보세요.`;
    X.drawMap(k, (i, b) => {
      if (i !== h) { shake(b); $('#mapm').textContent = i === hostHome(k) && mv ? `거기는 첫째 날에 밀려나서 살던 섬이에요. ${k}을 7로 나눈 나머지를 다시 볼까요?` : k < B ? `${k}은(는) 7보다 작아서 7로 나누면 ${k}이(가) 그대로 남아요.` : `${k} = 7 × ${Math.floor(k / B)} + ? 남는 수를 찾아 보세요.`; return; }
      tone(659, 0, 0.08); tone(784, 0.1, 0.08); for (const c of $('#ring').querySelectorAll('button')) c.disabled = true; cell(h).classList.add('hit'); mv ? insert() : search();
    });
    if (run !== X.mapRun()) return; const w = $('#who2'); if (w) w.textContent = S.who;
    function insert() { // 삽입: 비어 있으면 그 집, 차 있으면 체인의 맨 뒤
      if (!full) return found(`${k} % ${B} = ${h}. ${S.free}`, `${h}번 ${ISLE_NAME[h]}으로 가요`, '함께 출발하기');
      $('#mapq').textContent = `충돌! ${h}번 섬(버킷)에는 ${list.join('번, ')}번이 살아요`; $('#mapm').textContent = '한 섬에 집은 한 채씩이에요. 어떻게 할까요?'; tone(220, 0, 0.09, 0.5); tone(233, 0.02, 0.07, 0.5); const nx = (h + 1) % B;
      opts([[`옆의 ${nx}번 섬으로 보내기`, b2 => { shake(b2); b2.disabled = true; $('#mapm').textContent = `첫째 날에 쓴 방법(선형 탐사)이에요. ${nx}번 섬에 보내면 나중에 ${nx}번 섬에 살 분까지 밀려나요.`; }],
        ['부속 섬(체인)을 하나 더 잇기', () => { opts(null); cell(h).insertAdjacentHTML('beforeend', `<span class="rooms more new"><i class="on">${k}</i></span>`); [4, 5, 7, 9].forEach((s, i) => tone(SCALE[s], i * 0.1, 0.08)); found('맨 뒤에 다리로 이으면, 다른 섬은 그대로 두고 자리를 늘릴 수 있어요.', `${h}번 섬 체인의 ${ORD[full]} 자리예요`, '함께 출발하기'); }]]);
    }
    function search() { // 탐색: 첫 집부터 차례로
      const old = probeSteps[k]; guess = 0; if (full === 1) return found(k === 10 ? `첫째 날에는 편지함을 ${old}곳이나 확인했죠. 오늘은 제 섬에 있으니 문 하나만 두드리면 돼요.` : '한 집뿐이라, 문 하나만 두드리면 돼요.', `${h}번 ${ISLE_NAME[h]}으로 가요`, k === 13 ? '집 보러 출발하기' : '함께 출발하기');
      $('#mapq').textContent = `문을 몇 번 두드려야 ${k}번을 찾을까요?`; $('#mapm').textContent = `${h}번 섬(버킷)에는 ${full}집이 줄지어 이어져 있어요. 늘 첫 집부터 차례로 문패를 확인해요.`;
      opts(list.map((_, i) => [`${i + 1}번`, () => { opts(null); guess = i + 1; found('짐작이 맞는지 직접 두드리며 세어 봐요.', `${guess}번이라고 짐작했어요`, '함께 출발하기'); }]));
    }
    function found(msg, title, go) { $('#mapq').textContent = title; $('#mapm').textContent = msg; const g = $('#mapgo'); g.hidden = false; g.textContent = go; g.onclick = depart; g.focus({preventScroll: true}); }
  }
  const hostHome = k => HOSTS[k].host;
  function depart() {
    const {k, move: mv} = now(), h = k % B, full = T[h]?.length ?? 0, m = hostOf(k); $('#map').hidden = true; busy(false); G.at = h; G.state = 'carry'; X.mailLetter.visible = false; X.beam.visible = X.trail.visible = true; if (guest) { guest.home = null; guest.near = false; } di = 0; doors = mv ? [] : chainFind(T, k, B).path;
    if (!mv) { stage = 'door'; homes.goal = lots[h][0].at(10.2, 0); const f = lotOf(k); set(m, k === 15 ? dogOut(f) : f.at(11.2, 7.5), f.side + Math.PI); m.lock = true; m.mood = 'sad'; m.near = false; if (k === 15) { bori.reset(); bori.act('sit'); } }
    else if (!full) { stage = 'home'; homes.goal = lots[h][0].at(10.2, 0); }
    else { stage = 'full'; const q = annexOf(h, full - 1).q; homes.goal = {x: q.at.x - q.c * 6, z: q.at.z - q.d * 6}; } // 새 다리를 놓을 곳: 지금 체인의 맨 끝
    light(); hud(); say(homes.who(), `${h}번 ${ISLE_NAME[h]}. ${X.mobile ? '날기 버튼을 누르고 있으면 떠올라요.' : 'Space를 누르고 있으면 날아올라요.'} 빛을 따라가요.`, '바람 타고 가기', X.glide);
  }
  const light = () => { const g = homes.goal; X.beam.position.set(g.x, floorAt(g.x, g.z), g.z); };
  // 체인에서 어디쯤인지: 0은 원래 섬, n은 n번째 부속 섬. on: 그 뒤로 나가는 다리 위
  const along = (an, p) => (p.x - an.q.at.x) * an.q.c + (p.z - an.q.at.z) * an.q.d;
  function zone(p) { for (const an of [...chainOf(G.at)].reverse()) if (an.up >= 1 && (Math.hypot(p.x - an.x, p.z - an.z) < an.q.r + 1.5 || along(an, p) > an.q.L * 0.98 && along(an, p) < an.q.L + 6 && Math.hypot(p.x - an.x, p.z - an.z) < an.q.r + 6)) return an.q.n + 1; return 0; }
  // 집 앞까지 걸어가는 길. 광장의 큰 나무는 돌아가고, 체인은 다리를 차례로 건넘. {x, z, next}로 이어짐
  function path() {
    const g = homes.goal, list = []; if (!g) return null; let at = zone(pos), px = pos; const to = zone(g), s = spots[G.at], push = p => { list.push({x: p.x, z: p.z}); px = p; }, off = (an, u) => { const p = an.on(clamp(u / an.q.L, 0, 1)), o = u - clamp(u, 0, an.q.L); return {x: p.x + an.q.c * o, z: p.z + an.q.d * o}; };
    const round = p => { const a0 = Math.atan2(px.z - s.z, px.x - s.x), da = wrap(Math.atan2(p.z - s.z, p.x - s.x) - a0), n = Math.ceil(Math.abs(da) / 0.7); if (Math.hypot(px.x - s.x, px.z - s.z) < 26 || Math.abs(da) > 0.5) for (let i = 0; i < n; i++) { const a = a0 + da * i / n; push({x: s.x + Math.cos(a) * 7.4, z: s.z + Math.sin(a) * 7.4}); } };
    while (at < to) { const an = annexOf(G.at, at), u = along(an, pos), on = !list.length && u > 0 && u < an.q.L; if (!on) { if (!at) round(an.q.at); push(off(an, -1)); push(off(an, 0)); } push(off(an, an.q.L + 1.5)); at++; }
    if (at > to || at === to && annexOf(G.at, at) && annexOf(G.at, at).up >= 1 && along(annexOf(G.at, at), pos) > 0 && Math.hypot(pos.x - annexOf(G.at, at).q.at.x, pos.z - annexOf(G.at, at).q.at.z) < annexOf(G.at, at).q.L) { // 거꾸로 건너감
      if (at === to) push(off(annexOf(G.at, at), -1)); while (at > to) { const an = annexOf(G.at, at - 1); push(off(an, an.q.L + 1)); push(off(an, -1.5)); at--; }
    }
    if (!to) round(g); push(g); return list.reduceRight((next, p) => ({x: p.x, z: p.z, next}), null);
  }
  function arrive() { if (stage === 'full') build(); else if (stage === 'door' && doors[di] !== now().k) knock(); else settle(); }
  function stop() { X.land(); vel.set(0, 0, 0); caption(''); X.beam.visible = X.trail.visible = false; busy(true); X.stopNext(); plane.visible = false; }
  const aim = (h, s = 0.9) => { const a = V3().copy(pos), b = V3(h.x, 0, h.z); b.y = floorAt(b.x, b.z); return tween(s, t => { pos.lerpVectors(a, b, ease(t)); vel.set(0, 0, 0); }); };
  const rap = () => { for (const d of [0, 0.16, 0.32]) tone(180, d, 0.12, 0.1, 'triangle', 0.004); };

  // ---------- 다른 번호의 집: 문패를 보고 다음 집으로 ----------
  async function knock() {
    const run = G.run, k = now().k, h = G.at, q = doors[di], f = lots[h][di], m = hostOf(q), c = guest; G.state = 'scene'; stop(); G.steps++; settled(q); m.lock = true; m.ry = f.out + Math.PI; if (c) { c.lock = true; c.ry = f.out; move(c, f.at(9.9, -2.5), 0.8); } X.face(f.out);
    let t = 0; homes.cine = {tight: true, focus: V3().copy(pos), f(e, l, dt) { t += dt; const a = f.at(4.9 + t * 0.08, 3.7), b = f.at(11.4, -0.3), y = floorAt(b.x, b.z); e.set(a.x, y + 2.1, a.z); l.set(b.x, y + 1.15, b.z); }}; await aim(f.at(9.7, -0.9)); if (run !== G.run) return; // 문패가 가리지 않는 쪽에서 봄
    rap(); caption(`똑똑똑, ${ORD[di]} 문. 문패는 ${q}번이에요`); await wait(1.8); if (run !== G.run) return; caption(''); await talk(HOSTS[q].who, [HOSTS[q].pass]); if (run !== G.run) return;
    homes.cine = null; m.lock = false; if (c) { c.lock = false; c.near = false; } di++; homes.goal = lots[h][di].at(10.2, 0); X.view(f.out + Math.PI); G.state = 'carry'; X.beam.visible = X.trail.visible = true; light(); busy(false); say(`${k}번이 아니에요. 다음 집으로!`, '체인은 순서대로만 따라갈 수 있어요. 다리를 건너요.', '다리 건너기', () => X.walkTo(path()));
  }

  // ---------- 부속 섬 하나 더 잇기 ----------
  async function build() {
    const run = G.run, k = now().k, S = HOSTS[k], h = G.at, n = T[h].length, an = annexOf(h, n - 1), q = an.q, c = guest, last = hostOf(T[h][n - 1]), p = (r, t) => ({x: q.at.x + q.c * (r - 21.6) - q.d * t, z: q.at.z + q.d * (r - 21.6) + q.c * t}); G.state = 'scene'; stop();
    const out = Math.atan2(q.c, q.d), side = Math.atan2(-q.d, q.c); c.lock = true; c.mood = 'sad'; move(c, p(15.6, 0.9), 0.8); c.ry = side + Math.PI; last.lock = true; last.ry = out + Math.PI; set(last, p(17.4, 0.2)); X.face(side); homes.cine = pair(p, 15.6); await aim(p(15.6, -0.9)); if (run !== G.run) return;
    if (k === 15) { c.carry = null; bori.act('sit'); } for (const [who, line, act] of S.full) { if (act) bori.act(act); await talk(who, [line]); if (run !== G.run) return; } if (k === 15) bori.camp(null);
    // 섬이 구름에서 솟고, 집과 나무가 자라고, 다리가 이어지는 장면
    settled(T[h][n - 1]); c.mood = 'warm'; c.ry = out; X.face(out); let u = 0; const mid = an.mid; caption(`${h}번 섬 체인에 부속 섬을 하나 더 이어요`); [131, 196, 262, 330, 392].forEach((f, i) => tone(f, i * 0.5, 0.07, 5, 'triangle', 0.8)); let bell = 0;
    homes.cine = {k: 2.2, cut: true, focus: mid, f: (e, l) => { const a = q.a + 1.62 - u * 0.75, d = 56 - smoothstep(u, 0.5, 1) * 14; e.set(mid.x + Math.cos(a) * d, an.y + 9 + smoothstep(u, 0, 0.5) * 7, mid.z + Math.sin(a) * d); l.set(mid.x + q.c * 6, an.y - 4 + smoothstep(u, 0.1, 0.5) * 5, mid.z + q.d * 6); }};
    await tween(X.calm ? 0.6 : 11, t => { u = t; an.set(t); const pl = Math.floor((t - 0.58) / 0.022); if (t > 0.58 && pl > bell && bell < 15) { bell = pl; tone(SCALE[bell % 10], 0, 0.05, 1.4); } }); if (run !== G.run) return; an.set(1); showSigns(); [5, 7, 8, 9].forEach((n, i) => tone(SCALE[n], i * 0.12, 0.08, 3)); await tween(1.6, t => party[annexes.indexOf(an)].set(t)); if (run !== G.run) return;
    caption(''); homes.cine = null; c.lock = false; stage = 'cross'; homes.goal = lots[h][n].at(10.2, 0); c.say = [S.cross]; c.near = false; X.view(out + Math.PI); G.state = 'carry'; X.beam.visible = X.trail.visible = true; light(); busy(false); say('부속 섬이 이어졌어요!', '다리를 건너 새집으로 가요.', '다리 건너기', () => X.walkTo(path()));
  }
  // 두 사람을 옆에서 잡는 카메라. 뒤로 집과 문패가 보임
  const pair = (at, r) => { let t = 0; return {tight: true, back: 0, f(e, l, dt) { t += dt; const o = homes.cine?.back ?? 0, a = at(r - 5.1 - o * 4 - (innerWidth < innerHeight ? 1.6 : 0), -1.3 + t * 0.05 - o * 5.5), m = at(r + 0.2 + o * 3, o * 0.6), y = floorAt(m.x, m.z); e.set(a.x, y + 1.62 + o * 3.4, a.z); l.set(m.x, y + 1.0 + o * 1.5, m.z); }}; };

  // ---------- 새집에 도착(이사) / 가족을 만남(찾기) ----------
  async function settle() {
    const run = G.run, {k, move: mv} = now(), S = mv ? HOSTS[k] : HOMES[k], h = k % B, at = mv ? T[h]?.length ?? 0 : di, f = lots[h][at], c = guest, m = mv ? null : hostOf(k), dog = k === 15; G.state = 'scene'; stop(); here = f;
    if (c) { c.lock = true; c.mood = 'warm'; c.ry = mv ? f.side + Math.PI : f.side; move(c, f.at(11.6, mv ? 0.9 : -0.85), 0.8); } homes.cine = pair(f.at, 11.6); X.face(f.side); if (m) set(m, dog ? dogOut(f) : f.at(11.2, 7.5), f.side + Math.PI); if (dog && mv) { c.carry = null; bori.act('happy'); }
    if (S.friends) [[folk[15], 12.6, 2.6], [hosts[3], 12.0, 3.4], [folk[1], 13.0, 4.2], [hosts[1], 12.4, 5.0]].forEach(([q, r, t]) => { set(q, f.at(r, t), f.side + Math.PI); q.lock = true; q.mood = 'glad'; q.away = true; if (q.life) q.life.act('happy'); });
    await aim(mv ? f.at(11.6, -0.9) : c ? f.at(11.2, -2.6) : f.at(11.6, -0.85)); if (run !== G.run) return;
    if (!mv) { G.steps++; rap(); if (guess) { caption(`똑똑똑, ${ORD[at]} 문. ${guess === at + 1 ? '짐작이 맞았어요!' : `문을 ${at + 1}번 두드려서 찾았어요`}`); await wait(1.9); if (run !== G.run) return; caption(''); } }
    for (const [i, [who, line, act]] of S.lines.entries()) {
      if (bori.running) bori.hurry(); if (act) perform(act, f, m ?? c);
      if (m && i === S.come) { m.mood = 'warm'; if (!dog) move(m, f.at(11.6, 0.9), 1.7).then(() => { if (m.lock) m.ry = f.side + Math.PI; }); }
      if (m && dog && who === S.mate && c) c.mood = 'glad'; await talk(who, [line]); if (run !== G.run) return;
    }
    if (dog) { bori.stop(); bori.act('happy'); if (mv) bori.camp(boriCamp()); } // 새집에 강아지 집과 밥그릇도 내려놓음
    // 이사: 문패에 번호를 달고 집에 불이 켜짐 / 찾기: 둘이 함께 불을 켬
    if (mv) chainPut(T, k, B); showSigns(); no++; G.n = no; G.state = 'bloom'; for (const q of [c, m]) if (q) q.mood = 'glad'; hud(); homes.save(); X.save(); const p = f.at(11.6, 0), P = U.uPulse.value, h0 = X.hour(), h1 = no / TOTAL * 7; P.set(p.x, p.z, 0, 0); [4, 5, 7, 9, 8].forEach((n, i) => tone(SCALE[n], i * 0.14, 0.08, 3));
    caption(mv ? `${k}번 문패를 달았어요. ${h}번 섬${at ? ` 체인의 ${ORD[at]} 집` : ''}` : `${k}번 집에 불이 하나 더 켜졌어요`); const cine = homes.cine; cine.tight = false; cine.k = 1.6;
    await tween(4.2, t => { if (dog && mv) bori.grow(clamp((t - 0.12) / 0.5, 0, 1)); cine.back = smoothstep(t, 0, 0.7); P.z = t * 50; P.w = Math.sin(Math.min(1, t * 1.05) * Math.PI) ** 0.6; X.hour(lerp(h0, h1, smoothstep(t, 0, 1))); growth.shower(h, V3(p.x, floorAt(p.x, p.z), p.z), clamp((t - 0.1) / 0.9, 0, 1)); }); if (run !== G.run) return;
    P.w = 0; growth.shower(h, pos, 0); caption(''); settled(k); if (S.friends) for (const j of [15, 1]) settled(j); guest = null; next();
  }

  // 글에 적힌 보리의 행동 가운데 자리를 옮기는 것. f: 집 앞 좌표, c: 보리. 나머지는 js/world-dog.js의 ACT
  function perform(act, f, c) {
    const back = v => { const cine = homes.cine, a = cine?.back ?? 0; tween(1.2, t => { if (cine) cine.back = lerp(a, v, ease(t)); }); }, round = (a, r) => f.at(17.2 - Math.cos(a) * r, Math.sin(a) * r), near = a => 4.5 + 1.1 * Math.exp(-(((a - 0.5) / 0.28) ** 2)); // near: 집 둘레. 문패 쪽은 넓게 돎
    if (act === 'laps') { const list = []; for (let a = 0.35; a < 3 * 2 * Math.PI + 0.1; a += 0.16) list.push(round(a, near(wrap(a)))); list.push(f.at(12.45, 0.55)); back(0.75); bori.run(list, 13.5, 'chin').then(() => { c.ry = f.out + Math.PI; back(0); }); }
    else if (act === 'come') { const list = []; for (let a = Math.PI; a > -0.2; a -= 0.16) list.push(round(-a, 4.5)); list.push(f.at(12.2, 0.9), f.at(11.6, 0.9)); bori.run(list, 9.5, 'happy').then(() => { if (c.lock) c.ry = f.side + Math.PI; }); }
    else if (act === 'round') { const list = []; for (let a = 0.2; a < 4 * Math.PI; a += 0.3) list.push(f.at(11.6 + Math.sin(a) * 0.95, -0.72 + Math.cos(a) * 0.86)); list.push(f.at(11.6, 0.6)); bori.run(list, 5.5, 'happy').then(() => { if (c.lock) c.ry = f.side + Math.PI; }); }
    else bori.act(act);
  }

  // ---------- 마무리: 체인이 이어진 1번 섬을 내려다보며 첫째 날과 비교 ----------
  const probeSteps = (() => { const Q = Array(B).fill(null), out = {}; for (const k of KEYS) { const r = probe(Q, k, B, 'lin'); Q[r.at] = k; out[k] = r.path.length; } return out; })(); // 첫째 날(선형 탐사)에 확인한 편지함 수
  async function finish() {
    const run = G.run, an = annexes[0], z = annexes[annexes.length - 1], mid = V3((an.q.at.x + z.x) / 2, an.y, (an.q.at.z + z.z) / 2), a0 = an.q.a + 2.0; let t = 0; busy(true); G.state = 'over'; X.lamps.m.visible = true; X.lamps.u.uRise.value = 0;
    homes.cine = {k: 1.2, cut: true, focus: mid, f: (e, l, dt) => { t += dt; const a = a0 - t * 0.03, tall = innerWidth < innerHeight, d = tall ? 132 : 84; e.set(mid.x + Math.cos(a) * d, an.y + d * 0.32, mid.z + Math.sin(a) * d); l.set(mid.x, an.y + (tall ? 2 : -6), mid.z); }}; caption('집집마다 창문에 불이 켜지고, 늦은 저녁 식사가 시작됐어요'); await wait(8); if (run !== G.run) return; caption('');
    const cur = k => chainFind(T, k, B).path.length, sum = f => KEYS.reduce((s, k) => s + f(k), 0), row = (name, f) => `<tr><th>${name}</th>${KEYS.map(k => `<td${probeSteps[k] !== cur(k) ? ' class="d"' : ''}>${f(k)}</td>`).join('')}<td><b>${sum(f)}</b></td></tr>`;
    $('#endh').textContent = ENDING2; $('#result').textContent = '모두를 한 번씩 찾아갈 때 확인하는 횟수예요.'; $('#table').innerHTML = `<table><tr><th>번호(키)</th>${KEYS.map(k => `<td>${k}</td>`).join('')}<td>모두</td></tr>${row('첫째 날 (선형 탐사)', k => probeSteps[k])}${row('둘째 날 (체이닝)', cur)}</table>`; $('#table').hidden = false; $('#day2').hidden = false; $('#day2').textContent = '셋째 날로: 별 등대'; $('#again').textContent = '둘째 날 다시 하기';
    $('#lesson').textContent = '충돌이 나면 제 섬(버킷) 뒤에 부속 섬(체인)을 이어 붙이는 방법이 체이닝이에요. 다른 번호 때문에 밀려나지 않아서 10번과 13번을 바로 찾아요. 대신 한 섬에만 몰리면 1번 섬처럼 줄이 길어지고, 맨 끝의 15번은 문을 세 번 두드려야 해요.'; $('#end').hidden = false;
  }
  $('#stay').addEventListener('click', () => { homes.cine = null; });

  // ---------- 매 순간 ----------
  const at = V3(); let flew = 0;
  function update(dt, time) {
    growth.update(time); for (const m of [...moves]) { m.t = Math.min(1, m.t + dt / m.s); const e = ease(m.t); m.c.x = lerp(m.from.x, m.to.x, e); m.c.z = lerp(m.from.z, m.to.z, e); m.c.m.root.position.set(m.c.x, floorAt(m.c.x, m.c.z) + Math.abs(Math.sin(m.t * m.s * 9)) * m.hop * (m.t < 1), m.c.z); if (m.t >= 1) { moves.splice(moves.indexOf(m), 1); m.done(); } }
    if (G.ch !== 2 || film) return; const c = guest; if (!c || !['seek', 'ask', 'carry'].includes(G.state)) { plane.visible = false; return; } const p = c.m.root.position;
    if (G.state !== 'carry') { // 종이비행기를 타고 내려와서 기다림
      if (c.home) { const e = 1 - (1 - mail.t) ** 3, y = floorAt(c.home.x, c.home.z), a = mail.t < 1; p.set(lerp(mail.from.x + 7, c.home.x, e), lerp(mail.from.y - 3, y, e), lerp(mail.from.z + 5, c.home.z, e)); c.x = p.x; c.z = p.z; c.ry = a ? Math.atan2(c.home.x - mail.from.x, c.home.z - mail.from.z) : here ? here.out + Math.PI : c.ry; plane.visible = a; plane.position.copy(p); plane.position.y -= 0.02; plane.rotation.set(0.1, c.ry, Math.sin(time * 2) * 0.08); if (c.life) c.life.act(a ? 'ride' : 'leash'); } return;
    }
    const air = X.air(), a = X.heading(), pup = c.life, b = air ? -0.6 : pup && stage === 'cross' ? -2.3 : 1.9, // 새 다리에서는 보리가 앞장섬
      w = air ? 3 : pup && stage === 'cross' ? 0.35 : 1.1, sx = Math.sin(a), sz = Math.cos(a); at.set(pos.x - sx * b + sz * w, 0, pos.z - sz * b - sx * w); const gy = floorAt(at.x, at.z, pos.y + 2); if (!air && gy < pos.y - 4) at.set(pos.x - sx * b, 0, pos.z - sz * b); at.y = air ? pos.y + 0.2 + Math.sin(time * 1.7) * 0.25 : Math.max(floorAt(at.x, at.z, pos.y + 2), pos.y - 1.5);
    flew = lerp(flew, air ? 1 : 0, 1 - Math.exp(-dt * 6)); const k = 1 - Math.exp(-dt * (air ? 5 : 4.5)), ox = p.x, oz = p.z, far = p.distanceTo(at) > 60; if (far) p.copy(at); else p.lerp(at, k); if (!air) p.y = Math.max(p.y, floorAt(p.x, p.z, pos.y + 2)); const v = Math.hypot(p.x - ox, p.z - oz) / Math.max(dt, 1e-3); if (!air && v > 1.2) p.y += Math.abs(Math.sin(time * 11)) * 0.06; c.x = p.x; c.z = p.z; if (v > 0.8) c.ry += wrap(Math.atan2(p.x - ox, p.z - oz) - c.ry) * Math.min(1, dt * 7);
    if (pup) pup.act(flew > 0.3 ? 'ride' : stage === 'cross' ? 'sniff' : 'happy'); plane.visible = flew > 0.05; plane.scale.setScalar(Math.max(0.01, flew)); plane.position.copy(p); plane.position.y -= 0.03; plane.rotation.set(-clamp(vel.y * 0.02, -0.4, 0.4), c.ry, Math.sin(time * 1.3) * 0.1);
  }
  homes.table = () => T; return homes;
}
