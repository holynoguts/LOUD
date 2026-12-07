import { badRequest } from './ApiError.js';

const MAX_CART_ITEMS = 10;
const MAX_ITEM_QUANTITY = 8;
const MAX_ORDER_QUANTITY = 20;

function normalizeCartItem(item) {
  if (!item || typeof item !== 'object' || Array.isArray(item)) {
    throw badRequest('Некорректная позиция корзины');
  }

  const { eventId, dayIndex = 0, zoneCode, seatLabel, quantity = 1 } = item;

  if (!Number.isSafeInteger(eventId) || eventId < 1) {
    throw badRequest('Укажите мероприятие');
  }
  if (!Number.isSafeInteger(dayIndex) || dayIndex < 0 || dayIndex > 2) {
    throw badRequest('Некорректный день');
  }
  if (!Number.isSafeInteger(quantity) || quantity < 1 || quantity > MAX_ITEM_QUANTITY) {
    throw badRequest('Не больше 8 билетов в позиции');
  }
  if (typeof zoneCode !== 'string' || zoneCode.length < 1 || zoneCode.length > 32) {
    throw badRequest('Выберите категорию билета');
  }
  if (seatLabel !== undefined && (typeof seatLabel !== 'string' || seatLabel.length > 80)) {
    throw badRequest('Некорректное место');
  }

  return {
    eventId,
    dayIndex,
    zoneCode,
    quantity,
    ...(seatLabel ? { seatLabel } : {})
  };
}

export function normalizeCart(payload) {
  if (!payload || !Array.isArray(payload.items) ||
    payload.items.length < 1 || payload.items.length > MAX_CART_ITEMS) {
    throw badRequest('В корзине должно быть от 1 до 10 позиций');
  }

  if (!Number.isSafeInteger(payload.cardId) || payload.cardId < 1) {
    throw badRequest('Выберите сохранённую карту');
  }

  const items = payload.items.map(normalizeCartItem);
  const ticketCount = items.reduce((total, item) => total + item.quantity, 0);

  if (ticketCount > MAX_ORDER_QUANTITY) {
    throw badRequest('За одну покупку — до 20 билетов');
  }

  return { cardId: payload.cardId, items };
}
