import { ApiError, badRequest, notFound } from '../utils/ApiError.js';
export const supportCategories = ['TICKET', 'ORDER', 'ACCOUNT', 'OTHER'];
export const supportStatuses = ['OPEN', 'IN_PROGRESS', 'RESOLVED'];
export function textField(value, label, min, max) {
  if (typeof value !== 'string') {
    throw badRequest(`${label}: укажите текст`);
  }
  const result = value.trim();
  if (result.length < min || result.length > max) {
    throw badRequest(`${label}: от ${min} до ${max} символов`);
  }
  return result;
}
export function supportId(value) {
  const id = Number(value);
  if (!Number.isSafeInteger(id) || id < 1) {
    throw badRequest('Некорректный номер обращения');
  }
  return id;
}
export function assertSupportAccess(item, user) {
  if (!item) {
    throw notFound('Обращение не найдено');
  }
  if (user.role !== 'ADMIN' && item.userId !== user.id) {
    throw new ApiError(403, 'ACCESS_DENIED', 'Нет доступа к этому обращению');
  }
  return item;
}
export function validateCategory(value) {
  if (!supportCategories.includes(value)) {
    throw badRequest('Неизвестная категория обращения');
  }
  return value;
}
export function validateStatus(value) {
  if (!supportStatuses.includes(value)) {
    throw badRequest('Неизвестный статус обращения');
  }
  return value;
}
