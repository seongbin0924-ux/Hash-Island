// 셋째·넷째 날의 지도판: 비트 번호가 붙은 섬이나 문을 둥글게 놓고 고르게 한다. 화면 요소는 world.html의 #map을 같이 쓴다
const $ = s => document.querySelector(s);
export const at = (a, r) => [50 + Math.cos(a) * r, 50 + Math.sin(a) * r];
export const tail = (bits, n) => `<span class="bits">${bits.slice(0, bits.length - n)}<b>${n ? bits.slice(-n) : ''}</b></span>`; // 끝 n자리를 밝게
export const chips = (keys, slots = 2, hot = null) => { const row = keys.concat(Array(Math.max(0, slots - keys.length)).fill(null)), page = Array.from({length: Math.ceil(row.length / slots)}, (_, p) => row.slice(p * slots, p * slots + slots)); return page.map((l, p) => `<span class="rooms${p ? ' more' : ''}">${l.map(k => k == null ? '<i></i>' : `<i class="on${k === hot ? ' knock' : ''}" data-k="${k}">${k}</i>`).join('')}</span>`).join(''); };
// nodes: [{id, a 각도, r 거리(%), bits, name, sub(칸 모양 HTML), color, cls}], lines: [[a1, r1, a2, r2, 색]]
export function board({title, msg = '', mid = '', nodes, lines = [], pick = null, go = null}) {
  const ring = $('#ring'); ring.className = 'sky'; $('#map').hidden = false; $('#mapq').innerHTML = title; $('#mapm').innerHTML = msg; opts(null);
  ring.innerHTML = `<svg viewBox="0 0 100 100" aria-hidden="true">${lines.map(([a, r, b, q, c]) => { const [x, y] = at(a, r), [u, v] = at(b, q); return `<path d="M${x} ${y}L${u} ${v}" stroke="${c}" stroke-width=".9" stroke-opacity=".75"/>`; }).join('')}</svg><div class="mid">${mid}</div>` + nodes.map(n => { const [x, y] = at(n.a, n.r); return `<button data-i="${n.id}" class="${n.cls ?? ''}" style="left:${x}%;top:${y}%" aria-label="${n.name ?? n.bits}"><span class="disc" style="background:${n.color}">${n.bits}</span>${n.name ? `<small>${n.name}</small>` : ''}${n.sub ?? ''}</button>`; }).join('');
  for (const b of ring.querySelectorAll('button')) { b.disabled = !pick || b.classList.contains('still'); b.onclick = () => pick?.(b.dataset.i, b); }
  button(go);
}
export const node = id => $(`#ring button[data-i="${id}"]`);
export const tell = (t, m) => { if (t != null) $('#mapq').innerHTML = t; if (m != null) $('#mapm').innerHTML = m; };
export const lock = () => { for (const b of document.querySelectorAll('#ring button')) b.disabled = true; };
export const shake = b => { b.classList.remove('no'); void b.offsetWidth; b.classList.add('no'); };
export function opts(list) { const o = $('#mapopt'); o.innerHTML = ''; o.hidden = !list; for (const [t, f] of list ?? []) { const b = document.createElement('button'); b.className = 'alt'; b.innerHTML = t; b.onclick = () => f(b); o.append(b); } }
export function button(go) { const g = $('#mapgo'); g.hidden = !go; if (go) { g.textContent = go[0]; g.onclick = go[1]; g.focus({preventScroll: true}); } }
export const ask = (list, done) => new Promise(r => { opts(list.map(([t, ok, why]) => [t, b => { if (ok) { opts(null); r(t); } else { shake(b); b.disabled = true; done?.(why); } }])); }); // 맞을 때까지 고름
export const press = text => new Promise(r => button([text, r]));
export const close = () => { $('#map').hidden = true; $('#ring').className = ''; opts(null); };
export const josa = (w, pair) => { const [a, b] = pair.split('/'), c = w.charCodeAt(w.length - 1) - 0xac00, j = c >= 0 && c < 11172 ? c % 28 : 0; return w + (j === 0 || a === '으로' && j === 8 ? b : a); }; // 받침에 맞는 조사: josa('호수', '이/가'), josa('길', '으로/로')
