import test from 'node:test';
import assert from 'node:assert/strict';
import {
  eventText,
  cancellationText,
  cleanEventDescription,
  programMarkup
} from '../public/event-display.js';

test('Описание концерта можно взять из данных или каталога', () => {
  const article = { intro: 'Описание из каталога' };
  assert.equal(eventText({ shortDescription: 'Описание организатора' }, article, 'shortDescription'), 'Описание организатора');
  assert.equal(eventText({}, article, 'shortDescription'), 'Описание из каталога');
});

test('Повтор заголовка в начале описания удаляется', () => {
  const event = { title: 'LOUD! Live' };
  assert.equal(cleanEventDescription(event, 'LOUD! Live — выступление артистов'), 'выступление артистов');
  assert.equal(cleanEventDescription(event, 'Отдельное описание'), 'Отдельное описание');
});

test('Причина отмены отображается для обычных и произвольных причин', () => {
  assert.equal(cancellationText({ cancellationReason: 'SAFETY' }), 'Безопасность посетителей');
  assert.equal(cancellationText({ cancellationReason: 'OTHER', cancellationDetails: '{"ru":"Перенос площадки"}' }), 'Перенос площадки');
});

test('Программа концерта сохраняет время и экранирует HTML', () => {
  const html = programMarkup('18:30 — Открытие дверей\n20:00 — <Сет>');
  assert.match(html, /<time>18:30<\/time>/);
  assert.match(html, /&lt;Сет&gt;/);
  assert.equal(programMarkup('  \n '), '');
});
