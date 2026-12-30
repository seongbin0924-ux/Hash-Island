// 사진 질감(assets/photo, 모두 CC0)을 불러온다. 게임은 이 모듈이 끝난 뒤에 세상을 만든다. 사진을 못 불러와도 무늬 없이 그대로 돌아간다.
// 땅 사진은 "평균 색에 대한 비율"만 담고 있어서, 섬마다 다른 색을 곱해 쓸 수 있다.
import * as THREE from 'three';

const load = n => new Promise(done => { const i = new Image(), t = setTimeout(() => done(null), 15000); i.onload = () => { clearTimeout(t); done(i); }; i.onerror = () => { clearTimeout(t); done(null); }; i.src = new URL(`../assets/photo/${n}.jpg`, import.meta.url).href; });
const [land, landN, bark, plank, floor] = await Promise.all(['land', 'land-n', 'bark', 'plank', 'floor'].map(load));
const S = 512, LAYERS = 5; // 위에서부터 솔잎 흙, 바위, 이끼 바위, 모래, 눈
export const GRAIN = {soil: 0, rock: 1, moss: 2, sand: 3, snow: 4};

const sheet = (img, w, h, fill) => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d', {willReadFrequently: true}); g.fillStyle = fill; g.fillRect(0, 0, w, h); if (img) g.drawImage(img, 0, 0, w, h); return [c, g]; };
function stack(img, fill) { // 세로로 이어 붙인 사진 → 셰이더가 번호로 골라 쓰는 질감 묶음
  const [, g] = sheet(img, S, S * LAYERS, fill), d = g.getImageData(0, 0, S, S * LAYERS).data, t = new THREE.DataArrayTexture(new Uint8Array(d.buffer), S, S, LAYERS);
  t.wrapS = t.wrapT = THREE.RepeatWrapping; t.minFilter = THREE.LinearMipmapLinearFilter; t.magFilter = THREE.LinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true; return t;
}
export const photoTex = stack(land, 'rgb(180,180,180)'), photoNormal = stack(landN, 'rgb(128,128,255)');

// 캔버스 그림에 덧입힐 결. 평균이 가운데 회색이라 overlay로 얹으면 밝기는 그대로이고 결만 생김
const grains = {};
function grain(k) { return grains[k] ??= (() => { const [c, g] = sheet(null, S, S, '#808080'); if (!land) return c; g.drawImage(land, 0, k * S, S, S, 0, 0, S, S); const m = g.getImageData(0, 0, S, S), d = m.data; for (let i = 0; i < d.length; i++) if (i % 4 < 3) d[i] = d[i] * d[i] / 255; g.putImageData(m, 0, 0); return c; })(); }
export function rub(g, n, k, a, size = n) { g.save(); g.globalAlpha = a; g.globalCompositeOperation = 'overlay'; for (let y = 0; y < n; y += size) for (let x = 0; x < n; x += size) g.drawImage(grain(k), x, y, size, size); g.restore(); }
const flat = img => { const t = new THREE.CanvasTexture(sheet(img, S, S, '#b4b4b4')[0]); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t; };
export const PHOTO = {bark: flat(bark), plank: flat(plank), floor: flat(floor)};
