import 'dotenv/config';
import { PrismaClient } from '@prisma/client';
import { readFileSync } from 'node:fs';
const db = new PrismaClient();
const venues = JSON.parse(readFileSync(new URL('../data/venues.json', import.meta.url), 'utf8'));
const aliases = {
  'motorclub': ['motor', 'motorclubalmaty'],
  'colossusspace': ['colossus', 'colossusspace', 'colossusclub'],
  'центральныйстадионалматы': ['центральныйстадион'],
  'театртрадиционногоискусстваалатау': ['театралатау', 'алатаутеатр'],
  'рокклубжесть': ['жесть', 'клубжесть'],
  'казахскийнациональныйтеатроперыибалетаимениабая': ['гатоб', 'казнтобимениабая'],
  'казахскаягосударственнаяфилармонияименижамбыла': ['филармонияименижамбыла'],
};
const normalized = s => String(s || '').toLocaleLowerCase('ru').replace(/ё/g, 'е').replace(/[^a-zа-я0-9]/g, '');
try {
  const existing = await db.venue.findMany({ select: { id: true, name: true } });
  const known = new Set(existing.map(x => normalized(x.name)));
  for (const entry of venues) {
    const key = normalized(entry.name);
    if (known.has(key) || (aliases[key] || []).some(alias => known.has(alias))) {
      console.log('Сохранена:', entry.name);
      continue;
    }
    await db.venue.create({
      data: {
        name: entry.name,
        city: entry.city,
        address: entry.address,
        capacity: entry.capacity
      }
    });
    known.add(key);
    console.log('Добавлена:', entry.name);
  }
}
finally {
  await db.$disconnect();
}
