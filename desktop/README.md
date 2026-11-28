# Electron BaseDesk

Требуются Node.js 22.12+ и запущенный [локальный API](../src/backend/Backend/README.md). Из корня репозитория:

```powershell
npm run install-desktop
npm start
```

Вход демонстрационный. Укажите адрес электронной почты и непустой пароль. Один и тот же адрес открывает ту же организацию. Выход доступен в настройках.

## Сборка Windows x64

Запустите `npm run build:win`. Установщик NSIS сохраняется в `desktop/dist`. Он содержит Electron и интерфейс BaseDesk. API и PostgreSQL запускаются отдельно по инструкции выше.
