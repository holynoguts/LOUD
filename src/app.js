import express from 'express';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { prisma } from './config/prisma.js';
import artistRoutes from './routes/artist.routes.js';
import venueRoutes from './routes/venue.routes.js';
import eventRoutes from './routes/event.routes.js';
import productRoutes from './routes/product.routes.js';
import bookingRoutes from './routes/booking.routes.js';
import purchaseRoutes from './routes/purchase.routes.js';
import ticketRoutes from './routes/ticket.routes.js';
import authRoutes from './routes/auth.routes.js';
import adminRoutes from './routes/admin.routes.js';
import fansRoutes from './routes/fans.routes.js';
import refundsRoutes from './routes/refunds.routes.js';
import festivalRoutes from './routes/festival.routes.js';
import supportRoutes from './routes/support.routes.js';
import uploadRoutes from './routes/upload.routes.js';
import cardRoutes from './routes/card.routes.js';
import cartRoutes from './routes/cart.routes.js';
import { ticketController } from './controllers/ticket.controller.js';
import { applySecurity, originAllowed } from './middleware/security.js';
import { findSession } from './services/auth.service.js';
import { ApiError } from './utils/ApiError.js';
import { asyncHandler } from './utils/asyncHandler.js';
import { errorHandler, notFoundRoute } from './middleware/errorHandler.js';
import { venuePhotoRequest } from './venue-photos.js';
import { artistPhotoRequest } from './artist-photos.js';

export const app = express();
app.disable('x-powered-by');
applySecurity(app);

function checkRequestOrigin(req, res, next) {
  res.set('X-Content-Type-Options', 'nosniff');
  res.set('Referrer-Policy', 'same-origin');
  res.set('X-Frame-Options', 'DENY');

  const isReadOnlyRequest = ['GET', 'HEAD', 'OPTIONS'].includes(req.method);
  const origin = req.get('Origin');

  if (!isReadOnlyRequest && origin) {
    try {
      if (!originAllowed(origin, req.get('host'))) {
        throw new Error('origin mismatch');
      }
    } catch {
      return next(new ApiError(403, 'ORIGIN_DENIED', 'Недопустимый источник запроса'));
    }
  }

  next();
}

function disableApiCache(req, res, next) {
  res.set('Cache-Control', 'private, no-store');
  next();
}

async function attachUser(req, res, next) {
  const session = await findSession(req);
  req.user = session?.user || null;
  next();
}

async function checkHealth(req, res) {
  await prisma.$queryRaw`SELECT 1`;
  res.json({ status: 'ok', service: 'LOUD! API' });
}

app.use('/api/fans/tickets', express.json({ limit: '4mb' }));
app.use('/api/admin/posters', express.json({ limit: '6mb' }));
app.use(express.json({ limit: '100kb' }));
app.use(checkRequestOrigin);
app.use('/api', disableApiCache);
app.use('/api', asyncHandler(attachUser));

app.get('/venue-photo/:id', venuePhotoRequest);
app.get('/artist-photo/:key', artistPhotoRequest);
app.get('/api/health', asyncHandler(checkHealth));

app.use('/api/auth', authRoutes);
app.use('/api/admin/posters', uploadRoutes);
app.use('/api/cards', cardRoutes);
app.use('/api/cart', cartRoutes);
app.use('/api/admin', adminRoutes);
app.use('/api/fans', fansRoutes);
app.use('/api/refunds', refundsRoutes);
app.use('/api/festival', festivalRoutes);
app.use('/api/support', supportRoutes);
app.use('/api/artists', artistRoutes);
app.use('/api/venues', venueRoutes);
app.use('/api/events', eventRoutes);
app.use('/api/products', productRoutes);
app.use('/api/bookings', bookingRoutes);
app.use('/api/purchases', purchaseRoutes);
app.use('/api/tickets', ticketRoutes);
app.get('/verify/:code', asyncHandler(ticketController.verify));

const publicDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public');
app.use(express.static(publicDir, { index: 'index.html', maxAge: 0 }));

app.use(notFoundRoute);
app.use(errorHandler);
