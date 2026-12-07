import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync, rmSync } from 'node:fs';
import { Readable } from 'node:stream';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import { dirname } from 'node:path';
import {
  ticketEmail,
  refundEmail,
  cancellationEmail,
  newConcertEmail,
  eventChangeEmail,
  supportReplyEmail
} from '../src/services/mail.service.js';
import { venuePhotoRequest } from '../src/venue-photos.js';
import { venuePhotoSources } from '../src/venue-photo-sources.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const file = (path) => readFileSync(join(root, path), 'utf8');
const event = {
  id: 15,
  title: '100 000 GECS — COMEBACK TOUR 2027',
  eventDate: '2027-06-18T15:00:00.000Z',
  venue: { name: 'Colossus Space' },
  ageRating: '18+'
};
const booking = { id: 12, dayIndex: 0 };

const templates = [
  () => ticketEmail({ event, booking }),
  () => refundEmail({ event, refund: { id: 1 }, decision: 'APPROVED' }),
  () => cancellationEmail({ event, reasonCode: 'FORCE_MAJEURE' }),
  () => newConcertEmail({ event }),
  () => eventChangeEmail({
    event,
    changes: [{
      label: 'Дата и время',
      oldValue: '18 июня',
      newValue: '19 июня'
    }]
  }),
  () => supportReplyEmail({
    name: 'Алексей',
    id: 1,
    message: 'Билеты в кабинете',
    subject: 'Помощь'
  })
];

test('Интерфейс один — русский; нет лишнего переводчика',
  () => {
    const html = file('public/index.html');
    const scripts = file('public/app.js');
    assert.match(html, /<html lang="ru">/);
    assert.doesNotMatch(html, /languageSelect|\/i18n\.js|legalLanguage/);
    assert.doesNotMatch(scripts, /LOUD_I18N|loud-lang|loud:languagechange/);
    assert.equal(existsSync(join(root, 'public/i18n.js')), false);
  });

test('Юридические страницы остаются русскоязычными',
  () => {
    for (const name of [
      'terms',
      'tickets-policy',
      'refund-policy',
      'visitor-rules',
      'privacy'
    ]) {
      const html = file(`public/${name}.html`);
      assert.match(html, /data-lang="ru"/, name);
      assert.doesNotMatch(html, /data-lang="en"|data-lang="kk"|legalLanguage/, name);
    }
  });

test('Шесть шаблонов писем по-прежнему содержат три языка',
  () => {
    for (const mail of templates.map(make => make())) {
      assert.match(mail.html, /РУССКИЙ/);
      assert.match(mail.html, /ҚАЗАҚША/);
      assert.match(mail.html, /ENGLISH/);
      assert.ok(mail.subject.includes('LOUD!'));
    }
  });

test('Причина отмены корректно переводится в письме',
  () => {
    const mail = cancellationEmail({ event, reasonCode: 'FORCE_MAJEURE' });
    assert.match(mail.html, /Непредвиденные обстоятельства/);
    assert.match(mail.html, /Күтпеген жағдайлар/);
    assert.match(mail.html, /Unforeseen circumstances/);
    assert.match(mail.text, /Reason:/);
  });

test('В шапке, рекламе и футере логотипы анимируются',
  () => {
    const css = file('public/styles.css');
    assert.match(css, /\.brand\s*>\s*span\s*,\s*\.footer-logo\s*>\s*span\s*,\s*\.strip-logo\s*>\s*span/);
    assert.match(css, /@keyframes loud-exclaim/);
    assert.match(css, /prefers-reduced-motion:\s*reduce/);
  });

test('У площадок локальный кэш фотографий и отложенная загрузка',
  () => {
    const app = file('public/app.js');
    assert.match(app, /\/venue-photo\/\$\{index\}/);
    assert.match(app, /decoding="async"/);
    assert.match(app, /fetchpriority/);
    assert.ok(venuePhotoSources.length >= 20);
    assert.match(file('src/app.js'), /app\.get\('\/venue-photo\/:id', venuePhotoRequest\)/);
  });

test('В пути фото нельзя передать посторонний URL',
  async () => {
    const res = {
      sendStatus(code) {
        this.code = code;
        return this;
      }
    };
    await venuePhotoRequest({ params: { id: 'https://localhost/' } }, res);
    assert.equal(res.code, 404);
  });

test('Генерация Prisma настроена для локального и серверного запуска',
  () => {
    const scripts = JSON.parse(file('package.json')).scripts;
    assert.equal(scripts.predev, 'node scripts/prepare.js');
    assert.match(scripts.prestart, /prisma\/build\/index\.js generate/);
  });

test('Не остаётся отладочных копий страниц',
  () => {
    for (const suffix of ['index-no-js.html', 'index-no-both.html', 'index-no-i18n.html', 'index-no-select.html']) {
      assert.equal(existsSync(join(root, 'public', suffix)), false);
    }
  });

test('Повторная загрузка фото использует дисковый кэш, а не внешний сайт',
  async () => {
    const previous = globalThis.fetch;
    const index = venuePhotoSources.length - 1;
    const file = join(root, '.venue-cache', `${index}.bin`);
    const type = join(root, '.venue-cache', `${index}.txt`);
    rmSync(file, { force: true });
    rmSync(type, { force: true });

    let downloads = 0;
    const data = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
    globalThis.fetch = async () => {
      downloads++;
      return {
        ok: true,
        status: 200,
        headers: new Headers({ 'content-type': 'image/png', 'content-length': String(data.length) }),
        body: Readable.from([data])
      };
    };

    const makeResponse = () => ({
      set(header, value) {
        this[header] = value;
        return this;
      },
      type(value) {
        this.mime = value;
        return this;
      },
      send(bytes) {
        this.bytes = bytes;
        return this;
      },
      sendStatus(code) {
        this.status = code;
        return this;
      }
    });

    try {
      const first = makeResponse();
      const second = makeResponse();
      await venuePhotoRequest({ params: { id: String(index) } }, first);
      await venuePhotoRequest({ params: { id: String(index) } }, second);
      assert.equal(downloads, 1);
      assert.deepEqual(first.bytes, data);
      assert.deepEqual(second.bytes, data);
      assert.equal(second.mime, 'image/png');
    } finally {
      globalThis.fetch = previous;
      rmSync(file, { force: true });
      rmSync(type, { force: true });
    }
  });

test('Страница концерта не показывает блок «Дополнительно» и пустой лайнап',
  () => {
    const app = file('public/app.js');
    const festival = file('public/festival-ui.js');
    assert.doesNotMatch(app, /<b>Дополнительно<\/b>/);
    assert.doesNotMatch(app, /festivalLineup|festival\.mountLineup/);
    assert.doesNotMatch(festival, /ЛАЙНАП ПО ДНЯМ|Организатор ещё не опубликовал время выступлений/);
    assert.match(app, /dayOptionsMarkup\(event, state\.selectedDayIndex\)/);
  });
