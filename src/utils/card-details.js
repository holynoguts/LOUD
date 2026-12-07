export const BANKS = [
  'Kaspi Bank',
  'Halyk Bank',
  'ForteBank',
  'Bank CenterCredit',
  'Freedom Bank',
  'Alatau City Bank',
  'Eurasian Bank',
  'Home Credit Bank',
  'Bank RBK',
  'Другой банк'
];

const NETWORKS = new Set(['Visa', 'Mastercard', 'Другая']);

export function validateCardMetadata(data, now = new Date()) {
  if (!data || typeof data !== 'object' || Array.isArray(data)) {
    throw new Error('Данные карты заполнены неверно');
  }
  if ('number' in data || 'cvc' in data || 'cvv' in data || 'cardNumber' in data || 'securityCode' in data) {
    throw new Error('Номер карты и CVC не должны отправляться на сервер');
  }
  if (!BANKS.includes(data.bank)) {
    throw new Error('Выберите банк');
  }
  if (!NETWORKS.has(data.brand)) {
    throw new Error('Неизвестная платёжная система');
  }
  if (typeof data.last4 !== 'string' || !/^\d{4}$/.test(data.last4)) {
    throw new Error('Укажите последние четыре цифры');
  }
  const month = Number(data.expiryMonth);
  const year = Number(data.expiryYear);
  const currentMonth = now.getFullYear() * 12 + now.getMonth() + 1;
  const expiryMonth = year * 12 + month;

  const validMonth = Number.isInteger(month) && month >= 1 && month <= 12;
  const validYear = Number.isInteger(year) && year >= 2025 && year <= now.getFullYear() + 25;
  const hasNotExpired = expiryMonth >= currentMonth;

  if (!validMonth || !validYear || !hasNotExpired) {
    throw new Error('Срок действия карты указан неверно');
  }

  return {
    label: data.bank,
    bank: data.bank,
    brand: data.brand,
    last4: data.last4,
    expiryMonth: month,
    expiryYear: year
  };
}
