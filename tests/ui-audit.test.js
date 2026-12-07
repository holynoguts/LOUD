import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const source = name => readFileSync(new URL(`../public/${name}`, import.meta.url), 'utf8');

const app = source('app.js');
const styles = source('styles.css');
const index = source('index.html');
const support = source('support-chat.js');

test('Кнопка PDF содержит корректную иконку скачивания', () => {
  assert.match(app, /M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3/);
  assert.doesNotMatch(app, /seatsm/);
});

test('Дополнительные артисты открывают полноценный профиль', () => {
  assert.match(app, /data-artist-open="db-\$\{artist\.id\}"/);
  assert.match(app, /state\.artists\.find\(artist => artist\.id === Number\(databaseId\[1\]\)\)/);
});

test('Количество билетов и концертов склоняется по-русски', () => {
  assert.match(app, /countLabel\(ticketCount, 'билет', 'билета', 'билетов'\)/);
  assert.match(app, /countLabel\(events\.length, 'концерт', 'концерта', 'концертов'\)/);
});

test('У мобильного меню пять вкладок и пять колонок', () => {
  const menu = index.match(/<nav class="mobile-bottom-nav"[^>]*>([\s\S]*?)<\/nav>/);
  assert.ok(menu);
  assert.equal((menu[1].match(/<button\b/g) || []).length, 5);
  assert.match(styles, /grid-template-columns: repeat\(5, minmax\(0, 1fr\)\)/);
});

test('Боковое меню на планшете раскрывается по кнопке', () => {
  assert.match(styles, /@media \(max-width: 1180px\) and \(min-width: 761px\)/);
  assert.match(styles, /\.desktop-nav\.open\s*\{\s*display: flex/);
});

test('Чат не сбрасывает фокус ввода и положение прокрутки при обновлении', () => {
  assert.match(support, /document\.activeElement === draft/);
  assert.match(support, /const previousPosition = messages\?\.scrollTop/);
  assert.match(support, /if \(!wasNearBottom\)/);
});
