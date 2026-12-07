import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';
import { artistProfiles } from '../public/profiles.js';

const app = readFileSync('public/app.js', 'utf8');
const html = readFileSync('public/index.html', 'utf8');
const css = readFileSync('public/styles.css', 'utf8');

function renderWith(artists = []) {
  const start = app.indexOf('function renderArtists() {');
  const end = app.indexOf('\nfunction renderArtistDetail(', start);
  assert.ok(start >= 0 && end > start);
  const grid = { innerHTML: '' };
  let photoSetupRuns = 0;
  const context = {
    state: { events: [], artists },
    artistProfiles,
    findElement: selector => selector === '#artistsGrid' ? grid : null,
    photoTag: artist => `<span>${artist.name}</span>`,
    esc: value => String(value),
    simpleGenre: value => String(value || ''),
    enhanceArtistPhotos: () => { photoSetupRuns++; },
    Number
  };
  vm.runInNewContext(app.slice(start, end) + '\nrenderArtists();', context);
  return { markup: grid.innerHTML, photoSetupRuns };
}

test('Артисты отображаются даже без API и без загруженных концертов', () => {
  const { markup, photoSetupRuns } = renderWith();
  assert.equal((markup.match(/class="artist-tile"/g) || []).length, artistProfiles.length);
  assert.match(markup, /Профиль 100 gecs/);
  assert.match(markup, /Профиль Death Grips/);
  assert.match(markup, /Профиль Хаски/);
  assert.equal(photoSetupRuns, 1);
});

test('Дополнительные артисты из БД показываются без дубликатов', () => {
  const { markup } = renderWith([
    { id: 97, name: 'Новый артист', genre: 'Электроника' },
    { id: 99, name: 'Death Grips', genre: 'Experimental' },
    { id: 98, name: null },
  ]);
  assert.match(markup, /data-artist-open="db-97"/);
  assert.doesNotMatch(markup, /data-artist-open="db-99"/);
  assert.equal((markup.match(/class="artist-tile"/g) || []).length, artistProfiles.length + 1);
});

test('Страница артистов рендерится до запроса к серверу', () => {
  const start = app.slice(app.indexOf('function start() {'), app.indexOf('function updateOrganizerNavigation()'));
  assert.ok(start.indexOf('renderArtists();') < start.indexOf('setupRoutingAndStartup();'));
});

test('Точки в надписи на главной заменены наклонными разделителями', () => {
  assert.match(html, /КОНЦЕРТЫ <span class="overline-separator"[^>]*>\/<\/span> ФЕСТИВАЛИ/);
  assert.match(css, /\.overline \.overline-separator/);
  assert.doesNotMatch(html, /КОНЦЕРТЫ <span>·<\/span>/);
});
