import { poster, posterMeta } from './poster-library.js';
import { countLabel, esc, money, dateFull, clock, dateLocalValue, toISO } from './text-utils.js';
import { readCart, readIds, storeIds } from './storage.js';
import { cardEntryFields, setupCardEntry, getCardMetadata, savedCardLabel } from './card-entry.js';
import { seatmapSvg } from './seatmap.js';
import { seatViewMarkup } from './seat-view.js';
import { makeArtistUI } from './artist-follow.js';
import { makeRefundUI } from './refund-ui.js';
import { makeFestivalUI } from './festival-ui.js';
import { makeSupportUI } from './support-chat.js';
import { searchEvents, normalizeSearch } from './search.js';
import { accountSkeleton, extractTicketCode } from './account-ui.js';
import { extendedBios } from './biography.js';
import { exportTicketPdf } from './ticket-pdf.js';
import { getVenueZones, getVenueKind, zonePrice } from './venue-zones.js';
import { eventContent } from './event-content.js';
import { eventText, cancellationText, cleanEventDescription, programMarkup } from './event-display.js';
import { eventDayCount, eventDayDate, eventHasFutureDays, preferredDayIndex } from './event-days.js';
import { ageBadge, ageDescription, ageOptions, policyOptions } from './age-rating.js';
import { mergeCatalog } from './catalog-utils.js';
import { artistProfiles, eventArtists, venueAddresses } from './profiles.js';
const API = '/api';
const activeLocale = () => 'ru-RU';
const findElement = (selector, root = document) => root.querySelector(selector);
const findElements = (selector, root = document) => [...root.querySelectorAll(selector)];
const localText = (value) => String(value ?? '');
const loudConfirm = (text) => window.confirm(localText(text));
const state = {
  cart: readCart(),
  events: [],
  artists: [],
  venues: [],
  search: '',
  city: '',
  date: 'upcoming',
  sort: 'date',
  loading: false,
  requestVersion: 0,
  activeArtist: null,
  favorites: readIds('loud-favorites'),
  tickets: [],
  activeEvent: null,
  zoneChoice: null,
  seatChoice: null,
  occupiedSeats: [],
  seatZoom: 1,
  user: null,
  promoApplied: null,
  selectedDayIndex: 0,
  dayAvailability: []
};
const wait = ms => new Promise(done => setTimeout(done, ms));
const downloadIcon = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12m-5-5 5 5 5-5M4 17v3h16v-3"/></svg>';
const icons = {
  pin: '<svg viewBox="0 0 24 24"><path d="M12 21s7-5.4 7-11a7 7 0 1 0-14 0c0 5.6 7 11 7 11Z"/><circle cx="12" cy="10" r="2.4"/></svg>',
  calendar: '<svg viewBox="0 0 24 24"><rect x="3" y="5" width="18" height="16" rx="2"/><path d="M7 2v6m10-6v6M3 10h18"/></svg>',
  heart: '<svg viewBox="0 0 24 24"><path d="M20.7 4.5a5.5 5.5 0 0 0-7.8 0l-.9.9-.9-.9a5.5 5.5 0 0 0-7.8 7.8L12 21l8.7-8.7a5.5 5.5 0 0 0 0-7.8Z"/></svg>'
};
function saveCart() {
  localStorage.setItem('loud-cart', JSON.stringify(state.cart));
  updateCartBadge();
}
function cartQuantity() {
  return state.cart.reduce((total, item) => total + item.quantity, 0);
}

function updateCartBadge() {
  const badge = findElement('#cartBadge');
  if (!badge) {
    return;
  }

  const quantity = cartQuantity();
  badge.textContent = quantity;
  badge.hidden = quantity === 0;
}

function addEventToCart(event) {
  if (!isPurchase(event) || !isBookable(event)) {
    return;
  }

  if (cartQuantity() >= 20) {
    toast('В корзине уже 20 билетов. Сначала уменьши количество', true);
    return;
  }

  const zones = getVenueZones(event.venue?.name || '');
  const zone = zones.find(item => item.code === state.zoneChoice && !item.seated)
    || zones.find(item => !item.seated);

  if (!zone) {
    toast('Для сидячих мест выбери кресло при покупке', true);
    return;
  }

  const dayIndex = state.selectedDayIndex;
  const existing = state.cart.find(item => (
    item.eventId === event.id &&
    item.dayIndex === dayIndex &&
    item.zoneCode === zone.code
  ));

  if (existing) {
    if (existing.quantity >= 8) {
      toast('Не больше восьми билетов на одну позицию', true);
      return;
    }
    existing.quantity++;
  } else {
    if (state.cart.length >= 10) {
      toast('Корзина заполнена', true);
      return;
    }
    state.cart.push({ eventId: event.id, dayIndex, zoneCode: zone.code, quantity: 1 });
  }

  saveCart();
  openScreen('cart');
}

function cartEntry(item, index) {
  const event = state.events.find(current => current.id === item.eventId);
  if (!event) {
    return null;
  }

  const zone = getVenueZones(event.venue?.name || '')
    .find(candidate => candidate.code === item.zoneCode);
  if (!zone) {
    return null;
  }

  const validDay = item.dayIndex >= 0 && item.dayIndex < eventDayCount(event);
  const futureDay = validDay && eventDayDate(event, item.dayIndex).getTime() > Date.now();

  return {
    ...item,
    event,
    zone,
    index,
    available: isPurchase(event) && isBookable(event) && futureDay,
    price: zonePrice(event.price, zone)
  };
}

function cartItemMarkup(item) {
  return `
    <article class="cart-item">
      <img src="${esc(poster(item.event) || '')}" alt="Афиша: ${esc(item.event.title)}" loading="lazy">
      <div>
        <h3>${esc(item.event.title)}</h3>
        <p>${esc(dayLabel(item.event, item.dayIndex))} · ${esc(item.event.venue?.name || '')}</p>
        <p>${esc(item.zone.name)}</p>
        ${item.available ? '' : '<p class="cart-unavailable">Этот билет больше недоступен. Удалите его из корзины.</p>'}
        <strong>${money(item.price * item.quantity)}</strong>
        <div class="cart-item-actions">
          <button data-cart-less="${item.index}" type="button" aria-label="Уменьшить количество">−</button>
          <b>${item.quantity}</b>
          <button data-cart-more="${item.index}" type="button" aria-label="Увеличить количество">+</button>
          <button class="cart-remove" type="button" data-cart-remove="${item.index}">Удалить</button>
        </div>
      </div>
    </article>
  `;
}

function cartPaymentMarkup(cannotCheckout) {
  if (!state.user) {
    return '<button type="button" class="lime-button" id="cartLogin">Войти для оформления →</button>';
  }

  return `
    <label>
      Карта для оформления
      <select id="cartCardSelect"><option value="">Загрузка карт…</option></select>
    </label>
    <button type="button" class="lime-button" id="cartCheckout" ${cannotCheckout ? 'disabled' : ''}>Оформить заказ →</button>
    <button type="button" class="cart-manage-cards" id="cartManageCards">Управление картами</button>
  `;
}

function changeCartItem(button) {
  const index = Number(button.dataset.cartLess ?? button.dataset.cartMore ?? button.dataset.cartRemove);
  const item = state.cart[index];
  if (!item) {
    return;
  }

  if (button.hasAttribute('data-cart-remove')) {
    state.cart.splice(index, 1);
  } else if (button.hasAttribute('data-cart-more')) {
    item.quantity = Math.min(8, item.quantity + 1);
  } else if (item.quantity > 1) {
    item.quantity--;
  } else {
    state.cart.splice(index, 1);
  }

  saveCart();
  renderCart();
}

let cartRenderVersion = 0;

async function renderCart() {
  const renderVersion = ++cartRenderVersion;
  const host = findElement('#cartContent');
  const entries = state.cart.map(cartEntry).filter(Boolean);

  if (state.events.length && entries.length !== state.cart.length) {
    state.cart = entries.map(({ eventId, dayIndex, zoneCode, quantity }) => ({
      eventId,
      dayIndex,
      zoneCode,
      quantity
    }));
    saveCart();
    entries.forEach((item, index) => { item.index = index; });
  }

  const hasUnavailableItems = entries.some(item => !item.available);
  const ticketCount = entries.reduce((count, item) => count + item.quantity, 0);
  const total = entries.reduce((amount, item) => amount + item.price * item.quantity, 0);
  const exceedsTicketLimit = ticketCount > 20;
  const cannotCheckout = hasUnavailableItems || exceedsTicketLimit;

  if (!entries.length && state.loading) {
    host.innerHTML = '<div class="cart-empty"><p>Загружаем выбранные билеты…</p></div>';
    return;
  }

  if (!entries.length) {
    host.innerHTML = `
      <div class="cart-empty">
        <h2>Здесь пока нет билетов</h2>
        <p>Выбери концерт из афиши, чтобы добавить билеты в корзину.</p>
        <button class="lime-button" type="button" id="cartBack">Смотреть афишу ↗</button>
      </div>
    `;
    findElement('#cartBack').onclick = () => openScreen('home');
    return;
  }

  host.innerHTML = `
    <div class="cart-items">${entries.map(cartItemMarkup).join('')}</div>
    <aside class="cart-summary">
      <span class="cart-caption">ТВОЙ ЗАКАЗ</span>
      <h2>${ticketCount} ${countLabel(ticketCount, 'билет', 'билета', 'билетов')}</h2>
      <p>Концерты и даты можно проверить перед оформлением.</p>
      ${exceedsTicketLimit ? '<p class="cart-unavailable">За один заказ можно оформить до 20 билетов. Уменьшите количество.</p>' : ''}
      ${hasUnavailableItems ? '<p class="cart-unavailable">Удалите недоступные билеты перед оформлением.</p>' : ''}
      <div class="cart-total"><span>Итого</span><strong>${money(total)}</strong></div>
      ${cartPaymentMarkup(cannotCheckout)}
    </aside>
  `;

  host.querySelectorAll('[data-cart-less], [data-cart-more], [data-cart-remove]')
    .forEach(button => {
      button.onclick = () => changeCartItem(button);
    });

  if (!state.user) {
    findElement('#cartLogin').onclick = () => openScreen('account');
    return;
  }

  findElement('#cartManageCards').onclick = () => openScreen('account');

  try {
    const cards = await api('/cards');
    const selector = findElement('#cartCardSelect');
    if (!selector || !host.isConnected || renderVersion !== cartRenderVersion) {
      return;
    }

    selector.innerHTML = cards.length
      ? `<option value="">Выберите карту</option>${cards.map(card => `<option value="${card.id}">${esc(savedCardLabel(card))}</option>`).join('')}`
      : '<option value="">Сначала привяжите карту</option>';
  } catch (error) {
    toast(error.message, true);
  }

  if (renderVersion !== cartRenderVersion) {
    return;
  }

  findElement('#cartCheckout').onclick = () => checkoutCart(cannotCheckout, exceedsTicketLimit);
}
async function checkoutCart(cannotCheckout, exceedsTicketLimit) {
  if (cannotCheckout) {
    toast(exceedsTicketLimit
      ? 'Уменьшите количество билетов до 20'
      : 'Удалите недоступные билеты перед оформлением', true);
    return;
  }

  const button = findElement('#cartCheckout');
  const cardId = Number(findElement('#cartCardSelect').value);
  if (!Number.isSafeInteger(cardId) || cardId < 1) {
    toast('Выберите сохранённую карту', true);
    return;
  }

  button.disabled = true;
  try {
    const result = await api('/cart/checkout', {
      method: 'POST',
      body: JSON.stringify({ cardId, items: state.cart })
    });
    state.cart = [];
    saveCart();
    toast(`Оформлено билетов: ${result.count}`);
    openScreen('tickets');
  } catch (error) {
    toast(error.message, true);
    button.disabled = false;
  }
}

function eventName(event) {
  return event.title;
}
function displayDate(event) {
  const start = dateFull(event.eventDate);
  return eventDayCount(event) === 1 ? start : `${start} — ${dateFull(eventDayDate(event, eventDayCount(event) - 1))}`;
}
function dayLabel(event, index) {
  return dateFull(eventDayDate(event, index));
}
function ticketDayLabel(booking) {
  return dayLabel(booking.event, booking.dayIndex ?? 0);
}
function dayAvailable(event, index) {
  const selectedDay = state.dayAvailability.find(day => day.dayIndex === index);
  if (selectedDay && state.activeEvent === event.id) {
    return selectedDay.available;
  }

  return Number(event.availableSeats);
}
function dayOptionsMarkup(event, selected, asSelect = false) {
  const indices = Array.from({ length: eventDayCount(event) }, (_, i) => i);

  if (asSelect) {
    const options = indices.map(index => {
      const isSelected = index === selected;
      const isPast = eventDayDate(event, index).getTime() <= Date.now();
      return `<option value="${index}" ${isSelected ? 'selected' : ''} ${isPast ? 'disabled' : ''}>
        День ${index + 1} · ${esc(dayLabel(event, index))}
      </option>`;
    }).join('');

    return `<label class="day-select-label">День посещения
      <select name="dayIndex" id="checkoutDaySelect" required>${options}</select>
    </label>`;
  }

  const buttons = indices.map(index => {
    const isSelected = index === selected;
    const isPast = eventDayDate(event, index).getTime() <= Date.now();
    return `
      <button type="button" class="day-choice ${isSelected ? 'selected' : ''}"
        data-day-index="${index}" aria-pressed="${isSelected}" ${isPast ? 'disabled' : ''}>
        <small>ДЕНЬ ${index + 1}</small>
        <span>${esc(dayLabel(event, index))}</span>
      </button>
    `;
  }).join('');

  return `
    <div class="day-picker" role="group" aria-label="Выберите день фестиваля">
      <strong>ВЫБЕРИТЕ ДЕНЬ</strong>
      <div class="day-picker-options">${buttons}</div>
      
    </div>
  `;
}
function artistKeysForEvent(event) {
  const meta = posterMeta(event);
  const staticKeys = eventArtists[meta?.key];
  if (staticKeys) {
    return staticKeys;
  }
  return event.performers?.map(p => artistProfiles.find(a => a.name.toLowerCase() === p.artist?.name?.toLowerCase())?.key).filter(Boolean) || [];
}
function fullAddress(venue) {
  if (!venue) {
    return 'Адрес площадки не указан';
  }
  if (venue.address && !/^(Адрес уточняется|Локация фестиваля)$/i.test(venue.address)) {
    return venue.address;
  }
  return venueAddresses[venue.name] || venue.address || 'Адрес площадки не указан';
}
const localArtistPortraits = {
  husky: '/portraits/husky.webp',
  djhvost: '/portraits/husky.webp',
  tyler: '/portraits/tyler.webp',
  'young-thug': '/portraits/young-thug.webp',
  'dj-stonik': '/portraits/dj-stonik.webp',
  'death-grips': '/portraits/death-grips.webp',
  ovsyankin: '/portraits/ovsyankin.webp',
  travis: '/portraits/travis.webp',
  'kai-angel': '/portraits/kai-angel.webp'
};

const artistArtworkFallbacks = {
  '100-gecs': '/posters/100-gecs-comeback.webp',
  'asap-rocky': '/artists/asap-rocky.webp',
  bruno: '/artists/bruno.webp',
  carti: '/posters/carti.webp',
  porez: '/artists/porez.webp',
  ye: '/posters/ye.webp'
};

export function simpleGenre(genre) {
  const g = String(genre || '').toLowerCase();
  if (/джаз|jazz/.test(g)) {
    return 'Джаз';
  }
  if (/панк|рок|rock|metal|инди|indie/.test(g)) {
    return 'Рок';
  }
  if (/hip|rap|рэп|хип|trap|трэп/.test(g)) {
    return 'Хип-хоп';
  }
  if (/электрон|electro|house|techno|bass|hyperpop|digicore|noise|ambient|хаус|техно/.test(g)) {
    return 'Электроника';
  }
  if (/pop|поп/.test(g)) {
    return 'Поп';
  }
  return 'Музыка';
}

function photoTag(profile, extraClass = '', priority = false) {
  const loading = priority ? 'eager' : 'lazy';
  const localPicture = localArtistPortraits[profile.key] || artistArtworkFallbacks[profile.key];
  const preview = localPicture
    ? `<img class="artist-photo-preview ${esc(extraClass)}" src="${esc(localPicture)}"
        alt="${esc(profile.name)}" loading="${loading}" decoding="async">`
    : `<div class="artist-photo-preview artist-photo-name ${esc(extraClass)}"
        aria-label="${esc(profile.name)}"><span>${esc(profile.name)}</span></div>`;

  const proxy = `/artist-photo/${encodeURIComponent(profile.key)}`;
  const candidates = [profile.photo, proxy];
  if (profile.photo?.startsWith('https://')) {
    candidates.push(`https://wsrv.nl/?url=${encodeURIComponent(profile.photo)}&w=1000&output=webp`);
  }
  const sources = [...new Set(candidates.filter(Boolean))];

  return `${preview}
    <img class="artist-photo-real ${esc(extraClass)}"
      src="${esc(sources[0])}" alt="" aria-hidden="true"
      data-photo-sources="${esc(JSON.stringify(sources))}"
      data-photo-attempt="0" loading="${loading}" decoding="async">`;
}

function enhanceArtistPhotos() {
  const photos = document.querySelectorAll('.artist-photo-real:not([data-photo-wired])');

  for (const image of photos) {
    image.dataset.photoWired = 'true';

    const showPhoto = () => {
      if (image.naturalWidth > 0) {
        image.classList.add('is-ready');
      }
    };

    const tryAnotherSource = () => {
      const sources = JSON.parse(image.dataset.photoSources || '[]');
      const next = Number(image.dataset.photoAttempt || 0) + 1;
      if (next < sources.length) {
        image.dataset.photoAttempt = String(next);
        image.src = sources[next];
        return;
      }

      image.remove();
    };

    image.addEventListener('load', showPhoto);
    image.addEventListener('error', tryAnotherSource);

    if (image.complete) {
      if (image.naturalWidth) showPhoto();
      else tryAnotherSource();
    }
  }
}

function toast(message, error = false) {
  const el = findElement('#toast');
  el.textContent = localText(message);
  el.classList.toggle('error', error);
  el.classList.add('show');
  clearTimeout(toast.t);
  toast.t = setTimeout(() => el.classList.remove('show'), 3600);
}
async function api(path, options = {}) {
  const accessToken = sessionStorage.getItem('loud-access-token');
  const headers = {
    ...(accessToken ? { Authorization: `Bearer ${accessToken}` } : {}),
    ...(options.body ? { 'Content-Type': 'application/json' } : {}),
    ...options.headers
  };

  let response;
  try {
    response = await fetch(API + path, { ...options, headers });
  } catch {
    throw new Error('Нет соединения с LOUD! API. Проверь, запущен ли сервер и PostgreSQL.');
  }

  let data;
  try {
    data = await response.json();
  } catch {
    throw new Error(`Некорректный ответ сервера (HTTP ${response.status})`);
  }

  if (response.ok) {
    return data;
  }

  const authorizationRequest = path.startsWith('/auth/login') || path.startsWith('/auth/register');
  if (response.status === 401 && !authorizationRequest) {
    sessionStorage.removeItem('loud-access-token');
    state.user = null;
    updateAccountButton();
    openScreen('account');
  }

  const error = new Error(data?.error?.message || `Ошибка ${response.status}`);
  error.status = response.status;
  error.code = data?.error?.code;
  error.requestId = data?.error?.requestId;

  if (error.requestId) {
    error.message += ` (код запроса: ${error.requestId})`;
  }
  throw error;
}
function isPurchase(event) {
  return event.saleMode === 'PURCHASE';
}
function isBookable(event) {
  if (event.status !== 'SCHEDULED' || Number(event.availableSeats) <= 0) {
    return false;
  }

  if (event.salesStartAt && new Date(event.salesStartAt) > new Date()) {
    return false;
  }

  return eventHasFutureDays(event);
}
const fans = makeArtistUI({
  api: (...args) => api(...args),
  getState: () => state,
  toast: (...args) => toast(...args),
  esc,
  money,
  poster: (e) => poster(e),
  openEvent: (id) => openEvent(id),
  eventName: (e) => eventName(e),
  displayDate: (e) => displayDate(e),
  ticketDayLabel
});
const support = makeSupportUI({
  api: (...args) => api(...args),
  getUser: () => state.user,
  toast: (...args) => toast(...args),
  esc,
  openScreen: (screen) => openScreen(screen)
});
const festival = makeFestivalUI({
  api: (...a) => api(...a),
  getState: () => state,
  esc,
  toast,
  modal,
  datetime: dateLocalValue,
  toISO,
  dayLabel,
  onFavorites: (ids) => {
    state.favorites = ids;
    updateFavoriteDot();
    renderEvents();
    renderFavorites();
  }
});
const refunds = makeRefundUI({
  api: (...args) => api(...args),
  getState: () => state,
  toast: (...args) => toast(...args),
  esc,
  modal,
  closeModal,
  refreshTickets: () => renderTickets(),
  refreshAccount: () => renderAccount(),
  events: () => state.events
});
function toggleTheme() {
  const next = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = next;
  try {
    localStorage.setItem('loud-theme', next);
  }
  catch { }
  updateThemeButton();
}
function updateThemeButton() {
  const isDarkTheme = document.documentElement.dataset.theme === 'dark';
  const themeButton = findElement('#themeToggle');
  const themeIcon = findElement('#themeIcon');

  themeButton.setAttribute('aria-label', isDarkTheme ? 'Включить светлую тему' : 'Включить тёмную тему');
  themeButton.title = isDarkTheme ? 'Светлая тема' : 'Тёмная тема';

  const sunIcon = '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M4.9 4.9l1.5 1.5m11.2 11.2 1.5 1.5M19.1 4.9l-1.5 1.5M6.4 17.6l-1.5 1.5"/>';
  const moonIcon = '<path d="M20 15.4A8.5 8.5 0 0 1 8.6 4 8.5 8.5 0 1 0 20 15.4Z"/>';
  themeIcon.innerHTML = isDarkTheme ? sunIcon : moonIcon;

  findElement('#themeColor').content = isDarkTheme ? '#10110f' : '#ffffff';
}
function updateFavoriteDot() {
  findElement('#favoriteDot').hidden = state.favorites.length === 0;
}
async function toggleFavorite(id) {
  const found = state.favorites.includes(id);
  state.favorites = found ? state.favorites.filter(x => x !== id) : [...state.favorites, id];
  if (!state.user) {
    storeIds('loud-favorites', state.favorites);
  }
  updateFavoriteDot();
  renderEvents();
  renderFavorites();
  if (state.user) {
    try {
      await festival.toggleServerFavorite(id, !found);
    }
    catch (e) {
      state.favorites = found ? [...state.favorites, id] : state.favorites.filter(x => x !== id);
      updateFavoriteDot();
      renderEvents();
      renderFavorites();
      toast(e.message, true);
      return;
    }
  }
  toast(found ? 'Убрано из избранного' : 'Добавлено в избранное');
}
function eventCardAction(event) {
  if (event.status === 'CANCELLED') {
    return 'Отменено';
  }
  if (event.salesStartAt && new Date(event.salesStartAt) > new Date()) {
    return 'Продажи скоро';
  }
  return isPurchase(event) ? 'Купить' : 'Забронировать';
}

function eventPosterMarkup(event, alt, priority = false) {
  const image = poster(event);
  if (!image) {
    return '<div class="poster-placeholder">LOUD!</div>';
  }

  const localFallback = posterMeta(event)?.img;
  const fallbackAttribute = localFallback && localFallback !== image
    ? ` data-poster-fallback="${esc(localFallback)}"`
    : '';
  const loading = priority ? 'eager' : 'lazy';
  const priorityAttribute = priority ? ' fetchpriority="high"' : '';

  return `<img src="${esc(image)}" alt="${esc(alt)}" loading="${loading}"
    decoding="async" data-poster-image${fallbackAttribute}${priorityAttribute}>`;
}

function handleMissingPoster(event) {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || !image.hasAttribute('data-poster-image')) {
    return;
  }

  const fallback = image.dataset.posterFallback;
  if (fallback && image.getAttribute('src') !== fallback) {
    image.removeAttribute('data-poster-fallback');
    image.src = fallback;
    return;
  }

  const placeholder = document.createElement('div');
  placeholder.className = 'poster-placeholder';
  placeholder.textContent = 'LOUD!';
  image.replaceWith(placeholder);
}

document.addEventListener('error', handleMissingPoster, true);

function card(event, priority = false) {
  const id = Number(event.id);
  const favorite = state.favorites.includes(id);
  const venue = event.venue || {};
  const artists = artistKeysForEvent(event)
    .map(key => artistProfiles.find(profile => profile.key === key)?.name)
    .filter(Boolean);

  const cover = eventPosterMarkup(event, `Афиша ${eventName(event)}`, priority);
  const lineup = artists.length > 1
    ? `<div class="card-lineup">${artists.map(esc).join(' · ')}</div>`
    : '';
  const age = ageBadge(event)
    ? `<span class="age-tag">${esc(ageBadge(event))}</span>`
    : '';

  return `
    <article class="event-card event-card-modern">
      <div class="card-image">
        <button type="button" class="poster-open" data-event-open="${id}" aria-label="Открыть событие ${esc(eventName(event))}">
          ${cover}
        </button>
        <button type="button" class="heart-button ${favorite ? 'selected' : ''}" data-favorite="${id}" aria-label="${favorite ? 'Убрать из избранного' : 'В избранное'}">
          ${icons.heart}
        </button>
      </div>
      <div class="card-info">
        ${age ? `<div class="card-topline">${age}</div>` : ''}
        <h3><button class="card-title-button" type="button" data-event-open="${id}">${esc(eventName(event))}</button></h3>
        <p class="card-line">${icons.calendar}<span>${esc(displayDate(event))}</span></p>
        <p class="card-line">${icons.pin}<span>${esc(venue.name || 'Площадка')} · ${esc(venue.city || 'Алматы')}</span></p>
        ${lineup}
        <div class="card-bottom">
          <div class="card-price"><small>от</small>${money(event.price)}</div>
          <button class="card-cta" type="button" data-event-open="${id}">
            ${eventCardAction(event)} <span>↗</span>
          </button>
        </div>
      </div>
    </article>
  `;
}
function matchesEventFilters(event) {
  if (state.city && event.venue?.city !== state.city) {
    return false;
  }

  const startsAt = new Date(event.eventDate).getTime();
  const upcoming = eventHasFutureDays(event) && event.status === 'SCHEDULED';

  if (state.date === 'upcoming') {
    return upcoming;
  }
  if (state.date === 'month') {
    return upcoming && startsAt <= Date.now() + 30 * 24 * 60 * 60 * 1000;
  }
  return true;
}

function sortEvents(first, second) {
  if (state.sort === 'price-asc') {
    return Number(first.price) - Number(second.price);
  }
  if (state.sort === 'price-desc') {
    return Number(second.price) - Number(first.price);
  }
  return new Date(first.eventDate) - new Date(second.eventDate);
}

function filterEvents() {
  const events = state.events.filter(matchesEventFilters);
  const extraWords = event => [
    posterMeta(event)?.tag,
    ...artistKeysForEvent(event).map(key => artistProfiles.find(profile => profile.key === key)?.name)
  ].filter(Boolean);

  return searchEvents(events, state.search, extraWords).sort(sortEvents);
}
function renderEvents() {
  const items = filterEvents();
  const count = items.length;
  const word = countLabel(count, 'событие', 'события', 'событий');
  findElement('#eventCounter').textContent = `${count} ${word}`;
  findElement('#eventGrid').innerHTML = items.map((event, index) => card(event, index < 5)).join('');
  findElement('#emptyState').hidden = !!items.length || state.loading || !findElement('#errorState').hidden;
}
function renderFavorites() {
  const items = state.events.filter(e => state.favorites.includes(e.id));
  findElement('#favoritesGrid').innerHTML = items.length ? items.map(event => card(event)).join('') : '<div class="state-message" style="grid-column:1/-1"><h3>ЗДЕСЬ ПОКА ПУСТО</h3><p>Нажми на сердечко у понравившегося концерта.</p></div>';
}
function renderArtists() {
  const catalog = artistProfiles;
  const extras = state.artists.filter(artist => {
    if (typeof artist?.name !== 'string' || !Number.isSafeInteger(artist.id)) {
      return false;
    }

    const name = artist.name.toLowerCase();
    const alreadyListed = artistProfiles.some(profile => profile.name.toLowerCase() === name);
    return !alreadyListed && !artist.name.includes(' / ');
  });
  findElement('#artistsGrid').innerHTML = catalog.map(profile => `
    <button class="artist-tile" type="button" data-artist-open="${profile.key}" aria-label="Профиль ${esc(profile.name)}">
      <div class="artist-tile-photo">${photoTag(profile)}</div>
      <div class="artist-tile-copy">
        <h2>${esc(profile.name)}</h2>
        <p>${esc(simpleGenre(profile.genre))}</p>
        <span>Открыть профиль ↗</span>
      </div>
    </button>
  `).join('') + extras.map(artist => {

    return `<button class="artist-tile" type="button" data-artist-open="db-${artist.id}"
      aria-label="Профиль ${esc(artist.name)}">
      <div class="artist-tile-photo">
        <div class="artist-photo-preview artist-photo-name" aria-label="${esc(artist.name)}">
          <span>${esc(artist.name)}</span>
        </div>
      </div>
      <div class="artist-tile-copy">
        <h2>${esc(artist.name)}</h2>
        <p>${esc(simpleGenre(artist.genre))}</p>
        <span>Открыть профиль ↗</span>
      </div>
    </button>`;
  }).join('');
  enhanceArtistPhotos();
}
function renderArtistDetail(key) {
  const databaseId = /^db-(\d+)$/.exec(key);
  const databaseArtist = databaseId
    ? state.artists.find(artist => artist.id === Number(databaseId[1]))
    : null;
  const p = artistProfiles.find(artist => artist.key === key)
    || (databaseArtist && {
      key,
      name: databaseArtist.name,
      genre: databaseArtist.genre,
      country: databaseArtist.country || 'Не указана',
      bio: databaseArtist.description || ''
    });
  if (!p) {
    openScreen('artists');
    return;
  }
  state.activeArtist = key;
  const events = databaseArtist
    ? state.events.filter(event => event.artistId === databaseArtist.id
      || event.performers?.some(performer => performer.artistId === databaseArtist.id))
    : state.events.filter(event => artistKeysForEvent(event).includes(key));
  const photo = databaseArtist
    ? `<div class="artist-photo-preview artist-photo-name"><span>${esc(p.name)}</span></div>`
    : photoTag(p);
  findElement('#artistDetail').innerHTML = `<div class="artist-cover"><div class="artist-cover-photo">${photo}</div>
 <div class="artist-cover-copy">` +
    `<h1>${esc(p.name)}</h1><div class="artist-pills"><span>${esc(simpleGenre(p.genre))}</span><span>${esc(p.country)}</span>` +
    `<span>${events.length} ${countLabel(events.length, 'концерт', 'концерта', 'концертов')}</span>` +
    `</div>
 ${p.bio ? `<div class="artist-biography"><h2>Биография</h2><p>${esc(p.bio)}</p>${extendedBios[p.key] ? `<p>${esc(extendedBios[p.key])}</p>` : ''}</div>` : ''}` +
    `<button id="artistReturn" type="button" class="outline-button">← Все артисты</button>` +
    `</div>` +
    `</div>
 <div class="artist-events-head"><div><span class="section-kicker">НА СЦЕНЕ</span><h2>СОБЫТИЯ С АРТИСТОМ<span class="heading-dot">.</span>` +
    `</h2></div><span>${events.length} в афише</span></div>
 <div class="event-grid artist-events-grid">${events.length ? events.map(card).join('') : '<p>Анонсов пока нет.</p>'}</div>`;
  findElement('#artistReturn').onclick = () => openScreen('artists');
  openScreen('artist');
  history.replaceState(null, '', `#artist/${encodeURIComponent(key)}`);
  enhanceArtistPhotos();
  fans.attachArtistFollow(p);
}
const venuePhotos = [
  {
    match: /barbolsyn|барболсын/i,
    url: "https://cdn.tapter.link/user-files/1406/optimized/90476bd9beab84fde55bba45e35539ef.jpeg"
  },
  {
    match: /халык\s*арена|halyk\s*arena/i,
    url: "https://wildticketasia.com/uploads/posts/2025-10/1759603188_halyk-arena-almaty-ice-palace-1.jpg"
  },
  {
    match: /concordia|конкорди/i,
    url: "https://wikicity.kz/fotos/Company_34140_numl86yCu8EUZkW1n28QXuaC.png"
  },
  {
    match: /жесть|zhest/i,
    url: "https://cdn.pbilet.com/origin/4ca3dc09-0698-4c5d-8082-fd6f9e0eb7e3.jpeg"
  },
  {
    match: /театр\s*традиционного\s*искусства|алатау/i,
    url: "https://aikyn.kz/upload/media/posts/2022/12/dalanews-alatau01.jpg"
  },
  {
    match: /дворец\s*школьников/i,
    url: "https://welcome.kz/en/assets/images/products/0_gallery/locations/almaty/schoolchildren-palace_336905.jpeg"
  },
  {
    match: /целинный|tselinny/i,
    url: "https://images.euronews.com/articles/stories/09/62/57/18/1536x864_cmsv2_fc2e4b72-117e-57d5-9bf9-cfccd50a35f9-9625718.jpg"
  },
  {
    match: /bla\s*bla|бла\s*бла/i,
    url: "https://www.blablabars.com/_next/image?q=75&url=%2Fassets%2Fimgs%2Fprojects%2Falmaty%2Fproject_almaty_1-min.jpeg&w=3840"
  },
  {
    match: /курмангаз|qurmangazy/i,
    url: "https://img.inform.kz/kazinform-photobank/media/2023-09-16/ef7c7c11-c645-4a3d-98bb-7bd6be493d86.webp"
  },
  {
    match: /алматы\s*арена|almaty\s*arena/i,
    url: "https://img.forbes.kz/forbes-photobank/media/2024-11-14/8480f8f4-3b39-4c61-88ee-e7c250ecbf17.jpeg"
  },
  {
    match: /almaty\s*arena|алматы\s*арена/i,
    url: 'https://img.forbes.kz/forbes-photobank/media/2024-11-14/8480f8f4-3b39-4c61-88ee-e7c250ecbf17.jpeg'
  },
  {
    match: /центральный\s*стадион|central\s*stadium/i,
    url: 'https://upload.wikimedia.org/wikipedia/commons/6/65/Central_stadium_Almaty-1.jpg'
  },
  {
    match: /colossus/i,
    url: 'https://sxodim.com/uploads/posts/2026/03/20/optimized/46d9ed653cd9e5c382125cf431ce76a7_1400x790-q-85.jpg'
  },
  {
    match: /motor/i,
    url: 'https://api.topbilet.kz/storage/venues/4277/conversions/main.jpg'
  },
  {
    match: /дворец\s*республики|republic\s*palace/i,
    url: 'https://almaty-ayenderi.kz/assets/img/art_5.jpg'
  },
  {
    match: /балуана\s*шолака|baluan\s*sholak/i,
    url: 'https://cdn-processed.tmatic.travel/6f374876-39a8-470a-8919-f559614e666b.jpg'
  },
  {
    match: /almaty\s*theatre|алматы\s*театр/i,
    url: 'https://img.inform.kz/kazinform-photobank/media/2026-04-17/2ea7c31d-d31e-4866-be8b-33e5445d86aa.jpeg'
  },
  {
    match: /театра\s*оперы|театр\s*оперы/i,
    url: 'https://visitalmaty.kz/wp-content/uploads/2022/12/gatob1_1-scaled.jpg'
  },
  {
    match: /филармони/i,
    url: 'https://wildticketasia.com/uploads/posts/2025-11/1762090487_zhambyl-philharmonic-almaty-2.jpg'
  },
  {
    match: /everjazz/i,
    url: 'https://static.tildacdn.pro/tild3333-6633-4130-b437-393438656139/LEO_3861.jpg'
  },
  {
    match: /музкафе|muzcafe|muzkafe/i,
    url: 'https://dynamic-media-cdn.tripadvisor.com/media/photo-o/1a/df/87/7c/muzcafe.jpg?h=500&s=1&w=900'
  },
  {
    match: /первомайск/i,
    url: 'https://restolife.kz/upload/information_system_6/2/4/4/item_24404/information_items_property_31096.jpg'
  }
];
const venueBackupPhotos = [
  {
    match: /colossus/i,
    url: 'https://cdn-kz.kursiv.media/wp-content/uploads/2026/03/13-1.jpg'
  },
  {
    match: /дворец\s*республики|republic\s*palace/i,
    url: 'https://photobuildings.com/photo/00/00/20/202.jpg'
  },
  {
    match: /центральный\s*стадион|central\s*stadium/i,
    url: 'https://rus.baq.kz/storage/cache_resize/news/2024/12/13/mI0m39pu1UdL2ozlFdhaxKCIM0nSseMyJnL0q0kg.jpg_width%3D1200Xheight%3DautoXtype%3D1.jpg'
  },
  {
    match: /motor/i,
    url: 'https://viberate-upload.ams3.cdn.digitaloceanspaces.com/prod/entity/venue/motor-club-almaty-d29jv'
  },
  {
    match: /almaty\s*theatre|алматы\s*театр/i,
    url: 'https://visitalmaty.kz/wp-content/uploads/2022/06/alatheatre1-1050x662.jpeg'
  },
  {
    match: /курмангаз|qurmangazy/i,
    url: 'https://upload.wikimedia.org/wikipedia/commons/c/c0/%D0%97%D0%B4%D0%B0%D0%BD%D0%B8%D0%B5_%D0%9A%D0%B0%D0%B7%D0%B0%D1%85%D1%81%D0%BA%D0%BE%D0%B9_%D0%93%D0%BE%D1%81%D1%83%D0%B4%D0%B0%D1%80%D1%81%D1%82%D0%B2%D0%B5%D0%BD%D0%B8%D0%B8_%28%D0%94%D0%BE%D0%BC_%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%BF%D1%80%D0%BE%D1%81%D0%B2%D0%B5%D1%89%D0%B5%D0%BD%D0%B8%D1%8F%29%2C_%D0%BF%D1%80%D0%BE%D1%81%D0%BF%D0%B5%D0%BA%D1%82_%D0%90%D0%B1%D1%8B%D0%BB%D0%B0%D0%B9_%D1%85%D0%B0%D0%BD%D0%B0%2C_83%2C_%D0%90%D0%BB%D0%BC%D0%B0-%D0%90%D1%82%D0%B0.jpg'
  },
  {
    match: /motor/i,
    url: 'https://restolife.kz/upload/information_system_6/2/1/6/item_21688/information_items_property_24551.jpg'
  },
  {
    match: /almaty\s*arena|алматы\s*арена/i,
    url: 'https://api-gw.ticketon.kz/f3/v1/images/b4c867ad-7d59-4f64-8d13-a3e113f49478.jpg'
  },
  {
    match: /everjazz/i,
    url: 'https://static.tildacdn.pro/tild6433-3236-4161-b265-663730343764/LEO_4042.jpg'
  },
  {
    match: /concordia|конкорди/i,
    url: 'https://wikicity.kz/fotos/Company_34140_numl86yCu8EUZkW1n28QXuaC.png'
  },
  {
    match: /халык\s*арена|halyk\s*arena/i,
    url: 'https://wildticketasia.com/uploads/posts/2025-10/1759603188_halyk-arena-almaty-ice-palace-1.jpg'
  }
];
function venuePhoto(venue) {
  return venuePhotos.find(p => p.match.test(String(venue?.name || ''))) || null;
}
function venueBackupPhoto(venue) {
  const name = String(venue?.name || '');
  return venueBackupPhotos.find(photo => photo.match.test(name))?.url || '';
}

function venuePhotoMarkup(venue, small = false) {
  const photo = venuePhoto(venue);
  const label = esc(venue?.name || 'Площадка');
  const size = small ? 'venue-image-compact' : '';
  if (!photo) {
    return `<div class="venue-image venue-image-empty ${size}">
      <span class="venue-image-title">${label}</span>
    </div>`;
  }

  const index = venuePhotos.indexOf(photo);
  const image = `/venue-photo/${index}`;
  const fallback = venueBackupPhoto(venue);
  const proxy = `https://wsrv.nl/?url=${encodeURIComponent(photo.url)}&w=1200&output=webp`;
  const sources = [...new Set([photo.url, image, fallback, proxy].filter(Boolean))];

  return `<div class="venue-image ${size}">
    <img src="${esc(sources[0])}" alt="Фотография площадки ${label}"
      data-venue-sources="${esc(JSON.stringify(sources))}" data-venue-attempt="0"
      loading="${small ? 'eager' : 'lazy'}" decoding="async" fetchpriority="${small ? 'high' : 'auto'}">
    <span class="venue-image-title">${label}</span>
  </div>`;
}

function handleMissingVenuePhoto(event) {
  const image = event.target;
  if (!(image instanceof HTMLImageElement) || !image.hasAttribute('data-venue-sources')) {
    return;
  }

  const sources = JSON.parse(image.dataset.venueSources || '[]');
  const next = Number(image.dataset.venueAttempt || 0) + 1;
  if (next < sources.length) {
    image.dataset.venueAttempt = String(next);
    image.src = sources[next];
    return;
  }

  image.parentElement?.classList.add('venue-image-empty');
  image.remove();
}

document.addEventListener('error', handleMissingVenuePhoto, true);
function renderVenues() {
  findElement('#venuesGrid').innerHTML = state.venues.map(venue => `
    <article class="person-card venue-card">
      ${venuePhotoMarkup(venue)}
      <div class="person-card-body">
        <span class="event-tag">${esc(venue.city)}</span>
        <h2>${esc(venue.name)}</h2>
        <p>${esc(fullAddress(venue))}</p>
        <small>${venueCapacityText(venue) ? `Вместимость: ${esc(venueCapacityText(venue))}` : ''}</small>
      </div>
    </article>
  `).join('');
}
function renderManage() {
  const el = findElement('#manageList');
  el.innerHTML = state.events.length ? state.events.map(e => `<div class="manage-item"><div><strong>${esc(e.title)}</strong><span>${esc(dateFull(e.eventDate))} · ${esc(e.status)}${ageBadge(e) ? ` · ${esc(ageBadge(e))}` : ''}</span>` +
    `</div>` +
    `<div class="manage-actions">` +
    `<button data-event-edit="${e.id}" aria-label="Изменить">✎</button>` +
    `<button data-event-delete="${e.id}" aria-label="Удалить">×</button>` +
    `</div>` +
    `</div>`).join('') : '<p>События пока не добавлены.</p>';
}
function populateSelects() {
  const cityEl = findElement('#cityFilter');
  const cities = [...new Set(state.venues.map(v => v.city).filter(Boolean))].sort((a, b) => a.localeCompare(b, 'ru'));
  cityEl.replaceChildren(new Option('Все города', ''), ...cities.map(c => new Option(c, c)));
  cityEl.value = state.city;
  findElement('#eventArtist').replaceChildren(new Option('Выбрать артиста', ''), ...state.artists.map(a => new Option(a.name, a.id)));
  findElement('#eventVenue').replaceChildren(new Option('Выбрать площадку', ''), ...state.venues.map(v => new Option(`${v.name} · ${v.city}`, v.id)));
}
function renderFeature() {
  const featured = state.events.find(e => posterMeta(e)?.key === 'park-live' && isBookable(e))
    || state.events.find(isBookable)
    || state.events[0];
  findElement('#featuredCard').hidden = !featured;
  if (!featured) {
    return;
  }
  const src = poster(featured);
  findElement('#featuredCard').style.backgroundImage = src ? `url("${src}")` : 'none';
  findElement('#featuredTitle').textContent = eventName(featured);
  findElement('#featuredSubtitle').textContent = featured.artist?.description?.split('.')[0] || 'Концерт, который нельзя пропустить';
  findElement('#featuredDate').textContent = displayDate(featured);
  findElement('#featuredVenue').textContent = `${featured.venue?.name || ''} · ${featured.venue?.city || ''}`;
  findElement('#featuredButton').onclick = () => openEvent(featured.id);
}
function fallbackArtists(events) {
  const values = events.flatMap(event => [event.artist, ...(event.performers || []).map(p => p.artist)]);
  return [...new Map(values.filter(a => a && Number.isInteger(a.id)).map(a => [a.id, a])).values()];
}
function fallbackVenues(events) {
  return [
    ...new Map(events.map(event => event.venue).filter(v => v && Number.isInteger(v.id)).map(v => [v.id, v])).values()
  ];
}
function commitData(events, artists, venues) {
  state.events = mergeCatalog(events);
  state.artists = artists;
  state.venues = venues;
  for (const [name, render] of [
    ['Фильтры', populateSelects],
    ['Главная карточка', renderFeature],
    ['Избранное', renderFavorites],
    ['Артисты', renderArtists],
    ['Площадки', renderVenues],
    ['Панель организатора', renderManage]
  ]) {
    try {
      render();
    }
    catch (error) {
      console.error(`LOUD! ${name}:`, error);
    }
  }
  renderEvents();
  if (!findElement('#cartScreen').hidden) {
    void renderCart();
  }
}
async function loadAll() {
  const version = ++state.requestVersion;
  state.loading = true;
  findElement('#loadingLine').hidden = false;
  findElement('#errorState').hidden = true;
  try {
    const [eventResult, artistResult, venueResult] = await Promise.allSettled([
      api('/events'), api('/artists'), api('/venues')
    ]);
    if (version !== state.requestVersion) {
      return;
    }
    if (eventResult.status === 'rejected') {
      throw eventResult.reason;
    }
    if (!Array.isArray(eventResult.value)) {
      throw Error('Некорректный формат списка концертов');
    }
    const events = eventResult.value;
    if (artistResult.status === 'rejected') {
      console.warn('Список артистов временно недоступен:', artistResult.reason);
    }
    if (venueResult.status === 'rejected') {
      console.warn('Список площадок временно недоступен:', venueResult.reason);
    }
    const artists = artistResult.status === 'fulfilled' && Array.isArray(artistResult.value)
      ? artistResult.value : fallbackArtists(events);
    const venues = venueResult.status === 'fulfilled' && Array.isArray(venueResult.value)
      ? venueResult.value : fallbackVenues(events);
    commitData(events, artists, venues);
  }
  catch (error) {
    if (version !== state.requestVersion) {
      return;
    }
    console.error('Ошибка загрузки афиши:', error);
    findElement('#errorMessage').textContent = `Не удалось загрузить афишу: ${error.message || 'неизвестная ошибка'}`;
    findElement('#errorState').hidden = false;
  }
  finally {
    if (version === state.requestVersion) {
      state.loading = false;
      findElement('#loadingLine').hidden = true;
      try {
        renderEvents();
      }
      catch (error) {
        console.error('Ошибка отображения афиши:', error);
      }
    }
  }
}
function resetFilters() {
  state.search = '';
  state.city = '';
  state.date = 'upcoming';
  state.sort = 'date';
  findElement('#sortFilter').value = 'date';
  findElement('#searchInput').value = '';
  findElement('#cityFilter').value = '';
  findElement('#dateFilter').value = 'upcoming';
  for (const id of ['sortFilter', 'cityFilter', 'dateFilter']) {
    document.getElementById(id).dispatchEvent(new Event('change', { bubbles: true }));
  }
  renderEvents();
}
function openScreen(screen) {
  if (screen === 'organizer' && state.user?.role !== 'ADMIN') {
    toast('Войди как организатор, чтобы управлять событиями.');
    screen = 'account';
  }
  const selected = [
    'home',
    'event',
    'artists',
    'artist',
    'venues',
    'about',
    'organizer',
    'favorites',
    'cart',
    'tickets',
    'account',
    'support'
  ].includes(screen) ? screen : 'home';
  findElements('.screen').forEach(el => el.hidden = el.id !== `${selected}Screen`);
  findElements('.nav-link').forEach(b => b.classList.toggle('active', b.dataset.screen === (selected === 'artist' ? 'artists' : selected)));
  findElements('.mobile-bottom-nav [data-screen]').forEach(button => {
    const activeScreen = ['home', 'event'].includes(selected) ? 'home' : selected;
    const active = button.dataset.screen === activeScreen;
    button.classList.toggle('is-active', active);
    if (active) {
      button.setAttribute('aria-current', 'page');
    } else {
      button.removeAttribute('aria-current');
    }
  });
  findElement('.desktop-nav').classList.remove('open');
  findElement('#mobileMenu').setAttribute('aria-expanded', 'false');
  if (location.hash !== `#${selected}`) {
    history.replaceState(null, '', `#${selected}`);
  }
  window.scrollTo({ top: 0, behavior: 'instant' });
  if (selected === 'tickets') {
    renderTickets();
  }
  if (selected === 'cart') {
    renderCart();
  }
  if (selected === 'favorites') {
    renderFavorites();
  }
  if (selected === 'account') {
    renderAccount();
  }
  if (selected === 'organizer') {
    loadAdminPanel();
  }
  if (selected === 'support') {
    void support.renderUser();
  }
}
function scrollToEvents() {
  openScreen('home');
  requestAnimationFrame(() => {
    findElement('#eventsSection').scrollIntoView({ behavior: 'smooth' });
    findElement('#searchInput').focus({ preventScroll: true });
  });
}
function modal(html) {
  findElement('#modalBody').innerHTML = html;
  findElement('#modalLayer').hidden = false;
  document.body.style.overflow = 'hidden';
  findElement('#modalClose').focus();
}
function closeModal() {
  findElement('#modalLayer').hidden = true;
  document.body.style.overflow = '';
  findElement('#modalBody').replaceChildren();
}
function venueCapacityText(venue) {
  if (!venue?.name) {
    return '';
  }
  const kind = getVenueKind(venue.name);
  if (kind === 'arena') {
    return /стадион/i.test(venue.name) ? '23 804 места на трибунах' : 'до 12 000 зрителей';
  }
  return '';
}
function zoneButtonMarkup(zone, selectedCode, ticketPrice) {
  const selected = zone.code === selectedCode ? 'active' : '';

  return `
    <button type="button" class="mini-zone ${selected}" data-zone-pick="${zone.code}">
      ${esc(zone.name)} <b>${money(zonePrice(ticketPrice, zone))}</b>
    </button>
  `;
}

function zoneMapMarkup(event, scope = 'modal') {
  const venueName = event.venue?.name;
  const zones = getVenueZones(venueName);
  const venueKind = getVenueKind(venueName);
  const selectedZone = zones.find(zone => zone.code === state.zoneChoice) || zones[0];
  const map = seatmapSvg(zones, venueKind, selectedZone.code, Number(event.price), money);
  const zoneButtons = zones.map(zone =>
    zoneButtonMarkup(zone, selectedZone.code, event.price)
  ).join('');

  const seating = selectedZone.seated
    ? seatRowsMarkup()
    : `
      <div class="seatmap-standing">
        <span class="seatmap-standing-icon">↗</span>
        <div>
          <strong>${esc(selectedZone.name)}</strong>
          <p>Укажите количество билетов ниже.</p>
        </div>
      </div>
    `;

  return `
    <div class="zone-layout new-seatmap new-seatmap-seats" data-map-scope="${scope}">
      <div class="seatmap-heading">
        <div>
          <span class="seatmap-eyebrow">КОНЦЕРТ / ${esc(venueName || 'ЗАЛ')}</span>
          <h3>Выберите билеты</h3>
        </div>
      </div>
      <div class="seatmap-content">
        <div class="seatmap-venue seatmap-${venueKind}">
          <div class="fans-zoom-controls">
            <button type="button" data-zoom="out" aria-label="Уменьшить схему">−</button>
            <span>План зала</span>
            <button type="button" data-zoom="in" aria-label="Увеличить схему">+</button>
          </div>
          <div class="fans-zoom-surface" style="--seatzoom:${state.seatZoom || 1}">${map}</div>
          <div class="zone-map-inline">${zoneButtons}</div>
        </div>
        <div class="seatmap-detail">
          <div class="seatmap-selected">
            <div>
              <span class="seatmap-eyebrow">ВЫБРАННАЯ КАТЕГОРИЯ</span>
              <h4>${esc(selectedZone.name)}</h4>
            </div>
            <strong>${money(zonePrice(event.price, selectedZone))}</strong>
          </div>
          <div class="seat-view-slot">${seatViewMarkup(selectedZone, state.seatChoice, venueKind)}</div>
          <div class="seatmap-seating" data-seat-choice>${seating}</div>
        </div>
      </div>
    </div>
  `;
}

function seatButtonMarkup(row, seat) {
  const label = `Ряд ${row} · Место ${seat}`;
  const occupied = state.occupiedSeats.some(item =>
    item.zoneCode === state.zoneChoice && item.seatLabel === label
  );
  const selected = state.seatChoice === label;
  const title = `Ряд ${row}, место ${seat}${occupied ? ' — занято' : ''}`;
  const selectedClass = selected ? 'active' : '';

  return `
    <button type="button" class="seatmap-chair ${selectedClass}"
      data-seat-label="${label}" ${occupied ? 'disabled' : ''}
      aria-pressed="${selected}" aria-label="${title}" title="${title}">
      ${seat}
    </button>
  `;
}

function seatRowsMarkup() {
  const rows = Array.from({ length: 8 }, (_, index) => {
    const rowNumber = index + 1;
    const chairs = Array.from({ length: 8 }, (_, seatIndex) =>
      seatButtonMarkup(rowNumber, seatIndex + 1)
    ).join('');

    return `
      <div class="seatmap-row">
        <span class="seatmap-row-num" title="Ряд ${rowNumber}">
          ${String(rowNumber).padStart(2, '0')}
        </span>
        <div class="seatmap-row-chairs">${chairs}</div>
      </div>
    `;
  }).join('');

  return `
    <div class="seatmap-seats">
      <div class="seatmap-seats-top">
        <strong>Места на трибуне</strong>
        <span class="seatmap-picked" aria-live="polite">${esc(state.seatChoice || 'Нажмите на свободное кресло')}</span>
      </div>
      <div class="seatmap-chair-viewport" role="group" aria-label="Свободные и занятые кресла по рядам">
        ${rows}
      </div>
      <div class="seatmap-legend">
        <span><i class="available"></i>Свободно</span>
        <span><i class="selected"></i>Ваше место</span>
        <span><i class="taken"></i>Занято</span>
      </div>
    </div>
  `;
}
function attachZoneMap(root, event, onUpdate) {
  const zones = getVenueZones(event.venue?.name);
  if (!zones.some(z => z.code === state.zoneChoice)) {
    state.zoneChoice = zones[0].code;
  }
  root.addEventListener('keydown',
    e => {
      const zone = e.target.closest('[data-zone-pick]');
      if (zone && (e.key === 'Enter' || e.key === ' ')) {
        e.preventDefault();
        zone.dispatchEvent(new MouseEvent('click', { bubbles: true }));
      }
    });
  root.addEventListener('click',
    e => {
      const zoomB = e.target.closest('[data-zoom]');
      if (zoomB) {
        state.seatZoom = Math.max(1, Math.min(1.7, (state.seatZoom || 1) + (zoomB.dataset.zoom === 'in' ? .15 : -.15)));
        root.querySelector('.fans-zoom-surface')?.style.setProperty('--seatzoom', String(state.seatZoom));
        return;
      }
      const zoneB = e.target.closest('[data-zone-pick]');
      const seatB = e.target.closest('[data-seat-label]');
      if (zoneB) {
        if (state.zoneChoice !== zoneB.dataset.zonePick) {
          state.seatChoice = null;
        }
        state.zoneChoice = zoneB.dataset.zonePick;
        const fresh = document.createElement('div');
        fresh.innerHTML = zoneMapMarkup(event, root.dataset.mapScope || 'modal');
        const replacement = fresh.firstElementChild;
        root.replaceWith(replacement);
        attachZoneMap(replacement, event, onUpdate);
        onUpdate?.();
        return;
      }
      if (seatB && !seatB.disabled) {
        const seat = seatB.dataset.seatLabel;
        const dayIndex = state.selectedDayIndex;
        if (state.seatChoice === seat) {
          return;
        }
        state.seatChoice = seat;
        root.querySelectorAll('.seatmap-chair').forEach(b => {
          const yes = b === seatB;
          b.classList.toggle('active', yes);
          b.setAttribute('aria-pressed', String(yes));
        });
        const out = root.querySelector('.seatmap-picked');
        if (out) {
          out.textContent = state.seatChoice;
        }
        refreshSeatView(root, event);
        onUpdate?.();
      }
    });
}
function currentZone(event) {
  const zones = getVenueZones(event.venue?.name);
  return zones.find(x => x.code === state.zoneChoice) || zones[0];
}
function lineupMarkup(lineup) {
  if (!lineup.length) {
    return '';
  }

  const artists = lineup.map(artist => `
    <button type="button" data-artist-open="${esc(artist.key)}">
      <span class="performer-avatar">${photoTag(artist, '', true)}</span>
      <span>
        <b>${esc(artist.name)}</b>
        <small>${esc(simpleGenre(artist.genre))}</small>
      </span>
      <span aria-hidden="true">↗</span>
    </button>
  `).join('');

  return `<h3>На сцене</h3><div class="event-performers">${artists}</div>`;
}

function eventAgeMarkup(event) {
  const rating = ageBadge(event);
  if (!rating) {
    return '';
  }
  return `
    <div class="age-hero-pill">
      <span class="age-tag">${esc(rating)}</span>
      <span>Возрастное ограничение</span>
    </div>
  `;
}

function eventAgeRulesMarkup(event) {
  const rating = ageBadge(event);
  if (!rating) {
    return '';
  }
  return `
    <div class="age-practical">
      <div class="age-practical-header">
        <span class="age-tag">${esc(rating)}</span>
        <strong>Возрастное ограничение</strong>
      </div>
      <p>${esc(ageDescription(event))}</p>
    </div>
  `;
}

function eventActionText(event, canRequest, action) {
  if (canRequest) {
    return action;
  }
  return event.status === 'CANCELLED' ? 'Мероприятие отменено' : 'Нет свободных мест';
}

function eventPageMarkup(event, lineup) {
  const article = eventContent[posterMeta(event)?.key] || {};
  const venue = event.venue || {};
  const canRequest = isBookable(event);
  const purchase = isPurchase(event);
  const action = purchase ? 'Купить билет' : 'Забронировать';
  const buttonText = eventActionText(event, canRequest, action);
  const disabled = canRequest ? '' : 'disabled';

  const shortDescription = cleanEventDescription(
    event,
    eventText(event, article, 'shortDescription')
    || event.artist?.description
    || 'Музыка, которую хочется услышать вживую.'
  );
  const description = cleanEventDescription(
    event,
    eventText(event, article, 'description')
    || event.artist?.description
    || 'Подробности о концерте доступны на афише.'
  );

  const cancellation = event.status === 'CANCELLED'
    ? `<div class="event-cancelled-banner"><strong>МЕРОПРИЯТИЕ ОТМЕНЕНО</strong><span>Причина: ${esc(cancellationText(event))}</span></div>`
    : '';
  const endDate = event.endsAt
    ? `<div><span>ОКОНЧАНИЕ</span><b>${esc(dateFull(event.endsAt))} · ${esc(clock(event.endsAt))}</b></div>`
    : '';
  const dayButtons = eventDayCount(event) > 1
    ? dayOptionsMarkup(event, state.selectedDayIndex)
    : '';
  const saleTimer = event.salesStartAt
    ? '<div id="festivalSaleTimer" class="festival-sale-timer"></div>'
    : '';
  const cartButton = purchase
    ? `<button id="eventAddCart" type="button" class="outline-button event-cart-button" ${disabled}>Добавить в корзину</button>`
    : '';
  const otherEvents = state.events.filter(item => item.id !== event.id).slice(0, 4);
  const availableSeats = Number(dayAvailable(event, state.selectedDayIndex))
    .toLocaleString(activeLocale());

  return `
    <div class="event-page-hero">
      <div class="event-page-poster">
        ${eventPosterMarkup(event, `Афиша ${eventName(event)}`, true)}
      </div>
      <div class="event-page-info">
        <span class="event-page-tag">${esc(simpleGenre(event.artist?.genre))} · ${esc(venue.city || 'Алматы')}</span>
        <h1>${esc(eventName(event))}</h1>
        ${cancellation}
        ${eventAgeMarkup(event)}
        <p class="event-page-lead">${esc(shortDescription)}</p>
        <div class="event-page-facts">
          <div><span>ДАТА</span><b>${esc(displayDate(event))}</b></div>
          <div><span>ВРЕМЯ</span><b>${esc(clock(event.eventDate))}</b></div>
          <div>
            <span>ПЛОЩАДКА</span>
            <b>${esc(venue.name || 'Площадка уточняется')}</b>
            <small>${esc(venue.city || 'Алматы')} · ${esc(fullAddress(venue))}</small>
          </div>
          ${endDate}
        </div>
        ${dayButtons}
        ${saleTimer}
        <div class="event-checkout">
          <div>
            <span>СТОИМОСТЬ ОТ</span>
            <strong>${money(event.price)}</strong>
            <small id="selectedDayAvailability">${availableSeats} мест доступно</small>
          </div>
          <button id="eventCheckout" type="button" class="lime-button" ${disabled}>${buttonText} <span>↗</span></button>
          ${cartButton}
        </div>
      </div>
    </div>
    <div class="event-page-below">
      <div class="event-description">
        <div class="event-title-small">О СОБЫТИИ</div>
        <p>${esc(description)}</p>
        ${programMarkup(eventText(event, article, 'program'))}
        ${lineupMarkup(lineup)}
      </div>
      <aside class="event-practical">
        ${venuePhotoMarkup(venue, true)}
        <h3>Гостям мероприятия</h3>
        <div class="practical-row">
          <b>Где</b>
          <span>${esc(venue.name || '')}<br>${esc(fullAddress(venue))}</span>
        </div>
        <div class="practical-row">
          <b>Проход</b>
          <span>Электронный билет с QR-кодом или подтверждение брони</span>
        </div>
        <div class="practical-row">
          <b>Документы</b>
          <span>Оригинал документа, подтверждающего возраст</span>
        </div>
        ${eventAgeRulesMarkup(event)}
        <button id="eventCheckoutSmall" class="outline-button" type="button" ${disabled}>${buttonText} →</button>
      </aside>
    </div>
    <div class="event-others">
      <div class="section-heading"><div><h2>ДРУГИЕ КОНЦЕРТЫ</h2></div></div>
      <div class="event-grid event-recs">${otherEvents.map(event => card(event)).join('')}</div>
    </div>
  `;
}

async function openEvent(id) {
  const event = state.events.find(e => Number(e.id) === Number(id));
  if (!event) {
    toast('Концерт не найден', true);
    openScreen('home');
    return;
  }
  if (state.activeEvent !== Number(id)) {
    state.zoneChoice = null;
    state.seatChoice = null;
    state.seatZoom = 1;
    state.occupiedSeats = [];
    state.dayAvailability = [];
    state.selectedDayIndex = Math.max(0, preferredDayIndex(event));
  }
  state.activeEvent = Number(id);
  const lineup = artistKeysForEvent(event)
    .map(key => artistProfiles.find(profile => profile.key === key))
    .filter(Boolean);
  const canRequest = isBookable(event);
  const purchase = isPurchase(event);
  const action = purchase ? 'Купить билет' : 'Забронировать';

  findElement('#eventPage').innerHTML = eventPageMarkup(event, lineup);
  openScreen('event');
  history.replaceState(null, '', `#event/${id}`);
  if (canRequest) {
    const act = () => purchase ? purchaseModal(event) : bookingModal(event);
    findElement('#eventCheckout').onclick = act;
    findElement('#eventCheckoutSmall').onclick = act;
    if (findElement('#eventAddCart')) {
      findElement('#eventAddCart').onclick = () => addEventToCart(event);
    }
  }
  const renderDayAvailability = () => {
    const n = dayAvailable(event, state.selectedDayIndex);
    const allowed = isBookable(event) && eventDayDate(event, state.selectedDayIndex).getTime() > Date.now() && n > 0;
    const label = findElement('#selectedDayAvailability');
    if (label) {
      label.textContent = `${n.toLocaleString(activeLocale())} мест доступно на выбранную дату`;
    }
    for (const b of ['#eventCheckout', '#eventCheckoutSmall']) {
      const el = findElement(b);
      if (el) {
        el.disabled = !allowed;
        if (!allowed) {
          el.textContent = event.salesStartAt && new Date(event.salesStartAt) > new Date() ? 'Продажи ещё не начались' : 'На выбранный день билетов нет';
        }
        else
          el.textContent = action + ' ↗';
      }
    }
    findElement('#eventPage')?.querySelectorAll('[data-day-index]').forEach(btn => {
      const i = Number(btn.dataset.dayIndex);
      btn.classList.toggle('selected', i === state.selectedDayIndex);
      btn.setAttribute('aria-pressed', String(i === state.selectedDayIndex));
      const info = state.dayAvailability.find(x => x.dayIndex === i);
      btn.disabled = eventDayDate(event, i).getTime() <= Date.now() || (info?.available === 0);
    });
  };
  findElement('#eventPage')?.querySelectorAll('[data-day-index]').forEach(b => b.onclick = () => {
    state.selectedDayIndex = Number(b.dataset.dayIndex);
    renderDayAvailability();
  });
  renderDayAvailability();
  void api(`/events/${id}/day-availability`).then(days => {
    if (state.activeEvent !== id) {
      return;
    }
    state.dayAvailability = days;
    const open = days.filter(x => x.bookable && x.available > 0);
    if (!open.some(x => x.dayIndex === state.selectedDayIndex) && open.length) {
      state.selectedDayIndex = open[0].dayIndex;
    }
    renderDayAvailability();
  }).catch(() => { });
  enhanceArtistPhotos();
  festival.installCountdown(event, () => loadAll().then(() => openEvent(id)));
  const info = document.createElement('section');
  info.id = 'refundsEventAnnouncements';
  info.className = 'refunds-event-announcements';
  document.querySelector('#eventPage .event-description')?.append(info);
  void refunds.showAnnouncements(event.id);
}
function bookingModal(event) {
  return checkoutModal(event, false);
}
function purchaseModal(event) {
  return checkoutModal(event, true);
}
function showProcessing(message) {
  modal(`<div class="payment-process"><div class="payment-orbit"><div class="payment-orbit-inner">L<span>!</span></div></div><h2 id="modalTitle">${esc(message)}</h2><p>Проверяем данные заказа</p><div class="payment-load-bar"><span></span></div></div>`);
}
function showPurchaseSuccess(result, event) {
  modal(`<div class="payment-success"><div class="payment-check"><svg viewBox="0 0 100 100" aria-hidden="true"><circle cx="50" cy="50" r="44"/>` +
    `<path d="M27 50 44 65 74 33"/></svg></div><span class="payment-success-eyebrow">LOUD! · ГОТОВО</span>` +
    `<h2 id="modalTitle">БИЛЕТЫ ОФОРМЛЕНЫ</h2>` +
    `<p>${esc(eventName(event))} · ${esc(result.passGroup ? displayDate(event) : dayLabel(event, state.selectedDayIndex))}</p>` +
    `<div class="booking-id">Заказ № ${Number(result.id)}</div>` +
    `<p class="payment-success-note">Билеты с персональными QR-кодами уже в разделе «Мои билеты».</p>` +
    `<button class="lime-button" id="successTickets" type="button">Открыть мои билеты →</button>` +
    `</div>`);
  findElement('#successTickets').onclick = () => {
    closeModal();
    openScreen('tickets');
  };
  if (state.user && Array.isArray(result.tickets) && result.tickets.length) {
    void api('/fans/mail/status').then(async (setting) => {
      if (!setting.configured) {
        return;
      }
      for (const ticket of result.tickets) {
        await fans.emailTicket(ticket.code,
          exportTicketPdf,
          code => api(`/tickets/${encodeURIComponent(code)}`),
          poster,
          eventName,
          displayDate,
          clock,
          fullAddress);
      }
    }).catch(error => console.warn('SMTP:', error.message));
  }
}
function showPurchaseError(message, event) {
  modal(`
    <div class="payment-failure">
      <div class="payment-failure-icon">!</div>
      <h2 id="modalTitle">НЕ УДАЛОСЬ ЗАВЕРШИТЬ</h2>
      <p>${esc(message)}</p>
      <p>Билеты не оформлены.</p>
      <button id="retryCheckout" class="lime-button" type="button">Вернуться к оформлению →</button>
    </div>
  `);
  findElement('#retryCheckout').onclick = () => purchaseModal(event);
}
function buildTicketPayload(event, form, zone, purchase, festivalPass) {
  const fields = Object.fromEntries(new FormData(form).entries());
  const selectedSeat = zone.seated ? state.seatChoice : null;

  return {
    eventId: event.id,
    dayIndex: state.selectedDayIndex,
    ...(festivalPass ? { ticketType: 'FESTIVAL' } : {}),
    cardId: Number(fields.cardId),
    customerName: fields.customerName.trim(),
    customerEmail: fields.customerEmail.trim(),
    quantity: Number(fields.quantity),
    zoneCode: zone.code,
    ...(selectedSeat ? { seatLabel: selectedSeat } : {}),
    ...(purchase && state.promoApplied ? { promoCode: state.promoApplied.code } : {})
  };
}

function checkoutModal(event, purchase) {
  if (!state.user) {
    toast('Войди или зарегистрируйся, чтобы оформить билет.');
    openScreen('account');
    return;
  }
  const zones = getVenueZones(event.venue?.name);
  if (!zones.some(z => z.code === state.zoneChoice)) {
    state.zoneChoice = zones[0].code;
  }
  state.promoApplied = null;
  const zone = currentZone(event);
  let quantity = 1;
  if (!Number.isInteger(state.selectedDayIndex) || state.selectedDayIndex >= eventDayCount(event)) {
    state.selectedDayIndex = Math.max(0, preferredDayIndex(event));
  }
  modal(`<div class="modal-header"><p class="modal-kicker">${purchase ? 'ОФОРМЛЕНИЕ БИЛЕТОВ' : 'БРОНИРОВАНИЕ'}</p>` +
    `<h2 id="modalTitle">${purchase ? 'КУПИТЬ БИЛЕТ' : 'ЗАБРОНИРОВАТЬ'}<span class="heading-dot">.</span>` +
    `</h2>` +
    `<p id="modalDaySubtitle">${esc(eventName(event))} · ${esc(dayLabel(event, state.selectedDayIndex))}</p>` +
    `</div>
 <form id="zoneCheckoutForm" class="booking-form checkout-checkout">${festival.ticketTypeMarkup(event, purchase ? 'PURCHASE' : 'RESERVATION')}${eventDayCount(event) > 1 ? dayOptionsMarkup(event, state.selectedDayIndex, true) : ''}<div id="modalZoneMap">${zoneMapMarkup(event, 'modal')}</div>
 <label>Имя и фамилия<input name="customerName" required minlength="2" maxlength="120" autocomplete="name" value="${esc(state.user?.name || '')}" placeholder="Имя владельца билета">` +
    `</label>
 <label>Email<input name="customerEmail" required type="email" maxlength="254" autocomplete="email" value="${esc(state.user?.email || '')}" placeholder="email@example.com">` +
    `</label>
 <div class="quantity-control"><span>Количество билетов</span><div class="quantity-buttons"><button type="button" id="quantityMinus" aria-label="Уменьшить количество">−</button>` +
    `<input id="zoneQuantity" name="quantity" type="number" readonly min="1" max="8" value="1" aria-label="Количество билетов">` +
    `<button type="button" id="quantityPlus" aria-label="Увеличить количество">+</button>` +
    `</div>` +
    `</div>
 <div class="clean-checkout-card"><label>Сохранённая карта<select id="checkoutCardId" name="cardId" required>` +
    `<option value="">Загрузка карт…</option></select></label><button class="outline-button" id="checkoutAddCard" type="button">Привязать карту</button>` +
    `<div id="checkoutCardForm" hidden>${cardEntryFields(false)}<button type="button" id="checkoutSaveCard" class="lime-button">Сохранить карту</button>` +
    `</div>` +
    `</div>${purchase ? `<div class="promo-checkout"><label>Промокод<input id="promoInput" name="promo" placeholder="Например, LOUD10" maxlength="32" autocomplete="off"></label><button id="promoApply" type="button" class="outline-button">Применить</button><small id="promoStatus"></small></div>` : ''}<div class="total-block">` +
    `<span>ИТОГО</span>` +
    `<strong id="zoneTotal">${money(zonePrice(event.price, zone))}</strong>` +
    `</div>
 <button id="checkoutSubmit" type="submit" class="lime-button checkout-main-button">${purchase ? 'Оформить заказ' : 'Забронировать'} <span>→</span>` +
    `</button></form>`);
  const form = findElement('#zoneCheckoutForm');
  {
    const select = findElement('#checkoutCardId');
    const loadCards = async (selected) => {
      try {
        const cards = await api('/cards');
        select.replaceChildren(new Option(cards.length ? 'Выберите карту' : 'Привяжите карту', ''),
          ...cards.map(card => new Option(savedCardLabel(card), card.id)));
        if (selected) {
          select.value = String(selected);
        }
        else if (cards.length === 1) {
          select.value = String(cards[0].id);
        }
      }
      catch (err) {
        toast(err.message, true);
      }
    };
    const cardForm = findElement('#checkoutCardForm');
    setupCardEntry(cardForm);
    findElement('#checkoutAddCard').onclick = () => {
      cardForm.hidden = !cardForm.hidden;
    };
    findElement('#checkoutSaveCard').onclick = async () => {
      const button = findElement('#checkoutSaveCard');
      button.disabled = true;
      try {
        const details = getCardMetadata(form);
        const card = await api('/cards', { method: 'POST', body: JSON.stringify(details) });
        cardForm.querySelectorAll('input').forEach(input => {
          input.value = '';
        });
        await loadCards(card.id);
        cardForm.hidden = true;
        toast('Карта сохранена');
      } catch (err) {
        toast(err.message, true);
      } finally {
        button.disabled = false;
      }
    };
    void loadCards();
  }
  const update = () => {
    const z = currentZone(event);
    const festivalPass = findElement('#ticketTypeSelect')?.value === 'FESTIVAL';
    const max = z.seated ? 1 : Math.min(8, Math.max(1, dayAvailable(event, state.selectedDayIndex) || 1));
    quantity = Math.min(quantity, max);
    findElement('#zoneQuantity').value = String(quantity);
    findElement('#zoneQuantity').max = String(max);
    findElement('#quantityMinus').disabled = quantity <= 1;
    findElement('#quantityPlus').disabled = quantity >= max;
    const subtotal = (festivalPass ? festival.passPrice(event, zonePrice(event.price, z)) : zonePrice(event.price, z)) * quantity;
    if (state.promoApplied?.subtotal !== subtotal) {
      state.promoApplied = null;
    }
    findElement('#zoneTotal').textContent = money(Math.max(0, subtotal - (state.promoApplied?.discount || 0)));
    if (findElement('#promoStatus') && !state.promoApplied) {
      findElement('#promoStatus').textContent = '';
    }
    if (findElement('#promoInput')) {
      findElement('#promoInput').disabled = festivalPass;
    }
    if (findElement('#promoApply')) {
      findElement('#promoApply').disabled = festivalPass;
    }
    const submit = findElement('#checkoutSubmit');
    const daysOk = !festivalPass || state.dayAvailability.length === eventDayCount(event) && state.dayAvailability.every(d => d.available >= quantity);
    submit.disabled = (z.seated && (festivalPass || !state.seatChoice)) || !daysOk || (!festivalPass && dayAvailable(event, state.selectedDayIndex) <= 0);
    submit.title = submit.disabled ? (festivalPass ? 'Абонемент доступен только для стоячих зон и при наличии мест на все дни' : 'Отметьте свободное кресло на схеме') : '';
  };
  attachZoneMap(findElement('#modalZoneMap .zone-layout'), event, update);
  const loadDaySeats = async () => {
    const selected = state.selectedDayIndex;
    try {
      const [occupied, days] = await Promise.all([
        api(`/events/${event.id}/occupied-seats?dayIndex=${selected}`),
        api(`/events/${event.id}/day-availability`)
      ]);
      if (!document.contains(form) || state.selectedDayIndex !== selected) {
        return;
      }
      state.dayAvailability = days;
      state.occupiedSeats = Array.isArray(occupied) ? occupied : [];
      const old = findElement('#modalZoneMap .zone-layout');
      if (old) {
        const holder = document.createElement('div');
        holder.innerHTML = zoneMapMarkup(event, 'modal');
        const replacement = holder.firstElementChild;
        old.replaceWith(replacement);
        attachZoneMap(replacement, event, update);
      }
      if (!days.some(x => x.dayIndex === selected && x.bookable && x.available > 0)) {
        toast('На выбранный день оформление недоступно', true);
      }
      update();
    }
    catch (err) {
      toast(err.message, true);
    }
  };
  const ticketTypeSelect = findElement('#ticketTypeSelect');
  if (ticketTypeSelect) {
    ticketTypeSelect.onchange = () => {
      state.seatChoice = null;
      state.promoApplied = null;
      const pass = ticketTypeSelect.value === 'FESTIVAL';
      if (pass && currentZone(event).seated) {
        const standing = getVenueZones(event.venue?.name).find(z => !z.seated);
        if (standing) {
          state.zoneChoice = standing.code;
        }
      }
      const daySelect = findElement('#checkoutDaySelect');
      if (daySelect) {
        daySelect.disabled = pass;
      }
      const subtitle = findElement('#modalDaySubtitle');
      if (subtitle) {
        subtitle.textContent = pass ? `${eventName(event)} · Все дни фестиваля` : `${eventName(event)} · ${dayLabel(event, state.selectedDayIndex)}`;
      }
      void loadDaySeats();
      update();
    };
  }
  const daySelect = findElement('#checkoutDaySelect');
  if (daySelect) {
    daySelect.onchange = async () => {
      state.selectedDayIndex = Number(daySelect.value);
      state.seatChoice = null;
      state.promoApplied = null;
      const subtitle = findElement('#modalDaySubtitle');
      if (subtitle) {
        subtitle.textContent = `${eventName(event)} · ${dayLabel(event, state.selectedDayIndex)}`;
      }
      await loadDaySeats();
    };
  }
  findElement('#quantityMinus').onclick = () => {
    quantity = Math.max(1, quantity - 1);
    update();
  };
  findElement('#quantityPlus').onclick = () => {
    quantity = Math.min(8, quantity + 1);
    update();
  };
  if (purchase) {
    findElement('#promoInput').oninput = () => {
      state.promoApplied = null;
      update();
    };
  }
  if (purchase) {
    findElement('#promoApply').onclick = async () => {
      const zone = currentZone(event);
      const subtotal = zonePrice(event.price, zone) * quantity;
      const code = findElement('#promoInput').value.trim().toUpperCase();
      try {
        const quote = await api('/fans/promo/quote', { method: 'POST', body: JSON.stringify({ eventId: event.id, code, subtotal }) });
        state.promoApplied = { ...quote, subtotal };
        update();
        findElement('#promoStatus').textContent = `Скидка ${money(quote.discount)} применена`;
      }
      catch (err) {
        state.promoApplied = null;
        update();
        toast(err.message, true);
      }
    };
  }
  update();
  void loadDaySeats();
  form.onsubmit = async (e) => {
    e.preventDefault();
    if (!form.reportValidity()) {
      return;
    }
    const z = currentZone(event);
    const festivalPass = findElement('#ticketTypeSelect')?.value === 'FESTIVAL';
    if (z.seated && !state.seatChoice && !festivalPass) {
      toast('Отметьте свободное кресло на схеме', true);
      return;
    }
    const payload = buildTicketPayload(event, form, z, purchase, festivalPass);
    if (festivalPass && z.seated) {
      toast('Для абонемента выберите стоячую зону', true);
      return;
    }
    if (!Number.isSafeInteger(payload.cardId) || payload.cardId < 1) {
      toast('Сначала выберите сохранённую карту', true);
      return;
    }
    if (purchase) {
      showProcessing('ОФОРМЛЯЕМ ЗАКАЗ');
      await wait(650);
      try {
        const [result] = await Promise.all([api('/purchases', { method: 'POST', body: JSON.stringify(payload) }), wait(1650)]);
        showPurchaseSuccess(result, event);
        void loadAll();
      }
      catch (error) {
        showPurchaseError(error.message, event);
      }
    }
    else {
      showProcessing('СОХРАНЯЕМ БРОНЬ');
      try {
        const [result] = await Promise.all([api('/bookings', { method: 'POST', body: JSON.stringify(payload) }), wait(950)]);
        modal(`<div class="payment-success"><div class="payment-check"><svg viewBox="0 0 100 100"><circle cx="50" cy="50" r="44"/>` +
          `<path d="M27 50 44 65 74 33"/></svg></div><h2 id="modalTitle">БРОНЬ СОХРАНЕНА</h2>` +
          `<div class="booking-id">№ ${Number(result.id)} · ${esc(dayLabel(event, state.selectedDayIndex))}</div>` +
          `<button class="lime-button" id="successTickets" type="button">Мои билеты →</button>` +
          `</div>`);
        findElement('#successTickets').onclick = () => {
          closeModal();
          openScreen('tickets');
        };
        void loadAll();
      }
      catch (err) {
        showPurchaseError(err.message, event);
      }
    }
  };
}
async function downloadTicket(code) {
  try {
    toast('Готовим PDF…');
    const ticket = await api(`/tickets/${encodeURIComponent(code)}`);
    const event = ticket.booking.event;
    await exportTicketPdf({
      ticket,
      event,
      posterUrl: poster(event),
      qrUrl: `/api/tickets/${encodeURIComponent(code)}/qr.svg`,
      title: eventName(event),
      date: ticketDayLabel(ticket.booking),
      time: clock(eventDayDate(event, ticket.booking.dayIndex || 0)),
      address: fullAddress(event.venue),
      price: money(Number(ticket.booking.totalPrice) / ticket.booking.quantity)
    });
    toast('PDF сохранён');
  }
  catch (error) {
    toast(`Не удалось сохранить PDF: ${error.message}`, true);
  }
}
function viewTicket(code) {
  api(`/tickets/${encodeURIComponent(code)}`).then(ticket => {
    const event = ticket.booking.event;
    const src = poster(event);
    const address = fullAddress(event.venue);
    const qrUrl = `/api/tickets/${encodeURIComponent(ticket.code)}/qr.svg`;
    modal(`<div class="ticket-modern"><div class="ticket-modern-top"><span class="ticket-modern-brand">LOUD<span>!</span></span>` +
      `<span>ЭЛЕКТРОННЫЙ БИЛЕТ</span></div>
    <div class="ticket-modern-content"><div class="ticket-modern-art">${src ? `<img src="${src}" alt="Афиша ${esc(eventName(event))}">` : ''}</div>
    <div class="ticket-modern-data">` +
      `<p class="modal-kicker">${ticket.status === 'VALID' ? 'БИЛЕТ ОФОРМЛЕН' : 'БИЛЕТ АННУЛИРОВАН'}</p>
    <h2 id="modalTitle">${esc(eventName(event))}</h2>` +
      `<dl><dt>ВЛАДЕЛЕЦ</dt><dd>${esc(ticket.ownerName || ticket.booking.customerName)}</dd><dt>ДАТА И ВРЕМЯ</dt>` +
      `<dd>${esc(ticketDayLabel(ticket.booking))} · ${esc(clock(eventDayDate(event, ticket.booking.dayIndex || 0)))}</dd>
    <dt>МЕСТО ПРОВЕДЕНИЯ</dt>` +
      `<dd>${esc(event.venue?.name || '')}<br><small>${esc(address)}</small></dd><dt>БИЛЕТ</dt><dd>№ ${Number(ticket.serial)} из ${Number(ticket.booking.quantity)} · ${esc(ticket.booking.zoneName || "Входной билет")}${ticket.booking.seatLabel ? " · " + esc(ticket.booking.seatLabel) : ""}</dd>` +
      `</dl>` +
      `</div>
    <div class="ticket-modern-qr"><img src="${qrUrl}" alt="QR-код билета ${esc(ticket.code)}"><small>${esc(ticket.code)}</small>` +
      `</div></div>
    <p class="id-warning">Важно: на вход необходимо взять <strong>оригинал удостоверения личности</strong>. </p>
    <div class="ticket-more-actions">` +
      `<button type="button" class="ticket-download-icon" data-ticket-download="${esc(ticket.code)}" aria-label="Сохранить PDF" title="Сохранить PDF">${downloadIcon}</button>${state.user ? `<button type="button" class="outline-button" data-ticket-email="${esc(ticket.code)}">Отправить на почту</button>${refunds.refundActions(ticket)}` : ''}</div>` +
      `</div>`);
  }).catch(error => toast(error.message, true));
}
async function renderTickets() {
  const el = findElement('#ticketsGrid');
  const viewerId = state.user?.id;
  if (!viewerId) {
    el.innerHTML = '<div class="state-message" style="grid-column:1/-1"><h3>ВОЙДИ В LOUD!</h3><p>Билеты доступны только владельцу аккаунта.</p><button type="button" class="lime-button" id="ticketsLogin">Войти →</button></div>';
    document.querySelector('#ticketsLogin').onclick = () => openScreen('account');
    return;
  }
  el.innerHTML = '<p>Загружаем билеты…</p>';
  let valid;
  try {
    valid = await api('/auth/me/bookings');
  }
  catch (error) {
    if (state.user?.id === viewerId) {
      el.innerHTML = `<p>${esc(error.message)}</p>`;
    }
    return;
  }
  if (state.user?.id !== viewerId) {
    return;
  }
  if (!valid.length) {
    el.innerHTML = '<div class="state-message" style="grid-column:1/-1"><h3>ПОКА НЕТ БИЛЕТОВ</h3><p>Выбери концерт в афише, чтобы оформить билет.</p></div>';
  }
  else {
    el.innerHTML = valid.map(b => {
      const purchased = b.kind === 'PURCHASE';
      const src = poster(b.event);
      const label = b.status === 'CANCELLED' ? 'ОТМЕНЕНО' : purchased ? 'БИЛЕТЫ ОФОРМЛЕНЫ' : 'БРОНЬ ПОДТВЕРЖДЕНА';
      const tickets = purchased ? (b.tickets || []).filter(t => (t.ownerUserId ?? b.userId) === viewerId).map(t => `<div class="issued-ticket issued-ticket-modern"><img class="ticket-qr-thumb" src="/api/tickets/${encodeURIComponent(t.code)}/qr.svg" alt="QR-код">` +
        `<div>` +
        `<strong>${esc(b.zoneName || "Билет")} ${b.seatLabel ? "· " + esc(b.seatLabel) : ""} · № ${Number(t.serial)} / ${Number(b.quantity)}</strong>` +
        `<small>${esc(t.code)}</small>` +
        `</div>` +
        `<div class="ticket-actions">` +
        `<button class="outline-button" data-ticket-view="${esc(t.code)}" type="button">Открыть</button>` +
        `<button type="button" class="ticket-download-icon" data-ticket-download="${esc(t.code)}" aria-label="Сохранить PDF" title="Сохранить PDF">${downloadIcon}</button>` +
        `<button class="outline-button" type="button" data-ticket-refund="${esc(t.code)}" ${t.status === 'VALID' && !t.usedAt ? '' : 'disabled'}>Возврат</button>` +
        `</div>` +
        `</div>`).join('') : '';
      return `<article class="booking-record booking-record-modern"><div class="booking-record-cover">${src ? `<img src="${src}" alt="Афиша концерта">` : ''}</div>` +
        `<div class="booking-record-main">` +
        `<span class="status-pill ${b.status === 'CONFIRMED' ? 'confirmed' : ''}">${label}</span>` +
        `<h3>${esc(eventName(b.event))}</h3>` +
        `<p>${purchased ? 'Заказ' : 'Бронь'} № ${Number(b.id)} · ${Number(b.quantity)} шт.</p>` +
        `<p>${esc(ticketDayLabel(b))} · ${esc(b.event?.venue?.name || '')}</p>` +
        `<p>${esc(fullAddress(b.event?.venue))}</p>` +
        `<p>На имя: <strong>${esc(b.customerName)}</strong>` +
        `</p>` +
        `<p>Зона: <strong>${esc(b.zoneName || "Входной билет")}</strong>${b.seatLabel ? ` · ${esc(b.seatLabel)}` : ""}</p>` +
        `<p>Стоимость: <strong>${money(b.totalPrice)}</strong>` +
        `</p>${purchased ? `<div class="issued-tickets">${tickets}</div>` : b.status === 'CONFIRMED' ? `<button class="outline-button" data-booking-cancel="${Number(b.id)}" type="button">Отменить бронь</button>` : ''}<p class="id-warning">При посещении нужен оригинал удостоверения личности.</p>` +
        `</div>` +
        `</article>`;
    }).join('');
  }
  if (state.user?.id === viewerId) {
    await fans.renderOwnedTickets();
  }
}
async function submitForm(form, route, payload) {
  const btn = findElement('button[type=submit]', form);
  const old = btn.textContent;
  btn.disabled = true;
  btn.textContent = 'Сохраняем…';
  try {
    await api(route, { method: 'POST', body: JSON.stringify(payload) });
    form.reset();
    toast('Сохранено');
    await loadAll();
  }
  catch (err) {
    toast(err.message, true);
  }
  finally {
    btn.disabled = false;
    btn.textContent = old;
  }
}
function wireAgeControls(form) {
  const rating = form.querySelector('[name="ageRating"]');
  const policy = form.querySelector('[name="agePolicy"]');
  const policyLabel = form.querySelector('[data-age-policy-label]');
  if (!rating || !policy || !policyLabel) {
    return;
  }
  const refresh = () => {
    policyLabel.hidden = rating.value !== '18+';
    policy.disabled = rating.value !== '18+';
  };
  rating.addEventListener('change', refresh);
  refresh();
}
function agePayload(form) {
  const rating = form.elements.namedItem('ageRating')?.value || 'NOT_SET';
  const policy = rating === '21+' ? 'STRICT' : rating === '18+' ? (form.elements.namedItem('agePolicy')?.value || 'CONDITIONAL') : 'CONDITIONAL';
  return { ageRating: rating, agePolicy: policy };
}
async function uploadPoster(file) {
  if (!file) {
    return null;
  }
  if (!['image/jpeg', 'image/png', 'image/webp'].includes(file.type) || file.size > 4 * 1024 * 1024) {
    throw Error('Выберите JPG, PNG или WebP до 4 МБ');
  }
  const dataUrl = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = () => reject(Error('Не удалось прочитать афишу'));
    reader.readAsDataURL(file);
  });
  const response = await api('/admin/posters', { method: 'POST', body: JSON.stringify({ dataUrl }) });
  return response.posterUrl;
}
function adminForms() {
  findElement('#artistForm').onsubmit = e => {
    e.preventDefault();
    const f = e.currentTarget;
    const data = {
      name: d.name.trim(),
      genre: d.genre.trim(),
      country: d.country.trim()
    };
    if (d.description.trim()) {
      data.description = d.description.trim();
    }
    submitForm(f, '/artists', data);
  };
  findElement('#venueForm').onsubmit = e => {
    e.preventDefault();
    const f = e.currentTarget;
    submitForm(f,
      '/venues',
      {
        name: d.name.trim(),
        city: d.city.trim(),
        address: d.address.trim(),
        capacity: Number(d.capacity)
      });
  };
  findElement('#eventForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const b = f.querySelector('[type=submit]');
    b.disabled = true;
    try {
      const posterUrl = await uploadPoster(f.elements.namedItem('posterFile')?.files?.[0]);
      const data = {
        title: d.title.trim(),
        eventDate: toISO(d.eventDate),
        dayCount: Number(d.dayCount || 1),
        ...(d.salesStartAt ? { salesStartAt: toISO(d.salesStartAt) } : {}),
        ...(d.passPrice ? { passPrice: Number(d.passPrice) } : {}),
        ...(d.endsAt ? { endsAt: toISO(d.endsAt) } : {}),
        price: Number(d.price),
        totalSeats: Number(d.totalSeats),
        artistId: Number(d.artistId),
        venueId: Number(d.venueId),
        saleMode: d.saleMode,
        ...agePayload(f),
        ...(d.shortDescription?.trim() && { shortDescription: d.shortDescription.trim() }),
        ...(d.description?.trim() && { description: d.description.trim() }),
        ...(d.program?.trim() && { program: d.program.trim() }),
        ...(posterUrl && { posterUrl })
      };
      await api('/events', { method: 'POST', body: JSON.stringify(data) });
      f.reset();
      toast('Концерт опубликован');
      await loadAll();
    }
    catch (err) {
      toast(err.message, true);
    }
    finally {
      b.disabled = false;
    }
  };
  wireAgeControls(findElement('#eventForm'));
  findElement('#cancelBookingForm').onsubmit = async (e) => {
    e.preventDefault();
    const id = Number(findElement('#cancelBookingId').value);
    try {
      await cancelBooking(id);
      e.currentTarget.reset();
    }
    catch (err) {
      toast(err.message, true);
    }
  };
}
async function cancelBooking(id) {
  if (!Number.isSafeInteger(id) || id < 1) {
    throw Error('Неверный номер брони');
  }
  if (!loudConfirm(`Отменить бронь № ${id}?`)) {
    return;
  }
  await api(`/bookings/${id}`, { method: 'PATCH', body: JSON.stringify({ status: 'CANCELLED' }) });
  toast(`Бронь № ${id} отменена`);
  await loadAll();
  if (!findElement('#ticketsScreen').hidden) {
    await renderTickets();
  }
}
function editEvent(id) {
  const event = state.events.find(e => e.id === id);
  if (!event) {
    return;
  }
  modal(`<div class="modal-header"><p class="modal-kicker">РЕДАКТИРОВАТЬ КОНЦЕРТ</p><h2 id="modalTitle">ИЗМЕНИТЬ КОНЦЕРТ</h2>` +
    `</div><form id="editForm" class="edit-form"><label>Название<input name="title" required maxlength="200" value="${esc(event.title)}">` +
    `</label>` +
    `<label>Площадка<select name="venueId" required>${state.venues.map(v => `<option value="${v.id}" ${v.id === event.venueId ? 'selected' : ''}>${esc(v.name)} · ${esc(v.city)}</option>`).join('')}</select>` +
    `</label>` +
    `<label>Дата и время<input name="eventDate" required type="datetime-local" value="${esc(dateLocalValue(event.eventDate))}">` +
    `</label>` +
    `<label>Количество дней<select name="dayCount">${[1, 2, 3].map(n => `<option value="${n}" ${eventDayCount(event) === n ? 'selected' : ''}>${n} ${n === 1 ? 'день' : 'дня'}</option>`).join('')}</select>` +
    `</label>` +
    `<label>Старт продаж (необязательно)<input name="salesStartAt" type="datetime-local" value="${esc(dateLocalValue(event.salesStartAt))}">` +
    `</label>` +
    `<label>Цена абонемента на все дни (₸)<input name="passPrice" type="number" min="0.01" step="0.01" placeholder="Авто: сумма по дням" value="${event.passPrice === null || event.passPrice === undefined ? '' : Number(event.passPrice)}">` +
    `</label>` +
    `<label>Окончание (если ночью следующего дня)<input name="endsAt" type="datetime-local" value="${esc(dateLocalValue(event.endsAt))}">` +
    `</label>` +
    `<label>Цена ₸<input name="price" type="number" min="0.01" step="0.01" required value="${Number(event.price)}">` +
    `</label>` +
    `<label>Количество мест<input name="totalSeats" type="number" min="1" step="1" required value="${Number(event.totalSeats)}">` +
    `</label>` +
    `<label>Режим билетов<select name="saleMode">` +
    `<option value="RESERVATION" ${event.saleMode === 'RESERVATION' ? 'selected' : ''}>Бронирование</option>` +
    `<option value="PURCHASE" ${event.saleMode === 'PURCHASE' ? 'selected' : ''}>Покупка</option>` +
    `</select>` +
    `</label>` +
    `<label>Статус<select name="status">${['SCHEDULED', 'CANCELLED', 'COMPLETED'].map(s => `<option value="${s}" ${event.status === s ? 'selected' : ''}>${s}</option>`).join('')}</select>` +
    `</label>` +
    `<label>Возрастной рейтинг<select name="ageRating" data-age-rating>${ageOptions(event.ageRating)}</select>` +
    `</label>` +
    `<label data-age-policy-label>Условия допуска 18+<select name="agePolicy">${policyOptions(event.agePolicy)}</select>` +
    `</label>` +
    `<div id="cancelReasonFields" class="cancel-reason-fields" hidden>` +
    `<label>Причина отмены<select name="cancellationReason" id="cancelReasonSelect">` +
    `<option value="">Выберите причину</option>` +
    `<option value="ARTIST_UNAVAILABLE">Артист не сможет выступить</option>` +
    `<option value="ORGANIZER_DECISION">Решение организатора</option>` +
    `<option value="VENUE_UNAVAILABLE">Площадка недоступна</option>` +
    `<option value="TECHNICAL_ISSUES">Технические обстоятельства</option>` +
    `<option value="SAFETY">Безопасность посетителей</option>` +
    `<option value="FORCE_MAJEURE">Непредвиденные обстоятельства</option>` +
    `<option value="OTHER">Другая причина</option>` +
    `</select>` +
    `</label>` +
    `<label id="cancelCustomLabel" hidden>Уточните причину<textarea name="cancellationDetails" rows="2" maxlength="140" placeholder="Причина на русском">` +
    `</textarea>` +
    `<textarea name="cancellationDetailsKk" rows="2" maxlength="140" placeholder="Себебі қазақша">` +
    `</textarea>` +
    `<textarea name="cancellationDetailsEn" rows="2" maxlength="140" placeholder="Reason in English">` +
    `</textarea>` +
    `</label>` +
    `<p class="cancel-warning">При отмене билеты будут аннулированы, покупатели получат письма. Обратное изменение статуса отмены недоступно.</p>` +
    `</div>` +
    `<label>Афиша (JPG, PNG, WebP)<input type="file" name="posterFile" accept="image/jpeg,image/png,image/webp">` +
    `</label>` +
    `<p class="edit-content-heading">ОПИСАНИЕ И ПРОГРАММА</p>` +
    `<label>Краткое описание<textarea name="shortDescription" maxlength="1200" rows="3" placeholder="Короткий анонс для страницы концерта">${esc(eventText(event, eventContent[posterMeta(event)?.key] || {}, 'shortDescription'))}</textarea>` +
    `</label>` +
    `<label>Полное описание<textarea name="description" maxlength="10000" rows="8" placeholder="Подробности о концерте">${esc(eventText(event, eventContent[posterMeta(event)?.key] || {}, 'description'))}</textarea>` +
    `</label>` +
    `<label>Программа (новая строка — пункт расписания)<textarea name="program" maxlength="8000" rows="9" placeholder="18:30 — Открытие дверей">${esc(eventText(event, eventContent[posterMeta(event)?.key] || {}, 'program'))}</textarea>` +
    `</label>` +
    `<button class="lime-button" type="submit">Сохранить изменения</button>` +
    `</form>`);
  wireAgeControls(findElement('#editForm'));
  const statusInput = findElement('#editForm [name=status]');
  const reasonFields = findElement('#cancelReasonFields');
  const reasonSelect = findElement('#cancelReasonSelect');
  const custom = findElement('#cancelCustomLabel');
  const syncCancellation = () => {
    const active = statusInput.value === 'CANCELLED' && event.status !== 'CANCELLED';
    reasonFields.hidden = !active;
    reasonSelect.required = active;
    custom.hidden = !active || reasonSelect.value !== 'OTHER';
    custom.querySelectorAll('textarea').forEach(t => t.required = active && reasonSelect.value === 'OTHER');
  };
  statusInput.onchange = syncCancellation;
  reasonSelect.onchange = syncCancellation;
  syncCancellation();
  findElement('#editForm').onsubmit = async (evt) => {
    evt.preventDefault();
    const f = evt.currentTarget;
    const d = Object.fromEntries(new FormData(f));
    const b = findElement('button[type=submit]', f);
    const changes = {};
    if (d.title.trim() !== event.title) {
      changes.title = d.title.trim();
    }
    if (d.eventDate !== dateLocalValue(event.eventDate)) {
      changes.eventDate = toISO(d.eventDate);
    }
    if (Number(d.dayCount) !== eventDayCount(event)) {
      changes.dayCount = Number(d.dayCount);
    }
    if (d.endsAt !== dateLocalValue(event.endsAt)) {
      changes.endsAt = d.endsAt ? toISO(d.endsAt) : null;
    }
    if (d.salesStartAt !== dateLocalValue(event.salesStartAt)) {
      changes.salesStartAt = d.salesStartAt ? toISO(d.salesStartAt) : null;
    }
    if ((d.passPrice ? Number(d.passPrice) : null) !== (event.passPrice === null || event.passPrice === undefined ? null : Number(event.passPrice))) {
      changes.passPrice = d.passPrice ? Number(d.passPrice) : null;
    }
    if (Number(d.price) !== Number(event.price)) {
      changes.price = Number(d.price);
    }
    if (Number(d.totalSeats) !== Number(event.totalSeats)) {
      changes.totalSeats = Number(d.totalSeats);
    }
    if (Number(d.venueId) !== event.venueId) {
      changes.venueId = Number(d.venueId);
    }
    if (d.status !== event.status) {
      changes.status = d.status;
      if (d.status === 'CANCELLED') {
        if (!d.cancellationReason) {
          toast('Выбери причину отмены', true);
          return;
        }
        changes.cancellationReason = d.cancellationReason;
        if (d.cancellationReason === 'OTHER') {
          changes.cancellationDetails = JSON.stringify({
            ru: String(d.cancellationDetails || '').trim(),
            kk: String(d.cancellationDetailsKk || '').trim(),
            en: String(d.cancellationDetailsEn || '').trim()
          });
        }
      }
    }
    if (d.saleMode !== event.saleMode) {
      changes.saleMode = d.saleMode;
    }
    const age = agePayload(f);
    if (age.ageRating !== (event.ageRating || 'NOT_SET')) {
      changes.ageRating = age.ageRating;
    }
    if (age.agePolicy !== (event.agePolicy || 'CONDITIONAL')) {
      changes.agePolicy = age.agePolicy;
    }
    const defaultArticle = eventContent[posterMeta(event)?.key] || {};
    for (const field of ['shortDescription', 'description', 'program']) {
      const text = String(d[field] || '').trim();
      const initial = String(eventText(event, defaultArticle, field) || '').trim();
      if (text !== initial) {
        changes[field] = text || null;
      }
    }
    const selectedPoster = f.elements.namedItem('posterFile')?.files?.[0];
    if (changes.status === 'CANCELLED' && (changes.eventDate || changes.dayCount || changes.endsAt !== undefined)) {
      toast('Нельзя одновременно перенести и отменить концерт. Сначала сохраните отдельное изменение.', true);
      return;
    }
    if (changes.status === 'CANCELLED' && !loudConfirm('Отменить мероприятие? Все действующие билеты будут аннулированы, посетители получат письма. По вопросам возврата — обращение в поддержку. Действие необратимо.')) {
      return;
    }
    if (!Object.keys(changes).length && !selectedPoster) {
      closeModal();
      toast('Изменений нет');
      return;
    }
    b.disabled = true;
    try {
      if (selectedPoster) {
        changes.posterUrl = await uploadPoster(selectedPoster);
      }
      const saved = await api(`/events/${id}`, { method: 'PATCH', body: JSON.stringify(changes) });
      closeModal();
      toast('Концерт обновлён');
      if (saved.mailDelivery) {
        const { sent, failed, reason, pending } = saved.mailDelivery;
        toast(reason === 'smtp_not_configured' ? `SMTP не настроен: ${pending} писем в очереди` : `Письма: отправлено ${sent}, ошибок ${failed}${pending ? `, ожидают повторной отправки ${pending}` : ''}`);
      }
      if (changes.status === 'CANCELLED') {
        toast('Билеты аннулированы, посетителям подготовлены письма');
      }
      await loadAll();
    }
    catch (err) {
      toast(err.message, true);
      b.disabled = false;
    }
  };
}
async function deleteEvent(id) {
  const event = state.events.find(e => e.id === id);
  if (!event || !loudConfirm(`Удалить «${event.title}»?`)) {
    return;
  }
  try {
    await api(`/events/${id}`, { method: 'DELETE' });
    toast('Концерт удалён');
    await loadAll();
  }
  catch (err) {
    toast(err.message, true);
  }
}
function setupNavigationAndFilters() {
  updateThemeButton();
  updateAccountButton();
  updateFavoriteDot();
  updateCartBadge();
  findElement('#headerCart').onclick = () => openScreen('cart');
  findElements('.nav-link').forEach(b => b.onclick = () => openScreen(b.dataset.screen));
  findElement('#themeToggle').onclick = toggleTheme;
  findElement('#backArtists').onclick = () => openScreen('artists');
  findElement('#backEvents').onclick = () => openScreen('home');
  findElement('#headerSearch').onclick = scrollToEvents;
  findElement('#headerFavorites').onclick = () => openScreen('favorites');
  findElement('#headerTickets').onclick = () => openScreen('tickets');
  findElements('.mobile-bottom-nav [data-screen]').forEach(b => b.onclick = () => openScreen(b.dataset.screen));
  findElement('#headerAccount').onclick = () => openScreen('account');
  findElement('#footerOrganizer').onclick = () => openScreen('organizer');
  findElement('#footerSupport').onclick = () => openScreen('support');
  findElement('#toTop').onclick = () => window.scrollTo({ top: 0, behavior: 'smooth' });
  findElement('#mobileMenu').onclick = () => {
    const opened = findElement('.desktop-nav').classList.toggle('open');
    findElement('#mobileMenu').setAttribute('aria-expanded', String(opened));
  };
  findElement('#searchInput').oninput = e => {
    state.search = e.target.value;
    renderEvents();
  };
  document.addEventListener('keydown',
    e => {
      if (e.key === '/' && !e.ctrlKey && !e.metaKey && !['INPUT', 'TEXTAREA', 'SELECT'].includes(document.activeElement?.tagName) && !document.activeElement?.isContentEditable) {
        e.preventDefault();
        scrollToEvents();
      }
    });
  findElement('#cityFilter').onchange = e => {
    state.city = e.target.value;
    renderEvents();
  };
  findElement('#dateFilter').onchange = e => {
    state.date = e.target.value;
    renderEvents();
  };
  findElement('#sortFilter').onchange = e => {
    state.sort = e.target.value;
    renderEvents();
  };
  findElement('#resetFilters').onclick = resetFilters;
  findElement('#emptyReset').onclick = resetFilters;
  findElement('#retryLoad').onclick = loadAll;
  findElement('#refreshManage').onclick = loadAll;
}
function setupEventActions() {
  document.addEventListener('click',
    async (e) => {
      const artist = e.target.closest('[data-artist-open]');
      if (artist) {
        if (!findElement('#modalLayer').hidden) {
          closeModal();
        }
        renderArtistDetail(artist.dataset.artistOpen);
        return;
      }
      const fav = e.target.closest('[data-favorite]');
      if (fav) {
        toggleFavorite(Number(fav.dataset.favorite));
        return;
      }
      const op = e.target.closest('[data-event-open]');
      if (op) {
        await openEvent(Number(op.dataset.eventOpen));
        return;
      }
      const edit = e.target.closest('[data-event-edit]');
      if (edit) {
        editEvent(Number(edit.dataset.eventEdit));
        return;
      }
      const del = e.target.closest('[data-event-delete]');
      if (del) {
        deleteEvent(Number(del.dataset.eventDelete));
        return;
      }
      const ticketPDF = e.target.closest('[data-ticket-download]');
      if (ticketPDF) {
        await downloadTicket(ticketPDF.dataset.ticketDownload);
        return;
      }
      const send = e.target.closest('[data-ticket-email]');
      if (send) {
        await fans.emailTicket(send.dataset.ticketEmail,
          exportTicketPdf,
          (code) => api(`/tickets/${encodeURIComponent(code)}`),
          poster,
          eventName,
          displayDate,
          clock,
          fullAddress);
        return;
      }
      const refund = e.target.closest('[data-ticket-refund]');
      if (refund) {
        refunds.askRefund(refund.dataset.ticketRefund);
        return;
      }
      const ticket = e.target.closest('[data-ticket-view]');
      if (ticket) {
        viewTicket(ticket.dataset.ticketView);
        return;
      }
      const cancel = e.target.closest('[data-booking-cancel]');
      if (cancel) {
        try {
          await cancelBooking(Number(cancel.dataset.bookingCancel));
        }
        catch (err) {
          toast(err.message, true);
        }
      }
    });
}
function setupRoutingAndStartup() {
  findElement('#modalClose').onclick = closeModal;
  findElement('.modal-backdrop').onclick = closeModal;
  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && !findElement('#modalLayer').hidden) {
      closeModal();
    }
  });
  adminForms();
  adminCheckinHandlers();
  window.addEventListener('hashchange',
    () => {
      const value = location.hash.slice(1);
      if (value.startsWith('event/')) {
        openEvent(Number(value.slice(6)));
      }
      else if (value.startsWith('artist/')) {
        renderArtistDetail(decodeURIComponent(value.slice(7)));
      }
      else if (value === 'artist' && state.activeArtist) {
        renderArtistDetail(state.activeArtist);
      }
      else
        openScreen(value);
    });
  const route = location.hash.slice(1);
  openScreen(route.startsWith('event/') ? 'home' : route.startsWith('artist/') ? 'artists' : route || 'home');
  refreshAccount();
  loadAll().then(() => {
    if (route.startsWith('event/')) {
      openEvent(Number(route.slice(6)));
    }
    if (route.startsWith('artist/')) {
      renderArtistDetail(decodeURIComponent(route.slice(7)));
    }
  });
}
function start() {
  setupNavigationAndFilters();
  setupEventActions();
  renderArtists();
  setupRoutingAndStartup();
}

function updateOrganizerNavigation() {
  const admin = state.user?.role === 'ADMIN';
  document.querySelectorAll('.organizer-nav,#footerOrganizer').forEach(button => {
    button.hidden = !admin;
  });
  if (!admin && !findElement('#organizerScreen').hidden) {
    openScreen('home');
  }
}
function updateAccountButton() {
  const accountButton = findElement('#headerAccount');
  accountButton.textContent = state.user ? 'Профиль' : 'Войти';
  accountButton.title = state.user ? `Личный кабинет: ${state.user.name}` : 'Вход и регистрация';
  accountButton.setAttribute('aria-label', state.user ? 'Открыть личный кабинет' : 'Вход и регистрация');
  updateOrganizerNavigation();
}
async function refreshAccount() {
  const before = state.user?.id;
  try {
    state.user = (await api('/auth/me')).user;
  }
  catch {
    state.user = null;
  }
  if (state.user?.id !== before) {
    state.tickets = [];
    support.reset();
    state.favorites = state.user ? [] : readIds('loud-favorites');
    void festival.syncFavorites();
    updateFavoriteDot();
    renderFavorites();
    renderEvents();
  }
  updateAccountButton();
  if (!findElement('#accountScreen').hidden) {
    renderAccount();
  }
  if (!findElement('#ticketsScreen').hidden) {
    await renderTickets();
  }
}
function authForm(mode = 'login') {
  const register = mode === 'register';
  const heading = register ? 'СОЗДАТЬ АККАУНТ' : 'С ВОЗВРАЩЕНИЕМ';
  const description = register
    ? 'Сохраняй концерты, оформляй билеты и возвращайся к ним в личном кабинете.'
    : 'Войди, чтобы видеть свои заказы и билеты с любого устройства.';
  const nameField = register
    ? '<label>Имя и фамилия<input name="name" type="text" autocomplete="name" required minlength="2" maxlength="120" placeholder="Имя Фамилия"></label>'
    : '';
  const passwordMode = register ? 'new-password' : 'current-password';
  const passwordLength = register ? 10 : 1;
  const passwordPlaceholder = register ? 'Минимум 10 символов' : 'Пароль';

  return `
    <div class="auth-layout">
      <div class="auth-intro">
        <span class="section-kicker">ТВОЯ МУЗЫКА</span>
        <h2>${heading}<span class="heading-dot">.</span></h2>
        <p>${description}</p>
        <div class="auth-decor">LOUD<span>!</span></div>
      </div>
      <div class="panel auth-panel">
        <div class="auth-tabs">
          <button type="button" class="${register ? '' : 'active'}" id="authLoginTab">Вход</button>
          <button type="button" class="${register ? 'active' : ''}" id="authRegisterTab">Регистрация</button>
        </div>
        <form id="authForm" class="auth-form">
          ${nameField}
          <label>Email<input name="email" type="email" autocomplete="email" required maxlength="254" placeholder="you@example.com"></label>
          <label>Пароль
            <input name="password" type="password" autocomplete="${passwordMode}" minlength="${passwordLength}" maxlength="128" required placeholder="${passwordPlaceholder}">
          </label>
          <button type="submit" class="lime-button">${register ? 'Создать аккаунт' : 'Войти'} →</button>
        </form>
      </div>
    </div>
  `;
}
function renderAccount(mode = 'login') {
  const content = findElement('#accountContent');
  if (!state.user) {
    content.innerHTML = authForm(mode);
    findElement('#authLoginTab').onclick = () => renderAccount('login');
    findElement('#authRegisterTab').onclick = () => renderAccount('register');
    findElement('#authForm').onsubmit = async (e) => {
      e.preventDefault();
      const form = e.currentTarget;
      const button = form.querySelector('[type=submit]');
      button.disabled = true;
      try {
        const fields = Object.fromEntries(new FormData(form));
        const payload = mode === 'register' ? {
          name: fields.name,
          email: fields.email,
          password: fields.password
        } : { email: fields.email, password: fields.password };
        const data = await api(`/auth/${mode === 'register' ? 'register' : 'login'}`, { method: 'POST', body: JSON.stringify(payload) });
        state.user = data.user;
        if (data.accessToken) {
          sessionStorage.setItem('loud-access-token', data.accessToken);
        }
        await refreshAccount();
        await festival.syncFavorites();
        toast(`Привет, ${state.user.name}!`);
        renderAccount();
      }
      catch (err) {
        toast(err.message, true);
        button.disabled = false;
      }
    };
    return;
  }
  content.innerHTML = accountSkeleton(state.user);
  findElement('#accountOrders').onclick = () => openScreen('tickets');
  fans.attachAccount();
  refunds.attachAccount();
  const supportLink = document.createElement('button');
  supportLink.type = 'button';
  supportLink.className = 'outline-button support-account-support-link';
  supportLink.textContent = 'Центр поддержки →';
  supportLink.onclick = () => openScreen('support');
  findElement('#accountContent').append(supportLink);
  renderSavedCards();
  findElement('#accountAdmin')?.addEventListener('click', () => openScreen('organizer'));
  findElement('#accountLogout').onclick = async () => {
    try {
      await api('/auth/logout', { method: 'POST' });
    }
    catch { }
    sessionStorage.removeItem('loud-access-token');
    state.user = null;
    state.tickets = [];
    state.favorites = readIds('loud-favorites');
    support.reset();
    updateFavoriteDot();
    renderFavorites();
    renderEvents();
    updateAccountButton();
    renderAccount();
    toast('Вы вышли из аккаунта');
  };
  findElement('#accountProfileForm').onsubmit = async (e) => {
    e.preventDefault();
    try {
      const name = new FormData(e.currentTarget).get('name');
      const data = await api('/auth/me', { method: 'PATCH', body: JSON.stringify({ name }) });
      state.user = data.user;
      renderAccount();
      updateAccountButton();
      toast('Данные сохранены');
    }
    catch (err) {
      toast(err.message, true);
    }
  };
}
async function renderSavedCards() {
  const host = document.createElement('section');
  host.id = 'savedCardsSection';
  host.className = 'panel cards-cards-panel';
  host.innerHTML = `<h3>Мои карты</h3><div id="savedCardsList"></div><form id="addCardForm" class="form-grid">${cardEntryFields()}<button class="outline-button" type="submit">Добавить карту</button></form>`;
  findElement('#accountContent').append(host);
  setupCardEntry(host.querySelector('#addCardForm'));
  const draw = async () => {
    try {
      const cards = await api('/cards');
      if (!host.isConnected) {
        return;
      }
      host.querySelector('#savedCardsList').innerHTML = cards.length ? cards.map(card => `<div class="cards-card-line"><b>${esc(card.bank || card.label)}</b><span>${esc(savedCardLabel(card))}</span><button type="button" class="subtle-link" data-remove-card="${card.id}">Удалить</button></div>`).join('') : '<p>Сохранённых карт пока нет.</p>';
    }
    catch (e) {
      if (host.isConnected) {
        host.querySelector('#savedCardsList').textContent = e.message;
      }
    }
  };
  host.querySelector('#addCardForm').onsubmit = async (e) => {
    e.preventDefault();
    const f = e.currentTarget;
    const b = f.querySelector('button');
    b.disabled = true;
    try {
      await api('/cards', { method: 'POST', body: JSON.stringify(getCardMetadata(f)) });
      f.reset();
      toast('Карта сохранена');
      await draw();
    }
    catch (error) {
      toast(error.message, true);
    }
    finally {
      b.disabled = false;
    }
  };
  host.addEventListener('click',
    async (e) => {
      const btn = e.target.closest('[data-remove-card]');
      if (!btn) {
        return;
      }
      btn.disabled = true;
      try {
        await api(`/cards/${btn.dataset.removeCard}`, { method: 'DELETE' });
        await draw();
      }
      catch (error) {
        toast(error.message, true);
        btn.disabled = false;
      }
    });
  await draw();
}
async function loadAdminPanel() {
  if (state.user?.role !== 'ADMIN') {
    return;
  }
  try {
    const [stats, orders] = await Promise.all([api('/admin/dashboard'), api('/admin/orders')]);
    findElement('#dashboardStats').innerHTML = [
      ['События', stats.events],
      ['Пользователи', stats.users],
      ['Заказы', stats.bookings],
      ['Электронные билеты', stats.tickets],
      ['Общая стоимость оформлений', money(stats.issuedValue)]
    ].map(([k, v]) => `<div class="dashboard-stat"><span>${esc(k)}</span><strong>${esc(v)}</strong></div>`).join('');
    fans.renderAnalytics();
    festival.organizer();
    void refunds.renderAdmin();
    void support.renderAdmin();
    findElement('#adminOrders').innerHTML = orders.length ? orders.slice(0, 8).map(o => `<div class="admin-order-line"><b>№ ${o.id} · ${esc(o.event?.title || '')}</b><span>${esc(o.customerName)} · ${money(o.totalPrice)}</span><small>${esc(o.kind === 'PURCHASE' ? 'Покупка' : 'Бронь')} · ${esc(o.status)}</small></div>`).join('') : '<p>Заказов пока нет</p>';
  }
  catch (e) {
    toast(e.message, true);
  }
}
function adminCheckinHandlers() {
  const form = findElement('#checkinForm');
  if (!form) {
    return;
  }
  form.onsubmit = async (e) => {
    e.preventDefault();
    const code = extractTicketCode(findElement('#checkinCode').value);
    if (!code) {
      toast('Укажи корректный код билета', true);
      return;
    }
    try {
      const ticket = await api(`/admin/check-in/${code}`);
      const valid = ticket.valid === true;
      const canCheckIn = ticket.canCheckIn === true;
      const dayText = ticket.admissionDate ? dateFull(ticket.admissionDate) : '';
      findElement('#checkinResult').innerHTML = `<article class="checkin-result ${valid ? '' : 'checkin-used'}"><span class="status-pill">${valid ? (canCheckIn ? 'БИЛЕТ ДЕЙСТВИТЕЛЕН' : 'БИЛЕТ НА ДРУГОЙ ДЕНЬ') : ticket.usedAt ? 'БИЛЕТ УЖЕ ИСПОЛЬЗОВАН' : 'БИЛЕТ АННУЛИРОВАН'}</span>` +
        `<h3>${esc(ticket.event)}</h3>` +
        `<p>${esc(ticket.customerName)}</p>${dayText ? `<p>Дата посещения: ${esc(dayText)}</p>` : ''}<p>${esc(ticket.venue)} · ${esc(ticket.zone)} ${esc(ticket.seat || '')}</p>` +
        `<small>${esc(ticket.code)}</small>${canCheckIn ? `<button id="confirmCheckin" class="lime-button" type="button">Отметить вход ✓</button>` : ''}</article>`;
      const confirm = findElement('#confirmCheckin');
      if (confirm) {
        confirm.onclick = async () => {
          confirm.disabled = true;
          try {
            await api(`/admin/check-in/${code}`, { method: 'POST' });
            toast('Вход подтверждён');
            form.dispatchEvent(new Event('submit', { cancelable: true, bubbles: true }));
            await loadAdminPanel();
          }
          catch (err) {
            toast(err.message, true);
            confirm.disabled = false;
          }
        };
      }
    }
    catch (err) {
      findElement('#checkinResult').innerHTML = '';
      toast(err.message, true);
    }
  };
}
start();
