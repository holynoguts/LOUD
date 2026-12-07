import { prisma } from '../config/prisma.js';
import { badRequest, conflict } from '../utils/ApiError.js';
export const normalizePromo = code => String(code || '').trim().toUpperCase().replace(/\s+/g, '');
export function isPromoLive(promo, eventId, now = new Date()) {
  if (!promo?.active) {
    return false;
  }

  const validEvent = !promo.eventId || promo.eventId === eventId;
  const validDate = !promo.expiresAt || promo.expiresAt > now;
  const usesRemaining = promo.maxUses === null || promo.uses < promo.maxUses;

  return validEvent && validDate && usesRemaining;
}
export function computeDiscount(subtotal, promo) {
  const percentageDiscount = subtotal * promo.percent / 100;
  const totalDiscount = Math.round(percentageDiscount + Number(promo.amount));
  return Math.min(subtotal, Math.max(0, totalDiscount));
}
export const promoService = {
  async quote(eventId, code, subtotal) {
    const normalized = normalizePromo(code);
    if (!/^[A-Z0-9_-]{3,32}$/.test(normalized)) {
      throw badRequest('Проверьте промокод');
    }
    const promo = await prisma.promoCode.findUnique({ where: { code: normalized } });
    if (!isPromoLive(promo, eventId)) {
      throw conflict('PROMO_UNAVAILABLE', 'Промокод недействителен или закончился');
    }
    const discount = computeDiscount(subtotal, promo);
    return {
      code: promo.code,
      discount,
      total: Math.max(0, subtotal - discount)
    };
  },
  async redeem(tx, eventId, code, subtotal) {
    if (!code) {
      return { discount: 0, promoId: null };
    }
    const promo = await tx.promoCode.findUnique({ where: { code: normalizePromo(code) } });
    if (!isPromoLive(promo, eventId)) {
      throw conflict('PROMO_UNAVAILABLE', 'Промокод недействителен');
    }
    const changed = await tx.promoCode.updateMany({
      where: {
        id: promo.id,
        active: true,
        ...(promo.maxUses !== null ? { uses: { lt: promo.maxUses } } : { uses: promo.uses })
      },
      data: { uses: { increment: 1 } }
    });
    if (changed.count !== 1) {
      throw conflict('PROMO_EXHAUSTED', 'Лимит промокода исчерпан');
    }
    return { discount: computeDiscount(subtotal, promo), promoId: promo.id };
  }
};
