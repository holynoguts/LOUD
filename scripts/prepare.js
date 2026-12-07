import { randomBytes } from 'node:crypto';
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');
const envFile = join(root, '.env');
const packageFile = join(root, 'package.json');

async function ensureJwtSecret() {
  if (!existsSync(envFile)) {
    return;
  }

  const contents = await readFile(envFile, 'utf8');
  const savedSecret = /^JWT_SECRET\s*=\s*(.*)$/m.exec(contents)?.[1]
    ?.trim().replace(/^['"]|['"]$/g, '');
  const secret = savedSecret || process.env.JWT_SECRET;

  if (secret && Buffer.byteLength(secret) >= 32) {
    return;
  }

  const line = `JWT_SECRET=${randomBytes(48).toString('hex')}`;
  const updated = /^JWT_SECRET\s*=.*/m.test(contents)
    ? contents.replace(/^JWT_SECRET\s*=.*/m, line)
    : `${contents}\n${line}\n`;

  await writeFile(envFile, updated);
  console.log('JWT_SECRET добавлен в локальный .env');
}

function runNode(script, args) {
  const child = spawnSync(process.execPath, [script, ...args], {
    cwd: root,
    stdio: 'inherit',
    env: process.env
  });

  if (child.error) {
    throw child.error;
  }
  if (child.status !== 0) {
    process.exit(child.status || 1);
  }
}

async function ensureDependencies() {
  const pkg = JSON.parse(await readFile(packageFile, 'utf8'));
  const names = [...Object.keys(pkg.dependencies), ...Object.keys(pkg.devDependencies)];
  const installed = names.every(name => existsSync(join(root, 'node_modules', name, 'package.json')));

  if (installed) {
    return;
  }

  const npm = process.env.npm_execpath;
  if (!npm) {
    throw new Error('Запустите проект командой npm run dev');
  }
  runNode(npm, ['install', '--no-audit', '--no-fund']);
}

function prepareDatabaseClient() {
  const prismaCli = join(root, 'node_modules', 'prisma', 'build', 'index.js');
  if (!existsSync(prismaCli)) {
    throw new Error('Prisma не установлена');
  }

  runNode(prismaCli, ['generate']);
  runNode(prismaCli,
    [
      'db',
      'execute',
      '--file',
      'prisma/card-details.sql',
      '--schema',
      'prisma/schema.prisma'
    ]);
}

await ensureJwtSecret();
await ensureDependencies();
prepareDatabaseClient();
