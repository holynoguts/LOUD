import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';
import vm from 'node:vm';
import { artistProfiles } from '../public/profiles.js';
import { venuePhotoSources } from '../src/venue-photo-sources.js';
import { artistPhotoRequest } from '../src/artist-photos.js';

const root = process.cwd();
const source = filename => readFileSync(join(root, filename), 'utf8');

test('Фотографии всех артистов имеют источник и запасное изображение', () => {
  assert.ok(artistProfiles.length >= 25);

  for (const artist of artistProfiles) {
    assert.ok(artist.key && artist.name, 'У артиста должны быть название и ключ');
    assert.ok(artist.photo?.startsWith('https://'), `Нет фотографии для ${artist.name}`);
    assert.ok(artist.fallback, `Нет запасного изображения для ${artist.name}`);
    assert.ok(existsSync(join(root, 'public', artist.fallback.replace(/^\//, ''))),
      `Нет запасного файла для ${artist.name}`);
  }
});

test('Источники фотографий площадок покрывают каталог', () => {
  const venues = JSON.parse(source('data/venues.json'));
  const app = source('public/app.js');

  assert.equal(venues.length, 21);
  assert.ok(venuePhotoSources.length >= venues.length);
  assert.match(app, /function venueBackupPhoto/);
  assert.match(app, /\/venue-photo\/\$\{index\}/);

  const sourceList = app.match(/const venuePhotos = \[([\s\S]*?)\n\];/);
  assert.ok(sourceList, 'Отсутствуют изображения площадок');
  const images = vm.runInNewContext(`[${sourceList[1]}]`);
  for (const venue of venues) {
    assert.ok(images.find(image => image.match.test(venue.name)),
      `Не найдено изображение площадки ${venue.name}`);
  }
  assert.deepEqual(Array.from(images, image => String(image.url)), [...venuePhotoSources]);
});

test('Неизвестный артист не вызывает сетевой запрос и получает 404', async () => {
  let status = null;
  await artistPhotoRequest({ params: { key: '../secret' } }, {
    sendStatus(code) { status = code; return this; }
  });
  assert.equal(status, 404);
});

class FakeElement {
  constructor(tag) {
    this.tagName = tag.toUpperCase();
    this.nodeType = 1;
    this.children = [];
    this.parentElement = null;
    this.dataset = {};
    this.attributes = {};
    this.listeners = {};
    this.disabled = false;
    this.isConnected = true;
    this.style = {};
    const classes = new Set();
    this.classList = {
      add: (...items) => items.forEach(item => classes.add(item)),
      remove: (...items) => items.forEach(item => classes.delete(item)),
      contains: item => classes.has(item)
    };
  }

  set className(value) {
    value.split(/\s+/).forEach(item => item && this.classList.add(item));
  }

  append(...children) {
    for (const child of children) {
      if (child.parentElement) {
        const siblings = child.parentElement.children;
        siblings.splice(siblings.indexOf(child), 1);
      }
      child.parentElement = this;
      this.children.push(child);
    }
  }

  before(child) {
    const parent = this.parentElement;
    if (!parent) return;
    child.parentElement = parent;
    parent.children.splice(parent.children.indexOf(this), 0, child);
  }

  remove() {
    if (!this.parentElement) return;
    const siblings = this.parentElement.children;
    siblings.splice(siblings.indexOf(this), 1);
    this.parentElement = null;
  }

  setAttribute(name, value) { this.attributes[name] = String(value); }
  getAttribute(name) { return this.attributes[name] || null; }
  addEventListener(event, handler) { (this.listeners[event] ||= []).push(handler); }
  dispatchEvent(event) {
    for (const handler of this.listeners[event.type] || []) handler(event);
  }
  click() {
    const event = { type: 'click', preventDefault() { }, stopPropagation() { } };
    this.dispatchEvent(event);
  }
  focus() { }
  scrollIntoView() { }
  getBoundingClientRect() { return { left: 100, top: 80, bottom: 120, width: 180 }; }
  get scrollHeight() { return 150; }

  set innerHTML(value) {
    this.children = [];
    if (value.includes('loud-select-value')) {
      const label = new FakeElement('span');
      label.className = 'loud-select-value';
      this.append(label);
    }
  }

  closest(selector) {
    if (selector === '[data-native-select]') return null;
    if (selector === 'select' && this.tagName === 'SELECT') return this;
    const classes = selector.split(',').map(s => s.trim().replace('.', ''));
    let parent = this;
    while (parent) {
      if (classes.some(name => parent.classList.contains(name))) return parent;
      parent = parent.parentElement;
    }
    return null;
  }

  querySelectorAll(selector) {
    const className = selector.match(/^\.([\w-]+)/)?.[1];
    const tagName = /^[a-z]+$/.test(selector) ? selector.toUpperCase() : null;
    const selected = [];
    const walk = parent => {
      for (const node of parent.children) {
        if ((className && node.classList.contains(className)) ||
          (tagName && node.tagName === tagName)) {
          if (!selector.includes(':not(:disabled)') || !node.disabled) selected.push(node);
        }
        walk(node);
      }
    };
    walk(this);
    return selected;
  }
  querySelector(selector) { return this.querySelectorAll(selector)[0] || null; }
}

test('Список открывается и закрывается без дубликатов при повторных нажатиях', () => {
  const body = new FakeElement('body');
  const label = new FakeElement('label');
  const select = new FakeElement('select');
  select.options = [
    { value: 'date', textContent: 'По дате', disabled: false },
    { value: 'price-asc', textContent: 'Сначала дешевле', disabled: false },
    { value: 'price-desc', textContent: 'Сначала дороже', disabled: false }
  ];
  select.selectedIndex = 0;
  select.size = 0;
  body.append(label);
  label.append(select);

  const document = {
    readyState: 'complete',
    body,
    createElement: tag => new FakeElement(tag),
    querySelectorAll: selector => body.querySelectorAll(selector),
    addEventListener() { }
  };
  const window = { innerWidth: 1200, innerHeight: 900, addEventListener() { } };
  let observer;
  const MutationObserver = class {
    constructor(callback) { this.callback = callback; observer = this; }
    observe() { }
  };

  vm.runInNewContext(source('public/loud-select.js'), {
    document,
    window,
    MutationObserver,
    Node: { ELEMENT_NODE: 1 },
    requestAnimationFrame(callback) { callback(); },
    queueMicrotask(callback) { callback(); },
    Event: class { constructor(type) { this.type = type; } }
  });

  const trigger = body.querySelector('.loud-select-trigger');
  assert.ok(trigger);

  for (let i = 0; i < 6; i++) {
    trigger.click();
    assert.equal(body.querySelectorAll('.loud-select-popup').length, i % 2 === 0 ? 1 : 0);
  }

  trigger.click();
  observer.callback([{ target: select, addedNodes: [] }]);
  assert.equal(body.querySelectorAll('.loud-select-popup').length, 1,
    'Обновление другого списка не должно закрывать меню');
  const options = body.querySelectorAll('.loud-select-option');
  assert.equal(options.length, 3);
  options[1].click();
  assert.equal(select.selectedIndex, 1);
  assert.equal(body.querySelectorAll('.loud-select-popup').length, 0);
});
