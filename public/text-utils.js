const LANGUAGE = 'ru-RU';
const TIME_ZONE = 'Asia/Almaty';

export function countLabel(number, singular, few, many) {
  const value = Math.abs(Number(number));
  const lastTwoDigits = value % 100;
  const lastDigit = value % 10;

  if (lastTwoDigits >= 11 && lastTwoDigits <= 14) {
    return many;
  }
  if (lastDigit === 1) {
    return singular;
  }
  if (lastDigit >= 2 && lastDigit <= 4) {
    return few;
  }
  return many;
}

export function esc(value) {
  const replacements = {
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  };

  return String(value ?? '').replace(/[&<>"']/g, symbol => replacements[symbol]);
}

export function money(value) {
  const amount = Number(value) || 0;
  const formatter = new Intl.NumberFormat(LANGUAGE, { maximumFractionDigits: 0 });
  return `${formatter.format(amount)} ₸`;
}

export function dateFull(value) {
  const formatter = new Intl.DateTimeFormat(LANGUAGE, {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    timeZone: TIME_ZONE
  });

  return formatter.format(new Date(value));
}

export function clock(value) {
  const formatter = new Intl.DateTimeFormat(LANGUAGE, {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: TIME_ZONE
  });

  return formatter.format(new Date(value));
}

export function dateLocalValue(value) {
  if (!value) {
    return '';
  }

  const formatter = new Intl.DateTimeFormat('en-CA', {
    timeZone: TIME_ZONE,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23'
  });

  const dateParts = formatter.formatToParts(new Date(value));
  const parts = Object.fromEntries(dateParts.map(part => [part.type, part.value]));

  return `${parts.year}-${parts.month}-${parts.day}T${parts.hour}:${parts.minute}`;
}

export function toISO(value) {
  const date = new Date(String(value || '') + '+05:00');

  if (!value || Number.isNaN(date.getTime())) {
    throw new Error('Укажи корректную дату');
  }

  return date.toISOString();
}
