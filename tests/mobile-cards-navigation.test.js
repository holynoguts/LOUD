import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const html = readFileSync(new URL('../public/index.html', import.meta.url), 'utf8');
const css = readFileSync(new URL('../public/styles.css', import.meta.url), 'utf8');
const app = readFileSync(new URL('../public/app.js', import.meta.url), 'utf8');

test('mobile navigation uses five consistent SVG icons rather than font glyphs', () => {
  const section = html.match(/<nav class="mobile-bottom-nav"[^>]*>([\s\S]*?)<\/nav>/)?.[1];
  assert.ok(section, 'mobile navigation must be present');
  const buttons = [...section.matchAll(/<button\b[^>]*data-screen="([^"]+)"[^>]*>([\s\S]*?)<\/button>/g)];
  assert.deepEqual(buttons.map(button => button[1]), ['home', 'venues', 'cart', 'tickets', 'account']);
  for (const [, , content] of buttons) {
    assert.match(content, /<svg\b[\s\S]*?<\/svg>/);
    assert.match(content, /<span>[^<]+<\/span>/);
  }
});

test('phone layouts use a horizontal concert card and scroll-free bottom navigation', () => {
  assert.match(css, /@media \(max-width: 680px\)[\s\S]*?\.event-card-modern\s*\{\s*display: grid;/);
  assert.match(css, /\.mobile-bottom-nav button svg\s*\{[^}]*width: 23px;/);
  assert.match(css, /\.event-card-modern \.card-image\s*\{[^}]*aspect-ratio: auto;/);
});

test('navigation updates current destination accessibly', () => {
  assert.match(app, /button\.classList\.toggle\('is-active', active\)/);
  assert.match(app, /button\.setAttribute\('aria-current', 'page'\)/);
  assert.match(app, /button\.removeAttribute\('aria-current'\)/);
});
