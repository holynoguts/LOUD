# LOUD! — платформа концертов и электронных билетов

LOUD! — веб-приложение для поиска концертов, просмотра информации об артистах и площадках, бронирования и оформления электронных билетов. В проекте реализованы клиентский интерфейс и REST API для работы с пользователями, мероприятиями, заказами и билетами.

Проект выполнен в рамках ПМ4 «Разработка браузерных приложений».

## Возможности

- Каталог концертов с поиском и фильтрацией, страницы мероприятий, артистов и площадок.
- Регистрация, вход в аккаунт и разграничение прав пользователя и администратора.
- Бронирование и оформление билетов, корзина, личный кабинет и QR-коды.
- Управление мероприятиями и билетами через панель организатора.
- Избранные события, подписки на артистов и чат поддержки.
- Административная загрузка афиш с проверкой формата и размера файла.

> Оформление оплаты в текущей версии является демонстрационным: банковский эквайринг не подключён.

## Технологии

| Компонент | Используемые технологии |
| --- | --- |
| Клиентская часть | HTML, CSS, JavaScript (ES Modules) |
| Сервер | Node.js, Express.js |
| База данных | PostgreSQL, Prisma ORM |
| Авторизация | JWT, серверные сессии, хеширование паролей `scrypt` |
| Безопасность | CORS, Helmet, rate limiting, проверка ролей и входных данных |
| Тестирование | `node:test`, Jest, Supertest |
| Автоматические проверки | GitHub Actions |

## Структура проекта

```text
public/                 Интерфейс, стили, клиентский JavaScript, изображения
src/                    Сервер, маршруты, контроллеры, сервисы и middleware
prisma/                 Схема базы данных, миграции, ER-диаграмма, seed
scripts/                Команды подготовки и проверки проекта
tests/                  Автоматические тесты
data/                   Локальные справочные данные
docs/                   Документация REST API, коллекция Postman, практика
deploy/                 Конфигурации для Linux и инструкции развёртывания
.github/workflows/      Автоматическая проверка проекта
```

Основной путь HTTP-запроса: **браузер → маршрут Express → обработчик → сервис → Prisma → PostgreSQL → JSON-ответ**. В отдельных модулях простые обработчики размещены непосредственно в маршрутах.

## Запуск на Windows

Потребуются Node.js версии, совместимой с `package.json` (24 или 26), и работающий PostgreSQL.

1. Создайте локальный файл `.env` на основе `.env.example`. Заполните `DATABASE_URL` и `JWT_SECRET` (не менее 32 символов).
2. Откройте терминал в корне проекта и выполните:

```powershell
npm.cmd install
npm.cmd run db:generate
npm.cmd run dev
```

3. Откройте сайт по адресу `http://localhost:3000`.
4. Для проверки подключения к PostgreSQL откройте `http://localhost:3000/api/health`. Успешный ответ:

```json
{"status":"ok","service":"LOUD! API"}
```

Для **новой пустой базы данных** предусмотрены миграции (`npm.cmd run db:migrate:deploy`) и начальные данные (`npm.cmd run db:seed`). Эти команды выполняют только после настройки новой базы. При использовании уже заполненной базы перед миграциями создайте резервную копию и сверьте её схему с миграциями проекта.

Скрипт `predev` выполняет подготовку Prisma и проверку необходимых элементов структуры БД. Не запускайте новую версию проекта на единственной копии важной базы без резервного сохранения.

### Переменные окружения

| Переменная | Назначение |
| --- | --- |
| `DATABASE_URL` | Подключение к PostgreSQL |
| `JWT_SECRET` | Секрет подписи токенов |
| `PORT` | Порт HTTP-сервера (по умолчанию 3000) |
| `ALLOWED_ORIGINS` | Разрешённые источники CORS |
| `TRUST_PROXY` | Настройка доверенного прокси |
| `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `SMTP_FROM` | Настройки отправки писем (при использовании SMTP) |

Файл `.env` и пользовательские загруженные файлы не должны попадать в Git. Пример настроек находится в `.env.example`.

## Архитектура и права доступа

В приложении используются две роли:

| Возможность | Гость | Пользователь `CUSTOMER` | Администратор `ADMIN` |
| --- | :---: | :---: | :---: |
| Просмотр концертов и площадок | Да | Да | Да |
| Регистрация и вход | Да | Да | Да |
| Свои заказы и билеты | Нет | Да | Да |
| Бронирование и оформление билетов | Нет | Да | Да |
| Управление концертами | Нет | Нет | Да |
| Функции организатора | Нет | Нет | Да |

Доступ к защищённым маршрутам проверяется сервером. Для обращений от имени пользователя используется его идентификатор из авторизованной сессии. При отсутствии авторизации защищённый маршрут возвращает `401`, при недостаточных правах — `403`. Отдельный маршрут `GET /api/auth/me` доступен без входа и возвращает `user: null` для гостя.

### Модель данных

Основные связи: `Artist → Event`, `Venue → Event`, `User → Booking`, `Event → Booking`, `Booking → Ticket`. Дополнительные сущности используются для программы фестиваля, обращений в поддержку, подписок и других функций. Всего в `prisma/schema.prisma` определено **22 модели**.

Полная актуальная ER-диаграмма хранится в [`prisma/ERD.mmd`](prisma/ERD.mmd).

<details>
<summary>Показать полную ER-диаграмму (PK/FK и связи)</summary>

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

</details>

## REST API

Базовый адрес локального сервера: `http://localhost:3000`. Для защищённых запросов используется заголовок `Authorization: Bearer <accessToken>`. Маршруты, принимающие JSON, используют `Content-Type: application/json`.

Примеры запросов и ответов для каждого маршрута приведены в [документации API](docs/API_REFERENCE.md). Для проверки в Postman доступна [коллекция запросов](docs/LOUD_PM4.postman_collection.json).

В таблице перечислены реализованные маршруты REST API, а также отдельные страницы и маршруты изображений.

<details>
<summary>Показать маршруты приложения</summary>

| Метод | URL | Назначение | Доступ |
| --- | --- | --- | --- |
| `GET /api/health` | Проверить доступ к PostgreSQL | Публичный |
| `GET /api/admin/dashboard` | Сводные показатели организатора | Администратор |
| `GET /api/admin/orders` | Последние заказы пользователей | Администратор |
| `GET /api/admin/check-in/:code` | Проверка билета по коду перед входом | Администратор |
| `POST /api/admin/check-in/:code` | Отметить билет использованным | Администратор |
| `GET /api/admin/cancellation-refunds` | Возвраты по отменённым мероприятиям | Администратор |
| `POST /api/admin/cancellation-refunds/:id/processed` | Отметить возврат обработанным | Администратор |
| `GET /api/admin/mail` | Очередь исходящих писем | Администратор |
| `POST /api/admin/mail/retry` | Повторная отправка писем | Администратор |
| `GET /api/artists` | Список артистов | Публичный |
| `GET /api/artists/:id` | Информация об артисте по ID | Публичный |
| `POST /api/artists` | Создать артиста | Администратор |
| `POST /api/auth/register` | Регистрация нового пользователя | Публичный |
| `POST /api/auth/login` | Вход и получение JWT | Публичный |
| `POST /api/auth/logout` | Завершение сессии | Публичный |
| `GET /api/auth/me` | Текущий авторизованный пользователь | Публичный |
| `GET /api/auth/me/bookings` | Заказы текущего пользователя | Пользователь |
| `PATCH /api/auth/me` | Изменить собственное имя | Пользователь |
| `GET /api/bookings` | Список всех броней | Администратор |
| `GET /api/bookings/:id` | Просмотр своей брони или брони администратором | Пользователь |
| `POST /api/bookings` | Забронировать билеты | Пользователь |
| `PATCH /api/bookings/:id` | Отменить свою бронь | Пользователь |
| `DELETE /api/bookings/:id` | Удалить бронь администратором | Администратор |
| `GET /api/cards` | Сохранённые реквизиты-маски пользователя | Пользователь |
| `POST /api/cards` | Добавить маску карты для тестового оформления | Пользователь |
| `DELETE /api/cards/:id` | Удалить свою маску карты | Пользователь |
| `POST /api/cart/checkout` | Оформить несколько позиций корзины | Пользователь |
| `GET /api/events` | Каталог концертов и фильтры | Публичный |
| `GET /api/events/:id/day-availability` | Доступность билетов по дням | Публичный |
| `GET /api/events/:id/occupied-seats` | Занятые места по дню | Публичный |
| `GET /api/events/:id` | Подробная карточка концерта | Публичный |
| `POST /api/events` | Создать концерт | Администратор |
| `PATCH /api/events/:id` | Изменить концерт | Администратор |
| `DELETE /api/events/:id` | Удалить концерт | Администратор |
| `POST /api/fans/promo/quote` | Рассчитать скидку по промокоду | Публичный |
| `GET /api/fans/mail/status` | Проверить настроен ли SMTP | Пользователь |
| `GET /api/fans/me/tickets` | Электронные билеты пользователя | Пользователь |
| `GET /api/fans/me/follows` | Подписки на артистов | Пользователь |
| `POST /api/fans/artists/:id/follow` | Подписаться на артиста | Пользователь |
| `DELETE /api/fans/artists/:id/follow` | Отписаться от артиста | Пользователь |
| `GET /api/fans/admin/analytics` | Аналитика организатора | Администратор |
| `GET /api/fans/admin/promos` | Все промокоды организатора | Администратор |
| `POST /api/fans/admin/promos` | Создать промокод | Администратор |
| `POST /api/fans/admin/events/:id/announce` | Поставить оповещение подписчикам в очередь | Администратор |
| `POST /api/fans/tickets/:code/email` | Отправить PDF билета на email | Пользователь |
| `GET /api/festival/events/:id/lineup` | Программа выступлений фестиваля | Публичный |
| `POST /api/festival/admin/events/:id/lineup` | Добавить выступление в программу | Администратор |
| `DELETE /api/festival/admin/lineup/:id` | Удалить выступление программы | Администратор |
| `GET /api/festival/me/favorites` | ID избранных концертов пользователя | Пользователь |
| `POST /api/festival/me/favorites/:id` | Добавить концерт в избранное | Пользователь |
| `DELETE /api/festival/me/favorites/:id` | Убрать концерт из избранного | Пользователь |
| `POST /api/purchases` | Оформить покупку билетов | Пользователь |
| `GET /api/refunds/me/refunds` | История заявок на возврат | Пользователь |
| `GET /api/refunds/me/cancellation-refunds` | Возвраты, связанные с отменёнными мероприятиями | Пользователь |
| `POST /api/refunds/tickets/:code/refund` | Подать заявку на возврат билета | Пользователь |
| `GET /api/refunds/admin/refunds` | Заявки на возврат для администратора | Администратор |
| `POST /api/refunds/admin/refunds/:id/decision` | Принять решение по возврату | Администратор |
| `GET /api/refunds/events/:id/announcements` | Объявления конкретного мероприятия | Публичный |
| `GET /api/refunds/admin/announcements` | Все объявления для администратора | Администратор |
| `POST /api/refunds/admin/events/:id/announcements` | Создать объявление и уведомления | Администратор |
| `GET /api/refunds/admin/check-ins` | История использованных на входе билетов | Администратор |
| `GET /api/support/me` | Открытые обращения пользователя | Пользователь |
| `POST /api/support/requests` | Создать обращение в поддержку | Пользователь |
| `GET /api/support/admin` | Обращения всех пользователей для администратора | Администратор |
| `GET /api/support/requests/:id` | Просмотреть доступное обращение | Пользователь |
| `POST /api/support/requests/:id/messages` | Отправить сообщение в чат обращения | Пользователь |
| `PATCH /api/support/requests/:id/resolve` | Закрыть обращение | Пользователь |
| `PATCH /api/support/admin/requests/:id/status` | Изменить статус обращения администратором | Администратор |
| `GET /api/tickets/:code/qr.svg` | QR-код билета в SVG | Пользователь |
| `GET /api/tickets/:code/svg` | Полный электронный билет в SVG | Пользователь |
| `GET /api/tickets/:code` | Получить свой билет по коду | Пользователь |
| `POST /api/admin/posters` | Загрузить афишу JPEG/PNG/WebP (до 4 МБ) | Администратор |
| `GET /api/venues` | Список площадок | Публичный |
| `GET /api/venues/:id` | Информация о площадке | Публичный |
| `POST /api/venues` | Создать площадку | Администратор |
| `GET /verify/:code` | Открытая HTML-страница проверки билета | Публичный |
| `GET /venue-photo/:id` | Фото площадки: изображение или HTTP-ошибка | Публичный |
| `GET /artist-photo/:key` | Фото артиста: изображение или HTTP-ошибка | Публичный |

</details>

Основные HTTP-коды, используемые API: `200` (успешный запрос), `201` (создана запись), `400` (ошибка данных), `401` (требуется авторизация), `403` (нет прав), `404` (не найдено), `409` (конфликт), `429` (превышен лимит запросов) и `500` (ошибка сервера). Конкретные ответы зависят от маршрута.

## Тестирование

Запуск проверок из корня проекта:

```powershell
npm.cmd test
npm.cmd run test:unit
npm.cmd run test:integration
npm.cmd run practice:verify
```

Для быстрой проверки запущенного API:

```powershell
npm.cmd run test:smoke
```

Результаты локальных тестов не заменяют проверку PostgreSQL, отправки писем и полного сценария оформления билетов в работающем браузере.

GitHub Actions запускает проверки после отправки изменений в репозиторий. Конфигурация: [`.github/workflows/ci.yml`](.github/workflows/ci.yml).

## Учебная практика ПМ4 и публикация

- Для развёртывания на Render предусмотрен файл [`render.yaml`](render.yaml). Выбор тарифа, параметры окружения и подключение базы данных необходимо проверить перед созданием сервиса.
- Инструкции по Linux, systemd и Nginx находятся в [`deploy/`](deploy/).
- Материалы учебной практики — в [`docs/practice/`](docs/practice/), включая [описание заданий](docs/practice/README_RU.md) и [схему развёртывания](docs/practice/DEPLOYMENT_SCHEME.md).
- Для проверки работы опубликованного API предусмотрена команда `npm.cmd run practice:smoke` с переменной `SMOKE_BASE_URL`.

Конфигурации развёртывания находятся в репозитории, но наличие этих файлов само по себе не означает, что сервисы уже опубликованы. Адреса действующих экземпляров приложения можно добавить после развёртывания.

## Замечания по изображениям и данным

Изображения некоторых артистов и площадок загружаются из внешних источников; при недоступности источника может использоваться резервное оформление. Если в проекте включён локальный кеш, успешно загруженные фотографии сохраняются на компьютере. Для публичного использования сторонних фотографий необходимо учитывать права их владельцев.

Демонстрационные данные, цены и изображения событий управляются приложением и базой PostgreSQL. При обновлении проекта не следует заменять рабочую базу тестовыми данными.
