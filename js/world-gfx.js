// 화면과 소리 설정. 그래픽 단계(자동·낮음·보통·높음·최고)와 소리 크기를 브라우저에 기억해 두고, 값이 바뀌면 세상에 알려 준다.
// 단계마다 무엇을 켜고 끄는지는 LEVEL 표에서만 정한다. 실제로 켜고 끄는 일은 world.js의 applyLook()
export const LEVEL = {
  // ratio 해상도 배율의 상한, grass 풀 양, near·distant 그림자 지도 크기(distant 0이면 먼 그늘 없음), ao 구석 그늘 표본 수, shafts 빛줄기 표본 수, mirror 물에 비치는 그림의 크기, sky 구름 그림의 너비, leaf 잎 양, litter 떨어진 잎 양, msaa 가장자리 다듬기, fine 고운 질감(1024)
  low: {name: '낮음', ratio: 0.8, grass: 0.16, near: 1024, distant: 0, ao: 0, shafts: 0, mirror: 0, sky: 1024, leaf: 0.7, litter: 0.15, msaa: 0, bloom: false, blur: false, fine: false},
  mid: {name: '보통', ratio: 1, grass: 0.5, near: 2048, distant: 2048, ao: 8, shafts: 0, mirror: 0, sky: 1536, leaf: 0.85, litter: 0.45, msaa: 4, bloom: true, blur: true, fine: false},
  high: {name: '높음', ratio: 1.5, grass: 0.7, near: 3072, distant: 4096, ao: 12, shafts: 14, mirror: 512, sky: 2048, leaf: 1, litter: 0.8, msaa: 4, bloom: true, blur: true, fine: true},
  ultra: {name: '최고', ratio: 2, grass: 1, near: 4096, distant: 4096, ao: 18, shafts: 26, mirror: 1024, sky: 3072, leaf: 1, litter: 1, msaa: 4, bloom: true, blur: true, fine: true},
};
export const ORDER = ['low', 'mid', 'high', 'ultra'];
const KEY = 'hashisland.look', first = {gfx: 'auto', found: null, all: 0.8, music: 0.8, fx: 0.8, muted: false}; // found: 자동일 때 지난번에 알맞았던 단계
export const look = (() => { try { return {...first, ...JSON.parse(localStorage.getItem(KEY) ?? '{}')}; } catch { return {...first}; } })();
{ const q = new URLSearchParams(location.search).get('gfx'); if (q === 'auto' || LEVEL[q]) look.gfx = q; if (look.gfx !== 'auto' && !LEVEL[look.gfx]) look.gfx = 'auto'; for (const k of ['all', 'music', 'fx']) look[k] = Math.min(1, Math.max(0, Number.isFinite(+look[k]) ? +look[k] : 0.8)); }
export const keep = () => { try { localStorage.setItem(KEY, JSON.stringify(look)); } catch { /* 저장이 막힌 곳 */ } };
// 처음 고를 단계: 그래픽 카드 이름으로 짐작하고, 실제로 느리면 world.js가 낮춤
const guess = (() => { if (matchMedia('(pointer: coarse)').matches) return 'mid'; try { const g = document.createElement('canvas').getContext('webgl'), e = g.getExtension('WEBGL_debug_renderer_info'), n = e ? g.getParameter(e.UNMASKED_RENDERER_WEBGL) : g.getParameter(g.RENDERER); g.getExtension('WEBGL_lose_context')?.loseContext(); return /SwiftShader|llvmpipe|Basic Render/i.test(n) ? 'low' : /Intel(?!.*Arc)|UHD|Iris|Vega|Radeon\(TM\) Graphics/i.test(n) ? 'mid' : 'high'; } catch { return 'mid'; } })();
export const level = () => look.gfx !== 'auto' ? look.gfx : LEVEL[look.found] ? look.found : guess;
export const loud = v => v ** 1.6; // 막대의 가운데가 귀에도 절반쯤으로 들리게

// 설정 칸: 메뉴와 제목 화면이 함께 씀. on.gfx(단계), on.sound()를 부름
export function panel(box, on) {
  box.innerHTML = `<h2>설정</h2><h3>그래픽</h3><div class="seg" role="radiogroup" aria-label="그래픽">${['auto', ...ORDER].map(k => `<button type="button" role="radio" data-g="${k}">${k === 'auto' ? '자동' : LEVEL[k].name}</button>`).join('')}</div><p class="tip" aria-live="polite"></p>
    <h3>소리</h3>${[['all', '전체'], ['music', '음악'], ['fx', '효과음']].map(([k, n]) => `<label class="bar"><span>${n}</span><input type="range" min="0" max="100" step="5" data-v="${k}" aria-label="${n} 소리 크기"><output></output></label>`).join('')}`;
  const tip = box.querySelector('.tip'), TIP = {low: '느린 기기나 배터리를 아낄 때 좋아요.', mid: '대부분의 노트북과 휴대폰에 맞아요.', high: '빛줄기, 먼 그림자, 물에 비친 풍경까지 보여요.', ultra: '가장 아름다운 화면이에요. 그래픽 카드가 있는 컴퓨터에 맞아요.'};
  const show = () => {
    for (const b of box.querySelectorAll('[data-g]')) { const me = b.dataset.g === look.gfx; b.setAttribute('aria-checked', me); b.tabIndex = me ? 0 : -1; }
    tip.textContent = look.gfx === 'auto' ? `기기에 맞춰 알아서 골라요. 지금은 '${LEVEL[level()].name}'이에요.` : TIP[look.gfx];
    for (const i of box.querySelectorAll('[data-v]')) { const v = Math.round(look[i.dataset.v] * 100); i.value = v; i.style.setProperty('--v', v + '%'); i.nextElementSibling.textContent = look.muted ? '꺼짐' : v; }
  };
  box.addEventListener('click', e => { const b = e.target.closest('[data-g]'); if (!b || b.dataset.g === look.gfx) return; look.gfx = b.dataset.g; if (look.gfx === 'auto') look.found = null; keep(); show(); on.gfx(); });
  box.addEventListener('input', e => { const k = e.target.dataset.v; if (!k) return; look[k] = e.target.value / 100; look.muted = false; keep(); show(); on.sound(k); });
  box.addEventListener('keydown', e => { const b = e.target.closest('[data-g]'), d = {ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1}[e.key]; if (b && d) { e.preventDefault(); const l = [...box.querySelectorAll('[data-g]')], n = l[(l.indexOf(b) + d + l.length) % l.length]; n.focus(); n.click(); } });
  show(); return show;
}
