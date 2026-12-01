// Локальный предпросмотр раздела «Финансы» без backend.
import { renderSidebar } from '../../components/sidebar.js';
import { mockRecords } from '../../mock-records.js';
import { financeSeed } from './mock-data.js';
import { mountFinances } from './page.js';

const app = document.querySelector('#app');
const context = {
  organization: { name: 'GreenFlow' },
  sections: [],
};
const session = { email: 'Илья Гречинский' };

app.className = 'bd-shell';
app.innerHTML = `${renderSidebar(context, session, 'finances')}<main class="bd-shell__main"></main>`;

const store = mockRecords('preview-finances', 'finances', financeSeed);
mountFinances(app.querySelector('main'), {
  records: store,
  onBack: () => { location.hash = '#home'; },
});
