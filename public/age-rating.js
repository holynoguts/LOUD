export const AGE_RATINGS = [
  ['NOT_SET', 'Не указан'],
  ['0+', '0+'],
  ['6+', '6+'],
  ['12+', '12+'],
  ['16+', '16+'],
  ['18+', '18+'],
  ['21+', '21+']
];
export const AGE_POLICIES = [
  ['CONDITIONAL', 'С законным представителем, если допуск разрешён'],
  ['STRICT', 'Строго без допуска младше 18 лет']
];
export function ageBadge(event) {
  return AGE_RATINGS.some(([code]) => code === event?.ageRating) && event.ageRating !== 'NOT_SET'
    ? event.ageRating : '';
}
export function ageDescription(event) {
  const rating = ageBadge(event);
  if (!rating) {
    return '';
  }
  const documents = 'Понадобятся оригиналы документов, подтверждающих возраст.';
  const accompaniment = 'Посетителям младше указанного возраста — вход с родителем или законным опекуном, если это разрешено организатором; нотариальная доверенность не заменяет статус законного представителя.';
  if (rating === '21+') {
    return 'Строго 21+. Младше 21 года вход запрещён независимо от сопровождения. Нужен оригинал документа.';
  }
  if (rating === '18+' && event.agePolicy === 'STRICT') {
    return 'Строго 18+. Несовершеннолетним вход запрещён даже с сопровождением. Нужен оригинал документа.';
  }
  if (rating === '18+' || rating === '16+') {
    return rating + '. ' + accompaniment + ' ' + documents;
  }
  if (rating === '12+') {
    return '12+. Для детей младше 12 лет действуют ограничения организатора. ' + documents;
  }
  return rating + '. Допуск по правилам мероприятия. ' + documents;
}
export function ageOptions(selected = 'NOT_SET') {
  const escape = value => String(value).replace(/[&<>\"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '\"': '&quot;',
    "'": '&#39;'
  }[ch]));
  return AGE_RATINGS.map(([value, label]) => `<option value="${escape(value)}" ${value === selected ? 'selected' : ''}>${escape(label)}</option>`).join('');
}
export function policyOptions(selected = 'CONDITIONAL') {
  const escape = value => String(value).replace(/[&<>\"']/g, ch => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '\"': '&quot;',
    "'": '&#39;'
  }[ch]));
  return AGE_POLICIES.map(([value, label]) => `<option value="${escape(value)}" ${value === selected ? 'selected' : ''}>${escape(label)}</option>`).join('');
}
