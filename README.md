# LOUD! — REST API для платформы концертов и электронных билетов

Проект по ПМ4 «Разработка браузерных приложений». Клиентская часть находится в `public/`, серверная REST API — в `src/`.

## Организация архива

Основной код (`src/`, `public/`, `prisma/`, `data/`, `scripts/`, `tests/`) находится в папке проекта. Курсовая, методички, Postman, ER-диаграмма и необязательные настройки Ubuntu перенесены в папку **`надо для колледжа/`**. Для обычного запуска сайта на Windows эта папка не требуется. `README.md`, `.env.example`, тесты, CI и конфигурация Render сохранены в проекте, так как они используются при проверке и публикации.

## Технологии и устройство

- **Node.js (ES Modules)** — запуск серверного JavaScript; **Express** — HTTP-маршруты и middleware.
- **PostgreSQL** — реляционная база данных; **Prisma ORM** — схема и запросы, включая связанные данные через `include`.
- **JWT HS256 + серверные сессии**, хеширование пароля `scrypt`, роли `CUSTOMER` (user) и `ADMIN` (admin).
- **HTML/CSS/JavaScript** — необязательный по ТЗ, но реализованный интерфейс; **node:test**, Jest/Supertest — тесты.

Маршрут запроса: `Браузер → routes → controllers → services → Prisma → PostgreSQL → JSON`. В некоторых модулях обработчик записан прямо в `routes` без отдельного контроллера.

## Как запустить на Windows

**Если база `loud_db` уже существует и содержит покупки:** сначала сделайте резервную копию PostgreSQL, `.env` и папки `public/posters/uploads`. **Не применяйте `prisma migrate reset`, `db:seed` или `prisma migrate deploy` к заполненной базе без проверки схемы.**

1. Установите Node.js **24 или 26**, PostgreSQL и Git. Проверьте `node -v`, `npm -v`, `git --version`.
2. Распакуйте архив в отдельную папку; если проект уже используется, перенесите ваш `.env` и загруженные афиши. Не заменяйте рабочие данные тестовыми.
3. В новом проекте скопируйте `.env.example` в `.env` и укажите `DATABASE_URL` и `JWT_SECRET` длиной от 32 символов. SMTP необязателен для REST API.
4. Выполните команды:

   ```powershell
   npm.cmd install
   npm.cmd run db:generate
   npm.cmd run dev
   ```

5. Откройте `http://localhost:3000` и `http://localhost:3000/api/health`. Второй адрес должен отвечать `{"status":"ok","service":"LOUD! API"}` только при доступной PostgreSQL.
6. Для **новой пустой БД** отдельно выполните `npm.cmd run db:migrate:deploy`, затем при необходимости `npm.cmd run db:seed`. Существующие базы этой командой без проверки не изменяйте.

**Проверки:** `npm.cmd test` — тесты без действующей БД; `npm.cmd run test:unit` и `npm.cmd run test:integration` — дополнительные Jest/Supertest проверки при установленных зависимостях; `npm.cmd run test:smoke` — проверка работающего API. Для последнего сначала запустите сервер с PostgreSQL.

## Настройки `.env`

| Поле | Для чего |
|---|---|
| `DATABASE_URL` | Например `postgresql://USER:PASSWORD@localhost:5432/loud_db?schema=public` |
| `JWT_SECRET` | Секрет подписи токенов, не менее 32 символов, не публикуется |
| `PORT` | HTTP-порт, по умолчанию 3000 |
| `ALLOWED_ORIGINS` | Разрешённые внешние Origin, разделённые запятыми |
| `TRUST_PROXY` | `1` только за доверенным прокси |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Письма, необязательны для учебного CRUD |

**Безопасность:** `.env`, кэши, `node_modules`, загруженные файлы пользователей исключены из Git. Реальные секреты не должны попадать в README, коммиты и скриншоты. В базе хранятся только маски сохранённых карт; **полный номер, CVC, CVV не обрабатываются сервером**. Банковский эквайринг не интегрирован: оплата — учебная имитация, не реальные денежные операции.

## Сущности и ER-диаграмма

Главная сущность — `Event`. Связи: `Artist 1:N Event`, `Venue 1:N Event`, `User 1:N Booking`, `Event 1:N Booking`, `Booking 1:N Ticket`. Дополнительные сущности обеспечивают поддержку, уведомления, подписки, программу фестиваля и другое. **22 модели** превышают рекомендуемые в методичке 3–5: это нужно обосновать и согласовать с преподавателем.

Полная диаграмма ниже точно дублирует `prisma/ERD.mmd` и включает все модели, ключи `PK` и `FK` и связи. Для пояснительной записки используйте этот же актуальный вариант схемы (в уже созданной курсовой может быть упрощённый рисунок).

```mermaid
erDiagram
  ARTIST {
    Int id PK
    String name
    DateTime createdAt
  }
  VENUE {
    Int id PK
    String name
    DateTime createdAt
  }
  EVENT {
    Int id PK
    String title
    DateTime eventDate
    Decimal price
    EventStatus status
    Int artistId FK
    Int venueId FK
  }
  BOOKING {
    Int id PK
    Int quantity
    Int dayIndex
    Decimal totalPrice
    BookingStatus status
    Int eventId FK
    Int userId FK
    Int promoCodeId FK
  }
  TICKET {
    Int id PK
    Int bookingId FK
    String code
    TicketStatus status
    Int ownerUserId FK
  }
  EVENTARTIST {
    Int eventId PK,FK
    Int artistId PK,FK
  }
  USER {
    Int id PK
    String email
    String name
    UserRole role
    DateTime createdAt
  }
  USERSESSION {
    Int id PK
    Int userId FK
    DateTime createdAt
    DateTime expiresAt
  }
  SEATHOLD {
    Int id PK
    Int eventId FK
    Int dayIndex
    String zoneCode
    String seatLabel
    Int userId FK
    DateTime expiresAt
  }
  PROMOCODE {
    Int id PK
    String code
    Int percent
    Decimal amount
    DateTime expiresAt
    Int eventId FK
    DateTime createdAt
  }
  ARTISTFOLLOW {
    Int userId PK,FK
    Int artistId PK,FK
    DateTime createdAt
  }
  USERNOTIFICATION {
    Int id PK
    Int userId FK
    String title
    DateTime createdAt
  }
  TICKETTRANSFER {
    Int id PK
    Int ticketId FK
    Int fromUserId FK
    Int toUserId FK
  }
  TICKETREFUND {
    Int id PK
    Int ticketId FK
    Int requesterId FK
    RefundStatus status
    Int reviewerId FK
    DateTime createdAt
  }
  EVENTANNOUNCEMENT {
    Int id PK
    Int eventId FK
    String title
    AnnouncementType type
    DateTime createdAt
  }
  SUPPORTREQUEST {
    Int id PK
    Int userId FK
    String subject
    SupportStatus status
    DateTime createdAt
  }
  SUPPORTMESSAGE {
    Int id PK
    Int requestId FK
    Int senderId FK
    Boolean isBot
    String body
    DateTime createdAt
  }
  SAVEDCARD {
    Int id PK
    Int userId FK
    String label
    String last4
    DateTime createdAt
  }
  EVENTCANCELLATIONREFUND {
    Int id PK
    Int ticketId FK
    Int bookingId FK
    Int eventId FK
    String email
    Decimal amount
    String status
  }
  EVENTMAILOUTBOX {
    Int id PK
    Int eventId FK
    String email
    String type
    String subject
    String status
    DateTime createdAt
  }
  FESTIVALSLOT {
    Int id PK
    Int eventId FK
    Int artistId FK
    Int dayIndex
    String stage
    DateTime startsAt
    DateTime createdAt
  }
  EVENTFAVORITE {
    Int userId PK,FK
    Int eventId PK,FK
    DateTime createdAt
  }
  ARTIST ||--o{ ARTISTFOLLOW : "artistId"
  ARTIST ||--o{ EVENT : "artistId"
  ARTIST ||--o{ EVENTARTIST : "artistId"
  ARTIST ||--o{ FESTIVALSLOT : "artistId"
  BOOKING ||--o{ EVENTCANCELLATIONREFUND : "bookingId"
  BOOKING ||--o{ TICKET : "bookingId"
  EVENT ||--o{ BOOKING : "eventId"
  EVENT ||--o{ EVENTANNOUNCEMENT : "eventId"
  EVENT ||--o{ EVENTARTIST : "eventId"
  EVENT ||--o{ EVENTCANCELLATIONREFUND : "eventId"
  EVENT ||--o{ EVENTFAVORITE : "eventId"
  EVENT ||--o{ EVENTMAILOUTBOX : "eventId"
  EVENT ||--o{ FESTIVALSLOT : "eventId"
  EVENT ||--o{ PROMOCODE : "eventId"
  EVENT ||--o{ SEATHOLD : "eventId"
  PROMOCODE ||--o{ BOOKING : "promoCodeId"
  SUPPORTREQUEST ||--o{ SUPPORTMESSAGE : "requestId"
  TICKET ||--o{ EVENTCANCELLATIONREFUND : "ticketId"
  TICKET ||--o{ TICKETREFUND : "ticketId"
  TICKET ||--o{ TICKETTRANSFER : "ticketId"
  USER ||--o{ ARTISTFOLLOW : "userId"
  USER ||--o{ BOOKING : "userId"
  USER ||--o{ EVENTFAVORITE : "userId"
  USER ||--o{ SAVEDCARD : "userId"
  USER ||--o{ SEATHOLD : "userId"
  USER ||--o{ SUPPORTMESSAGE : "senderId"
  USER ||--o{ SUPPORTREQUEST : "userId"
  USER ||--o{ TICKET : "ownerUserId"
  USER ||--o{ TICKETREFUND : "requesterId"
  USER ||--o{ TICKETREFUND : "reviewerId"
  USER ||--o{ TICKETTRANSFER : "fromUserId"
  USER ||--o{ TICKETTRANSFER : "toUserId"
  USER ||--o{ USERNOTIFICATION : "userId"
  USER ||--o{ USERSESSION : "userId"
  VENUE ||--o{ EVENT : "venueId"
```

## Матрица доступа

| Действие | guest | user (`CUSTOMER`) | admin (`ADMIN`) |
|---|:---:|:---:|:---:|
| Чтение афиши, артистов, площадок, программы | ✅ | ✅ | ✅ |
| Регистрация / вход | ✅ | ✅ | ✅ |
| Мои билеты, заказы, сохранённые карты | ❌ | Только свои | Только свои (через клиентские маршруты) |
| Создание бронирования и покупки | ❌ | ✅ | ✅ |
| Создание/изменение/удаление концерта | ❌ | ❌ | ✅ |
| Панель организатора, контроль входа | ❌ | ❌ | ✅ |

Права проверяются **на сервере**: `requireAuth` возвращает **401** без токена, `requireAdmin` — **403** для обычного пользователя. Собственность ресурсов определяется из `req.user.id`, а не из переданного клиентом `userId`; пароль и `passwordHash` не возвращаются публичными DTO. Публичная регистрация всегда назначает `CUSTOMER` и не принимает роль `ADMIN` из JSON.

## Правила вызова REST API

Базовый адрес: `http://localhost:3000`. Для защищённых маршрутов передавайте `Authorization: Bearer <accessToken>`. Для JSON-тела: `Content-Type: application/json`. JWT возвращается после `/api/auth/login` или `/api/auth/register`. Браузер также использует HttpOnly cookie-сессию.

Ошибки имеют единый формат, например `{"error":{"code":"LOGIN_REQUIRED","message":"Войдите в аккаунт"}}`. Используются 400 (ошибка валидации), 401 (нужен вход), 403 (недостаточно прав), 404 (ресурс не найден), 409 (конфликт), 413 (тело слишком большое), 429 (слишком частые запросы), 500 (внутренняя ошибка), 503 (недоступна БД или SMTP). Указанные ниже примеры JSON **сокращены для удобства обучения**: у реальных ответов Prisma могут быть дополнительные поля, а ID и даты зависят от данных базы.

### Таблица маршрутов

| Метод | URL | Назначение | Доступ |
|---|---|---|---|
| `GET` | `/api/health` | Проверить доступ к PostgreSQL | guest |
| `GET` | `/api/admin/dashboard` | Сводные показатели организатора | admin |
| `GET` | `/api/admin/orders` | Последние заказы пользователей | admin |
| `GET` | `/api/admin/check-in/:code` | Проверка билета по коду перед входом | admin |
| `POST` | `/api/admin/check-in/:code` | Отметить билет использованным | admin |
| `GET` | `/api/admin/cancellation-refunds` | Возвраты по отменённым мероприятиям | admin |
| `POST` | `/api/admin/cancellation-refunds/:id/processed` | Отметить возврат обработанным | admin |
| `GET` | `/api/admin/mail` | Очередь исходящих писем | admin |
| `POST` | `/api/admin/mail/retry` | Повторная отправка писем | admin |
| `GET` | `/api/artists` | Список артистов | guest |
| `GET` | `/api/artists/:id` | Информация об артисте по ID | guest |
| `POST` | `/api/artists` | Создать артиста | admin |
| `POST` | `/api/auth/register` | Регистрация нового пользователя | guest |
| `POST` | `/api/auth/login` | Вход и получение JWT | guest |
| `POST` | `/api/auth/logout` | Завершение сессии | guest |
| `GET` | `/api/auth/me` | Текущий авторизованный пользователь | user |
| `GET` | `/api/auth/me/bookings` | Заказы текущего пользователя | user |
| `PATCH` | `/api/auth/me` | Изменить собственное имя | user |
| `GET` | `/api/bookings` | Список всех броней | admin |
| `GET` | `/api/bookings/:id` | Просмотр своей брони или брони администратором | user |
| `POST` | `/api/bookings` | Забронировать билеты | user |
| `PATCH` | `/api/bookings/:id` | Отменить свою бронь | user |
| `DELETE` | `/api/bookings/:id` | Удалить бронь администратором | admin |
| `GET` | `/api/cards` | Сохранённые реквизиты-маски пользователя | user |
| `POST` | `/api/cards` | Добавить маску карты для тестового оформления | user |
| `DELETE` | `/api/cards/:id` | Удалить свою маску карты | user |
| `POST` | `/api/cart/checkout` | Оформить несколько позиций корзины | user |
| `GET` | `/api/events` | Каталог концертов и фильтры | guest |
| `GET` | `/api/events/:id/day-availability` | Доступность билетов по дням | guest |
| `GET` | `/api/events/:id/occupied-seats` | Занятые места по дню | guest |
| `GET` | `/api/events/:id` | Подробная карточка концерта | guest |
| `POST` | `/api/events` | Создать концерт | admin |
| `PATCH` | `/api/events/:id` | Изменить концерт | admin |
| `DELETE` | `/api/events/:id` | Удалить концерт | admin |
| `POST` | `/api/fans/promo/quote` | Рассчитать скидку по промокоду | guest |
| `GET` | `/api/fans/mail/status` | Проверить настроен ли SMTP | user |
| `GET` | `/api/fans/me/tickets` | Электронные билеты пользователя | user |
| `GET` | `/api/fans/me/follows` | Подписки на артистов | user |
| `POST` | `/api/fans/artists/:id/follow` | Подписаться на артиста | user |
| `DELETE` | `/api/fans/artists/:id/follow` | Отписаться от артиста | user |
| `GET` | `/api/fans/admin/analytics` | Аналитика организатора | admin |
| `GET` | `/api/fans/admin/promos` | Все промокоды организатора | admin |
| `POST` | `/api/fans/admin/promos` | Создать промокод | admin |
| `POST` | `/api/fans/admin/events/:id/announce` | Поставить оповещение подписчикам в очередь | admin |
| `POST` | `/api/fans/tickets/:code/email` | Отправить PDF билета на email | user |
| `GET` | `/api/festival/events/:id/lineup` | Программа выступлений фестиваля | guest |
| `POST` | `/api/festival/admin/events/:id/lineup` | Добавить выступление в программу | admin |
| `DELETE` | `/api/festival/admin/lineup/:id` | Удалить выступление программы | admin |
| `GET` | `/api/festival/me/favorites` | ID избранных концертов пользователя | user |
| `POST` | `/api/festival/me/favorites/:id` | Добавить концерт в избранное | user |
| `DELETE` | `/api/festival/me/favorites/:id` | Убрать концерт из избранного | user |
| `POST` | `/api/purchases` | Оформить покупку билетов | user |
| `GET` | `/api/refunds/me/refunds` | История заявок на возврат | user |
| `GET` | `/api/refunds/me/cancellation-refunds` | Возвраты, связанные с отменёнными мероприятиями | user |
| `POST` | `/api/refunds/tickets/:code/refund` | Подать заявку на возврат билета | user |
| `GET` | `/api/refunds/admin/refunds` | Заявки на возврат для администратора | admin |
| `POST` | `/api/refunds/admin/refunds/:id/decision` | Принять решение по возврату | admin |
| `GET` | `/api/refunds/events/:id/announcements` | Объявления конкретного мероприятия | guest |
| `GET` | `/api/refunds/admin/announcements` | Все объявления для администратора | admin |
| `POST` | `/api/refunds/admin/events/:id/announcements` | Создать объявление и уведомления | admin |
| `GET` | `/api/refunds/admin/check-ins` | История использованных на входе билетов | admin |
| `GET` | `/api/support/me` | Открытые обращения пользователя | user |
| `POST` | `/api/support/requests` | Создать обращение в поддержку | user |
| `GET` | `/api/support/admin` | Обращения всех пользователей для администратора | admin |
| `GET` | `/api/support/requests/:id` | Просмотреть доступное обращение | user |
| `POST` | `/api/support/requests/:id/messages` | Отправить сообщение в чат обращения | user |
| `PATCH` | `/api/support/requests/:id/resolve` | Закрыть обращение | user |
| `PATCH` | `/api/support/admin/requests/:id/status` | Изменить статус обращения администратором | admin |
| `GET` | `/api/tickets/:code/qr.svg` | QR-код билета в SVG | user |
| `GET` | `/api/tickets/:code/svg` | Полный электронный билет в SVG | user |
| `GET` | `/api/tickets/:code` | Получить свой билет по коду | user |
| `POST` | `/api/admin/posters` | Загрузить афишу JPEG/PNG/WebP (до 4 МБ) | admin |
| `GET` | `/api/venues` | Список площадок | guest |
| `GET` | `/api/venues/:id` | Информация о площадке | guest |
| `POST` | `/api/venues` | Создать площадку | admin |
| `GET` | `/verify/:code` | Открытая HTML-страница проверки билета | guest |
| `GET` | `/venue-photo/:id` | Фото площадки: изображение или HTTP-ошибка | guest |
| `GET` | `/artist-photo/:key` | Фото артиста: изображение или HTTP-ошибка | guest |

### Подробное описание каждого маршрута

#### 1. `GET /api/health`

**Назначение:** Проверить доступ к PostgreSQL. **Доступ:** guest — без JWT.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "status": "ok",
  "service": "LOUD! API"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `500`, `503`.

#### 2. `GET /api/admin/dashboard`

**Назначение:** Сводные показатели организатора. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "events": 17,
  "users": 2,
  "bookings": 3,
  "tickets": 3,
  "issuedValue": 30000,
  "soldCount": 2
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 3. `GET /api/admin/orders`

**Назначение:** Последние заказы пользователей. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "event": {
      "title": "LOUD! LIVE"
    },
    "tickets": []
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 4. `GET /api/admin/check-in/:code`

**Назначение:** Проверка билета по коду перед входом. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `code`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "code": "LD-<код>",
  "valid": true,
  "canCheckIn": true
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 5. `POST /api/admin/check-in/:code`

**Назначение:** Отметить билет использованным. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `code`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Request Body:** не требуется (`{}` или пустое тело, если маршрут допускает).

**Пример Response Body:**

```json
{
  "ok": true,
  "code": "LD-<код>",
  "usedAt": "2027-09-18T18:00:00.000Z"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 6. `GET /api/admin/cancellation-refunds`

**Назначение:** Возвраты по отменённым мероприятиям. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "status": "PENDING"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 7. `POST /api/admin/cancellation-refunds/:id/processed`

**Назначение:** Отметить возврат обработанным. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "reference": "REF-2027-12345"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "status": "PROCESSED",
  "reference": "REF-2027-12345"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 8. `GET /api/admin/mail`

**Назначение:** Очередь исходящих писем. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "status": "PENDING"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`, `503`.

#### 9. `POST /api/admin/mail/retry`

**Назначение:** Повторная отправка писем. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** `eventId` передаётся в JSON (необязательно).

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "eventId": 1
}
```

**Пример Response Body:**

```json
{
  "sent": 0,
  "failed": 0
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`, `503`.

#### 10. `GET /api/artists`

**Назначение:** Список артистов. **Доступ:** guest — без JWT.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "name": "Новый артист",
    "genre": "Рок"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `500`.

#### 11. `GET /api/artists/:id`

**Назначение:** Информация об артисте по ID. **Доступ:** guest — без JWT.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "id": 1,
  "name": "Новый артист",
  "genre": "Рок"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `500`.

#### 12. `POST /api/artists`

**Назначение:** Создать артиста. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "name": "Новый артист",
  "genre": "Рок",
  "country": "Казахстан"
}
```

**Пример Response Body:**

```json
{
  "id": 2,
  "name": "Новый артист",
  "genre": "Рок"
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 13. `POST /api/auth/register`

**Назначение:** Регистрация нового пользователя. **Доступ:** guest — без JWT.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "name": "Иван Иванов",
  "email": "ivan@example.com",
  "password": "StrongPassword123"
}
```

**Пример Response Body:**

```json
{
  "user": {
    "id": 1,
    "name": "Иван Иванов",
    "email": "ivan@example.com",
    "role": "CUSTOMER"
  },
  "accessToken": "<accessToken>"
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `429`, `500`.

#### 14. `POST /api/auth/login`

**Назначение:** Вход и получение JWT. **Доступ:** guest — без JWT.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "email": "ivan@example.com",
  "password": "StrongPassword123"
}
```

**Пример Response Body:**

```json
{
  "user": {
    "id": 1,
    "name": "Иван Иванов",
    "role": "CUSTOMER"
  },
  "accessToken": "<accessToken>"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `429`, `500`.

#### 15. `POST /api/auth/logout`

**Назначение:** Завершение сессии. **Доступ:** guest — без JWT.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Content-Type: application/json`.

**Request Body:** не требуется (`{}` или пустое тело, если маршрут допускает).

**Пример Response Body:**

```json
{
  "ok": true
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `409`, `500`.

#### 16. `GET /api/auth/me`

**Назначение:** Текущий авторизованный пользователь. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "user": {
    "id": 1,
    "name": "Иван Иванов",
    "role": "CUSTOMER"
  }
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 17. `GET /api/auth/me/bookings`

**Назначение:** Заказы текущего пользователя. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "eventId": 1,
    "tickets": []
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 18. `PATCH /api/auth/me`

**Назначение:** Изменить собственное имя. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "name": "Иван Петров"
}
```

**Пример Response Body:**

```json
{
  "user": {
    "id": 1,
    "name": "Иван Иванов",
    "role": "CUSTOMER"
  }
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 19. `GET /api/bookings`

**Назначение:** Список всех броней. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "status": "CONFIRMED"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 20. `GET /api/bookings/:id`

**Назначение:** Просмотр своей брони или брони администратором. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "id": 1,
  "status": "CONFIRMED"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 21. `POST /api/bookings`

**Назначение:** Забронировать билеты. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "customerName": "Иван Иванов",
  "customerEmail": "ivan@example.com",
  "quantity": 1,
  "eventId": 1,
  "dayIndex": 0,
  "zoneCode": "DANCE"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "status": "CONFIRMED",
  "eventId": 1
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 22. `PATCH /api/bookings/:id`

**Назначение:** Отменить свою бронь. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "status": "CANCELLED"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "status": "CANCELLED"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 23. `DELETE /api/bookings/:id`

**Назначение:** Удалить бронь администратором. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "ok": true
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 24. `GET /api/cards`

**Назначение:** Сохранённые реквизиты-маски пользователя. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "bank": "Kaspi Bank",
    "last4": "1234"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 25. `POST /api/cards`

**Назначение:** Добавить маску карты для тестового оформления. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "bank": "Kaspi Bank",
  "brand": "Visa",
  "last4": "1234",
  "expiryMonth": 12,
  "expiryYear": 2028
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "bank": "Kaspi Bank",
  "last4": "1234"
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 26. `DELETE /api/cards/:id`

**Назначение:** Удалить свою маску карты. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "ok": true
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 27. `POST /api/cart/checkout`

**Назначение:** Оформить несколько позиций корзины. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "cardId": 1,
  "items": [
    {
      "eventId": 1,
      "dayIndex": 0,
      "zoneCode": "DANCE",
      "quantity": 2
    }
  ]
}
```

**Пример Response Body:**

```json
{
  "bookings": [
    {
      "id": 1
    }
  ],
  "count": 2
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 28. `GET /api/events`

**Назначение:** Каталог концертов и фильтры. **Доступ:** guest — без JWT.

**Параметры URL:** нет. **Query:** `city`, `artistId`, `status`, `dateFrom`, `dateTo` (все необязательные).

**Заголовки:** `Accept: application/json`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "title": "LOUD! LIVE",
    "price": "15000",
    "artist": {
      "id": 1,
      "name": "Новый артист"
    },
    "venue": {
      "id": 1,
      "name": "Новая площадка"
    }
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `500`.

#### 29. `GET /api/events/:id/day-availability`

**Назначение:** Доступность билетов по дням. **Доступ:** guest — без JWT.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "dayIndex": 0,
    "date": "2027-09-18T14:00:00.000Z",
    "available": 280,
    "bookable": true
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `500`.

#### 30. `GET /api/events/:id/occupied-seats`

**Назначение:** Занятые места по дню. **Доступ:** guest — без JWT.

**Параметры URL:** `id`. **Query:** `dayIndex` (по умолчанию 0).

**Заголовки:** `Accept: application/json`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "zoneCode": "VIP",
    "seatLabel": "Ряд 1, место 1"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `500`.

#### 31. `GET /api/events/:id`

**Назначение:** Подробная карточка концерта. **Доступ:** guest — без JWT.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "id": 1,
  "title": "LOUD! LIVE",
  "status": "SCHEDULED"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `500`.

#### 32. `POST /api/events`

**Назначение:** Создать концерт. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** `city`, `artistId`, `status`, `dateFrom`, `dateTo` (все необязательные).

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "title": "LOUD! LIVE",
  "eventDate": "2027-09-18T14:00:00.000Z",
  "price": 15000,
  "totalSeats": 300,
  "artistId": 1,
  "venueId": 1,
  "saleMode": "PURCHASE"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "title": "LOUD! LIVE",
  "status": "SCHEDULED"
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 33. `PATCH /api/events/:id`

**Назначение:** Изменить концерт. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "title": "Обновлённое название концерта"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "title": "Обновлённое название концерта"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 34. `DELETE /api/events/:id`

**Назначение:** Удалить концерт. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "ok": true
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 35. `POST /api/fans/promo/quote`

**Назначение:** Рассчитать скидку по промокоду. **Доступ:** guest — без JWT.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "eventId": 1,
  "code": "LOUD10",
  "subtotal": 30000
}
```

**Пример Response Body:**

```json
{
  "discount": 3000,
  "total": 27000
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `409`, `500`.

#### 36. `GET /api/fans/mail/status`

**Назначение:** Проверить настроен ли SMTP. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "configured": false
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`, `503`.

#### 37. `GET /api/fans/me/tickets`

**Назначение:** Электронные билеты пользователя. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "code": "LD-<код>"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 38. `GET /api/fans/me/follows`

**Назначение:** Подписки на артистов. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "userId": 1,
    "artistId": 2
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 39. `POST /api/fans/artists/:id/follow`

**Назначение:** Подписаться на артиста. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Request Body:** не требуется (`{}` или пустое тело, если маршрут допускает).

**Пример Response Body:**

```json
{
  "ok": true
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 40. `DELETE /api/fans/artists/:id/follow`

**Назначение:** Отписаться от артиста. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "ok": true
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 41. `GET /api/fans/admin/analytics`

**Назначение:** Аналитика организатора. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "events": [],
  "daily": [],
  "zones": [],
  "festivalDays": [],
  "refunds": {
    "pending": 0,
    "processed": 0,
    "requests": 0
  }
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 42. `GET /api/fans/admin/promos`

**Назначение:** Все промокоды организатора. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "code": "LOUD10",
    "percent": 10
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 43. `POST /api/fans/admin/promos`

**Назначение:** Создать промокод. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "code": "LOUD10",
  "percent": 10,
  "maxUses": 50
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "code": "LOUD10",
  "percent": 10
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 44. `POST /api/fans/admin/events/:id/announce`

**Назначение:** Поставить оповещение подписчикам в очередь. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Request Body:** не требуется (`{}` или пустое тело, если маршрут допускает).

**Пример Response Body:**

```json
{
  "id": 1,
  "status": "OK"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 45. `POST /api/fans/tickets/:code/email`

**Назначение:** Отправить PDF билета на email. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `code`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "pdfBase64": "JVBERi0xLjQKLi4u"
}
```

**Пример Response Body:**

```json
{
  "sent": true,
  "to": "ivan@example.com"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`, `503`.

#### 46. `GET /api/festival/events/:id/lineup`

**Назначение:** Программа выступлений фестиваля. **Доступ:** guest — без JWT.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "dayIndex": 0,
    "stage": "Главная сцена"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `500`.

#### 47. `POST /api/festival/admin/events/:id/lineup`

**Назначение:** Добавить выступление в программу. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "dayIndex": 0,
  "artistId": 2,
  "stage": "Главная сцена",
  "startsAt": "2027-08-24T18:00:00.000Z",
  "endsAt": "2027-08-24T19:00:00.000Z"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "dayIndex": 0,
  "stage": "Главная сцена"
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 48. `DELETE /api/festival/admin/lineup/:id`

**Назначение:** Удалить выступление программы. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "ok": true
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 49. `GET /api/festival/me/favorites`

**Назначение:** ID избранных концертов пользователя. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  1
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 50. `POST /api/festival/me/favorites/:id`

**Назначение:** Добавить концерт в избранное. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Request Body:** не требуется (`{}` или пустое тело, если маршрут допускает).

**Пример Response Body:**

```json
{
  "ok": true
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 51. `DELETE /api/festival/me/favorites/:id`

**Назначение:** Убрать концерт из избранного. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "ok": true
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 52. `POST /api/purchases`

**Назначение:** Оформить покупку билетов. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "customerName": "Иван Иванов",
  "customerEmail": "ivan@example.com",
  "quantity": 1,
  "eventId": 1,
  "cardId": 1,
  "dayIndex": 0,
  "zoneCode": "DANCE"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "status": "CONFIRMED"
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 53. `GET /api/refunds/me/refunds`

**Назначение:** История заявок на возврат. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "status": "PENDING"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 54. `GET /api/refunds/me/cancellation-refunds`

**Назначение:** Возвраты, связанные с отменёнными мероприятиями. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "status": "PENDING"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 55. `POST /api/refunds/tickets/:code/refund`

**Назначение:** Подать заявку на возврат билета. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `code`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "reason": "Не смогу посетить концерт"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "status": "PENDING"
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 56. `GET /api/refunds/admin/refunds`

**Назначение:** Заявки на возврат для администратора. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "status": "PENDING"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 57. `POST /api/refunds/admin/refunds/:id/decision`

**Назначение:** Принять решение по возврату. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "decision": "APPROVED",
  "note": "Возврат согласован"
}
```

**Пример Response Body:**

```json
{
  "refund": {
    "id": 1,
    "status": "APPROVED"
  },
  "emailSent": false
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 58. `GET /api/refunds/events/:id/announcements`

**Назначение:** Объявления конкретного мероприятия. **Доступ:** guest — без JWT.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "title": "Изменено время входа",
    "type": "TIME_CHANGE"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `500`.

#### 59. `GET /api/refunds/admin/announcements`

**Назначение:** Все объявления для администратора. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "title": "Изменено время входа"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 60. `POST /api/refunds/admin/events/:id/announcements`

**Назначение:** Создать объявление и уведомления. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "title": "Изменено время входа",
  "message": "Открытие дверей в 18:00",
  "type": "TIME_CHANGE"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "recipients": 0,
  "emailsSent": 0,
  "emailsFailed": 0,
  "mailStatus": "SMTP_NOT_CONFIGURED"
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 61. `GET /api/refunds/admin/check-ins`

**Назначение:** История использованных на входе билетов. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "code": "LD-<код>",
    "usedAt": "2027-09-18T18:00:00.000Z"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 62. `GET /api/support/me`

**Назначение:** Открытые обращения пользователя. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "subject": "Вопрос по билету",
    "status": "OPEN"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 63. `POST /api/support/requests`

**Назначение:** Создать обращение в поддержку. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "subject": "Вопрос по электронному билету",
  "message": "Подскажите, где найти мой билет после покупки?",
  "category": "TICKET",
  "language": "ru"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "subject": "Вопрос по электронному билету",
  "status": "OPEN",
  "messages": []
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 64. `GET /api/support/admin`

**Назначение:** Обращения всех пользователей для администратора. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** `status` (необязательный).

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "status": "OPEN"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 65. `GET /api/support/requests/:id`

**Назначение:** Просмотреть доступное обращение. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "id": 1,
  "subject": "Вопрос по билету",
  "messages": []
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 66. `POST /api/support/requests/:id/messages`

**Назначение:** Отправить сообщение в чат обращения. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "message": "Спасибо, уточните, пожалуйста"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "messages": [
    {
      "body": "Спасибо, уточните, пожалуйста"
    }
  ]
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 67. `PATCH /api/support/requests/:id/resolve`

**Назначение:** Закрыть обращение. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Request Body:** не требуется (`{}` или пустое тело, если маршрут допускает).

**Пример Response Body:**

```json
{
  "id": 1,
  "status": "RESOLVED"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 68. `PATCH /api/support/admin/requests/:id/status`

**Назначение:** Изменить статус обращения администратором. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "status": "IN_PROGRESS"
}
```

**Пример Response Body:**

```json
{
  "id": 1,
  "status": "OK"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 69. `GET /api/tickets/:code/qr.svg`

**Назначение:** QR-код билета в SVG. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `code`. **Query:** не обязательны.

**Заголовки:** `Accept: image/svg+xml`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

`<svg xmlns="http://www.w3.org/2000/svg">...</svg>` (Content-Type: image/svg+xml)

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 70. `GET /api/tickets/:code/svg`

**Назначение:** Полный электронный билет в SVG. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `code`. **Query:** не обязательны.

**Заголовки:** `Accept: image/svg+xml`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

`<svg xmlns="http://www.w3.org/2000/svg">...</svg>` (Content-Type: image/svg+xml)

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 71. `GET /api/tickets/:code`

**Назначение:** Получить свой билет по коду. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `code`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "id": 1,
  "code": "LD-<код>",
  "booking": {
    "event": {
      "title": "LOUD! LIVE"
    }
  }
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `401`, `404`, `409`, `500`.

#### 72. `POST /api/admin/posters`

**Назначение:** Загрузить афишу JPEG/PNG/WebP (до 4 МБ). **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "dataUrl": "data:image/png;base64,iVBORw0KGgo..."
}
```

**Пример Response Body:**

```json
{
  "posterUrl": "/posters/uploads/<uuid>.webp"
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 73. `GET /api/venues`

**Назначение:** Список площадок. **Доступ:** guest — без JWT.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
[
  {
    "id": 1,
    "name": "Новая площадка",
    "city": "Алматы"
  }
]
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `500`.

#### 74. `GET /api/venues/:id`

**Назначение:** Информация о площадке. **Доступ:** guest — без JWT.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`.

**Request Body:** отсутствует.

**Пример Response Body:**

```json
{
  "id": 1,
  "name": "Новая площадка",
  "city": "Алматы"
}
```

**HTTP:** `200` при успехе; типичные ошибки: `400`, `404`, `500`.

#### 75. `POST /api/venues`

**Назначение:** Создать площадку. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не обязательны.

**Заголовки:** `Accept: application/json`, `Authorization: Bearer <accessToken>`, `Content-Type: application/json`.

**Пример Request Body:**

```json
{
  "name": "Новая площадка",
  "city": "Алматы",
  "address": "ул. Примерная, 10",
  "capacity": 500
}
```

**Пример Response Body:**

```json
{
  "id": 2,
  "name": "Новая площадка"
}
```

**HTTP:** `201` при успехе; типичные ошибки: `400`, `401`, `403`, `404`, `409`, `500`.

#### 76. `GET /verify/:code`

**Назначение:** Открытая HTML-страница проверки билета. **Доступ:** guest — без JWT.

**Параметры URL:** `code`. **Query:** не обязательны.

**Заголовки:** `Accept: text/html`.

**Request Body:** не требуется. **Response Body:** `<!doctype html>...`.

**HTTP:** 200 (успех), 404 (не найдено), 500 (ошибка).

#### 77. `GET /venue-photo/:id`

**Назначение:** Фото площадки: изображение или HTTP-ошибка. **Доступ:** guest — без JWT.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: image/*`.

**Request Body:** не требуется. **Response Body:** `Content-Type: image/jpeg, image/webp и т. п.`.

**HTTP:** 200 (успех), 404 (не найдено), 500 (ошибка).

#### 78. `GET /artist-photo/:key`

**Назначение:** Фото артиста: изображение или HTTP-ошибка. **Доступ:** guest — без JWT.

**Параметры URL:** `key`. **Query:** не обязательны.

**Заголовки:** `Accept: image/*`.

**Request Body:** не требуется. **Response Body:** `Content-Type: image/jpeg, image/webp и т. п.`.

**HTTP:** 200 (успех), 404 (не найдено), 500 (ошибка).

## Воспроизводимая проверка для предзащиты

Показать проверки можно через Postman или файл `надо для колледжа/docs/LOUD_PM4.postman_collection.json`:

1. `GET /api/health` и `GET /api/events` → **200**; `GET /api/events/:id` с существующим ID → **200**.
2. `POST /api/auth/register` с уникальным email → **201**; затем `POST /api/auth/login` → **200** и поле `accessToken`. Для повторных тестов используйте новый email.
3. `GET /api/auth/me/bookings` **без JWT** → **401** `LOGIN_REQUIRED`.
4. `POST /api/events` с JWT обычного пользователя → **403** `ACCESS_DENIED`.
5. `POST /api/events` с JWT администратора → **201**, затем `GET /api/events/:id` → **200**, `PATCH` → **200**, `DELETE` → **200**. Создавайте тестовые данные, не удаляйте реальные концерты!
6. Получите связанных `artist` и `venue` внутри ответа `GET /api/events/:id` — пример Prisma `include`.
7. Отправьте некорректный JSON или обязательное поле пустым → **400**; запросите несуществующий ID → **404**.
8. Верните тестовую БД и убедитесь, что пользователи и заказы остались нетронутыми.

Набор из 111 тестов Node.js проверяет бизнес-правила, интерфейсные регрессии и структуру. Пройденные локальные тесты **не доказывают работу PostgreSQL, SMTP, реального платёжного провайдера или браузерной демонстрации**. Для них требуются отдельные проверки на подключённой базе.

## GitHub и README

1. Установите Git и создайте **свой** репозиторий на GitHub.
2. В корне проекта: `git init`, `git add .`, `git commit -m "LOUD! — ПМ4 REST API"`.
3. Подключите созданный адрес через `git remote add origin <URL_вашего_репозитория>` и `git push -u origin main` (перед push проверьте название ветки).
4. **До публикации** проверьте `git status`, `git ls-files` и убедитесь, что `.env`, реальные токены и пароли, изображения клиентов, `node_modules` отсутствуют в индексе.
5. В курсовую впишите только настоящую ссылку на репозиторий. Нельзя выдавать неподтверждённую публикацию за состоявшуюся.

`надо для колледжа/CODE_GUIDE_RU.md` — карта кода. `надо для колледжа/docs/DEFENSE_RU.md` — порядок демонстрации. `надо для колледжа/docs/PM4_CHECKLIST.md` — оставшиеся действия до сдачи. `prisma/ERD.mmd` — эталонная схема базы. `надо для колледжа/docs/LOUD_PM4.postman_collection.json` — примеры запросов.


## Учебная практика ПМ4 — дополнительные задания

LOUD! остаётся платформой концертов и билетов. Для дополнительного ТЗ учебной практики уже использованы корзина билетов, загрузка афиш, регистрация, защищённые маршруты и клиентский JavaScript. Отдельный интернет-магазин не создаётся.

- **Карта требований и команды:** [`надо для колледжа/docs/practice/README_RU.md`](надо для колледжа/docs/practice/README_RU.md).
- **Готовность к сдаче:** [`надо для колледжа/docs/practice/SUBMISSION_CHECKLIST.md`](надо для колледжа/docs/practice/SUBMISSION_CHECKLIST.md).
- **Схема развёртывания:** [`надо для колледжа/docs/practice/DEPLOYMENT_SCHEME.md`](надо для колледжа/docs/practice/DEPLOYMENT_SCHEME.md).
- **Отчёт на 3–5 страниц (Word):** `надо для колледжа/docs/practice/REPORT_PM4.docx` — дополнить реальными результатами публикации.
- **Проверка файлов без базы:** `npm run practice:verify`.
- **Проверка работающего API без записи данных:** `SMOKE_BASE_URL=https://ваш-домен npm run practice:smoke`.
- **Тесты:** `npm test`, `npm run test:unit` и `npm run test:integration`.

Наличие конфигураций GitHub Actions, Render и Ubuntu **не означает**, что приложение уже опубликовано. Ссылки на реальные сервисы, историю коммитов и результаты развёртывания нужно подтвердить самостоятельно.


### Фотографии концертных площадок

Фотографии загружаются с сайтов площадок и афишных сервисов и сохраняются
в локальном кеше `.venue-cache` при успешном запросе.
Для предварительной загрузки фотографий на своём компьютере выполните:

```powershell
npm.cmd run photos:download
```

Это не меняет `loud_db`, цены и концерты. Если источник недоступен,
сайт не подставляет вымышленную фотографию здания.
Для публичной публикации сторонних фото проверяйте разрешение правообладателей.
