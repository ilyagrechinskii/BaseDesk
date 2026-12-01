// Локальный предпросмотр раздела «Склад» без backend.
import { mockRecords } from '../../mock-records.js';
import { products } from './mock-data.js';
import { mountWarehousePage } from './page.js';

mountWarehousePage(document.getElementById('app'), {
  records: mockRecords('preview-warehouse-page', 'warehouse', products),
});
