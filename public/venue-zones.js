export function getVenueKind(name = '') {
  const n = String(name).toLowerCase();
  if (n.includes('colossus')) {
    return 'club';
  }
  if (n.includes('motor')) {
    return 'motor';
  }
  if (n.includes('пруды') || n.includes('park live')) {
    return 'festival';
  }
  if (n.includes('стадион') || n.includes('arena') || n.includes('арена') || n.includes('шолака')) {
    return 'arena';
  }
  return 'hall';
}
const z = (code, name, factor, seated = false, note = '') => ({ code, name, factor, seated, note });
export function getVenueZones(name = '') {
  switch (getVenueKind(name)) {
    case 'club': return [
      z('DANCE', 'Танцпол', 1, false, 'Перед сценой, стоячие места'),
      z('BALCONY', 'Балкон / второй этаж', 1.8, false, 'Верхняя зона с обзором сцены')
    ];
    case 'motor': return [
      z('DANCE', 'Танцпол', 1, false, 'Основная зона у сцены'),
      z('BALCONY', 'Балкон', 1.7, false, 'Второй уровень'),
      z('VIP', 'VIP-зона', 2.1, false, 'Дополнительная зона')
    ];
    case 'festival': return [
      z('GA', 'Общий вход', 1, false, 'На территории фестиваля'),
      z('FAN', 'Фан-зона', 1.5, false, 'Зона перед сценой'),
      z('VIP', 'VIP-зона', 2.4, false, 'Отдельный сектор')
    ];
    case 'arena': return [
      z('DANCE', 'Танцпол', 1, false, 'Стоячая зона'),
      z('FAN', 'Фан-зона', 1.45, false, 'Ближе к сцене'),
      z('VIP', 'VIP Standing', 2.6, false, 'Перед сценой'),
      z('TRIBUNE_A', 'Трибуна A', 1.25, true, 'Сидячие места слева'),
      z('TRIBUNE_B', 'Трибуна B', 1.25, true, 'Сидячие места справа'),
      z('TRIBUNE_C', 'Трибуна C', 1, true, 'Сидячие места напротив сцены')
    ];
    default: return [z('GA', 'Входной билет', 1, false, 'Свободная зона')];
  }
}
export function zonePrice(base, zone) {
  return Math.round(Number(base) * zone.factor);
}
export function validSeatLabel(zone, seatLabel) {
  if (!zone.seated) {
    return seatLabel == null || seatLabel === '';
  }
  return typeof seatLabel === 'string' && /^Ряд (?:[1-8]) · Место (?:[1-8])$/.test(seatLabel);
}
