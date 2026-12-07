import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const contents = name => readFileSync(join(root, name), 'utf8');

test('Кнопка корзины есть в шапке', () => assert.match(contents('public/index.html'), /id="headerCart"/));
test('Есть отдельная страница корзины', () => assert.match(contents('public/index.html'), /id="cartScreen"/));
test('Корзина оформляется через API', () => assert.match(contents('public/app.js'), /\/cart\/checkout/));
test('JWT не хранится в localStorage',
  () => {
    assert.match(contents('public/app.js'), /sessionStorage\.setItem\('loud-access-token'/);
    assert.doesNotMatch(contents('public/app.js'), /localStorage\.setItem\('loud-access-token'/);
  });
test('Конфигурация CI есть', () => assert.ok(existsSync(join(root, '.github/workflows/ci.yml'))));
test('Базовая миграция есть',
  () => assert.ok(existsSync(join(root, 'prisma/migrations/20261126000000_initial/migration.sql'))));
test('Есть Render и Ubuntu конфигурации',
  () => {
    assert.ok(existsSync(join(root, 'render.yaml')));
    assert.ok(existsSync(join(root, 'надо для колледжа/deploy/ubuntu/loud.service')));
  });
test('Схема базы есть', () => assert.ok(existsSync(join(root, 'prisma/ERD.mmd'))));
test('В базовой миграции нет DROP',
  () => assert.doesNotMatch(contents('prisma/migrations/20261126000000_initial/migration.sql'), /\bDROP (TABLE|COLUMN|DATABASE)\b/i));
