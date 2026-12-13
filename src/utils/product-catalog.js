import { badRequest } from './ApiError.js';

const filterKeys = new Set(['search', 'city', 'artistId', 'minPrice', 'maxPrice', 'inStock', 'sort']);
const inputKeys = new Set([
  'name', 'title', 'description', 'shortDescription', 'eventDate', 'price',
  'stock', 'totalSeats', 'artistId', 'venueId', 'imageUrl', 'posterUrl',
  'ageRating', 'agePolicy', 'salesStartAt', 'endsAt', 'dayCount', 'program', 'status'
]);

function single(value, name) {
  if (typeof value !== 'string') {
    throw badRequest(`${name}: неверный параметр`);
  }
  return value.trim();
}

function priceValue(value, name) {
  const text = single(value, name);
  if (!/^\d{1,10}(?:\.\d{1,2})?$/.test(text)) {
    throw badRequest(`${name}: укажите цену с точностью до двух знаков`);
  }
  return Number(text);
}

export function productFilters(query = {}) {
  for (const key of Object.keys(query)) {
    if (!filterKeys.has(key)) {
      throw badRequest(`Неизвестный фильтр: ${key}`);
    }
  }

  const where = { saleMode: 'PURCHASE', status: 'SCHEDULED' };
  if (query.search !== undefined) {
    const search = single(query.search, 'search');
    if (search.length > 100) throw badRequest('Слишком длинный поиск');
    if (search) where.OR = [
      { title: { contains: search, mode: 'insensitive' } },
      { artist: { name: { contains: search, mode: 'insensitive' } } }
    ];
  }
  if (query.city !== undefined) {
    const city = single(query.city, 'city');
    if (!city || city.length > 100) throw badRequest('Неверный город');
    where.venue = { city: { equals: city, mode: 'insensitive' } };
  }
  if (query.artistId !== undefined) {
    const value = single(query.artistId, 'artistId');
    if (!/^[1-9]\d{0,8}$/.test(value)) throw badRequest('Неверный ID артиста');
    where.artistId = Number(value);
  }
  if (query.inStock !== undefined) {
    const inStock = single(query.inStock, 'inStock');
    if (!['true', 'false'].includes(inStock)) throw badRequest('inStock: true или false');
    if (inStock === 'true') where.availableSeats = { gt: 0 };
  }
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    const min = query.minPrice === undefined ? undefined : priceValue(query.minPrice, 'minPrice');
    const max = query.maxPrice === undefined ? undefined : priceValue(query.maxPrice, 'maxPrice');
    if (min !== undefined && max !== undefined && min > max) {
      throw badRequest('minPrice не может быть больше maxPrice');
    }
    where.price = {
      ...(min !== undefined && { gte: String(min) }),
      ...(max !== undefined && { lte: String(max) })
    };
  }
  const sort = query.sort === undefined ? 'date_asc' : single(query.sort, 'sort');
  if (!['date_asc', 'price_asc', 'price_desc'].includes(sort)) {
    throw badRequest('Неизвестная сортировка');
  }
  return { where, sort };
}

export function productInput(body, partial = false) {
  if (!body || typeof body !== 'object' || Array.isArray(body)) {
    throw badRequest('Ожидается объект с полями товара');
  }
  for (const key of Object.keys(body)) {
    if (!inputKeys.has(key)) throw badRequest(`Неизвестное поле товара: ${key}`);
  }
  if (body.name !== undefined && body.title !== undefined) {
    throw badRequest('Используйте name или title, не оба поля');
  }
  if (body.stock !== undefined && body.totalSeats !== undefined) {
    throw badRequest('Используйте stock или totalSeats, не оба поля');
  }
  if (body.imageUrl !== undefined && body.posterUrl !== undefined) {
    throw badRequest('Используйте imageUrl или posterUrl, не оба поля');
  }
  const converted = {};
  for (const [key, value] of Object.entries(body)) {
    const renamed = { name: 'title', stock: 'totalSeats', imageUrl: 'posterUrl' }[key] || key;
    converted[renamed] = value;
  }
  if (!partial) converted.saleMode = 'PURCHASE';
  return converted;
}

export function asProduct(event) {
  return {
    id: event.id,
    name: event.title,
    description: event.description || event.shortDescription || '',
    imageUrl: event.posterUrl || null,
    category: 'Билеты на концерты',
    price: String(event.price),
    currency: 'KZT',
    stock: event.availableSeats,
    totalStock: event.totalSeats,
    status: event.status,
    eventDate: event.eventDate instanceof Date ? event.eventDate.toISOString() : event.eventDate,
    artist: event.artist ? { id: event.artist.id, name: event.artist.name } : null,
    venue: event.venue ? {
      id: event.venue.id, name: event.venue.name,
      city: event.venue.city, address: event.venue.address
    } : null,
    ageRating: event.ageRating,
    eventId: event.id,
    eventUrl: `/#event/${event.id}`
  };
}

export function sortProducts(products, sort) {
  const items = [...products];
  if (sort === 'price_asc') {
    return items.sort((a, b) => Number(a.price) - Number(b.price) || a.id - b.id);
  }
  if (sort === 'price_desc') {
    return items.sort((a, b) => Number(b.price) - Number(a.price) || a.id - b.id);
  }
  return items.sort((a, b) => new Date(a.eventDate) - new Date(b.eventDate) || a.id - b.id);
}
