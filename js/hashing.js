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
