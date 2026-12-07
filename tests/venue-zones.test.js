import test from 'node:test';
import assert from 'node:assert/strict';
import { getVenueZones, getVenueKind, zonePrice, validSeatLabel } from '../public/venue-zones.js';
test('Colossus предлагает танцпол и балкон',
  () => {
    assert.deepEqual(getVenueZones('Colossus Space').map(z => z.name), ['Танцпол', 'Балкон / второй этаж']);
  });
test('Almaty Arena и Центральный стадион имеют трибуны, VIP, фан и танцпол',
  () => {
    for (const name of ['Almaty Arena', 'Центральный стадион']) {
      const v = getVenueZones(name);
      assert.equal(v.length, 6);
      for (const x of ['TRIBUNE_A', 'TRIBUNE_B', 'TRIBUNE_C', 'VIP', 'FAN', 'DANCE']) assert.ok(v.some(z => z.code === x));
    }
  });
test('Сидячие места: корректность ряда и номера',
  () => {
    const z = getVenueZones('Almaty Arena').find(z => z.code === 'TRIBUNE_A');
    assert.ok(validSeatLabel(z, 'Ряд 3 · Место 8'));
    assert.ok(!validSeatLabel(z, 'Ряд 9 · Место 8'));
    assert.ok(!validSeatLabel(z, null));
  });
test('На танцполе не должно быть рядов и мест',
  () => {
    const z = getVenueZones('Colossus Space')[0];
    assert.ok(validSeatLabel(z, null));
    assert.equal(validSeatLabel(z, 'Ряд 3 · Место 2'), false);
  });
test('Расчёт категории от базовой цены',
  () => {
    assert.equal(zonePrice(10000, getVenueZones('Colossus Space')[1]), 18000);
  });
test('Фестивальная зона и тип площадки',
  () => {
    assert.equal(getVenueKind('Первомайские пруды'), 'festival');
    assert.ok(getVenueZones('Первомайские пруды').some(z => z.code === 'VIP'));
  });
