// 넷째 날 "하늘 문": extendible hashing. 꿈 이름표의 끝 t자리로 문(디렉토리)을 고르고, 문은 정원(버킷)으로 이어진다.
// 정원이 꽉 차면 꿈들을 나누는 가장 짧은 끝자리 u를 찾아 그 정원만 둘로 나누고, u가 t보다 크면 문이 2배가 된다.
// 꿈 다섯 개는 어떤 순서로 가져와도 된다(tests의 순서 120가지 검사). 문과 정원은 js/hashing.js의 exInsert()로만 구한다.
// 글은 world-story4.js, 풍경은 world-gate.js, 섬에서 하는 놀이는 world-quest.js, 지도판은 world-board.js
import * as THREE from 'three';
import {code, bits, hk, exNew, exInsert, probe, chainPut, chainFind, lhInsert} from './hashing.js';
import {buildGateSky, dreamKey, doorAngle, headOf, GARDEN_TINT} from './world-gate.js';
import {LETTER_TINT} from './world-star.js';
import {SKY} from './world-isles.js';
import {buildQuests} from './world-quest.js';
import {board, node, chips, tail, tell, lock, shake, button, ask, press, close, josa} from './world-board.js';
import {KEEPER4, AFTER_FIRST4, ALREADY, DREAMS, FINALE, ENDING4, VISTA4} from './world-story4.js';

const {lerp, clamp, smoothstep} = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), ease = t => t * t * (3 - 2 * t);
const FIRSTS = ['A0', 'B0', 'A1', 'B1', 'C2', 'C3'], ALL = [...FIRSTS, 'C5', ...DREAMS.map(q => q.key)], TOTAL = 1 + DREAMS.length, name = k => bits(code(k), 6), RG = 44;
const fresh = () => { const E = exNew(2); for (const k of FIRSTS) exInsert(E, k); return E; };
const sfx = (E, b) => bits(E.D.indexOf(b) & ((1 << E.B[b].u) - 1), E.B[b].u); // 정원 번호: 그 정원의 꿈들이 똑같이 갖는 끝 u자리
const PART = {'00': 'a', '01': 'b', '001': 'c', '11': 'd'}; // 갈라지는 정원마다 벌어지는 정도의 이름

export function buildDoors(X) {
  const {G, scene, pos, tween, wait, talk, say, caption, busy, tone, SCALE, mail} = X;
  const sky = buildGateSky(scene, X.solids), dreams = Object.fromEntries(ALL.map(k => [k, dreamKey(scene, k, name(k))])), fly = new Set(), open = {a: 0, b: 0, c: 0, d: 0};
  const quests = buildQuests(X, DREAMS.map(q => ({...q, tint: LETTER_TINT[q.key[0]]})), k => dreams[k], q => pick(q.key, q.lines, q.wish, q.isle));
  let E = fresh(), bag = [], placed = [], log = [], stage = 'off', seen = '', where = {}, shut = 0; const D = {cine: null, goal: null, song: 'gate'};
  const home = V(sky.land.x, 0, sky.land.z); home.y = sky.floor(home.x, home.z, SKY + 5);
  const atHome = () => Math.hypot(pos.x, pos.z) < 57 && pos.y > SKY - 6 && pos.y < SKY + 14, garden = () => pos.y > SKY - 8 && pos.y < SKY + 16 && Math.hypot(pos.x, pos.z) > 82 && Math.hypot(pos.x, pos.z) < 152 && sky.floor(pos.x, pos.z, pos.y + 1) > SKY - 12;

  // ---------- 자리와 이름표 ----------
  function seats() { where = {}; E.B.forEach((b, i) => { const id = headOf(sfx(E, i)); b.s.forEach((k, n) => { where[k] = [id, n]; }); }); }
  function signs() { E.B.forEach((b, i) => { const s = sfx(E, i), id = headOf(s); sky.parts[id].sign.set(`${s}  ${sky.names[id]}`, {size: 58}); for (const k of b.s) dreams[k].tag(b.u); }); }
  function doors() { sky.doors.forEach((d, i) => { const on = i < E.D.length; d.g.visible = d.r.visible = on; d.on = +on; if (!on) return; const s = sfx(E, E.D[i]); d.set(doorAngle(i, E.t)); d.r.material.uniforms.uB.value = sky.angle(s); d.r.material.uniforms.uOn.value = 1; d.l.set(bits(i, E.t), {size: 84, tint: GARDEN_TINT(s)}); }); }
  function show() { for (const k of ALL) { dreams[k].g.visible = false; dreams[k].g.scale.setScalar(1); } fly.clear(); const has = new Set(E.B.map((_, i) => sfx(E, i))); for (const s in PART) open[PART[s]] = has.has(s) ? 0 : 1; if (has.has('01')) open.c = 0; sky.spread(open); const on = new Set([...has].map(headOf)); for (const id in sky.parts) sky.grow(id, on.has(id) ? 1 : 0); seats(); for (const k in where) dreams[k].g.visible = true; signs(); doors(); sky.place(); X.hour(lerp(2.6, 7, placed.length / TOTAL)); }
  function insert(k) { const all = E.B.reduce((n, b) => n + b.s.length, 0) + 1, s = sfx(E, E.D[hk(k, E.t)]), r = exInsert(E, k); if (r.overflow) log.push({k, s, n: r.moves.length, all, from: r.from, to: r.to}); return r; }

  Object.assign(D, {
    floor: sky.floor, land: () => home,
    saved() { try { return JSON.parse(localStorage.getItem('hashisland.doors')); } catch { return null; } },
    save() { try { localStorage.setItem('hashisland.doors', JSON.stringify({placed, bag})); } catch { /* 저장이 막힌 곳 */ } },
    clear() { stage = 'off'; D.cine = D.goal = null; sky.show(false); quests.stop(); for (const k of ALL) dreams[k].g.visible = false; },
    reset(d) { E = fresh(); placed = []; log = []; bag = d?.bag?.length || d?.placed?.length ? [...d.bag] : ['C5']; for (const k of d?.placed ?? []) { insert(k); placed.push(k); } sky.show(true); show(); stage = placed.length ? 'free' : 'bring'; quests.start([...placed, ...bag]); if (stage !== 'free') quests.stop(); chipsUp(); },
    begin() { mail.x = sky.chief.x; mail.z = sky.chief.z; mail.up = sky.floor(mail.x, mail.z, SKY + 5); G.state = 'roam'; busy(false); X.hud(); seen = ''; if (placed.length === TOTAL) finish(); else prompt(); },
    done: () => placed.length, who: () => '문 광장', prompt() { seen = ''; prompt(); }, map, update,
    stay() { D.cine = null; stage = 'end'; G.state = 'roam'; show(); seen = ''; prompt(); },
  });
  const chipsUp = () => X.bag(stage === 'off' ? '' : `가진 꿈 ${bag.length ? bag.map(k => `<i style="background:${LETTER_TINT[k[0]]}">${k}</i>`).join('') : '없음'} <span>보낸 꿈 ${placed.length} / ${TOTAL}</span>`);

  // ---------- 아래 안내 ----------
  function prompt() {
    if (G.state !== 'roam' || document.body.classList.contains('busy')) return; const here = quests.here(), near = quests.nearest(), up = atHome(), out = !up && garden(), key = [stage, bag.length, placed.length, here?.q.key, here?.q.busy, up, out, near?.q.key].join(); if (key === seen) return; seen = key;
    const ride = (p, a) => () => X.rideTo(p, a), back = ride(home, '문 광장으로');
    if (bag.length && up) { D.goal = null; say(`꿈 ${bag.length}개를 가지고 왔어요`, '이름표를 보고 알맞은 문으로 보내요.', '꿈 보내기', send); return; }
    if (out) { D.goal = home; say('꿈의 정원이에요', '천천히 구경하고, 돌아갈 때는 바람을 타요.', '문 광장으로 가기', back); return; }
    if (stage === 'end') { D.goal = null; up ? say('문을 걸어서 지나가 보세요', '문마다 이어진 정원으로 바로 갈 수 있어요.') : say('꿈을 모두 보냈어요', '하늘 섬 어디든 자유롭게 다녀 보세요.', '문 광장으로 가기', back); return; }
    if (here) { D.goal = here.k.goal; say(here.q.title, here.q.busy || here.q.hint, bag.length ? '문 광장으로 가기' : null, back); return; }
    if (bag.length && (stage === 'bring' || !near)) { D.goal = home; say('문 광장으로 가요', '우체국 위 하늘에 떠 있어요. 우체국장이 기다려요.', '바람 타고 가기', back); return; }
    D.goal = near?.k.goal ?? null; if (near) say(bag.length ? `꿈 ${bag.length}개를 받았어요` : `이웃 ${quests.left().length}명이 꿈을 만들고 있어요`, bag.length ? '더 들러도 되고, 지도에서 문 광장으로 돌아가도 돼요.' : up ? '하늘 문으로 정원을 구경해도 되고, 빛기둥이 솟은 섬으로 가도 돼요.' : '빛기둥이 솟은 섬을 마음대로 골라 가요. 지도에서 골라도 돼요.', '가까운 이웃에게 가기', ride(near.k.goal, near.q.title));
  }
  function map(list) { list(quests.left().map(r => ({isle: r.q.isle, text: `꿈 ${r.q.key}`, color: LETTER_TINT[r.q.key[0]], go: () => X.rideTo(r.k.goal, r.q.title)})), ['문 광장', () => X.rideTo(home, '문 광장으로')], bag.length ? `가진 꿈 ${bag.join(', ')}` : stage === 'end' ? '섬이나 문 광장을 누르면 바람을 타고 가요.' : '표시가 있는 섬에서 이웃이 꿈을 만들고 있어요. 누르면 바람을 타고 가요.'); }
  async function pick(k, lines, wish, isle) { const run = G.run; bag.push(k); D.save(); chipsUp(); busy(true); const near = await X.gather(isle, lines.map(([w, l]) => w || (l.includes('보리') ? '강아지 보리' : '')), dreams[k]); if (run !== G.run) return; D.cine = near?.cine ?? null; for (const [who, l, act] of lines) { if (act) near?.act(act); await talk(who, [l]); if (run !== G.run) return; } near?.done(); D.cine = null; busy(false); X.toast(wish, `${k} 꿈, 이름표 ${name(k)}`); seen = ''; prompt(); }

  // ---------- 꿈 보내기 ----------
  function view(o) { // 가운데 문들(안쪽 고리)과 정원들(바깥쪽), 문에서 정원으로 이어진 선
    const gates = E.D.map((b, i) => ({id: i, a: doorAngle(i, E.t), r: 27, bits: bits(i, E.t), color: GARDEN_TINT(sfx(E, b)), cls: 'gate'})), plots = E.B.map((b, i) => { const s = sfx(E, i); return {id: 'g' + i, a: sky.angle(s), r: 45, bits: s, name: sky.names[headOf(s)].replace(/(의 언덕| 정원| 언덕| 호수)$/, ''), color: GARDEN_TINT(s), sub: chips(b.s, 2), cls: 'still'}; });
    board({...o, nodes: [...gates, ...plots], lines: E.D.map((b, i) => [doorAngle(i, E.t), 27, sky.angle(sfx(E, b)), 45, GARDEN_TINT(sfx(E, b))])});
  }
  const mid = html => { document.querySelector('#ring .mid').innerHTML = html; };
  async function send() {
    if (G.state !== 'roam' || !bag.length) return; const run = G.run; G.state = 'ask'; busy(true); X.stopNext(); X.land(); X.trailOff(); caption('');
    if (stage === 'bring') { D.cine = X.pairShot(mail); for (const [w, l] of KEEPER4) { await talk(w, l); if (run !== G.run) return; } }
    while (bag.length) { const k = bag[0]; await quiz(k); if (run !== G.run) return; G.state = 'bloom'; await scene4(k, run); if (run !== G.run) return; G.state = 'ask'; }
    D.cine = null; if (stage === 'bring') { D.cine = X.pairShot(mail); for (const [w, l] of AFTER_FIRST4) { await talk(w, l); if (run !== G.run) return; } D.cine = null; stage = 'free'; quests.start([...placed, ...bag]); }
    if (placed.length === TOTAL) { finish(); return; } G.state = 'roam'; busy(false); seen = ''; prompt();
  }
  // 문제: 끝 t자리로 문 찾기 → 꽉 찼으면 세 꿈을 나누는 가장 짧은 끝자리 u → 문을 늘려야 하는지
  async function quiz(k) {
    const at = hk(k, E.t), b = E.D[at], s = sfx(E, b), full = E.B[b].s.length >= 2, good = () => { tone(659, 0, 0.08); tone(784, 0.1, 0.08); }, bad = () => tone(196, 0, 0.07, 0.5); [5, 7, 9].forEach((s, i) => tone(SCALE[s], i * 0.09, 0.07));
    await new Promise(done => view({title: `${k} 꿈은 어느 문으로 보낼까요?`, msg: `이름표(키)는 ${name(k)}. 끝 ${E.t}자리와 번호가 같은 문(디렉토리)을 골라요.`, mid: `<div class="env n">${k}</div>${tail(name(k), E.t)}`, pick: (i, e) => { if (+i !== at) { shake(e); bad(); tell(null, `${k}의 끝 ${E.t}자리는 ${tail(name(k), E.t)}이에요.`); return; } good(); done(); }}));
    lock(); node(at).classList.add('hit'); node('g' + b).classList.add('lit'); const place = `${s}번 ${sky.names[headOf(s)]}`;
    if (!full) { tell('정원(버킷)에 자리가 있어요', `${bits(at, E.t)}번 문은 ${josa(place, '으로/로')} 이어져요.`); await press('꿈 보내기'); close(); return; }
    const all = [...E.B[b].s, k], look = n => mid(all.map(x => `<span class="trio"><b>${x}</b> ${tail(name(x), n)}</span>`).join('')); let u = E.B[b].u + 1; while (new Set(all.map(x => hk(x, u))).size < 2) u++; tone(220, 0.1, 0.09, 0.5); tone(233, 0.12, 0.07, 0.5); look(E.B[b].u);
    tell(`${josa(place, '이/가')} 꽉 찼어요!`, '세 꿈을 정원(버킷) 둘에 나눠 심어요. 끝에서 몇 자리까지 보면 나뉠까요? 가장 적은 자리를 골라요.');
    await ask([2, 3, 4, 5].map(n => [`끝 ${n}자리`, n === u, n]), n => { bad(); look(n); tell(null, n < u ? `끝 ${n}자리는 셋 다 ${bits(hk(k, n), n)}이라서 나뉘지 않아요.` : `그렇게 많이 안 봐도 돼요. 더 적은 자리로도 나뉘어요.`); }); good(); look(u); const grow = u > E.t;
    tell(`맞아요, 끝 ${u}자리면 나뉘어요`, `그런데 문은 지금 끝 ${E.t}자리만 보고 있어요. 문을 어떻게 할까요?`);
    await ask([['문을 모두 2배로 늘리기', grow], ['문은 그대로 두고 정원만 나누기', !grow]], () => { bad(); tell(null, grow ? `문 번호는 ${E.t}자리인데 ${u}자리가 필요해요. 번호를 한 자리 늘리면 문도 2배가 돼요.` : `문 번호가 벌써 ${E.t}자리라서 끝 ${u}자리를 구별할 수 있어요.`); }); good();
    tell(grow ? `문이 ${E.D.length}개에서 ${E.D.length * 2}개로 늘어나요` : '정원만 둘로 나뉘어요', grow ? `꽉 찬 ${s}번 정원만 나뉘고, 다른 정원의 꿈은 움직이지 않아요.` : ALREADY); await press('보러 가기'); close();
  }
  const tall = () => innerWidth < innerHeight, fast = X.mobile ? '' : ' (Space를 누르고 있으면 빨리)';
  async function scene4(k, run) {
    const at = hk(k, E.t), b0 = E.D[at], s0 = sfx(E, b0), id0 = headOf(s0), a = doorAngle(at, E.t), ga = sky.angle(s0), dr = dreams[k], from = pos.clone().setY(pos.y + 2.4), gate = V(Math.cos(a) * RG, SKY + 3.7, Math.sin(a) * RG), seat = V(), c = V(), h0 = X.hour(), h1 = lerp(2.6, 7, (placed.length + 1) / TOTAL), oldAt = {...where}, n0 = E.B[b0].s.length, d = sky.doors[at]; let u = 0, bell = 0;
    bag.shift(); placed.push(k); dr.g.visible = true; dr.tag(E.t); fly.add(k); chipsUp(); if (n0 < 2) sky.seat(id0, n0, seat); else sky.mid(s0, seat).setY(SKY + 11);
    X.face(Math.PI / 2 - a); const sa = Math.atan2(seat.z, seat.x), rs = r => c.set(Math.cos(lerp(a, ga, smoothstep(r, RG, 100))) * r, 0, Math.sin(lerp(a, ga, smoothstep(r, RG, 100))) * r);
    const aim = V(seat.x, SKY + 2, seat.z), last = Math.hypot(seat.x, seat.z) - (n0 < 2 ? 17 : 32), turn = Math.atan2(Math.sin(sa - a), Math.cos(sa - a));
    D.cine = {k: 4, cut: true, focus: seat, f(e, l) { const v = ease(clamp((u - 0.34) / 0.66, 0, 1)), r = lerp(34, last, v), w = smoothstep(r, 48, last), b = a + turn * w; e.set(Math.cos(b) * r, SKY + 4.1 + w * (n0 < 2 ? 8 : 13), Math.sin(b) * r); l.copy(u < 0.34 ? gate : dr.at).lerp(aim, clamp((u - 0.34) / 0.66, 0, 1) ** 2 * 0.6); }}; // 꿈을 열 걸음 뒤에서 따라 카메라도 문을 지나감
    caption(`${k}, 끝자리 ${bits(at, E.t)}번 문으로`); [4, 7, 9].forEach((s, i) => tone(SCALE[s] * 2, i * 0.16, 0.04, 2));
    await tween(3.4, t => { u = t; if (t < 0.34) { const e = ease(t / 0.34); dr.at.lerpVectors(from, gate, e); dr.at.y += Math.sin(e * Math.PI) * 2.5; } else { if (!bell) { bell = 1; tone(784, 0, 0.07, 2.4); tone(1175, 0.06, 0.05, 2.4); } const e = ease((t - 0.34) / 0.66), r = lerp(RG, Math.hypot(seat.x, seat.z), e); rs(r); dr.at.set(c.x, lerp(gate.y, seat.y, e) + Math.sin(e * Math.PI) * 6, c.z); if (e > 0.8) dr.at.lerp(seat, (e - 0.8) / 0.2); } d.r.material.uniforms.uOn.value = 1 - 0.92 * smoothstep(t, 0.12, 0.3) * (1 - smoothstep(t, 0.93, 1)); d.p.material.uniforms.uOpen.value = 1 + 0.6 * Math.exp(-(((t - 0.34) * 9) ** 2)); X.hour(lerp(h0, h1, t * 0.3)); }); if (run !== G.run) return;
    const t0 = E.t, info = insert(k); tone(1047, 0, 0.08, 2.6);
    if (!info.overflow) { fly.delete(k); seats(); signs(); caption(`${k} 꿈이 ${s0}번 정원에 피었어요`); await wait(1.7); if (run !== G.run) return; caption(''); D.save(); return; }
    caption('정원에 빈자리가 없어요'); X.thud(0.4); await wait(1.3); if (run !== G.run) return;
    // ① 문이 2배로: 문 하나가 끝자리가 같은 짝꿍 문 둘로 미끄러지며 갈라짐. 새 문도 아직은 같은 정원으로 이어짐
    if (info.to > info.from) {
      let t1 = 0, step = 0; const N = info.from; D.cine = {k: 2.4, cut: true, focus: V(0, SKY, 0), f(e, l) { const b = Math.PI / 2 - 0.5 + t1 * 0.75, r = tall() ? 104 : 74; e.set(Math.cos(b) * r, SKY + (tall() ? 78 : 47) - t1 * 6, Math.sin(b) * r); l.set(0, SKY - (tall() ? 0 : 3), 0); }};
      caption(`문 번호가 끝 ${t0}자리에서 ${E.t}자리로 길어져요. 문은 ${N}개에서 ${info.to}개로!` + fast); for (let i = 0; i < N; i++) sky.doors[i + N].r.material.uniforms.uB.value = sky.doors[i].r.material.uniforms.uB.value;
      await tween(X.calm ? 0.8 : 7, t => { t1 = t; const e = ease(clamp((t - 0.22) / 0.5, 0, 1)); if (t < 0.22) X.jolt(0.03 + t * 0.25, true); for (let i = 0; i < N; i++) { const p = doorAngle(i, t0), A = sky.doors[i], Z = sky.doors[i + N], up = 1 + 0.6 * Math.sin(clamp(t / 0.24, 0, 1) * Math.PI); A.p.material.uniforms.uOpen.value = up; A.set(lerp(p, doorAngle(i, E.t), e)); if (e > 0) { if (!Z.g.visible) Z.g.visible = Z.r.visible = true; Z.set(lerp(p, doorAngle(i + N, E.t), e), 0.72 + e * 0.28); Z.r.material.uniforms.uOn.value = e; } if (t > 0.3 && step === 0) { A.l.set(bits(i, E.t), {size: 84, hot: 1, tint: '#ffd98e'}); Z.l.set(bits(i + N, E.t), {size: 84, hot: 1, tint: '#ffd98e'}); } } if (t > 0.3 && !step) { step = 1; [3, 5, 7, 8, 9].forEach((s, i) => tone(SCALE[s], i * 0.1, 0.07, 2.6)); } X.hour(lerp(h0, h1, 0.3 + t * 0.3)); }); if (run !== G.run) return;
      caption('새 문은 짝꿍 문과 같은 정원으로 이어져요. 꿈은 하나도 옮기지 않았어요'); await wait(2.6); if (run !== G.run) return;
    }
    // ② 꽉 찬 정원만 둘로
    const s1 = [0, 1].map(v => v + s0), key = PART[s0], ids = s1.map(headOf), nid = ids.find(i => i !== id0), g = sky.mid(s0), g1 = s1.map(s => sky.angle(s)), mine = E.D.map((b, i) => [i, sfx(E, b)]).filter(([, s]) => s1.includes(s)); let t2 = 0, beat = 0, said = 0; seats(); const go = Object.keys(where).filter(x => info.moves.some(m => m.k === x)), start = {}, end = V(), was = V(); for (const x of go) { fly.add(x); start[x] = oldAt[x]; }
    const oa = g1[0] < g1[1] ? 1 : -1; D.cine = {k: 2.3, cut: true, focus: g, f(e, l) { if (tall()) /* 세로 화면: 갈라지는 둘이 위아래로 보이게 옆에서 */ { const s = smoothstep(t2, 0.1, 0.7), n = 62 + s * 26; e.set(g.x * 0.86 - Math.sin(ga) * n, SKY + 30 + s * 26, g.z * 0.86 + Math.cos(ga) * n); l.set(g.x, SKY - 2, g.z); return; } const w = ga + 0.34 - t2 * 0.5, r = 118 - 60 - smoothstep(t2, 0.1, 0.7) * (s0 === '01' ? 24 : 14); e.set(Math.cos(w) * r, SKY + 20 + smoothstep(t2, 0.1, 0.7) * 9, Math.sin(w) * r); l.set(g.x, SKY + 1, g.z); }};
    caption(`꽉 찬 ${s0}번 정원만 둘로 나뉘어요` + (info.to > info.from ? '' : fast));
    await tween(X.calm ? 0.8 : 9, t => { t2 = t; const o = ease(clamp((t - 0.24) / 0.36, 0, 1)); sky.crack(s0, clamp(t / 0.22, 0, 1) * (1 - smoothstep(t, 0.7, 1))); open[key] = o; sky.spread(open); sky.grow(nid, clamp((t - 0.42) / 0.36, 0, 1)); if (t < 0.55) X.jolt(t < 0.26 ? 0.05 + t * 0.16 : 0.09 * (1 - (t - 0.26) / 0.29), true); const bt = Math.floor(t * 34); if (bt > beat) { beat = bt; if (t < 0.3) X.thud(0.25 + t); }
      for (const [i, s] of mine) sky.doors[i].r.material.uniforms.uB.value = lerp(ga, sky.angle(s), o);
      if (t > 0.48 && !said) { said = 1; signs(); caption(`끝 ${info.u}자리를 보고 꿈 세 개가 자리를 나눠요`); [4, 5, 7, 9].forEach((s, i) => tone(SCALE[s], i * 0.13, 0.07, 3)); }
      go.forEach((x, j) => { const e = ease(clamp((t - 0.60 - j * 0.07) / 0.16, 0, 1)), [i1, n1] = where[x]; if (x === k) was.copy(seat); else sky.seat(start[x][0], start[x][1], was); sky.seat(i1, n1, end); if (e < 1) { dreams[x].at.lerpVectors(was, end, e); dreams[x].at.y += Math.sin(e * Math.PI) * (x === k ? 2 : 5); } else if (fly.has(x)) { fly.delete(x); tone(SCALE[(5 + j * 2) % 10] * 2, 0, 0.05, 2); } }); X.hour(lerp(h0, h1, 0.6 + t * 0.4));
    }); if (run !== G.run) return; fly.clear(); sky.crack(s0, 0); sky.place(); seats(); signs(); doors();
    const list = s1.map(s => { const b = E.B.findIndex((_, i) => sfx(E, i) === s); return `${s}번에 ${E.B[b].s.join(', ')}`; }); caption(`${list.join(' / ')}`); await wait(2.6); if (run !== G.run) return; caption(''); D.save();
  }

  // ---------- 마무리 ----------
  const COST = (() => { // 나흘 동안 찾아가는 데 들여다본 곳의 수(정답은 모두 hashing.js로 셈)
    const K = [1, 4, 5, 8, 15, 10, 13], T = Array(7).fill(null); let one = 0, two = 0; for (const k of K) { const r = probe(T, k, 7, 'lin'); T[r.at] = k; one += r.path.length; } const C = Array.from({length: 7}, () => []); for (const k of K) chainPut(C, k, 7); for (const k of K) two += chainFind(C, k, 7).path.length; const L = {r: 2, q: 0, B: Array.from({length: 4}, () => ({s: [], o: []}))}; for (const k of ['A0', 'B4', 'A1', 'B5', 'C2', 'C3', 'C5', 'B0', 'D0', 'A3', 'B3', 'D6', 'A7']) lhInsert(L, k); const three = L.B.reduce((n, b) => n + b.s.length + b.o.reduce((m, _, i) => m + 2 + (i >> 1), 0), 0);
    return {one, two, three};
  })();
  async function finish() {
    const run = G.run; G.state = 'over'; stage = 'end'; busy(true); quests.stop(); chipsUp(); if (atHome()) { D.cine = X.pairShot(mail); for (const [w, l] of FINALE) { await talk(w, l); if (run !== G.run) return; } }
    let t = 0; D.cine = {k: 1.2, cut: true, focus: V(0, SKY, 0), f(e, l, dt) { t += dt; const a = 0.75 + t * 0.03, r = tall() ? 250 : 182; e.set(Math.cos(a) * r, SKY + 52, Math.sin(a) * r); l.set(0, SKY - (tall() ? 30 : 24), 0); }}; caption(VISTA4); const at = {}; for (const k in where) { fly.add(k); at[k] = V(); sky.seat(where[k][0], where[k][1], at[k]); dreams[k].tag(0, false); }
    [2, 4, 5, 7, 9].forEach((s, i) => tone(SCALE[s], i * 0.3, 0.06, 4)); await tween(11, q => { Object.keys(at).forEach((k, i) => { const e = clamp((q - 0.06 - i * 0.02) / 0.78, 0, 1), p = at[k], w = 1 + e * 0.16; dreams[k].g.scale.setScalar(1 + smoothstep(q, 0.02, 0.2) * 2.6); dreams[k].at.set(p.x * w, p.y + Math.sin(Math.min(1, e * 1.5) * Math.PI) * 17 - e * e * e * 90, p.z * w); }); }); if (run !== G.run) return; caption('');
    X.end({title: ENDING4, result: `문(디렉토리)은 ${E.D.length}개, 정원(버킷)은 ${E.B.length}곳. 꿈을 찾을 때는 언제나 문 하나와 정원 하나만 보면 돼요.`, table: `<table><tr><th></th><td>자리가 없으면</td><td>모두 찾을 때 들여다본 수</td></tr><tr><th>첫째 날 선형 탐사</th><td>옆 섬으로</td><td>편지 7통에 ${COST.one}번</td></tr><tr><th>둘째 날 체이닝</th><td>부속 섬을 이음</td><td>이웃 7명에 ${COST.two}번</td></tr><tr><th>셋째 날 linear</th><td>차례인 섬이 갈라짐</td><td>별 13개에 ${COST.three}곳</td></tr><tr><th>넷째 날 extendible</th><td>그 정원이 바로 나뉨</td><td><b class="d">꿈 ${ALL.length}개에 ${ALL.length}곳</b></td></tr></table>`,
      lesson: `이 방법이 extendible hashing이에요. 줄이 생기지 않아 찾기가 빠른 대신, 문(디렉토리)이 한꺼번에 2배로 늘어요. 오늘 문은 ${1 << 2}개에서 ${E.D.length}개가 됐지만, 그때마다 옮긴 꿈은 나뉜 정원의 것뿐이었어요.`, again: '넷째 날 다시 하기'});
  }

  // ---------- 매 순간 ----------
  const hums = {}, q = V();
  function through(free) { // 문을 걸어서 지나가면 이어진 정원으로
    if (!free || shut > 0 || !atHome() || pos.y > SKY + 6) return; const r = Math.hypot(pos.x, pos.z); if (Math.abs(r - RG) > 1.1) return; const a = Math.atan2(pos.z, pos.x), i = E.D.findIndex((_, i) => Math.abs(Math.atan2(Math.sin(a - doorAngle(i, E.t)), Math.cos(a - doorAngle(i, E.t)))) * RG < 1.8); if (i < 0) return;
    const s = sfx(E, E.D[i]), id = headOf(s), p = sky.parts[id]; shut = 1.5; // 끝이 좁은 정원은 앞쪽에 땅이 없으므로, 땅이 있는 데까지 안쪽으로 들어가서 내림
    const isle = sky.sky.by[id], land = z => { isle.world(p.x, 0, z, q); return q.y = sky.floor(q.x, q.z, SKY + 10); };
    let z = -17; while (z < -7 && land(z - 2) < SKY - 8) z++; if (land(z) < SKY - 8) return; X.warp(q, Math.PI / 2 - sky.angle(s), () => { caption(`${bits(i, E.t)}번 문은 ${s}번 ${josa(sky.names[id], '으로/로')} 이어져요`); setTimeout(() => { if (G.state === 'roam') caption(''); }, 3200); });
  }
  function update(dt, T) {
    if (stage === 'off') return; const free = G.state === 'roam' && !document.body.classList.contains('busy'); shut -= dt; sky.update(dt, T); for (const k of ALL) if (dreams[k].g.visible) dreams[k].spin(T); for (const k in where) if (!fly.has(k)) { sky.seat(where[k][0], where[k][1], dreams[k].at); dreams[k].at.y += Math.sin(T * 1.1 + dreams[k].t) * 0.16; }
    quests.update(dt, T, free); if (!free) return; through(free); prompt();
    for (const id in sky.parts) { const w = sky.parts[id], d = Math.hypot(pos.x - w.o.x, pos.z - w.o.z); if (w.o.r > 0 && d < 9 && pos.y > SKY - 6) { if (!hums[id]) { hums[id] = 1; w.S.hum.forEach((s, i) => tone(SCALE[s] * 2, i * 0.18, 0.045, 2.6)); } } else if (d > 16) hums[id] = 0; }
  }
  sky.root.traverse(o => { if (o.isMesh && o.castShadow) (D.shades ??= []).push(o); }); // 아래 섬에 있을 때는 그늘을 드리우지 않음
  D.debug = {quests, sky, state: () => ({stage, bag, placed, E, log, names: E.B.map((b, i) => sfx(E, i) + ':' + b.s.join('+'))})}; return D;
}
