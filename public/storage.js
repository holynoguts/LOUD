export function readIds(key) {
  try {
    const saved = JSON.parse(localStorage.getItem(key) || '[]');
    if (!Array.isArray(saved)) {
      return [];
    }

    return saved.filter(id => Number.isSafeInteger(id) && id > 0);
  } catch {
    return [];
  }
}

function isCartItemValid(item) {
  return Number.isSafeInteger(item?.eventId)
    && Number.isSafeInteger(item.dayIndex)
    && typeof item.zoneCode === 'string'
    && Number.isSafeInteger(item.quantity)
    && item.quantity > 0
    && item.quantity <= 8;
}

export function readCart() {
  try {
    const saved = JSON.parse(localStorage.getItem('loud-cart') || '[]');
    if (!Array.isArray(saved)) {
      return [];
    }

    return saved.filter(isCartItemValid).slice(0, 10);
  } catch {
    return [];
  }
}

export function storeIds(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    return;
  }
}
