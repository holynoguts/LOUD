import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync } from 'node:fs';
import { join } from 'node:path';

const root = new URL('../', import.meta.url);
const source = path => readFileSync(new URL(path, root), 'utf8');

const index = JSON.parse(source('надо для колледжа/docs/API_ROUTE_INDEX.json'));
const readme = source('README.md');
const schema = source('prisma/schema.prisma');
const erd = source('prisma/ERD.mmd');
const html = source('public/index.html');
const script = source('public/app.js');
const styles = source('public/styles.css');

test('Каждый маршрут Express отражён в README и индексе API', () => {
  const mounts = {
    'admin': '/api/admin', 'artist': '/api/artists', 'auth': '/api/auth',
    'booking': '/api/bookings', 'card': '/api/cards', 'cart': '/api/cart',
    'event': '/api/events', 'fans': '/api/fans', 'festival': '/api/festival',
    'purchase': '/api/purchases', 'refunds': '/api/refunds',
    'support': '/api/support', 'ticket': '/api/tickets',
    'upload': '/api/admin/posters', 'venue': '/api/venues'
  };
  let checked = 0;
  for (const [module, prefix] of Object.entries(mounts)) {
    const code = source(`src/routes/${module}.routes.js`);
    const found = [...code.matchAll(/router\.(get|post|patch|delete)\(\s*['"]([^'"]+)['"]/g)];
    for (const [, method, suffix] of found) {
      const route = prefix + (suffix === '/' ? '' : suffix);
      const httpMethod = method.toUpperCase();
      assert.ok(index.some(entry => entry.method === httpMethod && entry.route === route),
        `Нет маршрута в индексе: ${httpMethod} ${route}`);
      assert.ok(readme.includes(`\`${httpMethod} ${route}\``),
        `Нет подробного описания в README: ${httpMethod} ${route}`);
      checked++;
    }
  }
  assert.equal(checked, 74);
  assert.equal(index.filter(entry => entry.route.startsWith('/api/')).length, 75);
});

test('ER-диаграмма содержит каждую модель из schema.prisma и ключевые связи', () => {
  const models = [...schema.matchAll(/^model\s+(\w+)\s*\{/gm)].map(match => match[1]);
  assert.equal(models.length, 22);
  for (const model of models) {
    assert.match(erd, new RegExp('^\\s*' + model.toUpperCase() + ' \\{', 'm'), model);
  }
  assert.match(erd, /\bPK\b/);
  assert.match(erd, /\bFK\b/);
  assert.match(erd, /USER \|\|--o\{ BOOKING/);
  assert.ok(readme.includes(erd.trim()), 'README должен содержать ту же ER-диаграмму');
});

test('Учебная коллекция Postman содержит сценарии CRUD, JWT и ошибок', () => {
  const collection = JSON.parse(source('надо для колледжа/docs/LOUD_PM4.postman_collection.json'));
  const methods = new Set(collection.item.map(item => item.request.method));
  for (const method of ['GET', 'POST', 'PATCH', 'DELETE']) {
    assert.ok(methods.has(method), `Не хватает ${method}`);
  }
  assert.ok(collection.item.some(item => item.name.includes('401')));
  assert.ok(collection.item.some(item => item.name.includes('403')));
  assert.ok(collection.item.some(item => item.request.url.raw.includes('/api/auth/login')));
});

test('Афиша не содержит прежних жанровых кнопок и не сжимает карточки на маленьких экранах', () => {
  assert.doesNotMatch(html, /id="genreBar"|class="genre-chip/);
  assert.doesNotMatch(script, /\.genre-chip/);
  assert.match(styles, /@media \(max-width: 420px\)/);
  assert.match(styles, /\.event-grid,[\s\S]*?grid-template-columns: minmax\(0, 1fr\)/);
});
