# Electron BaseDesk

Для деморежима достаточно Node.js 22.12+. Выполните из корня репозитория.

```powershell
npm run install-desktop
npm start
```

При первом запуске открывается демонстрационное рабочее пространство. Для подключения [локального API приложения](../src/backend/Backend/README.md#api-приложения) задайте переменную `BASEDESK_USE_BACKEND=1` перед запуском. В настройках можно выйти и войти с другим адресом электронной почты.

## Сборка Windows x64

Запустите `npm run build:win`. Установщик NSIS сохраняется в `desktop/dist`. Он содержит Electron и интерфейс BaseDesk. API и PostgreSQL запускаются отдельно по инструкции выше.
