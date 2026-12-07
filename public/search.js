export function normalizeSearch(value) {
  return String(value ?? '').toLocaleLowerCase('ru').normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '').replace(/ё/g, 'е')
    .replace(/\$/g, 's').replace(/[^\p{L}\p{N}]+/gu, ' ').trim().replace(/\s+/g, ' ');
}
const compact = value => normalizeSearch(value).replace(/ /g, '');
const aliasPairs = [
  [/хаски/i, 'husky haski'],
  [/\b(asap|a\$ap)\b/i, 'asap a$ap'],
  [/йе|канье/i, 'ye kanye'],
  [/диджей|\bdj\b/i, 'dj диджей'],
  [/джоджи|\bjoji\b/i, 'joji джоджи'],
];
export function searchFields(event, extras = []) {
  const performerNames = (event.performers || []).map(p => p.artist?.name).filter(Boolean);
  const fields = [
    event.title,
    event.artist?.name,
    ...performerNames,
    event.venue?.name,
    event.venue?.city,
    event.venue?.address,
    event.artist?.genre,
    ...(Array.isArray(extras) ? extras : [])
  ].filter(Boolean);
  const aliases = fields.flatMap(value => aliasPairs.filter(([re]) => re.test(String(value))).map(([, alias]) => alias));
  return [...fields, ...aliases].map(normalizeSearch);
}
function oneTypo(a, b) {
  if (a === b) {
    return true;
  }
  if (Math.abs(a.length - b.length) > 1) {
    return false;
  }
  let i = 0;
  let j = 0;
  let errors = 0;
  while (i < a.length && j < b.length) {
    if (a[i] === b[j]) {
      i++;
      j++;
      continue;
    }
    if (++errors > 1) {
      return false;
    }
    if (a.length > b.length) {
      i++;
    }
    else if (b.length > a.length) {
      j++;
    }
    else {
      i++;
      j++;
    }
  }
  return errors + (a.length - i) + (b.length - j) <= 1;
}
export function eventSearchScore(event, query, extras = []) {
  const q = normalizeSearch(query);
  if (!q) {
    return 1;
  }
  const fields = searchFields(event, extras);
  const title = normalizeSearch(event.title);
  const titleCompact = compact(event.title);
  const qCompact = compact(query);
  if (title === q || titleCompact === qCompact) {
    return 120;
  }
  if (title.startsWith(q) || titleCompact.startsWith(qCompact)) {
    return 100;
  }
  if (title.includes(q) || titleCompact.includes(qCompact)) {
    return 80;
  }
  if (fields.some(f => f.includes(q) || f.replace(/ /g, '').includes(qCompact))) {
    return 65;
  }
  const tokens = q.split(' ').filter(Boolean);
  const words = fields.join(' ').split(/\s+/).filter(Boolean);
  const matches = tokens.every(token => words.some(word => word.includes(token) || (token.length >= 5 && oneTypo(token, word))));
  return matches ? 35 : 0;
}
export function searchEvents(events, query, getExtras = () => []) {
  const q = normalizeSearch(query);
  if (!q) {
    return [...events];
  }
  return events.map(event => ({ event, score: eventSearchScore(event, q, getExtras(event)) }))
    .filter(item => item.score > 0)
    .sort((a, b) => b.score - a.score || new Date(a.event.eventDate) - new Date(b.event.eventDate))
    .map(item => item.event);
}
