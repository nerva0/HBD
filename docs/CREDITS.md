# Credits / лицензии ассетов HBD

## v4

Шрифт [Ruslan Display](https://github.com/google/fonts/tree/main/ofl/ruslandisplay) — Copyright 2011 Oleg Snarsky, Denis Masharov, Vladimir Rabdu. Лицензия [SIL Open Font License 1.1](../native/assets/fonts/OFL.txt) включена в сборки.

Движок [Godot Engine](https://godotengine.org/license/) распространяется по лицензии MIT. Материалы прежних версий перенесены в native/assets. Иллюстрации tide.png и king.png созданы с ImageGen, модель Зверя собрана скриптом Blender проекта. Короткие эффекты синтезируются в sfx.gd. Источники материалов и авторы предыдущих версий указаны ниже.

## v3

Модели alchemist.glb и wraith.glb создаются в Blender скриптом tools/blender/build_enemies.py с флагом --specialists. Использованы скелеты и клипы Стража и Тени из проекта. Шейдеры расплава и планеты, геометрия печей и рисунок напольной гравировки созданы в коде игры.

Текстуры кладки ashlar_color.jpg и плит paving_color.jpg созданы с ImageGen. Обновлённые модели guard.glb, warden.glb и weapons.glb сгенерированы скриптами проекта в tools/blender. Декор залов, геометрия рук и эффекты выполнены в Three.js.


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

`assets/img/menu_bg.jpg`, `ending_destroy.jpg`, `ending_free.jpg` — собственные рендеры сцены HBD (модель химеры) в Blender Cycles (`tools/blender/render_keyart.py`), постобработка `tools/build_art.py`; сторонних изображений нет.

## Three.js addons

`vendor/three/addons/loaders/GLTFLoader.js`, `utils/SkeletonUtils.js`, `utils/BufferGeometryUtils.js` — из пакета `three@0.188.0`, лицензия MIT (как и Three.js, см. `vendor/three/LICENSE`). Загружены локально, без CDN.

## Звук

Синтез WebAudio в `src/systems/audio.js` — без внешних сэмплов.

## ИИ-генерация

Встроенный генератор изображений на момент сборки вернул ошибку баланса (Insufficient credits), поэтому ИИ-текстуры/иллюстрации в этой сборке не использованы; иллюстрации для меню и финалов подготовлены рендерами Blender (собственная сцена HBD).

## 0.5.0

Новых внешних ассетов нет. `assets/models/chimera.glb` пересобран собственным скриптом `tools/blender/build_chimera.py` (рога, шипы, зубы). Руки от первого лица, blob-тени, атмосферные шумы и все звуки — процедурные (код проекта). Тексты сцен (`src/data/scenes.js`) написаны по мотивам канона v2 (Вальдхейм, химера, «ОТЕЦ… ХОРОШИЙ ПЁС…»), без изменения сюжета и финалов.

## HBD IV

- Концепция исходной игры — Санечка. Основа истории Вальдхейма — Иван Игуменов. Руководитель разработки — Кирилл.
- Иллюстрации для меню и видения Зверя (`assets/img/tide.png`, `assets/img/king.png`) созданы в OpenAI ImageGen для этой ветки.
- Линия Марты и суда, игровой квартал на воде, школа, корона и доработка модели Химеры — дополнения v4 с помощью Codex. Скрипт модели — `tools/blender/build_chimera.py`.
- Настольная оболочка использует Electron. Лицензии Electron и компонентов Chromium поставляются вместе со средой исполнения.
