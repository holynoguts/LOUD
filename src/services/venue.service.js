import { prisma } from '../config/prisma.js';
import { notFound } from '../utils/ApiError.js';
export const venueService = {
  list: () => prisma.venue.findMany({ orderBy: [{ city: 'asc' }, { name: 'asc' }] }),
  async get(id) {
    const venue = await prisma.venue.findUnique({ where: { id } });
    if (!venue) {
      throw notFound('Площадка не найдена');
    }
    return venue;
  },
  create: (data) => prisma.venue.create({ data }),
};
