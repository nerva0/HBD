# Credits / лицензии ассетов HBD 0.4.1

## PBR-текстуры (CC0 1.0 Universal)

Источник: [ambientCG](https://ambientcg.com/) — материалы распространяются по CC0 (public domain), атрибуция не обязательна, но мы её фиксируем.

| Файлы в `assets/textures/` | Материал ambientCG | Лицензия |
|---|---|---|
| `wall_*` (color/normal/rough) | [Bricks113A](https://ambientcg.com/view?id=Bricks113A) | CC0 |
| `floor_*` (color/normal/rough) | [PavingStones138](https://ambientcg.com/view?id=PavingStones138) | CC0 |
| `ruins_*` (color/normal/rough) | [Rock064](https://ambientcg.com/view?id=Rock064) | CC0 |
| `wood_*` (color/normal/rough) | [Wood098](https://ambientcg.com/view?id=Wood098) | CC0 |
| `metal_*` (color/normal/rough/metalness) | [Metal064](https://ambientcg.com/view?id=Metal064) | CC0 |

Цвета затемнены и приведены к палитре «Мрачная готика в детализированном low-poly» скриптом `tools/build_textures.py`; normal/roughness/metalness — из исходных наборов. В 0.4.1 `floor_rough.jpg` дополнительно ремапится (среднее 0.53 → 0.86), чтобы каменный пол не был зеркальным.

## 3D-модели (собственные)

`assets/models/*.glb` (химера, Тень, Гончая, Страж, оружие) созданы процедурными скриптами Blender 4.5.18 LTS в `tools/blender/` специально для HBD; сторонних моделей нет. В 0.4.1 материалы химеры/врагов пересобраны с более тёмными костями/сталью/эмиссией (геометрия и анимации не менялись). Blender — инструмент сборки (GPL), в поставку сайта не входит.

## Иллюстрации

`assets/img/waldheim.jpg` — собственный игровой рендер тронного зала Вальдхейма без монстров (0.6.1, используется в меню и прологе); `ending_destroy.jpg`, `ending_free.jpg` — собственные рендеры сцены HBD в Blender Cycles (`tools/blender/render_keyart.py`), постобработка `tools/build_art.py`; сторонних изображений нет.

## Three.js addons

`vendor/three/addons/loaders/GLTFLoader.js`, `utils/SkeletonUtils.js`, `utils/BufferGeometryUtils.js` — из пакета `three@0.188.0`, лицензия MIT (как и Three.js, см. `vendor/three/LICENSE`). Загружены локально, без CDN.

## Звук

Синтез WebAudio в `src/systems/audio.js` — без внешних сэмплов.

## ИИ-генерация

Встроенный генератор изображений на момент сборки вернул ошибку баланса (Insufficient credits), поэтому ИИ-текстуры/иллюстрации в этой сборке не использованы; иллюстрации для меню и финалов подготовлены рендерами Blender (собственная сцена HBD).

## 0.5.0

Новых внешних ассетов нет. `assets/models/chimera.glb` пересобран собственным скриптом `tools/blender/build_chimera.py` (рога, шипы, зубы). Руки от первого лица, blob-тени, атмосферные шумы и все звуки — процедурные (код проекта). Тексты сцен (`src/data/scenes.js`) написаны по мотивам канона v2 (Вальдхейм, химера, «ОТЕЦ… ХОРОШИЙ ПЁС…»), без изменения сюжета и финалов.

## 0.6.0

Новые PBR-текстуры (CC0 ambientCG, обработаны `tools/build_textures_060.py`):
- `plaster_*` — PaintedPlaster017 (штукатурка Гарнизона и жилых комнат);
- `planks_*` — WoodFloor051 (дощатые полы);
- `slate_*` — Rock063 (мокрый сланец штолен);
- `ice_*` — Ice003 (лёд в леднике).
Мебель, крепи, вагонетки, рельсы, насос, очаги, стойки, лор-объекты и архитектура новых зон — процедурные примитивы проекта (`src/world/props.js`, `src/world/models.js`, `src/world/build.js`), без внешних моделей. Тексты пролога, эпилогов и осматриваемых мест (`src/data/scenes.js`, `src/data/lore.js`) написаны по мотивам канона v2 без изменения сюжета и финалов.
