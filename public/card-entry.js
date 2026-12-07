const BANKS = [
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

function escapeHtml(value) {
  return String(value).replace(/[&<>"']/g, char => ({
    '&': '&amp;',
    '<': '&lt;',
    '>': '&gt;',
    '"': '&quot;',
    "'": '&#39;'
  })[char]);
}

export function cardEntryFields(required = true) {
  const requiredAttribute = required ? ' required' : '';
  return `<div class="card-entry-fields">
    <label class="card-field-full">Банк
      <select name="bank"${requiredAttribute}>${BANKS.map(bank => `<option value="${escapeHtml(bank)}">${escapeHtml(bank)}</option>`).join('')}</select>
    </label>
    <label class="card-field-full">Номер карты
      <input name="number" type="text" inputmode="numeric" autocomplete="off" placeholder="0000 0000 0000 0000" maxlength="23"${requiredAttribute}>
    </label>
    <label>Срок действия
      <input name="expiry" inputmode="numeric" autocomplete="off" maxlength="5" placeholder="ММ/ГГ"${requiredAttribute}>
    </label>
    <label>CVC
      <input name="cvc" type="password" inputmode="numeric" autocomplete="off" maxlength="4" placeholder="•••"${requiredAttribute}>
    </label>
  </div>`;
}

export function setupCardEntry(form) {
  const number = form.querySelector('[name="number"]');
  const expiry = form.querySelector('[name="expiry"]');
  const cvc = form.querySelector('[name="cvc"]');
  number?.addEventListener('input',
    () => {
      number.value = number.value.replace(/\D/g, '').slice(0, 19).replace(/(\d{4})(?=\d)/g, '$1 ').trim();
    });
  expiry?.addEventListener('input',
    () => {
      const digits = expiry.value.replace(/\D/g, '').slice(0, 4);
      expiry.value = digits.length > 2 ? `${digits.slice(0, 2)}/${digits.slice(2)}` : digits;
    });
  cvc?.addEventListener('input', () => {
    cvc.value = cvc.value.replace(/\D/g, '').slice(0, 4);
  });
}

export function getCardMetadata(form, now = new Date()) {
  const fields = new FormData(form);
  const number = String(fields.get('number') || '').replace(/\D/g, '');
  const cvc = String(fields.get('cvc') || '');
  const expiry = String(fields.get('expiry') || '');
  if (!/^\d{12,19}$/.test(number)) {
    throw new Error('Укажите корректный номер карты');
  }
  if (!/^\d{3,4}$/.test(cvc)) {
    throw new Error('Укажите CVC (3 или 4 цифры)');
  }
  if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test(expiry)) {
    throw new Error('Укажите срок действия в формате ММ/ГГ');
  }
  const [month, shortYear] = expiry.split('/').map(Number);
  const year = 2000 + shortYear;
  const current = now.getFullYear() * 12 + now.getMonth() + 1;
  if (year * 12 + month < current || year > now.getFullYear() + 25) {
    throw new Error('Срок действия карты истёк');
  }
  const brand = number.startsWith('4') ? 'Visa' : /^(5[1-5]|2[2-7])/.test(number) ? 'Mastercard' : 'Другая';
  return {
    bank: String(fields.get('bank')),
    brand,
    last4: number.slice(-4),
    expiryMonth: month,
    expiryYear: year
  };
}

export function savedCardLabel(card) {
  const expiry = card.expiryMonth && card.expiryYear
    ? ` · ${String(card.expiryMonth).padStart(2, '0')}/${String(card.expiryYear).slice(-2)}` : '';
  return `${card.bank || card.label || card.brand} · ${card.brand} •••• ${card.last4}${expiry}`;
}
