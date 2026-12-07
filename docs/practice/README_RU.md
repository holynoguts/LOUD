# Учебная практика ПМ4 — дополнительные задания для REST API LOUD!

**LOUD! остаётся платформой поиска концертов и оформления электронных билетов.**
В исходном образце учебной практики указан интернет-магазин; его требования
к корзине, оформлению заказа и картинкам применены к концертам, билетам и афишам.
Никакие товары и магазин не добавлялись.

## Где выполнены требования

| Требование | Реализация в LOUD! | Проверка |
|---|---|---|
| Каталог с фильтрами, карточка | `public/app.js`, `/api/events` | На сайте, GET `/api/events` |
| Корзина, оформление заказа, мои заказы | `src/routes/cart.routes.js`, `src/services/cart.service.js`, `/api/auth/me/bookings` | Отдельный тестовый аккаунт |
| Панель администратора | `src/routes/admin.routes.js`, `src/routes/event.routes.js` | Пользователь / администратор |
| JWT, выход, реакция на 401 | `src/services/auth.service.js`, `public/app.js` | 401 удаляет токен из `sessionStorage` |
| CORS, Helmet, Rate Limit | `src/middleware/security.js` | Jest/Supertest, заголовки |
| Защита загрузки афиш | `src/routes/upload.routes.js` | JWT + роль ADMIN; JPEG/PNG/WebP до 4 МБ; UUID-имя |
| 10+ модульных тестов Jest | `tests/practice/unit.test.js` | `npm run test:unit` |
| 10+ интеграционных тестов Supertest | `tests/practice/integration.test.js` | `npm run test:integration` |
| CI на push | `.github/workflows/ci.yml` | Только после публикации в GitHub |
| Render + PostgreSQL | `render.yaml`, `deploy/DEPLOYMENT.md` | Только после создания Render-служб |
| Ubuntu + systemd + Nginx | `deploy/ubuntu/*`, `deploy/DEPLOYMENT.md` | Только после настройки VPS |
| Проверка API | `/api/health`, `scripts/practice-smoke.js` | `npm run practice:smoke` |
| Отчёт 3–5 стр. | `надо для колледжа/docs/practice/REPORT_PM4.docx` | Заполнить ссылки и фактические результаты |
| Схема развёртывания | `docs/practice/DEPLOYMENT_SCHEME.md` | Использовать в отчёте |

## Команды

```powershell
npm.cmd install
npm.cmd run db:generate
npm.cmd run practice:verify
npm.cmd test
npm.cmd run test:unit
npm.cmd run test:integration
npm.cmd run dev
```

Для **запущенного** API с подключённой PostgreSQL в другом терминале:

```powershell
$env:SMOKE_BASE_URL="http://localhost:3000"
npm.cmd run practice:smoke
```

Подставляй HTTPS-адрес Render или VPS вместо `localhost` при проверке публикации.
Команда `practice:smoke` не создаёт аккаунты, заказы и записи в базе.

**Безопасность данных:** не запускай `prisma migrate reset` на своей рабочей
`loud_db`. Не публикуй `.env`, пароль SMTP, JWT_SECRET и загруженные пользовательские данные.

## Что нельзя сделать одним архивом

1. Создать настоящие GitHub-коммиты **за прошедшие занятия** — историю нельзя подделывать.
2. Зарегистрировать и опубликовать приложение на Render без твоего аккаунта.
3. Настроить VPS Ubuntu без сервера, доступа и домена.
4. Получить реальные скриншоты развёртывания и проверить SMTP/покупки с твоей базой.

См. `SUBMISSION_CHECKLIST.md`, `REPORT_PM4.docx`, `VERIFICATION_RESULTS.md` и `deploy/DEPLOYMENT.md`.
