# Общий клиент BaseDesk
Импортируйте createApi из src/frontend/api.js. Передавайте token из результата входа, workspaceId из context.workspace.id и organizationId из context.organization.id. Клиент выставляет Authorization: Bearer и подставляет идентификаторы в путь. Новый экземпляр нужен при смене пользователя.

## Илье — организации
Пример из модуля рядом с api.js:

```js
import { createApi } from './api.js';
const session = await createApi().signIn(email, password);
const api = createApi(session.token);
const context = await api.current();
const organization = api.organization(context.organization.id);
const saved = await organization.get();
```

Для создания используйте api.createOrganization(dto). Для предварительного контракта docs/api-contracts.md доступны organization.patch({ name }), organization.sections() и organization.setSections(items). Реализация PATCH и замены разделов зависит от версии сервера.

## Андрею — клиенты и задачи
В версии backend с WorkspaceController используйте адаптер рабочего пространства:

```js
const clients = api.records(context.workspace.id, 'clients');
const tasks = api.records(context.workspace.id, 'tasks');
const rows = await clients.list();
const saved = await tasks.create(taskDto);
await tasks.update(saved.id, updatedTaskDto);
await tasks.delete(saved.id);
```

Для маршрутов из docs/api-contracts.md выберите api.organization(organizationId).records('clients') или .records('tasks'). В этом варианте список и создание используют /organizations/{id}/{resource}, а чтение, изменение и удаление записи — /{resource}/{recordId}. Адаптер выбирается по контракту сервера. Автоматических повторов операций записи нет.

## Запросы и ошибки
api.request('/health') отправляет GET. Другие методы передаются через { method, body, signal }. body — значение JavaScript. Результат — декодированный JSON, для пустого тела — undefined; JSON null остаётся null. Адаптер list() возвращает массив items. При отмене через AbortController незавершённый запрос прерывается.

```js
try {
  const items = await api.records(context.workspace.id, 'tasks').list(signal);
  renderTasks(items);
} catch (error) {
  if (signal.aborted) return;
  statusElement.textContent = error.message;
}
```

ApiError.kind принимает http, network, timeout или format. Для ошибки HTTP доступны status, errors (сообщения по полям) и problem (исходный JSON). Тайм-аут — 8 секунд. Неверный успешный JSON считается ошибкой формата.

## Подключение
Адрес по умолчанию определён в src/frontend/api-config.mjs. В Electron переопределите его переменной BASEDESK_API_URL (например, адресом другого сервера с суффиксом /api). Запросы идут через preload и главный процесс. Для режима с настоящим API выполните из корня в PowerShell:

```powershell
$env:BASEDESK_USE_BACKEND = "1"
npm start
```

Без этой переменной обычный запуск через npm start сохраняет автономный деморежим. Для выхода из серверного режима в PowerShell выполните Remove-Item Env:BASEDESK_USE_BACKEND и перезапустите приложение. Для серверного режима запустите backend со строкой подключения `ConnectionStrings__BaseDesk` по [инструкции для API приложения](../src/backend/Backend/README.md#api-приложения).

В браузере клиент использует fetch. Для другого адреса задайте window.baseDeskConfig = { apiBaseUrl: 'https://ваш-сервер/api' } в загружаемом до приложения модуле, разрешите этот origin в connect-src страницы и настройте CORS сервера.

## Проверка
Из корня выполните npm --prefix desktop run test:api. Тест запускает отдельное окно Electron с изолированным профилем и временным локальным HTTP-сервером. Он проверяет пять методов, маршруты обоих контрактов, заголовок пользователя, JSON, пустые ответы, ошибки валидации, повреждённый ответ и отключение сервера. Успешный результат — Electron API smoke: PASS.
