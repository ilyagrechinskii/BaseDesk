# HTTP API BaseDesk v0.0.1

Electron обращается к отдельному ASP.NET Core API на `http://localhost:5261/api`. Кроме health, запросы передают UUID локального mock-аккаунта в `X-BaseDesk-User`. Этот заголовок задаёт контекст демонстрационного аккаунта. Сервер запускается на loopback, CORS разрешает origin `basedesk://app`.

Тела запросов и ответы используют JSON и `camelCase`. Идентификаторы — UUID, timestamps — ISO 8601 UTC, календарные даты — `YYYY-MM-DD`. POST возвращает 201 и `Location`, DELETE возвращает 204 без тела. Списки возвращают `{ "items": [...] }`. Поиск и пагинация клиентов выполняются в Electron.

| Метод | Маршрут | Ответ |
| --- | --- | --- |
| GET | `/api/health` | Состояние процесса API |
| GET | `/api/organizations/current` | Организация владельца, рабочее пространство и разделы |
| GET | `/api/organizations/{id}` | Та же структура для указанной организации |
| POST | `/api/organizations` | Созданные организация, рабочее пространство и разделы |
| GET | `/api/workspaces/{workspaceId}` | `id`, `organizationId`, `name` |
| GET | `/api/workspaces/{workspaceId}/sections` | Список подключённых разделов |
| PUT | `/api/workspaces/{workspaceId}/sections/{key}` | Подключённый раздел, повторный вызов возвращает ту же запись |
| GET, POST | `/api/workspaces/{workspaceId}/clients` | Список или созданный клиент |
| GET, PUT, DELETE | `/api/workspaces/{workspaceId}/clients/{id}` | Клиент, обновлённый клиент или 204 |
| GET, POST | `/api/workspaces/{workspaceId}/tasks` | Список или созданная задача |
| PATCH | `/api/workspaces/{workspaceId}/tasks/{id}/status` | Задача после смены статуса |
| GET, PUT, DELETE | `/api/workspaces/{workspaceId}/tasks/{id}` | Задача, обновлённая задача или 204 |

## Организация

POST принимает, например, `{ "name": "Студия Вектор", "description": "Дизайн", "sectionKeys": ["clients", "warehouse"] }`. Необязательный `logo` — data URL PNG, JPEG или WebP до 256 КиБ исходного файла. Название обязательно, до 120 символов, описание — до 1000. Разрешены ключи `clients`, `orders`, `warehouse`, `tasks`. Можно выбрать пустой список. Финансы и аналитика доступны глобально.

Запрос создаёт одну организацию на владельца. Организация, участник с ролью владельца, рабочее пространство и разделы сохраняются одним `SaveChanges`. Ответ содержит `organization` с `id`, `name`, `description`, `logo`, `createdAt`, `updatedAt`, объект `workspace` и массив `sections`. У разделов есть `id`, `workspaceId`, `key`, `title`, `position`, `enabled`.

## Клиенты и задачи

Клиент принимает `name` (обязательно, до 160 символов), `email` (до 254, валидный адрес), `phone` (до 32) и `notes` (до 2000). Три последних поля могут быть `null`. Ответ дополнительно содержит `id`, `workspaceId`, `createdAt` и `updatedAt`.

Задача принимает `title` (обязательно, до 200), `description` (до 4000), `clientId` (UUID клиента из того же пространства), `status` (`todo`, `inProgress`, `done`), `dueDate`, `priority` (`low`, `medium`, `high`) и `assignee` (до 160). Значения по умолчанию для статуса и приоритета — `todo` и `medium`. Описание, дата, время дедлайна (`dueAt` в ISO 8601), исполнитель и ссылка на клиента могут быть `null`.

У нового дедлайна `dueDate` передаёт календарную дату, а `dueAt` передаёт точное время. У прежних задач без времени `dueAt` остаётся `null`.

PUT передаёт полный набор изменяемых полей. PATCH статуса принимает только `{ "status": "inProgress" }` и сохраняет остальные поля задачи. Пространство берётся из маршрута, запись из другого пространства недоступна. Клиента со связанными задачами можно удалить после снятия связей.

## Ошибки

API использует `application/problem+json` с полями `title`, `status` и, при валидации, словарём `errors`. 400 означает некорректный запрос, 404 — отсутствующий или недоступный ресурс, 409 — конфликт состояния или связи, 503 — временную недоступность БД. Неожиданные ошибки возвращают 500 с общим сообщением. Подробности исключений остаются в журнале API.
