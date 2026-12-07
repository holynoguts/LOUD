import test from 'node:test';
import assert from 'node:assert/strict';
import { genreGroup, mergeCatalog } from '../public/catalog-utils.js';

test('Жанры: experimental hip-hop не превращается в электронику', () => {
  assert.equal(genreGroup('Experimental hip-hop'), 'hip-hop');
  assert.equal(genreGroup('Pop Rap / Latin'), 'hip-hop');
  assert.equal(genreGroup('Electronic / Hyperpop'), 'electronic');
  assert.equal(genreGroup('Nu Metal'), 'rock');
  assert.equal(genreGroup('Alternative R&B / Pop'), 'pop');
});

test('Два разных концерта с одинаковыми данными не исчезают из афиши', () => {
  const events = [
    { id: 12, title: 'Концерт', price: '1000' },
    { id: 21, title: 'Концерт', price: '1000' }
  ];
  assert.deepEqual(mergeCatalog(events).map(event => event.id), [12, 21]);
});

test('Одно событие с повторяющимся ID отображается один раз', () => {
  const events = [
    { id: 3, title: 'Старое название' },
    { id: 3, title: 'Новое название' }
  ];
  assert.deepEqual(mergeCatalog(events), [{ id: 3, title: 'Новое название' }]);
});
