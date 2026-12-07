import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';

const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');
const bot = readFileSync(new URL('../src/services/support-bot.service.js', import.meta.url), 'utf8');

test('Фильтры не обрезают сортировку и сохраняют кнопку сброса', () => {
  assert.match(css, /grid-template-columns: minmax\(250px, 1fr\)/);
  assert.match(css, /minmax\(165px, 200px\) 80px/);
  assert.match(app, /resetFilters/);
});

test('Чат ограничен высотой окна, а переписка прокручивается внутри', () => {
  assert.match(css, /#supportScreen \.inner-page \{/);
  assert.match(css, /height: calc\(100dvh - 95px\)/);
  assert.match(css, /#supportSupport \.cs-messages \{/);
  assert.match(css, /overflow-y: auto/);
});

test('Чёрные текстовые заглушки не заменяют настоящие фотографии', () => {
  assert.match(app, /artist-photo-real/);
  assert.match(app, /artist-photo-preview/);
  for (const key of ['ye', 'saluki', 'pitbull', 'jpegmafia', 'joji', 'korn']) {
    assert.equal(existsSync(new URL(`../public/artists/${key}.webp`, import.meta.url)), false);
  }
});

test('Помощник правильно понимает просьбу вернуть деньги', async () => {
  const { supportBotIntent } = await import('../src/services/support-bot.service.js');
  assert.equal(supportBotIntent('Верните деньги за билет'), 'refund');
  assert.equal(supportBotIntent('Хочу вернуть деньги'), 'refund');
});
