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