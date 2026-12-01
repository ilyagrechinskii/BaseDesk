# Backend BaseDesk

Основной API Electron работает на ASP.NET Core 10 и PostgreSQL. Его контекст EF Core — `BaseDeskDb`. Клиенты и задачи используют PostgreSQL. Подготовка стенда описана в [инструкции развёртывания](../../../deploy/README.md).

## Локальный запуск

Из корня репозитория в PowerShell 7 с .NET 10 SDK и Docker Desktop выполните:

```powershell
$env:BASEDESK_DB_PASSWORD = 'ваш-локальный-пароль'
docker compose up -d --wait
$env:ConnectionStrings__BaseDesk = "Host=127.0.0.1;Port=5432;Database=basedesk;Username=basedesk;Password=$env:BASEDESK_DB_PASSWORD"
dotnet run --project src/backend/Backend -- --migrate
dotnet run --project src/backend/Backend --launch-profile http
```

Для существующего тома PostgreSQL используйте исходный пароль. Если PowerShell выбирает x86 runtime без SDK, запустите 64-битный `dotnet.exe` из `C:\Program Files\dotnet`.

Проверка процесса API: `curl.exe http://127.0.0.1:5261/api/health`. Запросы к рабочим данным используют токен сессии, см. [контракты API](../../../docs/api-contracts.md). В другом окне PowerShell запустите Electron:

```powershell
$env:BASEDESK_USE_BACKEND = '1'
npm.cmd start
```

В Electron нажмите «Создать аккаунт». Приложение выполнит вход и предложит создать организацию и выбрать разделы «Клиенты» и «Задачи». Отдельный деморежим запускается командой `npm.cmd start` без `BASEDESK_USE_BACKEND` и заданного адреса API.

Для доступа к рабочему пространству со старого пробного входа оператор может создать аккаунт со старым email через `--provision-account` до первой регистрации пользователя. Команда берёт `BaseDeskAuth__Email` и `BaseDeskAuth__Password` из окружения. Для существующего аккаунта она меняет пароль и отзывает сессии.

## Прежний API

Для работы с прежними маршрутами явно передайте `-- --legacy-api`, используйте отдельное подключение `ConnectionStrings__DefaultConnection` и контекст `AppDbContext`. Compose для VPS запускает основной API.
