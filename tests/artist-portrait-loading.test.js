import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

const source = readFileSync('public/app.js', 'utf8');
const css = readFileSync('public/styles.css', 'utf8');

const portraitFiles = [
  'husky', 'tyler', 'young-thug', 'dj-stonik',
  'death-grips', 'ovsyankin', 'travis', 'kai-angel'
];

test('Локальные портреты открываются без внешнего соединения', () => {
  for (const name of portraitFiles) {
    const file = join('public', 'portraits', `${name}.webp`);
    assert.ok(existsSync(file), `Отсутствует портрет ${name}`);
    const data = readFileSync(file);
    assert.equal(data.toString('ascii', 0, 4), 'RIFF');
    assert.equal(data.toString('ascii', 8, 12), 'WEBP');
    assert.ok(data.length > 5000);
  }
  assert.match(source, /husky: '\/portraits\/husky\.webp'/);
  assert.match(source, /djhvost: '\/portraits\/husky\.webp'/);
});

test('На странице концерта портреты загружаются сразу', () => {
  assert.match(source, /class="performer-avatar">\$\{photoTag\(artist, '', true\)\}/);
  assert.match(source, /const loading = priority \? 'eager' : 'lazy'/);
  assert.match(css, /\.performer-avatar\s*\{[^}]*position:\s*relative/s);
  assert.match(css, /\.performer-avatar \.artist-photo-preview,\s*\.performer-avatar \.artist-photo-real\s*\{[^}]*position:\s*absolute/s);
  assert.match(css, /\.artist-photo-real\.is-ready\s*\{\s*opacity:\s*1;/s);
});

test('Сетевые портреты сохраняют локальное запасное изображение', () => {
  assert.match(source, /const localPicture = localArtistPortraits\[profile.key\] \|\| artistArtworkFallbacks\[profile.key\]/);
  assert.match(source, /artist-photo-name/);
  assert.match(source, /class="artist-photo-preview/);
  assert.match(source, /class="artist-photo-real/);
  assert.match(source, /data-photo-sources/);
  assert.match(source, /https:\/\/wsrv\.nl/);
});
