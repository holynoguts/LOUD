import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { venuePhotoSources } from './venue-photo-sources.js';
const cacheDir = join(process.cwd(), '.venue-cache');
const pending = new Map();
const inMemory = new Map();
const failedUntil = new Map();
const memoryLimit = 24 * 1024 * 1024;
let memoryUsed = 0;

function remember(index, photo) {
  if (photo.data.length > memoryLimit) {
    return;
  }
  const previous = inMemory.get(index);
  if (previous) {
    memoryUsed -= previous.data.length;
  }
  inMemory.delete(index);
  inMemory.set(index, photo);
  memoryUsed += photo.data.length;
  while (memoryUsed > memoryLimit) {
    const [oldestIndex, oldestPhoto] = inMemory.entries().next().value;
    memoryUsed -= oldestPhoto.data.length;
    inMemory.delete(oldestIndex);
  }
}

function cached(index) {
  const photo = inMemory.get(index);
  if (!photo) {
    return null;
  }
  inMemory.delete(index);
  inMemory.set(index, photo);
  return photo;
}

const maxBytes = 6 * 1024 * 1024;
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);

const backupSources = new Map([
  [8, ['https://upload.wikimedia.org/wikipedia/commons/c/c0/%D0%97%D0%B4%D0%B0%D0%BD%D0%B8%D0%B5_%D0%9A%D0%B0%D0%B7%D0%B0%D1%85%D1%81%D0%BA%D0%BE%D0%B9_%D0%93%D0%BE%D1%81%D1%83%D0%B4%D0%B0%D1%80%D1%81%D1%82%D0%B2%D0%B5%D0%BD%D0%B8%D0%B8_%28%D0%94%D0%BE%D0%BC_%D0%BF%D0%BE%D0%BB%D0%B8%D1%82%D0%BF%D1%80%D0%BE%D1%81%D0%B2%D0%B5%D1%89%D0%B5%D0%BD%D0%B8%D1%8F%29%2C_%D0%BF%D1%80%D0%BE%D1%81%D0%BF%D0%B5%D0%BA%D1%82_%D0%90%D0%B1%D1%8B%D0%BB%D0%B0%D0%B9_%D1%85%D0%B0%D0%BD%D0%B0%2C_83%2C_%D0%90%D0%BB%D0%BC%D0%B0-%D0%90%D1%82%D0%B0.jpg']],
  [9, ['https://api-gw.ticketon.kz/f3/v1/images/b4c867ad-7d59-4f64-8d13-a3e113f49478.jpg']],
  [10, ['https://api-gw.ticketon.kz/f3/v1/images/b4c867ad-7d59-4f64-8d13-a3e113f49478.jpg']],
  [11, ['https://rus.baq.kz/storage/cache_resize/news/2024/12/13/mI0m39pu1UdL2ozlFdhaxKCIM0nSseMyJnL0q0kg.jpg_width%3D1200Xheight%3DautoXtype%3D1.jpg']],
  [12, ['https://cdn-kz.kursiv.media/wp-content/uploads/2026/03/13-1.jpg']],
  [14, ['https://photobuildings.com/photo/00/00/20/202.jpg']],
  [13, [
    'https://viberate-upload.ams3.cdn.digitaloceanspaces.com/prod/entity/venue/motor-club-almaty-d29jv',
    'https://restolife.kz/upload/information_system_6/2/1/6/item_21688/information_items_property_24551.jpg'
  ]],
  [16, ['https://visitalmaty.kz/wp-content/uploads/2022/06/alatheatre1-1050x662.jpeg']]
]);
const allImageUrls = [...venuePhotoSources, ...[...backupSources.values()].flat()];
const allowedHosts = new Set([...allImageUrls.map(url => new URL(url).hostname), 'wsrv.nl', 'images.weserv.nl']);
async function fetchSingleImage(url) {
  let address = url;
  for (let redirects = 0; redirects < 3; redirects++) {
    const target = new URL(address);
    if (target.protocol !== 'https:' || !allowedHosts.has(target.hostname)) {
      throw new Error('Недопустимый адрес изображения');
    }
    const response = await fetch(target,
      {
        redirect: 'manual',
        signal: AbortSignal.timeout(8000),
        headers: {
          Accept: 'image/avif,image/webp,image/jpeg,image/png',
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131.0 Safari/537.36'
        }
      });
    if (response.status >= 300 && response.status < 400) {
      const redirect = response.headers.get('location');
      if (!redirect) {
        throw new Error('Пустой редирект');
      }
      address = new URL(redirect, target).href;
      continue;
    }
    if (!response.ok) {
      throw new Error(`Изображение недоступно: ${response.status}`);
    }
    const type = response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
    if (!allowedTypes.has(type)) {
      throw new Error('Неверный формат изображения');
    }
    if (Number(response.headers.get('content-length')) > maxBytes) {
      throw new Error('Изображение слишком большое');
    }
    const chunks = [];
    let total = 0;
    for await (const chunk of response.body) {
      total += chunk.length;
      if (total > maxBytes) {
        throw new Error('Изображение слишком большое');
      }
      chunks.push(chunk);
    }
    if (!total) {
      throw new Error('Пустое изображение');
    }
    return { data: Buffer.concat(chunks), type };
  }
  throw new Error('Слишком много перенаправлений');
}
async function downloadImage(index, url) {
  const sources = [
    url,
    ...(backupSources.get(index) || []),
    `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=1200&output=webp`
  ];
  let lastError;
  for (const source of sources) {
    try {
      return await fetchSingleImage(source);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

async function loadPhoto(index) {
  const hot = cached(index);
  if (hot) {
    return hot;
  }
  if (Date.now() < (failedUntil.get(index) || 0)) {
    throw new Error('Изображение временно недоступно');
  }
  const filename = join(cacheDir, `${index}.bin`);
  const typefile = join(cacheDir, `${index}.txt`);
  try {
    const [data, type] = await Promise.all([readFile(filename), readFile(typefile, 'utf8')]);
    if (allowedTypes.has(type.trim())) {
      const photo = { data, type: type.trim() };
      remember(index, photo);
      return photo;
    }
  }
  catch {
  }
  try {
    const photo = await downloadImage(index, venuePhotoSources[index]);
    await mkdir(cacheDir, { recursive: true });
    await Promise.all([writeFile(filename, photo.data), writeFile(typefile, photo.type)]);
    remember(index, photo);
    failedUntil.delete(index);
    return photo;
  } catch (error) {
    failedUntil.set(index, Date.now() + 5 * 60 * 1000);
    throw error;
  }
}
export async function venuePhotoRequest(req, res) {
  const indexText = String(req.params.id);
  const index = Number(indexText);
  if (!/^\d+$/.test(indexText) || !Number.isSafeInteger(index) || !venuePhotoSources[index]) {
    return res.sendStatus(404);
  }
  if (!pending.has(index)) {
    const job = loadPhoto(index).finally(() => pending.delete(index));
    pending.set(index, job);
  }
  try {
    const { data, type } = await pending.get(index);
    res.set('Cache-Control', 'public, max-age=2592000, immutable');
    res.type(type).send(data);
  }
  catch {
    res.set('Cache-Control', 'no-store');
    res.sendStatus(404);
  }
}

export function warmVenuePhotos() {
  const indices = venuePhotoSources.map((_, index) => index);
  let next = 0;
  const worker = async () => {
    while (next < indices.length) {
      const index = indices[next++];
      if (pending.has(index)) {
        continue;
      }
      const task = loadPhoto(index).catch(() => { }).finally(() => pending.delete(index));
      pending.set(index, task);
      await task;
    }
  };
  for (let i = 0; i < 3; i++) void worker();
}


// Downloads the real venue photographs into the local cache without changing the database.
export async function cacheVenuePhotos(onResult = () => {}) {
  let next = 0;
  let successes = 0;
  let failures = 0;

  async function worker() {
    while (next < venuePhotoSources.length) {
      const index = next++;
      try {
        await loadPhoto(index);
        successes++;
        onResult(index, true);
      } catch (error) {
        failures++;
        onResult(index, false, error.message);
      }
    }
  }

  await Promise.all([worker(), worker(), worker()]);
  return { total: venuePhotoSources.length, successes, failures };
}
