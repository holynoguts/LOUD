import helmet from 'helmet';
import cors from 'cors';
import { rateLimit } from 'express-rate-limit';

const configuredOrigins = () => (process.env.ALLOWED_ORIGINS || '')
  .split(',').map(item => item.trim()).filter(Boolean);

export function originAllowed(origin, host) {
  if (!origin) {
    return true;
  }
  try {
    const parsed = new URL(origin);
    const sameHost = parsed.host === host;
    return sameHost || configuredOrigins().includes(parsed.origin);
  } catch {
    return false;
  }
}

export function applySecurity(app) {
  app.set('trust proxy', process.env.TRUST_PROXY === '1' ? 1 : false);
  app.use(helmet({ contentSecurityPolicy: false, crossOriginEmbedderPolicy: false }));
  app.use(cors({
    origin(origin, callback) {
      if (!origin || configuredOrigins().includes(origin)) {
        return callback(null, true);
      }
      return callback(null, false);
    },
    credentials: true,
    methods: ['GET', 'POST', 'PATCH', 'DELETE', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization']
  }));
  app.use('/api', rateLimit({
    windowMs: 15 * 60 * 1000,
    limit: 240,
    standardHeaders: 'draft-7',
    legacyHeaders: false
  }));
  app.use('/api/auth/login',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 12,
      standardHeaders: 'draft-7',
      legacyHeaders: false
    }));
  app.use('/api/auth/register',
    rateLimit({
      windowMs: 15 * 60 * 1000,
      limit: 8,
      standardHeaders: 'draft-7',
      legacyHeaders: false
    }));
}
