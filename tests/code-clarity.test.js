import test from 'node:test';
import assert from 'node:assert/strict';
import {
  validateCancellation,
  applyAgePolicy,
  validateCapacityAndBookings,
  validateSchedule,
  describeEventChanges,
  announcementDetails
} from '../src/services/event-update-helpers.js';
import { viewSettings } from '../public/seat-view.js';
import { seatmapSvg } from '../public/seatmap.js';

const nextYear = new Date('2028-05-10T18:00:00.000Z');
const confirmedBookings = [{ dayIndex: 0, _sum: { quantity: 7 } }];

test('Отмена концерта требует причину и запрещает менять дату одновременно', () => {
  const current = { status: 'SCHEDULED', eventDate: nextYear };

  assert.throws(
    () => validateCancellation(current, { status: 'CANCELLED' }, true),
    { code: 'CANCELLATION_REASON_REQUIRED', status: 409 }
  );
  assert.throws(
    () => validateCancellation(current, { status: 'CANCELLED', cancellationReason: 'OTHER', cancellationDetails: 'Коротко' }, true),
    { code: 'CANCELLATION_DETAILS_REQUIRED', status: 409 }
  );
  assert.throws(
    () => validateCancellation(current, { status: 'CANCELLED', cancellationReason: 'ARTIST_UNAVAILABLE', eventDate: nextYear }, true),
    { code: 'CANCELLATION_DATE', status: 409 }
  );
  assert.doesNotThrow(
    () => validateCancellation(current, { status: 'CANCELLED', cancellationReason: 'ARTIST_UNAVAILABLE' }, true)
  );
});

test('Отменённый концерт нельзя возобновить через обновление', () => {
  assert.throws(
    () => validateCancellation({ status: 'CANCELLED', eventDate: nextYear }, { status: 'SCHEDULED' }, false),
    { code: 'CANCELLED_LOCKED' }
  );
});

test('Возрастные правила 21+ и 18+ применяются автоматически', () => {
  const current = { ageRating: '16+', agePolicy: 'NONE' };
  const adult = { ageRating: '21+' };
  const teen = { ageRating: '18+' };

  assert.equal(applyAgePolicy(current, adult), '21+');
  assert.equal(adult.agePolicy, 'STRICT');
  assert.equal(applyAgePolicy(current, teen), '18+');
  assert.equal(teen.agePolicy, 'CONDITIONAL');
});

test('Вместимость проверяется с учётом действующих бронирований', () => {
  const context = {
    venue: { capacity: 40 },
    seatsPerDay: 10,
    dayCount: 2,
    bookingsByDay: confirmedBookings,
    isCancelling: false
  };

  assert.doesNotThrow(() => validateCapacityAndBookings(context));
  assert.throws(() => validateCapacityAndBookings({ ...context, seatsPerDay: 41 }), { code: 'CAPACITY_EXCEEDED' });
  assert.throws(() => validateCapacityAndBookings({ ...context, seatsPerDay: 6 }), { code: 'SEATS_ALREADY_BOOKED' });
  assert.throws(() => validateCapacityAndBookings({ ...context, bookingsByDay: [{ dayIndex: 2, _sum: { quantity: 1 } }] }), { code: 'DAY_HAS_TICKETS' });
});

test('При переносе начала сохраняется продолжительность однодневного концерта', () => {
  const current = {
    eventDate: new Date('2028-05-10T18:00:00.000Z'),
    endsAt: new Date('2028-05-11T02:00:00.000Z'),
    salesStartAt: null
  };
  const patch = { eventDate: new Date('2028-05-15T18:00:00.000Z') };
  const result = validateSchedule(current, patch, 1);

  assert.equal(result.dateChanged, true);
  assert.equal(result.endChanged, true);
  assert.equal(patch.endsAt.toISOString(), '2028-05-16T02:00:00.000Z');
});

test('Дата начала продаж должна быть раньше концерта', () => {
  const current = { eventDate: nextYear, endsAt: null, salesStartAt: null };
  assert.throws(() => validateSchedule(current, { salesStartAt: nextYear }, 1), { status: 400 });
});

test('Изменения для писем формируются в понятном формате', () => {
  const current = {
    eventDate: nextYear, dayCount: 1, endsAt: null,
    ageRating: '18+', agePolicy: 'CONDITIONAL'
  };
  const event = { ...current, dayCount: 2, ageRating: '21+', agePolicy: 'STRICT' };
  const changes = describeEventChanges({
    current, event, previousVenue: null,
    dateChanged: false, dayCountChanged: true,
    endChanged: false, venueChanged: false, ageChanged: true
  });

  assert.deepEqual(changes.map(change => change.label), ['Количество дней', 'Возрастное ограничение']);
  assert.equal(changes[0].newValue, '2');
  assert.equal(changes[1].newValue, '21+');
});

test('Уведомление отличает отмену от переноса', () => {
  const event = { title: 'Концерт' };
  const cancelled = announcementDetails({ event, changes: [], isCancelling: true, cancellationReason: 'Решение организатора', scheduleChanged: false });
  const moved = announcementDetails({ event, changes: [], isCancelling: false, cancellationReason: '', scheduleChanged: true });

  assert.equal(cancelled.title, 'Мероприятие отменено');
  assert.equal(cancelled.type, 'INFO');
  assert.equal(moved.title, 'Изменение расписания концерта');
  assert.equal(moved.type, 'TIME_CHANGE');
});

test('Положение зрителя зависит от его сектора', () => {
  assert.equal(viewSettings('TRIBUNE_A').side, -1);
  assert.equal(viewSettings('TRIBUNE_B').side, 1);
  assert.equal(viewSettings('TRIBUNE_C').depth, 1);
  assert.ok(viewSettings('VIP').depth < viewSettings('DANCE').depth);
});

test('Зоны на схеме зала сохраняют названия и выбор', () => {
  const svg = seatmapSvg([{ code: 'VIP', name: 'VIP', factor: 2 }], 'arena', 'VIP', 1000, String);
  assert.match(svg, /data-zone-pick="VIP"/);
  assert.match(svg, /is-active/);
  assert.match(svg, /aria-label="VIP, 2000"/);
});
