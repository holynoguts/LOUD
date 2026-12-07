import test from 'node:test';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { venuePhotoSources } from '../src/venue-photo-sources.js';

const client = await readFile(new URL('../public/app.js', import.meta.url), 'utf8');
const sources = venuePhotoSources;

test('MOTOR has a verified real-world photo source', () => {
  assert.ok(sources.includes('https://api.topbilet.kz/storage/venues/4277/conversions/main.jpg'));
});

test('venue fallback does not generate an invented building with a duplicate name', () => {
  assert.ok(!client.includes('function venuePlaceholderImage('));
  assert.ok(!client.includes('venuePlaceholderImage(venue?.name'));
  assert.match(client, /<span class="venue-image-title">\$\{label\}<\/span>/);
});

test('photographs use server cache as fallback', () => {
  assert.match(client, /`\/venue-photo\/\$\{index\}`/);
  assert.ok(sources.length >= 20);
});
