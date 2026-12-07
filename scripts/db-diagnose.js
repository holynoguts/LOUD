import 'dotenv/config';
import { prisma } from '../src/config/prisma.js';
const checks = [
  ['Площадки', 'venue'],
  ['Артисты', 'artist'],
  ['Концерты', 'event'],
  ['Пользователи', 'user'],
  ['Сессии', 'userSession'],
  ['Заказы', 'booking'],
  ['Билеты', 'ticket'],
  ['Обращения', 'supportRequest'],
  ['Сообщения поддержки', 'supportMessage']
];
let failures = 0;
console.log('LOUD! — проверка PostgreSQL (без изменения данных)');
for (const [label, model] of checks) {
  try {
    if (!prisma[model]?.count) {
      throw new Error(`Модель ${model} отсутствует в Prisma Client`);
    }
    const count = await prisma[model].count();
    console.log(`OK  ${label}: ${count}`);
  }
  catch (error) {
    failures++;
    console.error(`ERR ${label}: ${error.code || 'ERROR'} — ${String(error.message || error).split('\n').filter(Boolean).slice(-1)[0]}`);
  }
}
if (failures) {
  console.error(`Проблем обнаружено: ${failures}. Проверь PostgreSQL и схему базы. Перед db:upgrade сделай backup loud_db; при предупреждении о потере данных нажми N.`);
  process.exitCode = 1;
}
else {
  console.log('Все необходимые таблицы доступны. Никакие данные не изменены.');
}
await prisma.$disconnect();
