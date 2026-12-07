import test from 'node:test';
import assert from 'node:assert/strict';
import { validatePurchase, validateEvent } from '../src/utils/validation.js';

const purchase = {
  customerName: 'Гость',
  customerEmail: 'Guest@Example.com',
  quantity: 2,
  eventId: 1,
  cardId: 2
};
test('Покупка: корректные данные и нормализация email',
  () => {
    assert.deepEqual(validatePurchase(purchase), { ...purchase, customerEmail: 'guest@example.com' });
  });
test('Покупка: нельзя заказать больше 8 билетов',
  () => {
    assert.throws(() => validatePurchase({ ...purchase, quantity: 9 }), /не больше 8/i);
  });
test('Покупка: отсутствие полей и неправильный email',
  () => {
    assert.throws(() => validatePurchase({ ...purchase, customerEmail: 'not-an-email' }), /email/i);
    assert.throws(() => validatePurchase({ ...purchase, eventId: 0 }), /положительное/i);
    assert.throws(() => validatePurchase({ ...purchase, totalPrice: 1 }), /Недопустимое поле/i);
  });
test('У события есть два разрешённых режима продажи',
  () => {
    assert.deepEqual(validateEvent({ saleMode: 'PURCHASE' }, true), { saleMode: 'PURCHASE' });
    assert.deepEqual(validateEvent({ saleMode: 'RESERVATION' }, true), { saleMode: 'RESERVATION' });
    assert.throws(() => validateEvent({ saleMode: 'PAYPAL' }, true), /saleMode/i);
  });

test('Покупка требует карту',
  () => {
    assert.throws(() => validatePurchase({ ...purchase, cardId: undefined }), /карту|cardId/);
    assert.throws(() => validatePurchase({ ...purchase, cardId: 0 }), /карту|cardId/);
  });
