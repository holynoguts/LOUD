import { test, expect, describe } from '@jest/globals';
import { normalizeCart } from '../../src/utils/cart-validation.js';
import { createAccessToken, verifyAccessToken } from '../../src/services/token.service.js';
import { validEmail, positiveInteger, positiveMoney, validatePurchase } from '../../src/utils/validation.js';
import { zonePrice, getVenueZones, validSeatLabel } from '../../public/venue-zones.js';

process.env.JWT_SECRET = 'practice-test-secret-with-at-least-32-characters';

const cart = (overrides = {}) => ({
  cardId: 3,
  items: [{ eventId: 1, dayIndex: 0, zoneCode: 'DANCE', quantity: 2 }],
  ...overrides
});

describe('Сервис корзины и проверки данных',
  () => {
    test('принимает корректную корзину', () => expect(normalizeCart(cart()).items).toHaveLength(1));
    test('не принимает пустую корзину', () => expect(() => normalizeCart(cart({ items: [] }))).toThrow());
    test('отвергает 11 позиций',
      () => expect(() => normalizeCart(cart({ items: Array(11).fill(cart().items[0]) }))).toThrow());
    test('проверяет выбранную карту', () => expect(() => normalizeCart(cart({ cardId: 0 }))).toThrow());
    test('проверяет ID события',
      () => expect(() => normalizeCart(cart({ items: [{ eventId: -1, zoneCode: 'DANCE' }] }))).toThrow());
    test('проверяет количество',
      () => expect(() => normalizeCart(cart({ items: [{ eventId: 1, zoneCode: 'DANCE', quantity: 9 }] }))).toThrow());
    test('проверяет индекс дня',
      () => expect(() => normalizeCart(cart({ items: [{ eventId: 1, zoneCode: 'DANCE', dayIndex: 4 }] }))).toThrow());
    test('проверяет код зоны',
      () => expect(() => normalizeCart(cart({ items: [{ eventId: 1, zoneCode: '' }] }))).toThrow());
    test('проверяет лимит билетов в заказе',
      () => expect(() => normalizeCart(cart({ items: Array(3).fill({ eventId: 1, zoneCode: 'DANCE', quantity: 8 }) }))).toThrow());
    test('нормализует адрес email', () => expect(validEmail('  HELLO@EXAMPLE.COM  ')).toBe('hello@example.com'));
    test('отвергает отрицательное количество', () => expect(() => positiveInteger(-2)).toThrow());
    test('отвергает три знака после запятой', () => expect(() => positiveMoney(12.345)).toThrow());
    test('считает цену категории',
      () => expect(zonePrice(10000, getVenueZones('Almaty Arena').find(z => z.code === 'FAN'))).toBe(14500));
    test('не разрешает место в танцполе',
      () => expect(validSeatLabel({ seated: false }, 'Ряд 1 · Место 1')).toBe(false));
    test('проверяет необходимые поля покупки',
      () => expect(() => validatePurchase({ eventId: 1, quantity: 1 })).toThrow());
  });

describe('JWT без обращения к базе',
  () => {
    test('подписывает и проверяет токен', () => expect(verifyAccessToken(createAccessToken(42)).sub).toBe('42'));
    test('отвергает подменённую подпись',
      () => {
        const token = createAccessToken(1);
        expect(verifyAccessToken(token.slice(0, -3) + 'aaa')).toBeNull();
      });
    test('отвергает произвольный токен', () => expect(verifyAccessToken('invalid')).toBeNull());
  });
