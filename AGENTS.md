# Регламент проекта «HBD» для ИИ-агентов и человека

## Ветки и сайты

- `main` (ветка по умолчанию) — одобренная версия. Автоматически публикуется как основной сайт: https://nerva0.github.io/HBD/.
- `preview` — тестовая ветка для новых изменений до одобрения. Автоматически публикуется как тестовый сайт: https://nerva0.github.io/HBD/preview/.
- `gh-pages` — служебная ветка для GitHub Pages (источник: `gh-pages`, корень `/`). Её обновляет только GitHub Actions; руками не править. Корень = основной сайт (из `main`), папка `preview/` = тестовый сайт (из `preview`).
- Публикацией занимается GitHub Actions `.github/workflows/pages.yml` при пуше в `main` или `preview`. Ручная загрузка сайтов не нужна.
- Проект в разработке: версии `0.x` — тестовые (pre-release). `1.0.0` — когда Кирилл решит, что игра стала основной/стабильной.
- Сайт-копия на Cloudflare Pages (https://hbd-game.pages.dev/, проект `hbd-game`) — замороженная копия, не обновлять.

## Структура

- `index.html` — игра. Однофайловость НЕ требуется: можно разбивать на `index.html` + отдельные CSS/JS, добавлять локальные ассеты.
- `VERSION` — текущая версия, `CHANGELOG.md` — история изменений.
- `.github/workflows/pages.yml` — деплой двух сайтов через `gh-pages`.

## Цикл изменения

1. `git switch preview && git pull origin preview`.
2. Внести изменения и закоммитить.
3. `git push origin preview` → Actions обновляет тестовый сайт (проверить https://nerva0.github.io/HBD/preview/).
4. Обновить `VERSION` (`0.x.y`) и `CHANGELOG.md`.
5. После одобрения Кирилла:
   - `git switch main && git merge --ff-only preview && git push origin main` → Actions обновляет основной сайт;
   - поставить аннотированный тег `v0.x.y` на коммит `main` и запушить: `git push origin v0.x.y`;
   - создать GitHub Release (pre-release) на этот тег: заголовок и описание на русском из `CHANGELOG.md`, вложить архив с `index.html`;
   - синхронизировать preview: `git switch preview && git merge main && git push origin preview` (если `main` ушёл вперёд).
6. Сообщить Кириллу, что версия готова к тестированию / выпущена.

## Версионирование (semver)

- `PATCH` (`0.1.x`) — исправления багов, мелкие правки текста/баланса.
- `MINOR` (`0.x.0`) — новые возможности и контент (враги, оружие, механики, концовка, инфраструктура).
- `1.0.0` — первая стабильная («основная») версия.

## Технические заметки

- Репозиторий: https://github.com/nerva0/HBD (публичный, ветка по умолчанию — `main`).
- GitHub-доступ: git через osxkeychain (аккаунт `nerva0`, токен со scopes `repo` и `workflow`); локальный `user.name`/`user.email` заданы в `.git/config`.
- GitHub Pages: источник — ветка `gh-pages`, корень `/`; `.nojekyll` отключает Jekyll. В `gh-pages` публикуются `index.html`, `.nojekyll`, `VERSION` (в корне и в `preview/`).
- GitHub Actions: `.github/workflows/pages.yml`, `permissions: contents: write`, concurrency `deploy-sites` (запуски не отменяют друг друга).
- Cloudflare Pages: проект `hbd-game`, Direct Upload, hostname `hbd-game.pages.dev` — замороженная копия.
