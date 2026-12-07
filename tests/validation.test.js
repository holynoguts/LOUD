import test from 'node:test';
import assert from 'node:assert/strict';
import {
  parseId,
  validateArtist,
  validateVenue,
  validateEvent,
  validateBooking,
  validateBookingPatch,
  validateEventFilters,
} from '../src/utils/validation.js';

const event = {
  title: 'LOUD! Demo Night',
  eventDate: '2027-02-20T14:00:00.000Z',
  price: 15000,
  totalSeats: 500,
  artistId: 1,
  venueId: 1,
};

test('ID — только положительное целое число',
  () => {
    assert.equal(parseId('123'), 123);
    for (const value of ['0', '-1', 'abc', '1.5', '9999999999999999999']) {
      assert.throws(() => parseId(value), { status: 400 });
    }
  });

test('Корректный артист и площадка',
  () => {
    assert.equal(validateArtist({ name: ' A ', genre: 'Rock', country: 'KZ' }).name, 'A');
    assert.equal(validateVenue({ name: 'Arena', city: 'Almaty', address: 'Test', capacity: 100 }).capacity, 100);
  });

test('Некорректная вместимость отклоняется',
  () => {
    assert.throws(() => validateVenue({ name: 'Arena', city: 'Almaty', address: 'Test', capacity: -1 }), { status: 400 });
  });

test('Создание концерта заполняет поля, переводит дату в Date',
  () => {
    const value = validateEvent(event);
    assert.equal(value.totalSeats, 500);
    assert.ok(value.eventDate instanceof Date);
  });

test('Создание концерта без обязательного поля отклоняется',
  () => {
    const { title, ...missingTitle } = event;
    assert.throws(() => validateEvent(missingTitle), { status: 400 });
  });

test('При создании/изменении концерта нельзя задать availableSeats вручную',
  () => {
    assert.throws(() => validateEvent({ ...event, availableSeats: 9999 }), { status: 400 });
    assert.throws(() => validateEvent({ availableSeats: 1 }, true), { status: 400 });
  });

test('Цена не может быть отрицательной или с тремя знаками после запятой',
  () => {
    for (const price of [-1, 0, 1.234, '100']) {
      assert.throws(() => validateEvent({ ...event, price }), { status: 400 });
    }
  });

test('PATCH не может быть пустым и принимает статус',
  () => {
    assert.throws(() => validateEvent({}, true), { status: 400 });
    assert.deepEqual(validateEvent({ status: 'CANCELLED' }, true), { status: 'CANCELLED' });
    assert.throws(() => validateEvent({ status: 'UNKNOWN' }, true), { status: 400 });
  });

test('Некорректная дата или диапазон дат отклоняются',
  () => {
    assert.throws(() => validateEvent({ ...event, eventDate: '2027-02-30T14:00:00.000Z' }), { status: 400 });
    assert.throws(() => validateEvent({ ...event, eventDate: '2027-02-20' }), { status: 400 });
    assert.throws(() => validateEventFilters({ dateFrom: '2027-03-01T00:00:00Z', dateTo: '2027-02-01T00:00:00Z' }),
      { status: 400 });
  });

test('Корректная бронь, email нормализуется',
  () => {
    const data = validateBooking({
      customerName: 'Test',
      customerEmail: 'USER@EXAMPLE.COM',
      quantity: 2,
      eventId: 1
    });
    assert.equal(data.customerEmail, 'user@example.com');
  });

test('Бронь не принимает итоговую цену, нулевые билеты, неверный email',
  () => {
    const data = {
      customerName: 'Test',
      customerEmail: 'user@example.com',
      quantity: 2,
      eventId: 1
    };
    assert.throws(() => validateBooking({ ...data, totalPrice: 0 }), { status: 400 });
    assert.throws(() => validateBooking({ ...data, quantity: 0 }), { status: 400 });
    assert.throws(() => validateBooking({ ...data, customerEmail: 'broken' }), { status: 400 });
  });

test('Бронь можно только отменить',
  () => {
    assert.deepEqual(validateBookingPatch({ status: 'CANCELLED' }), { status: 'CANCELLED' });
    assert.throws(() => validateBookingPatch({ status: 'CONFIRMED' }), { status: 400 });
  });

test('Фильтры афиши возвращают параметры Prisma',
  () => {
    const where = validateEventFilters({ city: 'Almaty', artistId: '2', status: 'SCHEDULED' });
    assert.deepEqual(where.venue, { city: { equals: 'Almaty', mode: 'insensitive' } });
    assert.equal(where.artistId, 2);
    assert.throws(() => validateEventFilters({ page: '1' }), { status: 400 });
  });
