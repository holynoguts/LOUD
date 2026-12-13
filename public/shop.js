import { getVenueZones } from './venue-zones.js';
import { poster } from './poster-library.js';

const list = document.querySelector('#products');
const count = document.querySelector('#count');
const status = document.querySelector('#shop-status');
const filters = document.querySelector('#shop-filters');
const details = document.querySelector('#details');
const detailBody = document.querySelector('#detail-body');
let products = [];

function make(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = String(text);
  return node;
}

function formatPrice(price) {
  return `${Number(price).toLocaleString('ru-RU')} ₸`;
}

function displayDate(value) {
  return new Date(value).toLocaleDateString('ru-RU', { day: 'numeric', month: 'long', year: 'numeric' });
}

function readCart() {
  try {
    const value = JSON.parse(localStorage.getItem('loud-cart') || '[]');
    return Array.isArray(value) ? value : [];
  } catch {
    return [];
  }
}

function cartBadge() {
  document.querySelector('#cart-count').textContent = readCart().reduce((a, b) => a + Number(b.quantity || 0), 0);
}

function addTicket(product) {
  if (product.stock <= 0) return;
  const zone = getVenueZones(product.venue?.name || '').find(item => !item.seated);
  if (!zone) {
    location.href = product.eventUrl;
    return;
  }
  const cart = readCart();
  const current = cart.find(item => item.eventId === product.id && item.dayIndex === 0 && item.zoneCode === zone.code);
  if (current) {
    if (current.quantity >= 8) {
      status.textContent = 'Не больше 8 билетов одного вида в корзине.';
      return;
    }
    current.quantity += 1;
  } else {
    if (cart.length >= 10 || cart.reduce((total, item) => total + Number(item.quantity || 0), 0) >= 20) {
      status.textContent = 'Корзина заполнена.';
      return;
    }
    cart.push({ eventId: product.id, dayIndex: 0, zoneCode: zone.code, quantity: 1 });
  }
  try {
    localStorage.setItem('loud-cart', JSON.stringify(cart));
    cartBadge();
    status.textContent = 'Билет добавлен в корзину. Перейдите к оформлению.';
    details.close();
  } catch {
    status.textContent = 'Не удалось сохранить корзину в браузере.';
  }
}

function cover(product) {
  const frame = make('div', 'cover', 'LOUD!');
  const imageUrl = poster({ title: product.name, artist: product.artist, venue: product.venue, posterUrl: product.imageUrl });
  if (typeof imageUrl === 'string' && /^\/posters\//.test(imageUrl)) {
    const img = document.createElement('img');
    img.src = imageUrl;
    img.alt = `Афиша: ${product.name}`;
    img.loading = 'lazy';
    img.onerror = () => img.remove();
    frame.append(img);
  }
  return frame;
}

function openDetails(product) {
  detailBody.replaceChildren(cover(product));
  detailBody.append(make('h2', null, product.name));
  detailBody.append(make('p', 'detail-meta', `${product.artist?.name || 'Исполнитель'} · ${product.venue?.name || 'Площадка'} · ${displayDate(product.eventDate)}`));
  detailBody.append(make('p', null, product.description || 'Электронный билет на концерт.'));
  detailBody.append(make('p', 'price', formatPrice(product.price)));
  detailBody.append(make('p', 'detail-meta', `Свободно билетов: ${product.stock}`));
  const button = make('button', 'primary', 'Добавить в корзину');
  button.disabled = product.stock <= 0;
  button.addEventListener('click', () => addTicket(product));
  detailBody.append(button);
  const eventLink = make('a', 'primary', 'Выбор мест на сайте LOUD!');
  eventLink.href = product.eventUrl;
  eventLink.style.marginLeft = '10px';
  detailBody.append(eventLink);
  details.showModal();
}

function renderProduct(product) {
  const card = make('article', 'product');
  card.append(cover(product));
  const info = make('div', 'product-info');
  info.append(make('small', null, `${product.venue?.city || 'Казахстан'} · ${displayDate(product.eventDate)}`));
  info.append(make('h3', null, product.name));
  info.append(make('small', null, product.artist?.name || 'Концерт'));
  info.append(make('div', 'price', formatPrice(product.price)));
  info.append(make('small', null, product.stock > 0 ? `В продаже · ${product.stock} свободно` : 'Нет мест'));
  const buttons = make('div', 'product-actions');
  const about = make('button', 'secondary', 'Подробнее');
  about.onclick = () => openDetails(product);
  const cart = make('button', null, 'В корзину');
  cart.disabled = product.stock <= 0;
  cart.onclick = () => addTicket(product);
  buttons.append(about, cart);
  info.append(buttons);
  card.append(info);
  return card;
}

async function load() {
  const params = new URLSearchParams();
  for (const [name, id] of [['search', 'search'], ['city', 'city'], ['maxPrice', 'max-price'], ['sort', 'sort']]) {
    const value = document.getElementById(id).value.trim();
    if (value) params.set(name, value);
  }
  if (document.querySelector('#stock').checked) params.set('inStock', 'true');
  status.textContent = '';
  count.textContent = 'Загрузка…';
  try {
    const response = await fetch(`/api/products?${params}`);
    const body = await response.json();
    if (!response.ok) throw new Error(body?.error?.message || `HTTP ${response.status}`);
    products = body;
    list.replaceChildren(...products.map(renderProduct));
    count.textContent = `${products.length} предложений`;
    if (!products.length) status.textContent = 'Билетов по этим фильтрам не найдено.';
  } catch (error) {
    count.textContent = 'Ошибка загрузки';
    status.textContent = error.message;
    list.replaceChildren();
  }
}

filters.addEventListener('submit', event => { event.preventDefault(); void load(); });
filters.addEventListener('reset', () => { setTimeout(() => void load(), 0); });
cartBadge();
void load();
