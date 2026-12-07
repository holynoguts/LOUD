import { esc } from './text-utils.js';

export function eventText(event, article, key) {
  const map = {
    shortDescription: 'intro',
    description: 'about',
    program: 'program'
  };
  return event?.[key] ?? article?.[map[key]] ?? '';
}
const reasonLabels = {
  ARTIST_UNAVAILABLE: 'Артист не сможет выступить',
  ORGANIZER_DECISION: 'Решение организатора',
  VENUE_UNAVAILABLE: 'Площадка недоступна',
  TECHNICAL_ISSUES: 'Технические обстоятельства',
  SAFETY: 'Безопасность посетителей',
  FORCE_MAJEURE: 'Непредвиденные обстоятельства',
  OTHER: 'Другая причина'
};
export function cancellationText(event) {
  if (event.cancellationReason !== 'OTHER') {
    return reasonLabels[event.cancellationReason] || 'Информация доступна в сообщении организатора';
  }
  const raw = String(event.cancellationDetails || '');
  try {
    const data = JSON.parse(raw);
    return data.ru || data.kk || data.en || 'Другая причина';
  }
  catch {
    return raw;
  }
}
export function cleanEventDescription(event, text) {
  const value = String(text || '').trim();
  const title = String(event.title || '').trim();
  if (!title) {
    return value;
  }
  const first = value.slice(0, title.length);
  if (first.toLocaleLowerCase('ru-RU') === title.toLocaleLowerCase('ru-RU')) {
    return value.slice(title.length).replace(/^[\s:—–.\-]+/, '').trim() || 'Описание уточняется организатором.';
  }
  return value;
}
function programLineMarkup(line) {
  const scheduledTime = line.match(/^(\d{1,2}:\d{2})\s*[—–-]\s*(.+)$/);

  if (!scheduledTime) {
    return `<div class="schedule-day">${esc(line)}</div>`;
  }

  return `
    <div class="schedule-entry">
      <time>${esc(scheduledTime[1])}</time>
      <span>${esc(scheduledTime[2])}</span>
    </div>
  `;
}

export function programMarkup(program) {
  const lines = String(program || '')
    .split(/\r?\n/)
    .map(line => line.trim())
    .filter(Boolean);

  if (!lines.length) {
    return '';
  }

  return `
    <section class="concert-schedule">
      <h3>ПРОГРАММА МЕРОПРИЯТИЯ</h3>
      <div class="schedule-list">${lines.map(programLineMarkup).join('')}</div>
    </section>
  `;
}
