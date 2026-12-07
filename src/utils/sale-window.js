import { conflict } from './ApiError.js';
import { eventDayCount, eventDayDate } from '../../public/event-days.js';
export function salesOpened(event, now = new Date()) {
  return !event.salesStartAt || new Date(event.salesStartAt) <= new Date(now);
}
export function assertSalesOpened(event, now = new Date()) {
  if (!salesOpened(event, now)) {
    throw conflict('SALE_NOT_STARTED', 'Продажи откроются в указанное организатором время');
  }
}
export function passAvailable(event, now = new Date()) {
  const dayCount = eventDayCount(event);
  if (dayCount <= 1) {
    return false;
  }

  const today = new Date(now);
  return Array.from({ length: dayCount }, (_, dayIndex) => (
    eventDayDate(event, dayIndex) > today
  )).every(Boolean);
}
export const passUnitPrice = (event, zoneUnit) => {
  const amount = Number(event.passPrice ?? (Number(event.price) * eventDayCount(event)));
  return Math.round((amount * Number(zoneUnit) / Number(event.price)) * 100) / 100;
};
