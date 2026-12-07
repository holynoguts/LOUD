export const MS_DAY = 24 * 60 * 60 * 1000;
export function eventDayCount(event) {
  const count = Number(event?.dayCount || 1);
  return Number.isInteger(count) && count >= 1 && count <= 3 ? count : 1;
}
export function eventDayDate(event, index = 0) {
  return new Date(new Date(event.eventDate).getTime() + Number(index) * MS_DAY);
}
export function futureDayIndexes(event, now = Date.now()) {
  return Array.from({ length: eventDayCount(event) }, (_, i) => i).filter(i => eventDayDate(event, i).getTime() > now);
}
export function preferredDayIndex(event, now = Date.now()) {
  return futureDayIndexes(event, now)[0] ?? -1;
}
export function eventHasFutureDays(event, now = Date.now()) {
  return futureDayIndexes(event, now).length > 0;
}
export function effectiveDayDate(booking) {
  return eventDayDate(booking.event, booking.dayIndex ?? 0);
}
export function safeDayIndex(value, event) {
  return Number.isInteger(value) && value >= 0 && value < eventDayCount(event) && eventDayDate(event, value).getTime() > Date.now();
}
