// 너구리 해시섬 해싱 로직 (UI와 분리된 순수 함수 모듈)
// 정의는 SSE2029 Hashing Part 1·2 강의자료를 따른다. 로직을 바꾸면 tests/의 검증용 정답부터 돌릴 것.

// 키 인코딩: 글자 3비트 + 숫자 3비트. A=100, B=101, C=110, D=111. 예) C5 = 110101
export const LB = {A:4, B:5, C:6, D:7};
export const code = k => (LB[k[0]] << 3) | (+k[1]);
export const bits = (n, w) => n.toString(2).padStart(w, '0');
// h(k, p) = h(k) % 2^p (하위 p비트)
export const hk = (k, p) => code(k) & ((1 << p) - 1);

// 개방 주소법 탐사. T: 버킷 배열(빈 칸은 null), mode: 'lin' | 'quad'
// 반환: h(홈 버킷), path(들른 버킷 순서), at(놓일 버킷, 못 찾으면 -1)
export function probe(T, k, b, mode) {
  const h = k % b, path = [], lim = mode === 'quad' ? (b - 1) / 2 : b - 1;
  for (let i = 0; i <= lim; i++) {
    const j = mode === 'quad' ? (h + i * i) % b : (h + i) % b;
    path.push(j);
    if (T[j] == null) return {h, path, at: j};
  }
  return {h, path, at: -1};
}

// 체이닝. T[i] = 버킷 i에 매달린 키들(들어온 순서). 충돌해도 다른 버킷으로 가지 않고 자기 버킷의 체인 끝에 붙는다
// 반환: {h(버킷), at(체인에서 몇 번째, 0부터)}
export function chainPut(T, k, b) {
  const h = k % b;
  T[h] = T[h] || [];
  T[h].push(k);
  return {h, at: T[h].length - 1};
}
// k를 찾으며 비교한 키 순서 path와 위치 at(없으면 -1)
export function chainFind(T, k, b) {
  const h = k % b, path = [];
  for (const [i, x] of (T[h] || []).entries()) { path.push(x); if (x === k) return {h, path, at: i}; }
  return {h, path, at: -1};
}

// Linear hashing. L = {r, q, B}, B[i] = {s: 버킷 칸(최대 2), o: overflow 체인}
// 주소: h(k,r) < q ? h(k,r+1) : h(k,r)
export function lhAddr(L, k) {
  const a = hk(k, L.r);
  return a < L.q ? hk(k, L.r + 1) : a;
}

// 버킷 i에 k를 넣는다. 꽉 차서 overflow 체인에 넣었으면 true
export function put(B, i, k) {
  B[i] = B[i] || {s: [], o: []};
  if (B[i].s.length < 2) { B[i].s.push(k); return false; }
  B[i].o.push(k);
  return true;
}

// q 버킷을 split: 새 버킷 = 2^r + q, 내용을 h(k, r+1)로 재배치, q++ (q == 2^r 이면 r++, q = 0)
// 반환: {i: 쪼갠 버킷, ni: 새 버킷, r: split 당시 r, moves: [{k, t}], wrap: r이 올라갔으면 true}
export function split(L) {
  const i = L.q, ni = (1 << L.r) + L.q, all = [...L.B[i].s, ...L.B[i].o];
  L.B[i] = {s: [], o: []};
  L.B[ni] = {s: [], o: []};
  const moves = all.map(k => { const t = hk(k, L.r + 1); put(L.B, t, k); return {k, t}; });
  const info = {i, ni, r: L.r, moves};
  L.q++;
  if (L.q === 1 << L.r) { L.r++; L.q = 0; info.wrap = true; }
  return info;
}

// lhAddr로 버킷을 골라 k를 넣고, overflow가 나면 q 버킷을 split한다(강의자료의 삽입 순서 ①~④)
// 반환: {at: 넣은 버킷, overflow, split: split()의 결과 또는 null}
export function lhInsert(L, k) {
  const at = lhAddr(L, k), overflow = put(L.B, at, k);
  return {at, overflow, split: overflow ? split(L) : null};
}

// Extendible hashing. E = {t: 디렉토리가 보는 비트 수, D: 디렉토리(길이 2^t, 값은 버킷 번호), B: 버킷}
// B[i] = {u: 이 버킷의 키들이 함께 쓰는 하위 비트 수, s: 키(최대 2)}
export const exNew = t => ({t, D: Array.from({length: 1 << t}, (_, i) => i), B: Array.from({length: 1 << t}, () => ({u: t, s: []}))});

// h(k, t)로 디렉토리를 찾아 k를 넣는다. 버킷이 꽉 찼으면 키들을 구분하는 최소 u를 찾고, u > t면 디렉토리를 2배로 늘린 뒤 버킷을 나눈다
// 반환: {a: 디렉토리 칸, b: 버킷, overflow, u, from·to: 디렉토리 크기, made: 새 버킷 번호들, moves: [{k, b}]}
export function exInsert(E, k) {
  const a = hk(k, E.t), b = E.D[a], from = 1 << E.t, old = E.B[b];
  if (old.s.length < 2) { old.s.push(k); return {a, b, overflow: false, u: old.u, from, to: from, made: [], moves: []}; }
  const all = [...old.s, k], low = old.u, made = [];
  let u = low + 1;
  while (all.every(x => hk(x, u) === hk(k, u))) { if (u >= 6) throw new Error('같은 키는 나눌 수 없음: ' + all); u++; }
  while (E.t < u) { E.D = [...E.D, ...E.D]; E.t++; } // 새로 생긴 절반은 아직 같은 버킷을 가리킴
  for (let v = low + 1; v <= u; v++) { // 한 비트씩 더 보며, 그 비트가 다른 칸은 새 버킷을 가리키게 함
    const n = E.B.length, keep = v < u ? code(k) >> (v - 1) & 1 : 0; // 아직 키들이 갈라지지 않는 비트면 빈 버킷이 하나 생김
    E.B.push({u: v, s: []}); made.push(n);
    E.D = E.D.map((p, i) => p === b && (i >> (v - 1) & 1) !== keep ? n : p);
  }
  old.u = u; old.s = [];
  const moves = all.map(x => { const n = E.D[hk(x, E.t)]; E.B[n].s.push(x); return {k: x, b: n}; });
  return {a, b, overflow: true, u, from, to: 1 << E.t, made, moves};
}
