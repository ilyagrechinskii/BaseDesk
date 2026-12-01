# Backend (ASP.NET Core Web API)

## Требования
- Windows 10
- .NET 10 SDK

## Сборка
Откройте PowerShell и выполните (Вместо F:\BaseDesk\BaseDesk\src\backend\Backend указать свое расположение): 
dotnet build --project F:\BaseDesk\BaseDesk\src\backend\Backend

## Запуск
dotnet run --project F:\BaseDesk\BaseDesk\src\backend\Backend

## API
curl.exe http://127.0.0.1:5261/api/health

### Запуск backend с PostgreSQL (Windows 10)

Требования:
- .NET 10 SDK
- Docker Desktop для Windows (с WSL 2)

1. Запустите базу данных:
   docker compose up -d

2. Задайте строку подключения через User Secrets:
   dotnet user-secrets set "ConnectionStrings:DefaultConnection" "Host=localhost;Port=5432;Database=basedesk;Username=basedesk_user;Password=basedesk_local_password"

3. Примените миграции (если есть):
   dotnet ef database update --connection "Host=127.0.0.1;Port=5432;Database=basedesk;Username=basedesk_user;Password=basedesk_local_password"

4. Запустите приложение:
   dotnet run

Пароль `basedesk_local_password` в `docker-compose.yml` предназначен **только для локальной разработки**. В production / CI строка подключения передаётся через переменную окружения `ConnectionStrings__DefaultConnection`.

### Проверка работы

Создание
curl.exe -X POST http://127.0.0.1:5261/api/workspaces/22222222-2222-2222-2222-222222222222/tasks -H "Content-Type: application/json" -d "{\"title\":\"Позвонить клиенту\",\"description\":\"Договориться о встрече\",\"priority\":\"high\",\"dueDate\":\"2026-11-15T10:00:00+03:00\"}"

Список
curl.exe http://127.0.0.1:5261/api/workspaces/22222222-2222-2222-2222-222222222222/tasks

Канбан: только «в работе»
curl.exe "http://127.0.0.1:5261/api/workspaces/22222222-2222-2222-2222-222222222222/tasks?status=inProgress"

Календарь: ноябрь 2026
curl.exe "http://127.0.0.1:5261/api/workspaces/22222222-2222-2222-2222-222222222222/tasks?dueFrom=2026-11-01&dueTo=2026-11-30"

Одна задача
curl.exe http://127.0.0.1:5261/api/workspaces/22222222-2222-2222-2222-222222222222/tasks/44444444-4444-4444-4444-444444444441

Смена статуса (Kanban)
curl.exe -X PATCH http://127.0.0.1:5261/api/workspaces/22222222-2222-2222-2222-222222222222/tasks/44444444-4444-4444-4444-444444444441/status -H "Content-Type: application/json" -d "{\"status\":\"done\"}"

Полное обновление
curl.exe -X PUT http://127.0.0.1:5261/api/workspaces/22222222-2222-2222-2222-222222222222/tasks/44444444-4444-4444-4444-444444444441 -H "Content-Type: application/json" -d "{\"title\":\"Позвонить клиенту (перенос)\",\"description\":null,\"priority\":\"critical\",\"dueDate\":\"2026-11-20T12:00:00Z\"}"

Удаление
curl.exe -X DELETE http://127.0.0.1:5261/api/workspaces/22222222-2222-2222-2222-222222222222/tasks/44444444-4444-4444-4444-444444444441

## API приложения

При заданной строке `ConnectionStrings__BaseDesk` сервер использует API рабочего пространства для Electron. Настройте его по шагам ниже. Для маршрутов ниже по основному разделу README используйте `ConnectionStrings__DefaultConnection` и контекст `AppDbContext`.

Требуются .NET 10 SDK и PostgreSQL 17. Команды выполняются из корня репозитория. Если PowerShell выбирает x86 runtime без SDK, используйте 64-битный `dotnet.exe` из `C:\Program Files\dotnet`.

Для чистой локальной БД задайте собственный пароль в переменной `BASEDESK_DB_PASSWORD`. Используйте его же при повторном запуске существующего тома.

```powershell
$env:BASEDESK_DB_PASSWORD = 'ваш-локальный-пароль'
docker compose up -d --wait
$env:ConnectionStrings__BaseDesk = "Host=127.0.0.1;Port=5432;Database=basedesk;Username=basedesk;Password=$env:BASEDESK_DB_PASSWORD"
dotnet tool install --global dotnet-ef --version 10.0.0
dotnet ef database update --project src/backend/Backend --context BaseDeskDb
dotnet run --project src/backend/Backend --launch-profile http
```

Для подготовки выпуска на VPS используйте [инструкцию развёртывания](../../../deploy/README.md).

Если на компьютере уже есть PostgreSQL, можно создать отдельную БД в нём и указать соответствующую строку подключения. Health API доступен на `http://localhost:5261/api/health`. Endpoint проверяет процесс, рабочие маршруты требуют доступную БД с применённой миграцией. Маршруты и поля описаны в [контрактах](../../../docs/api-contracts.md).
