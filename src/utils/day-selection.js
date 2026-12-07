import { badRequest, conflict } from './ApiError.js';
import { eventDayCount, eventDayDate, safeDayIndex } from '../../public/event-days.js';
export function selectedDay(event, requested = 0) {
  if (!Number.isInteger(requested) || requested < 0 || requested >= eventDayCount(event)) {
    throw badRequest('Выбранный день не относится к мероприятию');
  }
  if (!safeDayIndex(requested, event)) {
    throw conflict('DAY_CLOSED', 'На выбранную дату оформление уже закрыто');
  }
  return requested;
}
export async function remainingForDay(tx, event, dayIndex) {
  const occupied = await tx.booking.aggregate({
    where: { eventId: event.id, dayIndex, status: 'CONFIRMED' },
    _sum: { quantity: true }
  });
  return Math.max(0, event.totalSeats - (occupied._sum.quantity || 0));
}
export function eventCapacity(event) {
  return event.totalSeats * eventDayCount(event);
}
export function canCancelEvent(event) {
  return eventDayDate(event, 0) > new Date();
}
export function admissionWindow(event, dayIndex = 0, now = new Date()) {
  const start = eventDayDate(event, dayIndex);
  const earliest = new Date(start.getTime() - 3 * 60 * 60 * 1000);
  const configuredEnd = eventDayCount(event) === 1 && event.endsAt ? new Date(event.endsAt) : null;
  const latest = configuredEnd && configuredEnd > start ? configuredEnd : new Date(start.getTime() + 14 * 60 * 60 * 1000);
  const current = new Date(now);
  return {
    earliest,
    latest,
    canEnter: current >= earliest && current <= latest
  };
}
