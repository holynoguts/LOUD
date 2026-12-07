export function cancellationRefundRows(bookings, eventId) {
  const rows = [];
  for (const booking of bookings) {
    if (booking.kind !== 'PURCHASE') {
      continue;
    }
    const tickets = [...booking.tickets].sort((a, b) => a.serial - b.serial);
    const paidCents = Math.round(Number(booking.totalPrice) * 100);
    const part = Math.floor(paidCents / Math.max(booking.quantity, 1));
    const extra = paidCents - part * booking.quantity;
    for (const ticket of tickets) {
      if (ticket.status !== 'VALID') {
        continue;
      }
      const cents = part + (ticket.serial === booking.quantity ? extra : 0);
      rows.push({
        ticketId: ticket.id,
        bookingId: booking.id,
        eventId,
        email: (ticket.owner?.email || booking.user?.email || booking.customerEmail).toLowerCase(),
        amount: (cents / 100).toFixed(2),
        status: 'PENDING'
      });
    }
  }
  return rows;
}
