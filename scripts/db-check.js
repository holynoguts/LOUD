import 'dotenv/config';
import { prisma } from '../src/config/prisma.js';
try {
  await prisma.$queryRaw`SELECT 1`;
  const [events, bookings, tickets, users] = await Promise.all([
    prisma.event.count(),
    prisma.booking.count(),
    prisma.ticket.count(),
    prisma.user.count()
  ]);
  console.log(`PostgreSQL: подключено\nКонцерты: ${events}\nЗаказы: ${bookings}\nБилеты: ${tickets}\nАккаунты: ${users}`);
}
catch (error) {
  console.error('Ошибка соединения с PostgreSQL:', error.message);
  process.exitCode = 1;
}
finally {
  await prisma.$disconnect();
}
