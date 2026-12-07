import 'dotenv/config';
import { createInterface } from 'node:readline/promises';
import { stdin as input, stdout as output } from 'node:process';
import { prisma } from '../src/config/prisma.js';
import { normalizeEmail, validateName, validatePassword, hashPassword } from '../src/services/auth.service.js';
const rl = createInterface({ input, output });
try {
  const name = validateName(await rl.question('Имя организатора: '));
  const email = normalizeEmail(await rl.question('Email: '));
  const password = validatePassword(await rl.question('Пароль (от 10 символов): '));
  const existing = await prisma.user.findUnique({ where: { email } });
  if (existing) {
    await prisma.user.update({
      where: { email },
      data: {
        name,
        role: 'ADMIN',
        passwordHash: await hashPassword(password)
      }
    });
  }
  else
    await prisma.user.create({
      data: {
        name,
        email,
        role: 'ADMIN',
        passwordHash: await hashPassword(password)
      }
    });
  console.log('Аккаунт организатора готов.');
}
catch (e) {
  console.error('Ошибка:', e.message);
  process.exitCode = 1;
}
finally {
  rl.close();
  await prisma.$disconnect();
}
