// Локальный предпросмотр раздела «Заказы» без backend.
import { mockRecords } from '../../mock-records.js';
import { mountOrders, orderSeed } from '../mock-sections.js';

mountOrders(document.getElementById('app'), {
  records: mockRecords('preview-orders-page', 'orders', orderSeed),
});
