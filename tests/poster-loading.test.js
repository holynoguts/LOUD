import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { poster, posterMeta } from '../public/poster-library.js';

const appSource = readFileSync('public/app.js', 'utf8');
const motion = readFileSync('public/motion.js', 'utf8');

const sample = { title: 'Концерт Хаски', artist: { name: 'Хаски' } };

test('Сохраняется собственная афиша организатора и известна локальная замена', () => {
  const event = { ...sample, posterUrl: '/posters/uploads/own-poster.jpg' };
  assert.equal(poster(event), '/posters/uploads/own-poster.jpg');
  assert.equal(posterMeta(event)?.img, '/posters/husky.webp');
  assert.match(appSource, /data-poster-fallback/);
  assert.match(appSource, /image\.src = fallback/);
});

test('Афиши на странице концерта и в афише используют общую загрузку', () => {
  assert.match(appSource, /eventPosterMarkup\(event, `Афиша \${eventName\(event\)}`, true\)/);
  assert.match(appSource, /eventPosterMarkup\(event, `Афиша \${eventName\(event\)}`, priority\)/);
  assert.match(appSource, /index < 5/);
});

test('Карточки концертов не спрятаны анимацией ожидания', () => {
  assert.doesNotMatch(motion, /\.event-grid > \*/);
});

test('Легковесные афиши доступны локально', () => {
  for (const name of ['100-gecs-afterparty', '100-gecs-comeback', 'kai-angel']) {
    const file = `public/posters/${name}.webp`;
    assert.ok(existsSync(file), `${file} не найден`);
    assert.equal(readFileSync(file).toString('ascii', 0, 4), 'RIFF');
  }
});
