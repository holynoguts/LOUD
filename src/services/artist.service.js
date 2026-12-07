import { prisma } from '../config/prisma.js';
import { notFound } from '../utils/ApiError.js';
export const artistService = {
  list: () => prisma.artist.findMany({ orderBy: { name: 'asc' } }),
  async get(id) {
    const artist = await prisma.artist.findUnique({ where: { id } });
    if (!artist) {
      throw notFound('Исполнитель не найден');
    }
    return artist;
  },
  create: (data) => prisma.artist.create({ data }),
};
