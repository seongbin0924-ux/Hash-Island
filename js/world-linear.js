// 셋째 날 "별 등대": linear hashing. 별 이름표의 끝 r자리로 별섬을 찾고, 자리가 넘치면 등대 불빛이 가리키는 섬(q)이 둘로 갈라진다.
// 떨어진 별 여섯 개는 어떤 순서로 주워 와도 된다(tests의 순서 720가지 검사). 자리와 갈라짐은 js/hashing.js로만 구한다.
// 글은 world-story3.js, 하늘 섬 모양은 world-star.js, 섬에서 하는 놀이는 world-quest.js, 지도판은 world-board.js
import * as THREE from 'three';
import {code, bits, hk, lhAddr, put, split} from './hashing.js';
import {buildStarSky, starKey, slotAngle, LETTER_TINT} from './world-star.js';
import {SKY} from './world-isles.js';
import {buildQuests} from './world-quest.js';
import {board, node, chips, tail, tell, lock, shake, button, press, close, josa} from './world-board.js';
import {FIRST, KEEPER, AFTER_FIRST, KEEPER_SAY, FALLEN, ENDING3, VISTA3} from './world-story3.js';

const {lerp, clamp, smoothstep} = THREE.MathUtils, V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z), $ = s => document.querySelector(s);
const FIRSTS = ['A0', 'B4', 'A1', 'B5', 'C2', 'C3'], ALL = [...FIRSTS, 'C5', ...FALLEN.map(q => q.key)], name = k => bits(code(k), 6), COLOR = ['#a9c8ff', '#ffc2d8', '#a4ecd0', '#ffd98e'];
const fresh = () => ({r: 2, q: 0, B: [['A0', 'B4'], ['A1', 'B5'], ['C2'], ['C3']].map(s => ({s: [...s], o: []}))}), copy = L => structuredClone(L);
const width = (L, id) => id < L.q || id >= 1 << L.r ? L.r + 1 : L.r, num = (L, id) => bits(id, width(L, id)); // 갈라진 섬은 한 자리 더 본 번호를 씀

export function buildStars(X) {
  const {G, scene, pos, tween, wait, talk, say, caption, busy, tone, SCALE, hosts} = X;
  const sky = buildStarSky(scene, X.solids), stars = Object.fromEntries(ALL.map(k => [k, starKey(scene, k, name(k))])), where = {}, fly = new Set();
  const quests = buildQuests(X, FALLEN.map(q => ({...q, tint: LETTER_TINT[q.key[0]]})), k => stars[k], found);
  let L = fresh(), bag = [], placed = [], log = [], stage = 'off', seen = '', fresh1 = null; const D = {cine: null, goal: null, song: 'star'};
  const home = V(sky.land.x, 0, sky.land.z); home.y = sky.floor(home.x, home.z, SKY + 5);
  const atHome = () => Math.hypot(pos.x, pos.z) < 21 && pos.y > SKY - 6 && pos.y < SKY + 12;

  // ---------- 별 자리 ----------
  function seats() { L.B.forEach((b, id) => [...b.s, ...b.o].forEach((k, n) => { where[k] = [id, n]; })); L.B.forEach((b, id) => { sky.parts[id].hook.visible = b.o.length > 0; }); }
  function signs() { for (const id in sky.parts) if (L.B[id]) sky.parts[id].sign.set(`${num(L, +id)}  ${sky.names[id]}`, {size: 58}); for (const k in where) stars[k].tag(width(L, where[k][0])); }
  const aim = now => { sky.aim(slotAngle(L.q), now); sky.hint(L.q); };
  function show() { // 저장된 모습 그대로 놓기
    for (const k of ALL) { stars[k].g.visible = false; delete where[k]; } fly.clear(); for (let i = 0; i < 4; i++) sky.open(i, L.B[i + 4] ? 1 : 0); seats(); for (const k in where) stars[k].g.visible = true; signs(); aim(true); X.hour(lerp(4.4, 6.9, placed.length / 7));
  }
  function insert(k) { // 화면 없이 넣기
    const at = lhAddr(L, k); if (put(L.B, at, k)) { const all = L.B.reduce((s, b) => s + b.s.length + b.o.length, 0), i = split(L); log.push({k, at, i: i.i, n: i.moves.length, all}); return i; } return null;
  }

  Object.assign(D, {
    floor: sky.floor, land: () => home,
    saved() { try { return JSON.parse(localStorage.getItem('hashisland.stars')); } catch { return null; } },
    save() { try { localStorage.setItem('hashisland.stars', JSON.stringify({placed, bag})); } catch { /* 저장이 막힌 곳 */ } },
    clear() { stage = 'off'; D.cine = D.goal = null; sky.show(false); quests.stop(); for (const k of ALL) stars[k].g.visible = false; },
    reset(d) { // d: 저장된 진행. 없으면 처음부터
      L = fresh(); placed = []; log = []; bag = d?.bag ?? []; for (const k of d?.placed ?? []) { insert(k); placed.push(k); } sky.show(true); show(); stage = placed.length ? 'free' : bag.includes('C5') ? 'bring' : 'first';
      const c = hosts[0]; c.x = sky.keeper.x; c.z = sky.keeper.z; c.ry = 0.35; c.m.root.position.set(c.x, sky.floor(c.x, c.z, SKY + 5), c.z); c.say = KEEPER_SAY; c.line = 0; c.lock = false; c.mood = 'glad';
      if (stage === 'first') { fresh1 = V(-4.6, 0, 1.2); fresh1.y = X.floorAt(fresh1.x, fresh1.z) + 1.5; stars.C5.g.visible = true; stars.C5.tag(0); } quests.start([...placed, ...bag]); if (stage !== 'free') quests.stop(); chipsUp();
    },
    begin() { G.state = 'roam'; busy(false); X.hud(); seen = ''; if (placed.length === 7) finish(); else prompt(); },
    done: () => placed.length, who: () => '별 등대', prompt() { seen = ''; prompt(); }, map, update,
    stay() { D.cine = null; stage = 'end'; X.lamps.m.visible = false; G.state = 'roam'; seen = ''; prompt(); },
  });
  const chipsUp = () => X.bag(stage === 'off' ? '' : `주운 별 ${bag.length ? bag.map(k => `<i style="background:${LETTER_TINT[k[0]]}">${k}</i>`).join('') : '없음'} <span>걸어 준 별 ${placed.length} / 7</span>`);

  // ---------- 아래 안내. 어디에 있고 무엇을 주웠는지에 따라 다음에 할 일을 하나만 보여 줌 ----------
  function prompt() {
    if (G.state !== 'roam' || document.body.classList.contains('busy')) return; const here = quests.here(), near = quests.nearest(), up = atHome(), key = [stage, bag.length, placed.length, here?.q.key, here?.q.busy, up, near?.q.key].join(); if (key === seen) return; seen = key;
    const ride = (p, a, b) => () => X.rideTo(p, a, b);
    if (stage === 'first') { D.goal = fresh1; say(FIRST.title, FIRST.hint, null); return; }
    if (stage === 'end') { D.goal = null; up ? say('별섬 여덟 곳이 모두 반짝여요', '섬마다 다른 풍경이 있어요. 천천히 둘러보세요.') : say('소원별을 모두 걸어 주었어요', '섬 어디든 자유롭게 다녀 보세요.', '별 등대로 가기', ride(home, '별 등대로')); return; }
    if (bag.length && up) { D.goal = null; say(`별 ${bag.length}개를 가지고 왔어요`, '이름표를 보고 제자리에 걸어 줘요.', '별 걸기', hang); return; }
    if (here) { D.goal = here.k.goal; say(here.q.title, here.q.busy || here.q.hint, bag.length ? '별 등대로 가기' : null, ride(home, '별 등대로')); return; }
    if (bag.length && (stage === 'bring' || !near)) { D.goal = home; say('별 등대로 가요', '우체국 위에 떠 있는 등대예요. 할아버지가 기다려요.', '바람 타고 가기', ride(home, '별 등대로')); return; }
    const go = near && ride(near.k.goal, near.q.title); D.goal = near?.k.goal ?? null; if (near) say(bag.length ? `별 ${bag.length}개를 주웠어요` : `떨어진 별이 ${quests.left().length}개 남았어요`, bag.length ? '더 주우러 가도 되고, 지도에서 등대로 돌아가도 돼요.' : '빛기둥이 솟은 섬을 마음대로 골라 가요. 지도에서 골라도 돼요.', '가까운 별로 가기', go);
  }
  function map(list) { // 지도에서 고르면 바로 그리로 감
    list([...quests.left().map(r => ({isle: r.q.isle, text: `★ ${r.q.key}`, color: LETTER_TINT[r.q.key[0]], go: () => X.rideTo(r.k.goal, r.q.title)}))], ['별 등대', () => X.rideTo(home, '별 등대로')], bag.length ? `주운 별 ${bag.join(', ')}` : stage === 'end' ? '섬이나 별 등대를 누르면 바람을 타고 가요.' : '★이 있는 섬에 별이 떨어져 있어요. 누르면 바람을 타고 가요.');
  }
  async function pick(k, lines, wish, isle) { // 별을 주움
    const run = G.run; bag.push(k); D.save(); chipsUp(); if (lines) { busy(true); const near = await X.gather(isle, lines.map(([w, l]) => w || (l.includes('보리') ? '강아지 보리' : '')), stars[k]); if (run !== G.run) return; D.cine = near?.cine ?? null; for (const [who, l, act] of lines) { if (act) near?.act(act); await talk(who, [l]); if (run !== G.run) return; } near?.done(); D.cine = null; busy(false); } X.toast(wish, `${k} 별에 담긴 소원, 이름표 ${name(k)}`); seen = ''; prompt();
  }
  function found(q) { pick(q.key, q.lines, q.wish, q.isle); }

  // ---------- 별 걸기 ----------
  const nodes = (hot, extra = {}) => L.B.map((b, id) => ({id, a: slotAngle(id) + (L.B[(id & 3) + 4] ? (id < 4 ? -0.39 : 0.39) : 0), r: 38, bits: num(L, id), name: sky.names[id], color: COLOR[id & 3], sub: chips([...b.s, ...b.o], 2, hot), cls: extra[id] ?? ''}));
  const view = (title, msg, k, on, go) => board({title, msg, nodes: nodes(null), pick: on, go, mid: `<div class="env n">${k}</div>${tail(name(k), L.r)}<small>r=${L.r}, q=${L.q}</small>`});
  const spot = () => { for (const id of [L.q]) node(id)?.classList.add('lit'); };
  async function hang() {
    if (G.state !== 'roam' || !bag.length) return; const run = G.run; G.state = 'ask'; busy(true); X.stopNext(); X.land(); X.trailOff();
    if (stage === 'bring') { D.cine = X.pairShot(hosts[0]); for (const [w, l] of KEEPER) { await talk(w, l); if (run !== G.run) return; } }
    while (bag.length) { const k = bag[0]; if (!await quiz(k, run)) return; G.state = 'bloom'; await scene3(k, run); if (run !== G.run) return; G.state = 'ask'; }
    D.cine = null; if (stage === 'bring') { D.cine = X.pairShot(hosts[0]); for (const [w, l] of AFTER_FIRST) { await talk(w, l); if (run !== G.run) return; } D.cine = null; stage = 'free'; quests.start([...placed, ...bag]); }
    if (placed.length === 7) { finish(); return; } G.state = 'roam'; busy(false); seen = ''; prompt();
  }
  // 문제: 이름표 끝자리로 섬 찾기 → 넘치면 어느 섬이 갈라질지 짐작
  function quiz(k, run) {
    return new Promise(done => {
      const at = lhAddr(L, k), low = hk(k, L.r), full = L.B[at].s.length >= 2, two = low < L.q; [5, 7, 9].forEach((s, i) => tone(SCALE[s], i * 0.09, 0.07));
      view(`${k} 별은 어느 섬에 걸까요?`, two ? `끝 ${L.r}자리는 ${bits(low, L.r)}. 그런데 그 섬은 벌써 갈라졌어요. 한 자리 더 봐서 끝 ${L.r + 1}자리로 찾아요.` : `이름표(키)는 ${name(k)}. 끝 ${L.r}자리와 번호가 같은 섬(버킷)을 골라요.`, k, (i, b) => {
        i = +i; if (i !== at) { shake(b); tone(196, 0, 0.07, 0.5); tell(null, two && (i & ((1 << L.r) - 1)) === low ? `끝 ${L.r + 1}자리까지 보면 ${tail(name(k), L.r + 1)}이에요. 번호가 ${bits(at, L.r + 1)}인 쪽이에요.` : `${k}의 끝 ${width(L, at)}자리는 ${tail(name(k), width(L, at))}이에요.`); return; }
        tone(659, 0, 0.08); tone(784, 0.1, 0.08); lock(); node(at).classList.add('hit'); if (!full) { tell(`${num(L, at)}번 섬에 자리가 있어요`, `${tail(name(k), width(L, at))}이니까 ${josa(sky.names[at], '이에요/예요')}.`); button(['별 보내기', () => { close(); done(run === G.run); }]); return; }
        // 자리가 넘침
        const c = node(at); c.querySelectorAll('.rooms').forEach(e => e.remove()); c.insertAdjacentHTML('beforeend', chips([...L.B[at].s, ...L.B[at].o, k], 2, k)); tone(220, 0.2, 0.09, 0.5); tone(233, 0.22, 0.07, 0.5); spot();
        tell(`${num(L, at)}번 섬이 꽉 찼어요! 어느 섬이 갈라질까요?`, `별은 우선 줄(체인)에 매달려요. ${log.length ? '등대 불빛이 다음 차례인 섬을 가리키고 있어요.' : '등대를 봐요. 불빛이 가리키는 섬 하나만 둘로 갈라져요.'}`);
        for (const e of document.querySelectorAll('#ring button')) { e.disabled = false; e.onclick = () => { const j = +e.dataset.i; if (j !== L.q) { shake(e); tone(196, 0, 0.07, 0.5); tell(null, j === at ? `넘친 섬이 아니라 차례가 된 섬이 갈라져요. 지금 차례는 q = ${L.q}, 불빛이 가리키는 섬이에요.` : `차례는 0번부터 하나씩 돌아와요. 지금은 q = ${L.q}예요.`); return; } lock(); node(j).classList.add('hit'); tone(659, 0, 0.08); tone(880, 0.1, 0.08); tell(`맞아요, ${num(L, j)}번 섬 차례예요`, j === at ? '마침 넘친 섬의 차례였네요!' : `넘친 섬은 ${num(L, at)}번이지만, 차례가 된 ${num(L, j)}번 섬이 갈라져요.`); button(['보러 가기', () => { close(); done(run === G.run); }]); }; }
      });
    });
  }
  const tall = () => innerWidth < innerHeight;
  async function scene3(k, run) {
    const at = lhAddr(L, k), a = slotAngle(at) + (L.B[(at & 3) + 4] ? (at < 4 ? -1 : 1) * 0.39 : 0), star = stars[k], from = pos.clone().setY(pos.y + 2.6), to = V(), mid = V(), h0 = X.hour(), h1 = lerp(4.4, 6.9, (placed.length + 1) / 7); let u = 0;
    bag.shift(); placed.push(k); star.g.visible = true; fly.add(k); star.tag(width(L, at)); chipsUp(); const over = put(L.B, at, k), n = L.B[at].s.length + L.B[at].o.length - 1; sky.mid(at, mid); if (over) sky.parts[at].hook.visible = true;
    D.cine = {k: 2.6, cut: true, focus: mid, f(e, l) { const b = a + 0.95 - u * 0.25, r = lerp(17, 34, u) - (tall() ? 14 : 0); e.set(Math.cos(b) * r, SKY + 9 + u * 2, Math.sin(b) * r); l.lerpVectors(star.at, mid, 0.6); }}; X.face(Math.atan2(Math.cos(a), Math.sin(a))); caption(`${k}, 끝자리 ${bits(at, width(L, at))}번 섬으로`); [4, 7, 9].forEach((s, i) => tone(SCALE[s] * 2, i * 0.16, 0.04, 2));
    await tween(2.6, t => { u = t; const e = t * t * (3 - 2 * t); sky.seat(at, n, to); star.at.lerpVectors(from, to, e); star.at.y += Math.sin(e * Math.PI) * 13; X.hour(lerp(h0, h1, t * 0.4)); }); if (run !== G.run) return; fly.delete(k); seats(); tone(1047, 0, 0.08, 2.6); tone(1319, 0.09, 0.05, 2.4);
    if (!over) { caption(`${k} 별이 제자리에 걸렸어요`); await wait(1.5); caption(''); insertDone(); return; }
    caption('자리가 없어서 줄에 매달렸어요. 등대가 움직여요'); X.thud(0.4); await wait(1.8); if (run !== G.run) return;
    // 등대 차례인 섬이 갈라짐
    const all = L.B.reduce((s, b) => s + b.s.length + b.o.length, 0), q = L.q, qa = slotAngle(q), before = {}, info = split(L), wrapR = info.wrap; for (const m of info.moves) before[m.k] = where[m.k]; log.push({k, at, i: info.i, n: info.moves.length, all}); const cm = V(Math.cos(qa) * 86, SKY + 2, Math.sin(qa) * 86); let t1 = 0, s1 = 0, bell = 0;
    for (const m of info.moves) fly.add(m.k); const old = Object.fromEntries(info.moves.map(m => [m.k, V()])); D.cine = {k: 2.2, cut: true, focus: cm, f(e, l) { if (tall()) { const s = smoothstep(t1, 0.1, 0.7), n = 50 + s * 20; e.set(cm.x * 0.86 - Math.sin(qa) * n, SKY + 26 + s * 20, cm.z * 0.86 + Math.cos(qa) * n); l.set(cm.x, SKY - 1, cm.z); return; } const b = qa + 0.5 - t1 * 0.62, r = 22 - smoothstep(t1, 0.2, 0.7) * 10; e.set(Math.cos(b) * r, SKY + 17 + smoothstep(t1, 0.1, 0.7) * 11, Math.sin(b) * r); l.copy(cm); l.y -= 1; }};
    caption(`불빛이 가리키던 ${bits(q, info.r)}번 섬이 둘로 갈라져요` + (X.mobile ? '' : ' (Space를 누르고 있으면 빨리)')); let said = 0;
    await tween(X.calm ? 0.8 : 12, t => {
      t1 = t; sky.open(q, t); sky.bright.value = 1 - 0.85 * smoothstep(t, 0, 0.1) * (1 - smoothstep(t, 0.95, 1)); X.hour(lerp(h0, h1, 0.4 + t * 0.6)); const shakeV = t < 0.26 ? 0.05 + t * 0.16 : t < 0.72 ? 0.05 * (1 - (t - 0.26) / 0.46) : 0; if (shakeV) X.jolt(shakeV, true); const beat = Math.floor(t * 40); if (beat > s1) { s1 = beat; if (t < 0.3) X.thud(0.25 + t); }
      if (t > 0.5 && !said) { said = 1; signs(); caption(`끝 ${info.r + 1}자리를 다시 보고 별들이 자리를 나눠요`); [4, 5, 7, 9].forEach((s, i) => tone(SCALE[s], i * 0.13, 0.07, 3)); }
      info.moves.forEach((m, j) => { const e = clamp((t - 0.66 - j * 0.06) / 0.14, 0, 1), [id0, n0] = before[m.k], S = L.B[m.t], n1 = [...S.s, ...S.o].indexOf(m.k); if (e < 1) { sky.seat(id0, n0, old[m.k]); sky.seat(m.t, n1, to); stars[m.k].at.lerpVectors(old[m.k], to, e * e * (3 - 2 * e)); stars[m.k].at.y += Math.sin(e * Math.PI) * (id0 === m.t && n0 === n1 ? 1.2 : 6); } else if (fly.has(m.k)) { fly.delete(m.k); where[m.k] = [m.t, n1]; bell++; tone(SCALE[(3 + bell * 2) % 10] * 2, 0, 0.05, 2); } });
    }); if (run !== G.run) return; fly.clear(); seats(); signs(); aim(false);
    const stay = info.moves.filter(m => m.t === info.i).map(m => m.k), go = info.moves.filter(m => m.t === info.ni).map(m => m.k); caption(`${go.length ? go.join(', ') + '은 새 섬 ' + bits(info.ni, info.r + 1) + '번으로' : '옮겨 갈 별은 없었고'}${stay.length ? ', ' + stay.join(', ') + '은 그대로' : ''}`.replace(/^/, '')); await wait(3); if (run !== G.run) return;
    caption(wrapR ? '네 섬이 모두 갈라졌어요. 이제부터는 모든 섬이 끝 3자리를 봐요 (r=3, q=0)' : `등대 불빛이 다음 차례인 ${bits(L.q, L.r)}번 섬으로 넘어가요 (q=${L.q})`); await wait(2.8); caption(''); insertDone();
  }
  function insertDone() { D.save(); chipsUp(); seats(); signs(); aim(false); }

  // ---------- 마무리: 한 번에 옮긴 별 수를 대이사와 비교 ----------
  async function finish() {
    const run = G.run; G.state = 'over'; stage = 'end'; busy(true); quests.stop(); chipsUp(); X.lamps.m.visible = true; X.lamps.u.uRise.value = 0; const c = V(0, SKY, 0); let t = 0; D.cine = {k: 1.2, cut: true, focus: c, f(e, l, dt) { t += dt; const a = 2.2 + t * 0.03, r = tall() ? 205 : 148; e.set(Math.cos(a) * r, SKY + 44, Math.sin(a) * r); l.set(0, SKY - (tall() ? 22 : 15), 0); }}; caption(VISTA3); await wait(8); if (run !== G.run) return; caption('');
    const cols = log.map(g => `<td>${bits(g.i, 2)}번</td>`).join(''), row = (n, f) => `<tr><th>${n}</th>${log.map(g => `<td>${f(g)}</td>`).join('')}</tr>`;
    X.end({title: ENDING3, result: '섬이 넓어질 때마다 이름표를 다시 본 별의 수예요.', table: `<table><tr><th>갈라진 섬(버킷)</th>${cols}</tr>${row('차례인 섬만 (오늘)', g => `<b class="d">${g.n}개</b>`)}${row('별섬 전체가 이사했다면', g => `${g.all}개`)}</table>`,
      lesson: '이 방법이 linear hashing이에요. 넘친 섬이 아니라 차례(q)인 섬을 하나씩만 가르기 때문에, 한 번에 옮기는 별이 적어요. 대신 차례가 올 때까지는 별이 줄(overflow 체인)에 매달려 기다려요.', next: '넷째 날로: 하늘 문', again: '셋째 날 다시 하기'});
  }

  // ---------- 매 순간 ----------
  const hums = {};
  function update(dt, T) {
    if (stage === 'off') return; const free = G.state === 'roam' && !document.body.classList.contains('busy'); sky.update(dt, T); for (const k of ALL) if (stars[k].g.visible) stars[k].spin(T); for (const k in where) if (!fly.has(k)) sky.seat(where[k][0], where[k][1], stars[k].at);
    if (stage === 'first') { stars.C5.at.copy(fresh1).setY(fresh1.y + Math.sin(T * 1.6) * 0.15); if (free && pos.distanceTo(fresh1) < 3) { stars.C5.g.visible = false; stage = 'bring'; [5, 7, 8, 9].forEach((s, i) => tone(SCALE[s], i * 0.1, 0.07, 2.4)); pick('C5', null, FIRST.wish); } }
    quests.update(dt, T, free); if (!free) return; prompt();
    for (const id in sky.parts) { const q = sky.parts[id], d = Math.hypot(pos.x - q.o.x, pos.z - q.o.z); if (q.o.r > 0 && d < 6.5 && pos.y > SKY - 4) { if (!hums[id]) { hums[id] = 1; sky.hum[id].forEach((s, i) => tone(SCALE[s] * 2, i * 0.18, 0.045, 2.6)); caption(sky.names[id]); setTimeout(() => { if (G.state === 'roam') caption(''); }, 2200); } } else if (d > 12) hums[id] = 0; }
  }
  sky.root.traverse(o => { if (o.isMesh && o.castShadow) (D.shades ??= []).push(o); }); // 아래 섬에 있을 때는 그늘을 드리우지 않음
  D.debug = {quests, sky, state: () => ({stage, bag, placed, L, log})}; return D;
}
