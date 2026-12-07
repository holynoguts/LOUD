import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const source = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');

test('Категории музыки доступны при отображении страниц LOUD!', () => {
  const beginning = source.indexOf('export function simpleGenre(genre) {');
  const ending = source.indexOf('\nfunction photoTag(', beginning);

  assert.ok(beginning >= 0 && ending > beginning, 'Функция simpleGenre должна существовать');
  const functionSource = source.slice(beginning, ending).replace('export function', 'function');
  const classify = vm.runInNewContext(`${functionSource}\nsimpleGenre`, {});

  assert.equal(classify('Hip-hop / Trap'), 'Хип-хоп');
  assert.equal(classify('Electronic / Techno'), 'Электроника');
  assert.equal(classify('Indie Rock'), 'Рок');
  assert.equal(classify('Jazz'), 'Джаз');
  assert.equal(classify(null), 'Музыка');
});
