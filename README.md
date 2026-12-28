# HBD IV · Город под водой

Нативная 3D-игра от первого лица для macOS на Apple Silicon и Windows x64. Ветка v4, версия 0.8.0-alpha.4. Рабочий проект находится в [native](native). Браузер и Node.js для игры не нужны.

В трубе над койкой кто-то стучит. На рассвете старые камеры затопит. Девушка на другом конце трубы знает, где ключ. Осталось выяснить, почему ты помнишь каждое слово приказа об открытии шлюзов.

## Запуск

В [Actions](https://github.com/nerva0/HBD/actions/workflows/desktop.yml?query=branch%3Av4) выберите успешную сборку v4, скачайте артефакт своей платформы и распакуйте архивы. Запустите HBD IV.app или HBD-IV.exe. Приложение Mac имеет локальную подпись без нотарификации Apple. Windows-бинарник без издательского сертификата. Система может показать предупреждение.

| Действие | Клавиша |
|---|---|
| Осмотреться и идти | Мышь и WASD |
| Бежать и совершить рывок | Shift и пробел |
| Взять предмет, читать, открыть | E, у цепи держать с напильником |
| Атака и парирование | Левая и правая кнопки мыши |
| Сменить оружие | 1–5 |
| Аптечка, приманка | F, Q |
| Отзвук, дар духа | R, G |
| Карта, журнал, пауза | Tab, J, Esc |
| Полный экран | F11 |

На карте наведите курсор на метку, нажмите ЛКМ для маршрута или ПКМ для сброса. Запись прогресса автоматическая при переходах, у алтаря и при важных находках. Один слот. После финала остаётся текст эпилога. Сохранения браузерных версий не импортируются.

## Разработка

Godot 4.8 stable с шаблонами экспорта той же версии. Откройте native/project.godot или выполните из корня с Godot в PATH.

```sh
cd native
mkdir -p dist
touch dist/.gdignore
godot --headless --import
godot --headless --fixed-fps 60 --quit-after 1500 -- --qa
godot --headless --fixed-fps 60 --quit-after 1500 -- --qa --regression
godot --headless --fixed-fps 60 --quit-after 73000 -- --qa --walk
godot --headless --fixed-fps 60 --quit-after 73000 -- --qa --walk --free
godot --headless --fixed-fps 60 --quit-after 73000 -- --qa --walk --council
godot --headless --export-release macOS dist/HBD-IV-macOS.zip
godot --headless --export-release "Windows Desktop" dist/HBD-IV.exe
```

[Отчёт о проверках](docs/feedback.md) · [Решения по v4](docs/V4.md) · [Источники ресурсов](docs/CREDITS.md). Остальные документы ранних версий относятся к веб-игре. Прототип перед переносом сохранён в e5606e8.
