import 'dotenv/config';
import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

try {
  const count = await prisma.event.count();
  if (count > 0) {
    console.log(`В базе уже есть ${count} мероприятий. Создание стартовых данных пропущено.`);
  } else {
    const artist = await prisma.artist.create({
      data: {
        name: 'LOUD! Live',
        genre: 'Электроника',
        country: 'Казахстан',
        description: 'Музыкальная программа в Алматы.'
      }
    });
    const venue = await prisma.venue.create({
      data: {
        name: 'LOUD! Hall',
        city: 'Алматы',
        address: 'Алматы, адрес уточняется',
        capacity: 300
      }
    });
    await prisma.event.create({
      data: {
        title: 'LOUD! LIVE — ALMATY',
        artistId: artist.id,
        venueId: venue.id,
        eventDate: new Date('2027-09-18T19:00:00+05:00'),
        price: 15000,
        totalSeats: 300,
        availableSeats: 300,
        saleMode: 'PURCHASE'
      }
    });
    console.log('Добавлено одно стартовое мероприятие.');
  }
} finally {
  await prisma.$disconnect();
}
