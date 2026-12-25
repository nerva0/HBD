# Регламент проекта «HBD» для ИИ-агентов и человека

## Сайты и ветки

- `main` — стабильная, одобренная версия. Источник основного сайта: https://kripta-cbq.pages.dev/ (Cloudflare Pages, проект `hbd` — в Cloudflare имена только строчными; Direct Upload; hostname при переименовании проекта не меняется).
- `preview` — ветка для новых версий до одобрения. Из неё GitHub Pages автоматически собирает тестовый сайт: https://kirill-richard.github.io/HBD/ (источник: ветка `preview`, корень `/`).
- Новые изменения (игра, стили, тексты, баланс, исправления) вносятся ТОЛЬКО в `preview` (или в отдельные ветки с последующим merge в `preview`).
- `main` и основной сайт не обновляются без явного одобрения Кирилла.

## Цикл изменения

1. `git switch preview && git pull origin preview` (если ветки нет — создать от `main`).
2. Внести изменения (обычно в `index.html`) и закоммитить.
3. `git push origin preview` → тестовый сайт пересобирается автоматически (проверить https://kirill-richard.github.io/HBD/, что отдаётся новая версия).
4. Сообщить Кириллу, что версия готова к тестированию, и ждать одобрения. До одобрения не мержить в `main` и не трогать основной сайт.
5. После одобрения:
   - обновить `VERSION` (semver) и `CHANGELOG.md`;
   - `git switch main && git merge preview` (разрешить конфликты, если есть);
   - закоммитить версию, поставить аннотированный тег `vX.Y.Z`, `git push origin main --tags`;
   - создать GitHub Release на этот тег (заголовок и описание на русском, из `CHANGELOG.md`);
   - задеплоить `index.html` на основной сайт Cloudflare Pages: собрать zip с `index.html` в корне → дашборд Cloudflare Pages, проект `hbd` → Create deployment (Direct Upload) → загрузить zip → Deploy site; убедиться, что https://kripta-cbq.pages.dev/ отдаёт новый файл;
   - синхронизировать `preview`: `git switch preview && git merge main && git push origin preview`.

## Версионирование (semver)

- `PATCH` (1.1.x) — исправления багов, мелкие правки текста/баланса.
- `MINOR` (1.x.0) — новые возможности и контент (враги, оружие, механики, концовка).
- `MAJOR` (x.0.0) — крупные переделки, несовместимые с прежней версией.
- Каждый одобренный релиз = тег `vX.Y.Z` + GitHub Release «vX.Y.Z».
- Неодобренные тестовые сборки релизами не отмечаются — они видны в истории ветки `preview`.

## Технические заметки

- Репозиторий: https://github.com/Kirill-Richard/HBD (публичный).
- GitHub-доступ с этой машины: git через osxkeychain (пользователь `Kirill-Richard`, токен со scope `repo`); локальный `user.name`/`user.email` заданы в `.git/config`.
- GitHub Pages включён для ветки `preview` (корень), файл `.nojekyll` отключает Jekyll.
- Cloudflare Pages — Direct Upload (без Git-интеграции): деплой только вручную через дашборд в реальном Chrome.
- `index.html` — самодостаточный файл; при правках не ломать его автономность (один HTML + three.js с cdnjs).
