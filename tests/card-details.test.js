import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { validateCardMetadata, BANKS } from '../src/utils/card-details.js';
import { cardEntryFields, savedCardLabel } from '../public/card-entry.js';

const now = new Date('2026-11-19T12:00:00Z');
const input = {
  bank: 'Kaspi Bank',
  brand: 'Visa',
  last4: '4242',
  expiryMonth: 12,
  expiryYear: 2027
};

test('Банки и новая форма карты доступны в профиле и при покупке',
  () => {
    assert.ok(BANKS.includes('Halyk Bank') && BANKS.includes('Alatau City Bank'));
    const form = cardEntryFields();
    assert.doesNotMatch(cardEntryFields(false), / required>/);
    assert.match(readFileSync(new URL('../public/app.js', import.meta.url), 'utf8'), /<div id=\"checkoutCardForm\"/);
    for (const field of ['number', 'expiry', 'cvc', 'bank']) assert.match(form, new RegExp(`name="${field}"`));
    const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
    assert.match(app, /getCardMetadata\(form\)/);
    assert.match(app, /getCardMetadata\(f\)/);
  });

test('Сохраняются только банк, сеть, срок и последние четыре цифры',
  () => {
    assert.deepEqual(validateCardMetadata(input, now), { ...input, label: 'Kaspi Bank' });
    const value = savedCardLabel(input);
    assert.match(value, /Kaspi Bank/);
    assert.match(value, /4242/);
    assert.match(value, /12\/27/);
    assert.doesNotMatch(JSON.stringify(validateCardMetadata(input, now)), /1234 5678/);
  });

test('Сервер отвергает номер и CVC даже если их прислать напрямую',
  () => {
    for (const field of ['number', 'cardNumber', 'cvc', 'cvv', 'securityCode']) {
      assert.throws(() => validateCardMetadata({ ...input, [field]: '123' }, now), /не должны отправляться/);
    }
  });

test('Ошибочный или истёкший срок действия отклоняется',
  () => {
    assert.throws(() => validateCardMetadata({ ...input, expiryMonth: 13 }, now), /Срок/);
    assert.throws(() => validateCardMetadata({ ...input, expiryMonth: 10, expiryYear: 2026 }, now), /Срок/);
    assert.throws(() => validateCardMetadata({ ...input, last4: '42' }, now), /четыре/);
  });

test('SQL-обновление добавляет поля без удаления существующих карт',
  () => {
    const sql = readFileSync(new URL('../prisma/card-details.sql', import.meta.url), 'utf8');
    for (const field of ['bank', 'expiry_month', 'expiry_year']) assert.match(sql, new RegExp(`ADD COLUMN IF NOT EXISTS ${field}`));
    assert.doesNotMatch(sql, /DROP|TRUNCATE|DELETE/i);
  });
