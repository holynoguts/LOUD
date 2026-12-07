import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createAccessToken, verifyAccessToken } from '../src/services/token.service.js';
import { normalizeCart } from '../src/utils/cart-validation.js';
import { getVenueZones, zonePrice } from '../public/venue-zones.js';

process.env.JWT_SECRET = 'test-secret-for-LOUD-longer-than-32-characters';

test('JWT создаётся и проверяется',
  () => {
    const token = createAccessToken(42);
    assert.equal(verifyAccessToken(token)?.sub, '42');
  });
test('JWT не принимает подменённую подпись',
  () => {
    const parts = createAccessToken(42).split('.');
    parts[2] = parts[2].slice(0, -2) + 'ab';
    assert.equal(verifyAccessToken(parts.join('.')), null);
  });
test('Корзина принимает один билет',
  () => {
    const cart = normalizeCart({ cardId: 5, items: [{ eventId: 1, dayIndex: 0, zoneCode: 'DANCE', quantity: 1 }] });
    assert.equal(cart.items[0].eventId, 1);
  });
test('Корзина отклоняет больше 8 билетов',
  () => {
    assert.throws(() => normalizeCart({ cardId: 5, items: [{ eventId: 1, zoneCode: 'DANCE', quantity: 9 }] }));
  });
test('Корзина отклоняет пустые позиции', () => {
  assert.throws(() => normalizeCart({ cardId: 5, items: [] }));
});
test('Стоимость зоны берётся из серверной логики',
  () => {
    const zone = getVenueZones('Colossus Space').find(z => z.code === 'BALCONY');
    assert.equal(zonePrice(10000, zone), 18000);
  });
