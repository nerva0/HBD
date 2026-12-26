# HBD

Браузерная хоррор-игра от первого лица. Ветка `v2` — тестовая переработка (Three.js 0.188, ES-модули, без сборки), версия `0.4.0` (визуальное обновление «Мрачная готика в детализированном low-poly»: GLB-модели Blender, PBR-текстуры, иллюстрации).

- **Тестовая сборка v2:** https://nerva0.github.io/HBD/v2/
- **Основной сайт (v1, не тронут до одобрения):** https://nerva0.github.io/HBD/
- **Тестовая сборка v1:** https://nerva0.github.io/HBD/preview/
- **Архив v1:** `v1/index.html` в этой ветке (и `/HBD/v1/` после промоушена)

## Документы

- [`docs/V2_PLAN.md`](docs/V2_PLAN.md) — план v2, этапы M0–M6, деплой, версии, состояние 0.4.0
- [`docs/VISUAL_STYLE.md`](docs/VISUAL_STYLE.md) — стиль 0.4.0: палитры, химера, враги, оружие, окружение, UI
- [`docs/CREDITS.md`](docs/CREDITS.md) — лицензии ассетов (CC0 ambientCG, собственные модели Blender, Three.js addons)
- [`docs/PERF.md`](docs/PERF.md) — замеры FPS/draw calls/треугольников 0.3.3 → 0.4.0
- [`docs/GDD.md`](docs/GDD.md) — игровые параметры и механики
- [`docs/LORE.md`](docs/LORE.md) — канон мира и финалы
- [`docs/feedback.md`](docs/feedback.md) — фидбек команды

## Запуск локально

```sh
python3 -m http.server 8765
# открыть http://localhost:8765/
```

Параметры отладки: `?seed=12345`, `?debug=1`. Автотесты логики: `/tests.html`.

## Управление

`WASD` — движение, мышь — обзор, `Shift` — бег, `Ctrl` — тихий шаг, `Пробел` — рывок, `ЛКМ` — атака, `E` — взаимодействие, `F` — аптечка, `Q` — бросок, `1–5`/колесо — оружие, `J` — журнал, `Esc` — пауза, `M` — музыка.
