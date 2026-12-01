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
