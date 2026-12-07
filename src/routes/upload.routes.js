import { Router } from 'express';
import { randomUUID } from 'node:crypto';
import { mkdir, writeFile } from 'node:fs/promises';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { requireAdmin } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { badRequest } from '../utils/ApiError.js';
const router = Router();
router.use(requireAdmin);
const output = join(dirname(fileURLToPath(import.meta.url)), '../../public/posters/uploads');
const mimetypes = {
  'image/jpeg': 'jpg',
  'image/png': 'png',
  'image/webp': 'webp'
};
function validImage(buffer, mime) {
  if (mime === 'image/jpeg') {
    return buffer[0] === 255 && buffer[1] === 216 && buffer[2] === 255;
  }
  if (mime === 'image/png') {
    return buffer.subarray(0, 8).equals(Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]));
  }
  if (mime === 'image/webp') {
    return buffer.toString('ascii', 0, 4) === 'RIFF' && buffer.toString('ascii', 8, 12) === 'WEBP';
  }
  return false;
}
router.post('/',
  asyncHandler(async (req, res) => {
    const match = /^data:(image\/(?:png|jpeg|webp));base64,([A-Za-z0-9+/=]+)$/.exec(String(req.body?.dataUrl || ''));
    if (!match) {
      throw badRequest('Загрузите изображение JPEG, PNG или WebP');
    }
    const image = Buffer.from(match[2], 'base64');
    if (!image.length || image.length > 4 * 1024 * 1024 || !validImage(image, match[1])) {
      throw badRequest('Неверный файл изображения или размер более 4 МБ');
    }
    const filename = `${randomUUID()}.${mimetypes[match[1]]}`;
    await mkdir(output, { recursive: true });
    await writeFile(join(output, filename), image, { flag: 'wx' });
    res.status(201).json({ posterUrl: `/posters/uploads/${filename}` });
  }));
export default router;
