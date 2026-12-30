# 사진 질감 (모두 CC0, 출처 표시 의무 없음)

| 파일 | 원본 | 출처 |
|---|---|---|
| `land.jpg`, `land-n.jpg` (위에서부터 5칸) | forrest_ground_03, rock_05, mossy_rock, sandstone_cracks | Poly Haven (옛 Texture Haven), CC0 |
| 〃 다섯째 칸 | Snow003 | ambientCG (옛 CC0 Textures), CC0 |
| `bark.jpg`, `plank.jpg` | bark_brown_02, brown_planks_04 | Poly Haven, CC0 |
| `floor.jpg` | WoodFloor041 | ambientCG, CC0 |

npm 패키지 `aframe-enviropacks` 0.10.0에 담긴 2K 원본을 512px로 줄이고, 섬마다 다른 색을 입힐 수 있게 평균 밝기를 맞췄다.
`land.jpg`는 (색 ÷ 평균 색) × 0.5의 제곱근을 저장한다. 셰이더에서는 제곱한 뒤 2를 곱해서 쓴다.
