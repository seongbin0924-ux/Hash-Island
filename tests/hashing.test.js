// CLAUDE.md "검증용 정답"을 고정하는 테스트.
// 실행: 브라우저로 tests/index.html 열기(로컬 서버 필요) 또는 Node가 있으면 `npm test`
import {code, bits, hk, probe, chainPut, chainFind, lhAddr, put, split} from '../js/hashing.js';

const tests = [];
const test = (name, fn) => tests.push({name, fn});
const eq = (got, want, what) => {
  const g = JSON.stringify(got), w = JSON.stringify(want);
  if (g !== w) throw new Error(`${what}: 기대 ${w}, 실제 ${g}`);
};

test('키 인코딩: C5 = 110101, h(k,p)는 하위 p비트', () => {
  eq(bits(code('C5'), 6), '110101', 'C5');
  eq(bits(code('A0'), 6), '100000', 'A0');
  eq(bits(code('D7'), 6), '111111', 'D7');
  eq(hk('C5', 2), 0b01, 'h(C5,2)');
  eq(hk('C5', 3), 0b101, 'h(C5,3)');
});

// 게임과 같은 순서: 주소 계산 → 삽입 → overflow면 q 버킷 split
function lhInsert(L, k) {
  const at = lhAddr(L, k), overflow = put(L.B, at, k);
  return {at, overflow, split: overflow ? split(L) : null};
}
const snap = L => L.B.map(b => b.o.length ? [b.s, b.o] : [b.s]);
const moved = info => Object.fromEntries(info.moves.map(m => [m.k, m.t]));

test('Linear hashing: 강의자료 예제 (버킷당 2칸, r=2, q=0)', () => {
  const L = {r: 2, q: 0, B: [['A0','B4'], ['A1','B5'], ['C2'], ['C3']].map(s => ({s, o: []}))};
  let x;

  x = lhInsert(L, 'C5');            // C5 → 1번 overflow, 0번 split → B4가 4번으로, q=1
  eq([x.at, x.overflow], [1, true], 'C5 삽입');
  eq([x.split.i, x.split.ni], [0, 4], 'C5 split 버킷');
  eq(moved(x.split).B4, 4, 'B4 이사');
  eq([L.r, L.q], [2, 1], 'C5 뒤 r,q');

  x = lhInsert(L, 'B0');            // B0 → h=00 < q → h(·,3)=000 → 0번, split 없음
  eq(hk('B0', 2) < 1, true, 'B0 h(·,2) < q');
  eq([x.at, x.overflow, x.split], [0, false, null], 'B0 삽입');

  x = lhInsert(L, 'D0');            // D0 → 0번 overflow, 1번 split → B5, C5가 5번으로, q=2
  eq([x.at, x.overflow], [0, true], 'D0 삽입');
  eq([x.split.i, x.split.ni], [1, 5], 'D0 split 버킷');
  eq([moved(x.split).B5, moved(x.split).C5], [5, 5], 'B5·C5 이사');
  eq([L.r, L.q], [2, 2], 'D0 뒤 r,q');

  x = lhInsert(L, 'A3');            // A3 → 3번
  eq([x.at, x.overflow], [3, false], 'A3 삽입');

  x = lhInsert(L, 'B3');            // B3 → 3번 overflow, 2번 split(6번 생성), q=3
  eq([x.at, x.overflow], [3, true], 'B3 삽입');
  eq([x.split.i, x.split.ni], [2, 6], 'B3 split 버킷');
  eq([L.r, L.q], [2, 3], 'B3 뒤 r,q');

  x = lhInsert(L, 'D6');            // D6 → 6번
  eq([x.at, x.overflow], [6, false], 'D6 삽입');

  x = lhInsert(L, 'A7');            // A7 → 3번 overflow, 3번 split(7번), C3·A3·B3 체인 유지, r=3·q=0
  eq([x.at, x.overflow], [3, true], 'A7 삽입');
  eq([x.split.i, x.split.ni, !!x.split.wrap], [3, 7, true], 'A7 split 버킷');
  eq([L.r, L.q], [3, 0], 'A7 뒤 r,q');

  // 최종: 0:[A0,B0]+[D0] 1:[A1] 2:[C2] 3:[C3,A3]+[B3] 4:[B4] 5:[B5,C5] 6:[D6] 7:[A7]
  eq(snap(L), [
    [['A0','B0'], ['D0']], [['A1']], [['C2']], [['C3','A3'], ['B3']],
    [['B4']], [['B5','C5']], [['D6']], [['A7']],
  ], '최종 배치');
});

function probeAll(keys, b, mode) {
  const T = Array(b).fill(null), at = {};
  for (const k of keys) { const p = probe(T, k, b, mode); T[p.at] = k; at[k] = p.at; }
  return at;
}

test('선형 탐사 b=7, 키 1,4,5,8,15,10 → 8은 2번, 15는 3번, 10은 6번', () => {
  const at = probeAll([1, 4, 5, 8, 15, 10], 7, 'lin');
  eq([at[8], at[15], at[10]], [2, 3, 6], '도착 버킷');
});

test('이차 탐사 b=7, 키 1,8,15,3,10 → 8은 2번, 15는 5번, 3은 3번, 10은 4번', () => {
  const at = probeAll([1, 8, 15, 3, 10], 7, 'quad');
  eq([at[8], at[15], at[3], at[10]], [2, 5, 3, 4], '도착 버킷');
});

// 선형 탐사와 같은 키(+13)를 체이닝으로. 손으로 계산: 나머지가 1인 1, 8, 15만 한 버킷에 매달림
test('체이닝 b=7, 키 1,4,5,8,15,10,13 → 1번에 1,8,15 / 15는 3번 비교, 10은 1번 비교, 모두 찾는 데 10번', () => {
  const T = Array(7).fill(null), keys = [1, 4, 5, 8, 15, 10, 13], put = {};
  for (const k of keys) put[k] = chainPut(T, k, 7);
  eq(T, [null, [1, 8, 15], null, [10], [4], [5], [13]], '버킷');
  eq([put[8], put[15], put[10]], [{h: 1, at: 1}, {h: 1, at: 2}, {h: 3, at: 0}], '들어간 자리');
  eq(chainFind(T, 15, 7).path, [1, 8, 15], '15를 찾는 길');
  eq(chainFind(T, 10, 7).path, [10], '10을 찾는 길');
  eq(chainFind(T, 22, 7), {h: 1, path: [1, 8, 15], at: -1}, '없는 22');
  eq(keys.reduce((s, k) => s + chainFind(T, k, 7).path.length, 0), 10, '비교 횟수 합');
});

export function run() {
  return tests.map(({name, fn}) => {
    try { fn(); return {name, ok: true}; }
    catch (e) { return {name, ok: false, error: e.message}; }
  });
}

// Node에서 직접 실행하면 결과를 출력하고, 실패가 있으면 종료 코드 1
if (typeof document === 'undefined' && typeof process !== 'undefined') {
  const res = run();
  for (const r of res) console.log(`${r.ok ? 'ok  ' : 'FAIL'} ${r.name}${r.ok ? '' : '\n     ' + r.error}`);
  const bad = res.filter(r => !r.ok).length;
  console.log(`\n${res.length - bad}/${res.length} 통과`);
  if (bad) process.exitCode = 1;
}
