import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { purchaseService } from './purchase.service.js';
import { validatePurchase } from '../utils/validation.js';
import { normalizeCart } from '../utils/cart-validation.js';

export async function checkoutCart(payload, user, database = prisma) {
  const cart = normalizeCart(payload);

  return database.$transaction(async transaction => {
    const bookings = [];

    for (const item of cart.items) {
      const purchase = validatePurchase({
        ...item,
        cardId: cart.cardId,
        customerName: user.name,
        customerEmail: user.email
      });

      const booking = await purchaseService.checkout(purchase, user, transaction);
      bookings.push(booking);
    }

    const count = bookings.reduce((total, booking) => total + booking.quantity, 0);
    return { bookings, count };
  },
    {
      isolationLevel: Prisma.TransactionIsolationLevel.Serializable,
      timeout: 15000
    });
}
