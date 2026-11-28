# Локальный API BaseDesk

Требуются .NET 10 SDK и PostgreSQL 17. Команды выполняются из корня репозитория. Если PowerShell выбирает x86 runtime без SDK, используйте 64-битный `dotnet.exe` из `C:\Program Files\dotnet`.

Для чистой локальной БД задайте собственный пароль в переменной `BASEDESK_DB_PASSWORD`. Используйте его же при повторном запуске существующего тома.

```powershell
$env:BASEDESK_DB_PASSWORD = 'ваш-локальный-пароль'
docker compose up -d --wait
$env:ConnectionStrings__BaseDesk = "Host=127.0.0.1;Port=5432;Database=basedesk;Username=basedesk;Password=$env:BASEDESK_DB_PASSWORD"
dotnet tool install --global dotnet-ef --version 10.0.0
dotnet ef database update --project src/backend/Backend
dotnet run --project src/backend/Backend --launch-profile http
```

Если на компьютере уже есть PostgreSQL, можно создать отдельную БД в нём и указать соответствующую строку подключения. Health API доступен на `http://localhost:5261/api/health`. Endpoint проверяет процесс, рабочие маршруты требуют доступную БД с применённой миграцией. Маршруты и поля описаны в [контрактах](../../../docs/api-contracts.md).
