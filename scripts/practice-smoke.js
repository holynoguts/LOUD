const baseUrl = process.env.SMOKE_BASE_URL || 'http://localhost:3000';

const checks = [
  { name: 'Состояние API', path: '/api/health', status: 200, validate: body => body?.status === 'ok' },
  { name: 'Каталог концертов', path: '/api/events', status: 200, validate: Array.isArray },
  { name: 'Магазин билетов (страница)', path: '/shop.html', status: 200 },
  { name: 'Каталог товаров-билетов', path: '/api/products', status: 200, validate: Array.isArray },
  { name: 'Список артистов', path: '/api/artists', status: 200, validate: Array.isArray },
  { name: 'Список площадок', path: '/api/venues', status: 200, validate: Array.isArray },
  { name: 'Корзина без входа', path: '/api/cart/checkout', method: 'POST', status: 401, body: {} },
  { name: 'Панель организатора без входа', path: '/api/admin/dashboard', status: 401 },
  { name: 'Несуществующий маршрут', path: '/api/does-not-exist', status: 404 },
  {
    name: 'Запись с чужого Origin запрещена',
    path: '/api/auth/logout',
    method: 'POST',
    status: 403,
    origin: 'https://invalid-origin.example'
  }
];

async function runCheck(check) {
  const headers = check.body ? { 'Content-Type': 'application/json' } : {};
  if (check.origin) {
    headers.Origin = check.origin;
  }

  const response = await fetch(new URL(check.path, baseUrl), {
    method: check.method || 'GET',
    headers,
    body: check.body ? JSON.stringify(check.body) : undefined,
    redirect: 'manual',
    signal: AbortSignal.timeout(8000)
  });

  if (response.status !== check.status) {
    throw new Error(`Ожидался HTTP ${check.status}, получен ${response.status}`);
  }

  if (check.validate) {
    const body = await response.json();
    if (!check.validate(body)) {
      throw new Error('Формат ответа отличается от ожидаемого');
    }
  }
}

let failed = 0;
for (const check of checks) {
  try {
    await runCheck(check);
    console.log(`OK   ${check.name}`);
  } catch (error) {
    failed += 1;
    console.error(`FAIL ${check.name}: ${error.message}`);
  }
}

console.log(`\nРезультат: ${checks.length - failed}/${checks.length} проверок`);
if (failed > 0) {
  process.exitCode = 1;
}
