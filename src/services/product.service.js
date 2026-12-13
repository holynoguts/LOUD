import { eventService } from './event.service.js';
import { notFound } from '../utils/ApiError.js';
import { asProduct, sortProducts } from '../utils/product-catalog.js';

export const productService = {
  async list({ where, sort }) {
    const events = await eventService.list(where);
    return sortProducts(events.map(asProduct), sort);
  },
  async get(id) {
    const event = await eventService.get(id);
    if (event.saleMode !== 'PURCHASE') throw notFound('Товар не найден');
    return asProduct(event);
  },
  async create(data) {
    const event = await eventService.create({ ...data, saleMode: 'PURCHASE' });
    return asProduct(event);
  },
  async update(id, data) {
    const existing = await eventService.get(id);
    if (existing.saleMode !== 'PURCHASE') throw notFound('Товар не найден');
    const event = await eventService.update(id, data);
    return asProduct(event);
  },
  async remove(id) {
    const existing = await eventService.get(id);
    if (existing.saleMode !== 'PURCHASE') throw notFound('Товар не найден');
    return eventService.remove(id);
  }
};
