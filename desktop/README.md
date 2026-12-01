# Electron BaseDesk

Для деморежима достаточно Node.js 22.12+. Выполните из корня репозитория.

```powershell
npm run install-desktop
npm start
```

При первом запуске открывается демонстрационное рабочее пространство. Для подключения [локального API приложения](../src/backend/Backend/README.md#api-приложения) задайте переменную `BASEDESK_USE_BACKEND=1` перед запуском. В настройках можно выйти и войти с другим адресом электронной почты. Для раздела «Задачи» требуется запущенный API.

## Сборка Windows x64

Для демоверсии выполните `npm run build:win`. Для установки с готовым адресом API выполните из корня:

```powershell
npm --prefix desktop run build:win -- --config.extraMetadata.basedeskApiUrl=https://server.example/api
```

Установщик NSIS сохраняется в `desktop/dist`. После установки из сборки с адресом запуск из меню «Пуск» сразу включает серверный режим. API и PostgreSQL разворачиваются отдельно. Переменные `BASEDESK_USE_BACKEND` и `BASEDESK_API_URL` по-прежнему позволяют изменить режим для локальной проверки.
