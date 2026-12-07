import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import vm from 'node:vm';

const app = readFileSync('public/app.js', 'utf8');
const css = readFileSync('public/styles.css', 'utf8');

function extractedFunction(name, nextPart) {
  const start = app.indexOf(`function ${name}(`);
  const end = app.indexOf(nextPart, start);
  assert.ok(start >= 0 && end > start);
  return app.slice(start, end);
}

test('Фотография артиста перебирает источники, а затем оставляет собственный фон', () => {
  const sources = ['https://artist.example/portrait.jpg', '/artist-photo/artist', 'https://wsrv.nl/?url=artist'];
  const events = {};
  const image = {
    dataset: { photoSources: JSON.stringify(sources), photoAttempt: '0' },
    src: sources[0], complete: false, naturalWidth: 0, removed: false,
    classList: { add: name => { image.ready = name; } },
    addEventListener: (type, cb) => { events[type] = cb; },
    remove: () => { image.removed = true; }
  };
  const context = { document: { querySelectorAll: () => [image] }, Number, JSON };
  const fn = `${extractedFunction('enhanceArtistPhotos', '\nfunction toast(')}\nenhanceArtistPhotos();`;
  vm.runInNewContext(fn, context);
  events.error();
  assert.equal(image.src, sources[1]);
  events.error();
  assert.equal(image.src, sources[2]);
  events.error();
  assert.equal(image.removed, true);
  assert.match(app, /artist-photo-name/);
  assert.doesNotMatch(app, /artistPreviewImages/);
});

test('Изображение площадки пробует запасные адреса без бесконечного цикла', () => {
  class HTMLImageElement {}
  const img = new HTMLImageElement();
  const sources = ['https://venue.example/a.jpg', '/venue-photo/1', 'https://wsrv.nl/?url=venue'];
  img.dataset = { venueSources: JSON.stringify(sources), venueAttempt: '0' };
  img.attributes = new Set(['data-venue-sources']);
  img.hasAttribute = attr => img.attributes.has(attr);
  img.parentElement = { classList: { add: name => { img.lastClass = name; } } };
  img.remove = () => { img.removed = true; };
  const context = { HTMLImageElement, Number, JSON };
  const fn = `${extractedFunction('handleMissingVenuePhoto', "\ndocument.addEventListener('error',")}\nhandleMissingVenuePhoto(event);`;
  vm.runInNewContext(fn, { ...context, event: { target: img } });
  assert.equal(img.src, sources[1]);
  vm.runInNewContext(fn, { ...context, event: { target: img } });
  assert.equal(img.src, sources[2]);
  vm.runInNewContext(fn, { ...context, event: { target: img } });
  assert.equal(img.removed, true);
  assert.equal(img.lastClass, 'venue-image-empty');
  assert.match(css, /\.venue-image-empty/);
});

test('В интерфейсе убраны старые служебные подсказки о дне и зонах', () => {
  assert.doesNotMatch(app, /Билет действителен только на выбранный день/);
  assert.doesNotMatch(app, /seatHint|quantityHint|selectedZone\.note/);
  assert.doesNotMatch(css, /Проверка адаптивности/);
});
