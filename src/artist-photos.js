import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { artistProfiles } from '../public/profiles.js';

const photoDir = join(process.cwd(), '.artist-cache');
const byKey = new Map(artistProfiles.map(artist => [artist.key, artist.photo]));
const allowedHosts = new Set(
  [...byKey.values()].filter(Boolean).map(url => new URL(url).hostname)
);
allowedHosts.add('wsrv.nl');
allowedHosts.add('images.weserv.nl');
const allowedTypes = new Set(['image/jpeg', 'image/png', 'image/webp', 'image/avif']);
const pending = new Map();

async function fetchSinglePhoto(url) {
  let location = url;

  for (let count = 0; count < 3; count++) {
    const target = new URL(location);
    if (target.protocol !== 'https:' || !allowedHosts.has(target.hostname)) {
      throw new Error('Недопустимый адрес изображения');
    }

    const response = await fetch(target, {
      redirect: 'manual',
      signal: AbortSignal.timeout(7000),
      headers: { Accept: 'image/avif,image/webp,image/jpeg,image/png' }
    });

    if (response.status >= 300 && response.status < 400) {
      const next = response.headers.get('location');
      if (!next) {
        throw new Error('Недопустимое перенаправление');
      }
      location = new URL(next, target).href;
      continue;
    }

    if (!response.ok) {
      throw new Error('Изображение недоступно');
    }
    const type = response.headers.get('content-type')?.split(';')[0].trim();
    if (!allowedTypes.has(type)) {
      throw new Error('Неподдерживаемый формат');
    }

    const maxSize = 6 * 1024 * 1024;
    if (Number(response.headers.get('content-length') || 0) > maxSize) {
      throw new Error('Слишком большое изображение');
    }

    const parts = [];
    let size = 0;
    for await (const part of response.body) {
      size += part.length;
      if (size > maxSize) {
        throw new Error('Слишком большое изображение');
      }
      parts.push(part);
    }

    if (!size) {
      throw new Error('Пустое изображение');
    }
    return { image: Buffer.concat(parts), type };
  }

  throw new Error('Слишком много перенаправлений');
}

async function fetchPhoto(url) {
  const sources = [
    url,
    `https://wsrv.nl/?url=${encodeURIComponent(url)}&w=1000&output=webp`
  ];
  let lastError;
  for (const source of sources) {
    try {
      return await fetchSinglePhoto(source);
    } catch (error) {
      lastError = error;
    }
  }
  throw lastError;
}

async function readPhoto(key) {
  const dataPath = join(photoDir, `${key}.bin`);
  const typePath = join(photoDir, `${key}.txt`);

  try {
    const [image, type] = await Promise.all([
      readFile(dataPath),
      readFile(typePath, 'utf8')
    ]);
    if (allowedTypes.has(type)) {
      return { image, type };
    }
  } catch {
  }

  const photo = await fetchPhoto(byKey.get(key));
  await mkdir(photoDir, { recursive: true });
  await Promise.all([
    writeFile(dataPath, photo.image),
    writeFile(typePath, photo.type)
  ]);
  return photo;
}

export async function artistPhotoRequest(req, res) {
  const key = String(req.params.key || '');
  if (!/^[a-z0-9-]{1,60}$/.test(key) || !byKey.has(key)) {
    return res.sendStatus(404);
  }

  if (!pending.has(key)) {
    pending.set(key, readPhoto(key).finally(() => pending.delete(key)));
  }

  try {
    const { image, type } = await pending.get(key);
    res.set('Cache-Control', 'public, max-age=604800');
    res.type(type).send(image);
  } catch {
    res.set('Cache-Control', 'no-store');
    res.sendStatus(404);
  }
}

export function warmArtistPhotos() {
  const keys = [...byKey.keys()];
  let next = 0;

  async function worker() {
    while (next < keys.length) {
      const key = keys[next++];
      if (pending.has(key)) {
        continue;
      }
      const download = readPhoto(key)
        .catch(() => null)
        .finally(() => pending.delete(key));
      pending.set(key, download);
      await download;
    }
  }

  for (let i = 0; i < 4; i++) void worker();
}
