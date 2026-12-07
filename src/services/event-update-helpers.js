import { badRequest, conflict } from '../utils/ApiError.js';
import { formatEventTime } from './mail.service.js';

export function validateCancellation(current, patch, isCancelling) {
  if (current.status === 'CANCELLED' && patch.status && patch.status !== 'CANCELLED') {
    throw conflict('CANCELLED_LOCKED', 'Отменённый концерт нельзя возобновить, пока не урегулированы возвраты');
  }

  if (isCancelling && !patch.cancellationReason) {
    throw conflict('CANCELLATION_REASON_REQUIRED', 'Укажите причину отмены');
  }

  if (isCancelling && patch.cancellationReason === 'OTHER') {
    const details = patch.cancellationDetails?.trim() || '';
    if (details.length < 8) {
      throw conflict('CANCELLATION_DETAILS_REQUIRED', 'Опишите причину отмены');
    }
  }

  if (!isCancelling && (patch.cancellationReason !== undefined || patch.cancellationDetails !== undefined)) {
    throw conflict('CANCELLATION_ONLY', 'Причина указывается только при отмене концерта');
  }

  const isChangingDates = patch.eventDate !== undefined || patch.dayCount !== undefined || patch.endsAt !== undefined;
  if (isCancelling && isChangingDates) {
    throw conflict('CANCELLATION_DATE', 'Отмену и изменение дат нужно выполнять отдельно');
  }

  if (isCancelling && current.eventDate <= new Date()) {
    throw conflict('EVENT_ALREADY_STARTED', 'Мероприятие уже началось. Требуется отдельное урегулирование');
  }
}

export function applyAgePolicy(current, patch) {
  const ageRating = patch.ageRating ?? current.ageRating;

  if (ageRating === '21+') {
    patch.agePolicy = 'STRICT';
  } else if (patch.ageRating === '18+' && !patch.agePolicy && current.ageRating !== '18+') {
    patch.agePolicy = 'CONDITIONAL';
  }

  return ageRating;
}

export function validateCapacityAndBookings({ venue, seatsPerDay, dayCount, bookingsByDay, isCancelling }) {
  if (seatsPerDay > venue.capacity) {
    throw conflict('CAPACITY_EXCEEDED', 'Количество мест превышает вместимость площадки');
  }

  if (isCancelling) {
    return;
  }

  const bookedSeats = row => row._sum.quantity || 0;

  if (bookingsByDay.some(row => row.dayIndex >= dayCount && bookedSeats(row) > 0)) {
    throw conflict('DAY_HAS_TICKETS', 'Нельзя удалить день, на который оформлены билеты');
  }

  if (bookingsByDay.some(row => bookedSeats(row) > seatsPerDay)) {
    throw conflict('SEATS_ALREADY_BOOKED', 'Нельзя уменьшить места ниже числа действующих бронирований за один день');
  }
}

export function validateSchedule(current, patch, dayCount) {
  const dateChanged = Boolean(
    patch.eventDate && new Date(patch.eventDate).getTime() !== new Date(current.eventDate).getTime()
  );

  if (dateChanged && patch.endsAt === undefined && current.endsAt) {
    const difference = new Date(patch.eventDate).getTime() - current.eventDate.getTime();
    patch.endsAt = new Date(current.endsAt.getTime() + difference);
  }

  const salesStart = patch.salesStartAt === undefined ? current.salesStartAt : patch.salesStartAt;
  const eventStart = patch.eventDate ?? current.eventDate;
  const eventEnd = patch.endsAt === undefined ? current.endsAt : patch.endsAt;

  if (salesStart && salesStart >= eventStart) {
    throw badRequest('Начало продаж должно быть раньше мероприятия');
  }

  if (eventEnd && eventEnd <= eventStart) {
    throw badRequest('Окончание должно быть позже начала');
  }

  if (eventEnd && dayCount !== 1) {
    throw badRequest('Время окончания следующего утра указывается для однодневного события');
  }

  const endChanged = patch.endsAt !== undefined && Number(patch.endsAt || 0) !== Number(current.endsAt || 0);
  return { dateChanged, endChanged };
}

export function describeEventChanges({ current, event, previousVenue, dateChanged, dayCountChanged, endChanged, venueChanged, ageChanged }) {
  const changes = [];

  if (dateChanged) {
    changes.push({
      label: 'Дата и время',
      oldValue: formatEventTime(current.eventDate),
      newValue: formatEventTime(event.eventDate)
    });
  }

  if (dayCountChanged) {
    changes.push({
      label: 'Количество дней',
      oldValue: String(current.dayCount),
      newValue: String(event.dayCount)
    });
  }

  if (endChanged) {
    changes.push({
      label: 'Завершение',
      oldValue: current.endsAt ? formatEventTime(current.endsAt) : 'Не указано',
      newValue: event.endsAt ? formatEventTime(event.endsAt) : 'Не указано'
    });
  }

  if (venueChanged) {
    changes.push({
      label: 'Площадка',
      oldValue: `${previousVenue?.name || '—'} (${previousVenue?.address || '—'})`,
      newValue: `${event.venue.name} (${event.venue.address})`
    });
  }

  if (ageChanged) {
    const ageLabel = value => `${value.ageRating}${value.ageRating === '18+' && value.agePolicy === 'STRICT' ? ' (строго)' : ''}`;
    changes.push({
      label: 'Возрастное ограничение',
      oldValue: ageLabel(current),
      newValue: ageLabel(event)
    });
  }

  return changes;
}

export function announcementDetails({ event, changes, isCancelling, cancellationReason, scheduleChanged }) {
  const title = isCancelling
    ? 'Мероприятие отменено'
    : scheduleChanged ? 'Изменение расписания концерта' : 'Обновление условий концерта';

  const message = isCancelling
    ? `${event.title}: мероприятие отменено. Причина: ${cancellationReason}. По вопросам возврата обратитесь в поддержку.`
    : `${event.title}: ${changes.map(change => `${change.label}: ${change.oldValue} → ${change.newValue}`).join('; ')}. Все билеты действительны.`;

  return {
    title,
    message,
    type: scheduleChanged ? 'TIME_CHANGE' : 'INFO'
  };
}
