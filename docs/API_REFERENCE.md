# LOUD! — справочник REST API

Документация маршрутов Express, используемых в проекте LOUD!. Список кратких адресов и архитектура приложения приведены в [основном README](../README.md). Для отправки запросов доступна [Postman-коллекция](LOUD_PM4.postman_collection.json).

Коды ответов приведены для основных сценариев; ошибка авторизации, некорректные данные и ошибки работы базы обрабатываются соответствующими middleware. Все примеры предназначены для демонстрации формата, а не для фиксации конкретных записей PostgreSQL.

## Общие правила REST API

Базовый адрес: `http://localhost:3000`. Для защищённых маршрутов передавайте `Authorization: Bearer <accessToken>`. Для JSON-тела: `Content-Type: application/json`. JWT возвращается после `/api/auth/login` или `/api/auth/register`. Браузер также использует HttpOnly cookie-сессию.

Ошибки API возвращаются в едином формате, например `{"error":{"code":"LOGIN_REQUIRED","message":"Войдите в аккаунт"}}`. Используются 400 (ошибка валидации), 401 (нужен вход), 403 (недостаточно прав), 404 (ресурс не найден), 409 (конфликт), 413 (тело слишком большое), 429 (слишком частые запросы), 500 (внутренняя ошибка), 503 (недоступна БД или SMTP). Примеры ниже демонстрируют структуру запросов и ответов. Значения ID, дат и названий условные; полный состав полей зависит от маршрута и данных базы.

## Маршруты и примеры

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

#### 16. `GET /api/auth/me`

**Назначение:** Текущий авторизованный пользователь. **Доступ:** публичный; при отсутствии сессии возвращается `user: null`.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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
    "name": "Иван Петров",
    "role": "CUSTOMER"
  }
}
```

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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
  "cardId": 1,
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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

#### 32. `POST /api/events`

**Назначение:** Создать концерт. **Доступ:** admin/ADMIN — только организатор.

**Параметры URL:** нет. **Query:** не требуются.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

#### 69. `GET /api/tickets/:code/qr.svg`

**Назначение:** QR-код билета в SVG. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `code`. **Query:** не обязательны.

**Заголовки:** `Accept: image/svg+xml`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

`<svg xmlns="http://www.w3.org/2000/svg">...</svg>` (Content-Type: image/svg+xml)

**Ответы HTTP:** `200` при успехе.

#### 70. `GET /api/tickets/:code/svg`

**Назначение:** Полный электронный билет в SVG. **Доступ:** user/CUSTOMER — только после входа.

**Параметры URL:** `code`. **Query:** не обязательны.

**Заголовки:** `Accept: image/svg+xml`, `Authorization: Bearer <accessToken>`.

**Request Body:** отсутствует.

**Пример Response Body:**

`<svg xmlns="http://www.w3.org/2000/svg">...</svg>` (Content-Type: image/svg+xml)

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `200` при успехе.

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

**Ответы HTTP:** `201` при успехе.

#### 76. `GET /verify/:code`

**Назначение:** Открытая HTML-страница проверки билета. **Доступ:** guest — без JWT.

**Параметры URL:** `code`. **Query:** не обязательны.

**Заголовки:** `Accept: text/html`.

**Request Body:** не требуется. **Response Body:** `<!doctype html>...`.

**Ответы HTTP:** 200 (успех), 404 (не найдено), 500 (ошибка).

#### 77. `GET /venue-photo/:id`

**Назначение:** Фото площадки: изображение или HTTP-ошибка. **Доступ:** guest — без JWT.

**Параметры URL:** `id`. **Query:** не обязательны.

**Заголовки:** `Accept: image/*`.

**Request Body:** не требуется. **Response Body:** `Content-Type: image/jpeg, image/webp и т. п.`.

**Ответы HTTP:** 200 (успех), 404 (не найдено), 500 (ошибка).

#### 78. `GET /artist-photo/:key`

**Назначение:** Фото артиста: изображение или HTTP-ошибка. **Доступ:** guest — без JWT.

**Параметры URL:** `key`. **Query:** не обязательны.

**Заголовки:** `Accept: image/*`.

**Request Body:** не требуется. **Response Body:** `Content-Type: image/jpeg, image/webp и т. п.`.

**Ответы HTTP:** 200 (успех), 404 (не найдено), 500 (ошибка).

