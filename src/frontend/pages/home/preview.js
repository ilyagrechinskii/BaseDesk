import { mountHomePage } from './page.js';
import { createMockOrganization } from './mock-state.js';

const root = document.getElementById('app');
if (root) mountHomePage(root, { createOrganization: createMockOrganization });
