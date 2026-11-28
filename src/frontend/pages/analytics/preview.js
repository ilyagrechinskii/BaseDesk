// Локальный предпросмотр страницы «Аналитика» без backend.
import { renderSidebar } from '../../components/sidebar.js';
import { mockRecords } from '../../mock-records.js';
import { financeSeed } from '../finances/mock-data.js';
import { orderSeed } from '../mock-sections.js';
import { mountAnalytics } from './page.js';

const clients = [
  { id: 'c1', name: 'ООО «ТехноПлюс»' },
  { id: 'c2', name: 'ИП Сидоров' },
  { id: 'c3', name: 'ООО «Ромашка»' },
  { id: 'c4', name: 'ООО «СтройМир»' },
  { id: 'c5', name: 'ИП Ковалёв' },
  { id: 'c6', name: 'ООО «Альфа»' },
  { id: 'c7', name: 'ООО «Горизонт»' },
  { id: 'c8', name: 'ИП Морозов' },
  { id: 'c9', name: 'Студия «Вектор»' },
  { id: 'c10', name: 'ООО «Лаборатория»' },
  { id: 'c11', name: 'ООО «Север»' },
  { id: 'c12', name: 'ИП Белова' },
];

const tasks = [
  { id: 't1', title: 'Подготовить коммерческое предложение', status: 'todo' },
  { id: 't2', title: 'Согласовать макет с клиентом', status: 'todo' },
  { id: 't3', title: 'Обновить прайс-лист', status: 'inProgress' },
  { id: 't4', title: 'Настроить интеграцию с почтой', status: 'inProgress' },
  { id: 't5', title: 'Провести встречу с командой', status: 'done' },
  { id: 't6', title: 'Закрыть месяц по финансам', status: 'done' },
];

const app = document.querySelector('#app');
const context = { organization: { name: 'GreenFlow' }, sections: [] };
const session = { email: 'Илья Гречинский' };

app.className = 'bd-shell';
app.innerHTML = `${renderSidebar(context, session, 'analytics')}<main class="bd-shell__main"></main>`;

mountAnalytics(app.querySelector('main'), {
  finances: mockRecords('preview-finances', 'finances', financeSeed).list(),
  orders: mockRecords('preview-orders', 'orders', orderSeed).list(),
  clients,
  tasks,
  onBack: () => { location.hash = '#home'; },
});
