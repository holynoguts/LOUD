import 'dotenv/config';
import { app } from './app.js';
import { prisma } from './config/prisma.js';
import { warmVenuePhotos } from './venue-photos.js';
import { warmArtistPhotos } from './artist-photos.js';

const port = Number(process.env.PORT || 3000);

const server = app.listen(port, () => {
  console.log(`LOUD! запущен: http://localhost:${port}`);
  warmVenuePhotos();
  warmArtistPhotos();
});

async function shutdown() {
  server.close(async () => {
    await prisma.$disconnect();
    process.exit(0);
  });
}

process.on('SIGINT', shutdown);
process.on('SIGTERM', shutdown);
