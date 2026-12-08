# Electron BaseDesk

Для деморежима достаточно Node.js 22.12+. Выполните из корня репозитория.

```powershell
npm.cmd run install-desktop
npm.cmd start
```

При первом запуске открывается демонстрационное рабочее пространство. Для подключения [локального API приложения](../src/backend/Backend/README.md#локальный-запуск) задайте переменную `BASEDESK_USE_BACKEND=1` перед запуском. В серверном режиме создайте аккаунт в BaseDesk или войдите по своему email и паролю. При выборе «Запомнить вход на этом компьютере» Windows сохраняет зашифрованную сессию до её истечения или выхода из аккаунта. Клиенты и задачи используют PostgreSQL. Заказы, склад и финансы сохраняют демонстрационные данные в профиле Electron, аналитика подписывает источники.

## Сборка Windows x64

Команда из корня собирает выпуск с университетским API по адресу `https://web02-mmcs.sfedu.ru/api`:

```powershell
npm.cmd run build:win
```

Для отдельной тестовой сборки можно указать другой адрес:

```powershell
npm.cmd --prefix desktop run build:win -- --config.extraMetadata.basedeskApiUrl=https://server.example/api
```

Установщик NSIS сохраняется в `desktop/dist`. После установки BaseDesk открывается из меню «Пуск» и использует адрес из сборки. Переменные `BASEDESK_USE_BACKEND` и `BASEDESK_API_URL` задают режим и адрес при запуске из исходников через `npm.cmd start`.
