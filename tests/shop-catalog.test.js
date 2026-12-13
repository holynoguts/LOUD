import test from 'node:test';
import assert from 'node:assert/strict';
import { asProduct, productFilters, productInput, sortProducts } from '../src/utils/product-catalog.js';

const example = {
  id: 7, title: 'LOUD! Live', description: 'Концерт', posterUrl: '/posters/uploads/53e03d29-5a6f-4c2b-8761-87cde584ab23.webp',
  price: '12500.00', availableSeats: 24, totalSeats: 50, saleMode: 'PURCHASE', status: 'SCHEDULED',
  eventDate: new Date('2027-06-20T12:00:00Z'), ageRating: '18+',
  artist: { id: 1, name: 'Artist' }, venue: { id: 2, name: 'Club', city: 'Алматы', address: 'Площадь 1' }
};

test('Модель события отображается как товар-билет', () => {
  const product = asProduct(example);
  assert.equal(product.id, 7);
  assert.equal(product.name, 'LOUD! Live');
  assert.equal(product.price, '12500.00');
  assert.equal(product.stock, 24);
  assert.equal(product.artist.name, 'Artist');
  assert.equal(product.eventUrl, '/#event/7');
});
test('Дата товара сериализуется в ISO', () => {
  assert.equal(asProduct(example).eventDate, '2027-06-20T12:00:00.000Z');
});
test('В каталоге только концертные билеты на продажу', () => {
  const { where } = productFilters({});
  assert.equal(where.saleMode, 'PURCHASE');
  assert.equal(where.status, 'SCHEDULED');
});
test('Фильтрация по поиску и городу', () => {
  const { where } = productFilters({ search: 'LOUD', city: 'Алматы' });
  assert.equal(where.OR[0].title.contains, 'LOUD');
  assert.equal(where.venue.city.equals, 'Алматы');
});
test('Фильтрация цены и наличия', () => {
  const { where } = productFilters({ minPrice: '5000', maxPrice: '20000', inStock: 'true' });
  assert.equal(where.price.gte, '5000');
  assert.equal(where.price.lte, '20000');
  assert.equal(where.availableSeats.gt, 0);
});
test('Цена минимум не может быть больше максимума', () => {
  assert.throws(() => productFilters({ minPrice: '20000', maxPrice: '100' }), /minPrice/);
});
test('Неизвестные фильтры отклоняются', () => {
  assert.throws(() => productFilters({ unsupported: '1' }), /Неизвестный фильтр/);
});
test('Некорректный ID артиста отклоняется', () => {
  assert.throws(() => productFilters({ artistId: '-1' }), /ID артиста/);
});
test('Неизвестная сортировка отклоняется', () => {
  assert.throws(() => productFilters({ sort: 'drop-table' }), /сортировка/);
});
test('Массив вместо строки фильтра отклоняется', () => {
  assert.throws(() => productFilters({ search: ['x', 'y'] }), /неверный параметр/);
});
test('Название товара преобразуется в title для Prisma Event', () => {
  const value = productInput({ name: 'Концерт', stock: 100, imageUrl: null });
  assert.equal(value.title, 'Концерт');
  assert.equal(value.totalSeats, 100);
  assert.equal(value.saleMode, 'PURCHASE');
  assert.equal(value.posterUrl, null);
});
test('Частичное обновление не меняет режим продажи', () => {
  assert.deepEqual(productInput({ name: 'Новое название' }, true), { title: 'Новое название' });
});
test('Нельзя передавать одновременно name и title', () => {
  assert.throws(() => productInput({ name: 'А', title: 'Б' }), /не оба/);
});
test('Неизвестные поля товара отклоняются', () => {
  assert.throws(() => productInput({ role: 'ADMIN' }), /Неизвестное поле/);
});
test('Нельзя передавать поле saleMode через Product API', () => {
  assert.throws(() => productInput({ saleMode: 'RESERVATION' }), /Неизвестное поле/);
});
test('Цена сортируется корректно', () => {
  const items = [{ id: 1, price: '10000', eventDate: '2027-02-02' }, { id: 2, price: '5000', eventDate: '2027-01-01' }];
  assert.deepEqual(sortProducts(items, 'price_asc').map(item => item.id), [2, 1]);
  assert.deepEqual(sortProducts(items, 'price_desc').map(item => item.id), [1, 2]);
});
