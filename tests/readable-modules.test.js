import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { countLabel, esc, money, dateLocalValue, toISO } from '../public/text-utils.js';
import { readCart, readIds, storeIds } from '../public/storage.js';
import { poster, posterMeta } from '../public/poster-library.js';

const projectRoot = resolve(dirname(fileURLToPath(import.meta.url)), '..');

test('Подписи, суммы и пользовательский текст отображаются правильно', () => {
  assert.equal(countLabel(1, 'билет', 'билета', 'билетов'), 'билет');
  assert.equal(countLabel(2, 'билет', 'билета', 'билетов'), 'билета');
  assert.equal(countLabel(12, 'билет', 'билета', 'билетов'), 'билетов');
  assert.equal(countLabel(21, 'билет', 'билета', 'билетов'), 'билет');
  assert.match(money(12500), /12\s?500\s?₸/);
  assert.equal(esc('<script>"&'), '&lt;script&gt;&quot;&amp;');
});

test('Время мероприятия переводится в часовой пояс Алматы', () => {
  assert.equal(dateLocalValue('2027-03-10T15:00:00Z'), '2027-03-10T20:00');
  assert.equal(toISO('2027-03-10T20:00'), '2027-03-10T15:00:00.000Z');
  assert.throws(() => toISO(''), /корректную дату/);
});

test('Афиши выбираются без изменения привязки к событию', () => {
  const event = {
    title: 'Концерт Хаски',
    artist: { name: 'Хаски' },
    venue: { name: 'Motor Club' }
  };

  assert.equal(posterMeta(event).key, 'husky');
  assert.equal(poster(event), '/posters/husky.webp');
  assert.equal(poster({ ...event, posterUrl: '/posters/uploads/custom.jpg' }), '/posters/uploads/custom.jpg');
});

test('Корзина отклоняет повреждённые записи и хранит корректные', () => {
  const previous = globalThis.localStorage;
  const values = new Map();
  globalThis.localStorage = {
    getItem: key => values.get(key) ?? null,
    setItem: (key, value) => values.set(key, value)
  };

  try {
    values.set('loud-cart', JSON.stringify([
      { eventId: 1, dayIndex: 0, zoneCode: 'FAN', quantity: 2 },
      { eventId: 1, dayIndex: 0, zoneCode: 'FAN', quantity: 99 },
      { eventId: 'wrong', dayIndex: 0, zoneCode: 'FAN', quantity: 1 }
    ]));

    assert.deepEqual(readCart(), [{ eventId: 1, dayIndex: 0, zoneCode: 'FAN', quantity: 2 }]);
    storeIds('favorites', [1, 2]);
    assert.deepEqual(readIds('favorites'), [1, 2]);
    values.set('loud-cart', 'invalid-json');
    assert.deepEqual(readCart(), []);
  } finally {
    globalThis.localStorage = previous;
  }
});

test('Все клиентские модули подключаются существующими относительными путями', () => {
  const files = [
    'public/app.js',
    'public/storage.js',
    'public/text-utils.js',
    'public/poster-library.js',
    'public/support-chat.js'
  ];

  for (const file of files) {
    const source = readFileSync(resolve(projectRoot, file), 'utf8');
    const imports = source.matchAll(/\bfrom\s+['"](\.[^'"]+)['"]/g);

    for (const match of imports) {
      const target = resolve(dirname(resolve(projectRoot, file)), match[1]);
      assert.ok(existsSync(target), `Не найден импорт ${match[1]} в ${file}`);
    }
  }
});

test('Кнопка вызова специалиста имеет понятную SVG-иконку', () => {
  const source = readFileSync(resolve(projectRoot, 'public/support-chat.js'), 'utf8');
  assert.match(source, /data-cs-escalate/);
  assert.match(source, /<svg viewBox="0 0 24 24" aria-hidden="true">/);
  assert.doesNotMatch(source, /⌁/);
});
