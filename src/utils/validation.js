import { badRequest } from './ApiError.js';
const allowedEventStatuses = ['SCHEDULED', 'CANCELLED', 'COMPLETED'];
const allowedSaleModes = ['RESERVATION', 'PURCHASE'];
export const cancellationReasons = Object.freeze({
  ARTIST_UNAVAILABLE: 'Артист не сможет выступить',
  ORGANIZER_DECISION: 'Решение организатора',
  VENUE_UNAVAILABLE: 'Площадка недоступна',
  TECHNICAL_ISSUES: 'Технические обстоятельства',
  SAFETY: 'Безопасность посетителей',
  FORCE_MAJEURE: 'Непредвиденные обстоятельства',
  OTHER: 'Другая причина'
});
export function cancellationReasonText(code, details = '') {
  return code === 'OTHER' ? details : cancellationReasons[code];
}
export const allowedAgeRatings = ['NOT_SET', '0+', '6+', '12+', '16+', '18+', '21+'];
export const allowedAgePolicies = ['CONDITIONAL', 'STRICT'];
export function validAgeRating(value) {
  if (!allowedAgeRatings.includes(value)) {
    throw badRequest('ageRating: допустимые значения 0+, 6+, 12+, 16+, 18+, 21+');
  }
  return value;
}
export function validAgePolicy(value) {
  if (!allowedAgePolicies.includes(value)) {
    throw badRequest('agePolicy: CONDITIONAL или STRICT');
  }
  return value;
}
const isoWithTimezone = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}(?::\d{2}(?:\.\d{1,3})?)?(?:Z|[+-]\d{2}:\d{2})$/;
export function objectBody(value) {
  if (value === null || typeof value !== 'object' || Array.isArray(value)) {
    throw badRequest('Тело запроса должно быть JSON-объектом');
  }
  return value;
}
export function assertAllowedFields(body, allowed) {
  for (const key of Object.keys(body)) {
    if (!allowed.includes(key)) {
      throw badRequest(`Недопустимое поле: ${key}`);
    }
  }
}
export function requireFields(body, required) {
  for (const name of required) {
    if (body[name] === undefined || body[name] === null) {
      throw badRequest(`Обязательное поле: ${name}`);
    }
  }
}
export function parseId(value, label = 'id') {
  if (!/^[1-9]\d*$/.test(String(value))) {
    throw badRequest(`${label} должен быть положительным целым числом`);
  }
  const number = Number(value);
  if (!Number.isSafeInteger(number) || number > 2147483647) {
    throw badRequest(`${label} вне допустимого диапазона`);
  }
  return number;
}
export function requiredString(value, label, max = 200) {
  if (typeof value !== 'string' || !value.trim() || value.trim().length > max) {
    throw badRequest(`${label}: непустая строка до ${max} символов`);
  }
  return value.trim();
}
export function optionalString(value, label, max = 2000) {
  if (value === null) {
    return null;
  }
  return requiredString(value, label, max);
}
export function positiveInteger(value, label, max = 2147483647) {
  if (!Number.isInteger(value) || value <= 0 || value > max) {
    throw badRequest(`${label}: положительное целое число (до ${max})`);
  }
  return value;
}
export function positiveMoney(value, label = 'price') {
  if (typeof value !== 'number' || !Number.isFinite(value) || value <= 0 || value > 9999999999.99 ||
    Math.abs(value * 100 - Math.round(value * 100)) > 1e-6) {
    throw badRequest(`${label}: положительное число с точностью до 2 знаков`);
  }
  return value;
}
export function isoDate(value, label = 'eventDate') {
  if (typeof value !== 'string' || !isoWithTimezone.test(value) || Number.isNaN(Date.parse(value))) {
    throw badRequest(`${label}: ожидается дата ISO 8601 с часовым поясом`);
  }
  const date = new Date(value);
  const datePart = value.slice(0, 10);
  const [year, month, day] = datePart.split('-').map(Number);
  const calendar = new Date(Date.UTC(year, month - 1, day));
  if (calendar.getUTCFullYear() !== year || calendar.getUTCMonth() + 1 !== month || calendar.getUTCDate() !== day) {
    throw badRequest(`${label}: некорректная календарная дата`);
  }
  return date;
}
export function validEmail(value) {
  const email = requiredString(value, 'customerEmail', 254).toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) {
    throw badRequest('customerEmail: некорректный email');
  }
  return email;
}
export function validStatus(value) {
  if (!allowedEventStatuses.includes(value)) {
    throw badRequest(`status: ${allowedEventStatuses.join(', ')}`);
  }
  return value;
}
export function validateArtist(input) {
  const body = objectBody(input);
  assertAllowedFields(body, ['name', 'genre', 'country', 'description']);
  requireFields(body, ['name', 'genre', 'country']);
  return {
    name: requiredString(body.name, 'name', 120),
    genre: requiredString(body.genre, 'genre', 80),
    country: requiredString(body.country, 'country', 80),
    ...(body.description !== undefined && { description: optionalString(body.description, 'description') }),
  };
}
export function validateVenue(input) {
  const body = objectBody(input);
  assertAllowedFields(body, ['name', 'city', 'address', 'capacity']);
  requireFields(body, ['name', 'city', 'address', 'capacity']);
  return {
    name: requiredString(body.name, 'name', 150),
    city: requiredString(body.city, 'city', 100),
    address: requiredString(body.address, 'address', 250),
    capacity: positiveInteger(body.capacity, 'capacity'),
  };
}
const eventAllowed = [
  'title',
  'eventDate',
  'dayCount',
  'endsAt',
  'price',
  'totalSeats',
  'status',
  'artistId',
  'venueId',
  'saleMode',
  'ageRating',
  'agePolicy',
  'shortDescription',
  'description',
  'program',
  'posterUrl',
  'salesStartAt',
  'passPrice',
  'cancellationReason',
  'cancellationDetails'
];
export function validateEvent(input, partial = false) {
  const body = objectBody(input);
  assertAllowedFields(body, eventAllowed);
  if (partial) {
    if (!Object.keys(body).length) {
      throw badRequest('Укажите хотя бы одно поле для изменения');
    }
  }
  else {
    requireFields(body, [
      'title',
      'eventDate',
      'price',
      'totalSeats',
      'artistId',
      'venueId'
    ]);
  }
  const result = {};
  if (body.title !== undefined) {
    result.title = requiredString(body.title, 'title', 200);
  }
  if (body.eventDate !== undefined) {
    result.eventDate = isoDate(body.eventDate);
  }
  if (body.dayCount !== undefined) {
    if (![1, 2, 3].includes(body.dayCount)) {
      throw badRequest('Количество дней: 1, 2 или 3');
    }
    result.dayCount = body.dayCount;
  }
  if (body.endsAt !== undefined) {
    result.endsAt = body.endsAt === null ? null : isoDate(body.endsAt, 'endsAt');
  }
  if (body.price !== undefined) {
    result.price = positiveMoney(body.price);
  }
  if (body.salesStartAt !== undefined) {
    result.salesStartAt = body.salesStartAt === null ? null : isoDate(body.salesStartAt, 'salesStartAt');
  }
  if (body.passPrice !== undefined) {
    result.passPrice = body.passPrice === null ? null : positiveMoney(body.passPrice, 'passPrice');
  }
  if (body.totalSeats !== undefined) {
    result.totalSeats = positiveInteger(body.totalSeats, 'totalSeats');
  }
  if (body.status !== undefined) {
    result.status = validStatus(body.status);
  }
  if (body.saleMode !== undefined) {
    result.saleMode = validSaleMode(body.saleMode);
  }
  if (body.artistId !== undefined) {
    result.artistId = positiveInteger(body.artistId, 'artistId');
  }
  if (body.venueId !== undefined) {
    result.venueId = positiveInteger(body.venueId, 'venueId');
  }
  if (body.ageRating !== undefined) {
    result.ageRating = validAgeRating(body.ageRating);
  }
  if (body.agePolicy !== undefined) {
    result.agePolicy = validAgePolicy(body.agePolicy);
  }
  if (body.shortDescription !== undefined) {
    result.shortDescription = optionalString(body.shortDescription, 'shortDescription', 1200);
  }
  if (body.description !== undefined) {
    result.description = optionalString(body.description, 'description', 10000);
  }
  if (body.program !== undefined) {
    result.program = optionalString(body.program, 'program', 8000);
  }
  if (body.cancellationReason !== undefined) {
    if (!Object.hasOwn(cancellationReasons, body.cancellationReason)) {
      throw badRequest('Выберите причину отмены из списка');
    }
    result.cancellationReason = body.cancellationReason;
  }
  if (body.cancellationDetails !== undefined) {
    result.cancellationDetails = optionalString(body.cancellationDetails, 'cancellationDetails', 500);
  }
  if (result.cancellationReason === 'OTHER' && (!result.cancellationDetails || result.cancellationDetails.length < 8)) {
    throw badRequest('Для другой причины укажите минимум 8 символов');
  }
  if (result.endsAt && result.eventDate && result.endsAt <= result.eventDate) {
    throw badRequest('Окончание мероприятия должно быть позже начала');
  }
  if (body.posterUrl !== undefined) {
    if (body.posterUrl !== null && (typeof body.posterUrl !== 'string' || !/^\/posters\/uploads\/[0-9a-f-]{36}\.(?:jpg|png|webp)$/.test(body.posterUrl))) {
      throw badRequest('posterUrl: неверный путь к афише');
    }
    result.posterUrl = body.posterUrl;
  }
  if (result.ageRating === '21+' && result.agePolicy === 'CONDITIONAL') {
    throw badRequest('Для 21+ возможен только строгий допуск');
  }
  return result;
}
export function validSaleMode(value) {
  if (!allowedSaleModes.includes(value)) {
    throw badRequest('saleMode: RESERVATION или PURCHASE');
  }
  return value;
}
export function validatePurchase(input) {
  const data = validateBooking(input);
  if (data.quantity > 8) {
    throw badRequest('За одну покупку можно оформить не больше 8 билетов');
  }
  if (!Number.isSafeInteger(input?.cardId) || input.cardId < 1) {
    throw badRequest('Выберите сохранённую карту');
  }
  return { ...data, cardId: input.cardId };
}
export function validateBooking(input) {
  const body = objectBody(input);
  assertAllowedFields(body,
    [
      'customerName',
      'customerEmail',
      'quantity',
      'eventId',
      'dayIndex',
      'zoneCode',
      'seatLabel',
      'holdToken',
      'promoCode',
      'ticketType',
      'cardId'
    ]);
  requireFields(body, ['customerName', 'customerEmail', 'quantity', 'eventId']);
  return {
    customerName: requiredString(body.customerName, 'customerName', 120),
    customerEmail: validEmail(body.customerEmail),
    quantity: positiveInteger(body.quantity, 'quantity'),
    eventId: positiveInteger(body.eventId, 'eventId'),
    ...(body.cardId !== undefined && { cardId: positiveInteger(body.cardId, 'cardId') }),
    ...(body.ticketType !== undefined && {
      ticketType: (() => {
        if (!['DAY', 'FESTIVAL'].includes(body.ticketType)) {
          throw badRequest('Неизвестный тип билета');
        }
        return body.ticketType;
      })()
    }),
    ...(body.dayIndex !== undefined && {
      dayIndex: (() => {
        if (!Number.isInteger(body.dayIndex) || body.dayIndex < 0 || body.dayIndex > 2) {
          throw badRequest('День мероприятия должен быть от 1 до 3');
        }
        return body.dayIndex;
      })()
    }),
    ...(body.zoneCode !== undefined && { zoneCode: requiredString(body.zoneCode, 'zoneCode', 32) }),
    ...(body.seatLabel !== undefined && { seatLabel: requiredString(body.seatLabel, 'seatLabel', 80) }),
    ...(body.holdToken !== undefined && { holdToken: requiredString(body.holdToken, 'holdToken', 128) }),
    ...(body.promoCode !== undefined && { promoCode: requiredString(body.promoCode, 'promoCode', 32).toUpperCase() }),
  };
}
export function validateBookingPatch(input) {
  const body = objectBody(input);
  assertAllowedFields(body, ['status']);
  requireFields(body, ['status']);
  if (body.status !== 'CANCELLED') {
    throw badRequest('Разрешено только изменение статуса на CANCELLED');
  }
  return { status: 'CANCELLED' };
}
export function validateEventFilters(query) {
  const allowed = ['city', 'artistId', 'status', 'dateFrom', 'dateTo'];
  assertAllowedFields(query, allowed);
  const where = {};
  if (query.city !== undefined) {
    where.venue = { city: { equals: requiredString(query.city, 'city', 100), mode: 'insensitive' } };
  }
  if (query.artistId !== undefined) {
    where.artistId = parseId(query.artistId, 'artistId');
  }
  if (query.status !== undefined) {
    where.status = validStatus(query.status);
  }
  if (query.dateFrom !== undefined || query.dateTo !== undefined) {
    where.eventDate = {};
    if (query.dateFrom !== undefined) {
      where.eventDate.gte = isoDate(query.dateFrom, 'dateFrom');
    }
    if (query.dateTo !== undefined) {
      where.eventDate.lte = isoDate(query.dateTo, 'dateTo');
    }
    if (where.eventDate.gte && where.eventDate.lte && where.eventDate.gte > where.eventDate.lte) {
      throw badRequest('dateFrom не может быть позже dateTo');
    }
  }
  return where;
}
