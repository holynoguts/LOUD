import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';

const root = resolve(import.meta.dirname, '..');
const read = path => readFileSync(resolve(root, path), 'utf8');
const checks = [];

function check(description, condition) {
  const passed = Boolean(condition);
  checks.push({ description, passed });
  console.log(`${passed ? 'OK  ' : 'FAIL'} ${description}`);
}

const requiredFiles = [
  'src/app.js', 'src/server.js', 'src/routes/product.routes.js', 'src/services/product.service.js',
  'src/controllers/product.controller.js', 'src/utils/product-catalog.js', 'public/shop.html', 'public/shop.js', 'public/shop.css',
  'tests/shop-catalog.test.js', 'src/routes/cart.routes.js',
  'src/routes/upload.routes.js', 'src/middleware/security.js',
  'public/index.html', 'public/app.js', 'public/styles.css',
  'prisma/schema.prisma', 'prisma/seed.js',
  'prisma/migrations/20261126000000_initial/migration.sql',
  '.env.example', '.gitignore', 'README.md',
  'jest.config.cjs', 'tests/practice/unit.test.js', 'tests/practice/integration.test.js',
  '.github/workflows/ci.yml', 'render.yaml',
  'deploy/ubuntu/loud.service', 'deploy/ubuntu/loud.nginx.conf',
  'deploy/DEPLOYMENT.md', 'deploy/CHECKLIST.md',
  'docs/practice/README_RU.md', 'docs/practice/DEPLOYMENT_SCHEME.md',
  'docs/API_ROUTE_INDEX.json', 'docs/LOUD_PM4.postman_collection.json',
  'docs/practice/SUBMISSION_CHECKLIST.md'
];

for (const path of requiredFiles) {
  check(`Есть файл ${path}`, existsSync(resolve(root, path)));
}

const publicApp = read('public/app.js');
const security = read('src/middleware/security.js');
const upload = read('src/routes/upload.routes.js');
const server = read('src/app.js');
const packageJson = JSON.parse(read('package.json'));
const gitignore = read('.gitignore').split(/\r?\n/).map(line => line.trim());

check('Сохранилась корзина билетов', publicApp.includes('loud-cart') && existsSync(resolve(root, 'src/routes/cart.routes.js')));
check('Токен очищается при 401', /response\.status\s*===\s*401/.test(publicApp) && publicApp.includes("sessionStorage.removeItem('loud-access-token')"));
check('Токен хранится в sessionStorage', publicApp.includes("sessionStorage.setItem('loud-access-token'"));
check('Есть CORS, Helmet и лимиты API', /helmet\(/.test(security) && /cors\(/.test(security) && /rateLimit\(/.test(security));
check('Защита входа и регистрации от частых запросов', security.includes("'/api/auth/login'") && security.includes("'/api/auth/register'"));
check('Загрузка афиш защищена ролью admin', upload.includes('requireAdmin'));
check('Афиши ограничены 4 МБ и форматами JPEG/PNG/WebP', upload.includes('4 * 1024 * 1024') && ['image/jpeg', 'image/png', 'image/webp'].every(mime => upload.includes(mime)));
check('Маршрут здоровья доступен', server.includes("'/api/health'"));
check('Каталог продуктов подключен', server.includes("'/api/products'"));
check('Магазин имеет общую корзину LOUD!', read('public/shop.js').includes('loud-cart'));
check('Админ-доступ к товарам защищён', read('src/routes/product.routes.js').includes('requireAdmin'));
check('Секреты исключены из Git', gitignore.includes('.env') && gitignore.includes('node_modules/'));
check('Команды проверки практики доступны', ['test:unit', 'test:integration', 'practice:smoke', 'practice:verify'].every(command => packageJson.scripts[command]));
check('В README описана учебная практика', read('README.md').includes('Учебная практика ПМ4'));

const failures = checks.filter(item => !item.passed);
console.log(`\nРезультат: ${checks.length - failures.length}/${checks.length} проверок`);
if (failures.length) process.exitCode = 1;
