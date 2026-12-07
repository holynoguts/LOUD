import { randomBytes, createHash, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { prisma } from '../config/prisma.js';
import { createAccessToken, verifyAccessToken } from './token.service.js';
import { ApiError, badRequest } from '../utils/ApiError.js';
const scrypt = promisify(scryptCb);
export const SESSION_NAME = 'loud_session';
export const publicUser = user => ({
  id: user.id,
  name: user.name,
  email: user.email,
  role: user.role
});
export const normalizeEmail = value => {
  const email = String(value || '').trim().toLowerCase();
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email) || email.length > 254) {
    throw badRequest('Укажи корректный email');
  }
  return email;
};
export const validateName = value => {
  const name = String(value || '').trim();
  if (name.length < 2 || name.length > 120) {
    throw badRequest('Имя должно быть от 2 до 120 символов');
  }
  return name;
};
export const validatePassword = value => {
  if (typeof value !== 'string' || value.length < 10 || value.length > 128) {
    throw badRequest('Пароль должен содержать от 10 до 128 символов');
  }
  return value;
};
export async function hashPassword(password) {
  const salt = randomBytes(16).toString('hex');
  const key = await scrypt(password, salt, 64);
  return `scrypt:${salt}:${key.toString('hex')}`;
}
export async function passwordMatches(password, encoded) {
  if (typeof password !== 'string' || password.length > 128) {
    return false;
  }
  const [algo, salt, hex] = String(encoded).split(':');
  if (algo !== 'scrypt' || !salt || !/^[0-9a-f]{128}$/.test(hex)) {
    return false;
  }
  const actual = await scrypt(password, salt, 64);
  return timingSafeEqual(Buffer.from(hex, 'hex'), actual);
}
const tokenHash = token => createHash('sha256').update(token).digest('hex');
const cookieParts = (token, secure, maxAge) => [
  `${SESSION_NAME}=${encodeURIComponent(token)}`,
  'HttpOnly',
  'SameSite=Lax',
  'Path=/',
  ...(secure ? ['Secure'] : []),
  `Max-Age=${maxAge}`
].join('; ');
export const setSessionCookie = (res, token, req) => res.set('Set-Cookie',
  cookieParts(token, req.secure || req.headers['x-forwarded-proto'] === 'https', 60 * 60 * 24 * 14));
export const clearSessionCookie = (res, req) => res.set('Set-Cookie', cookieParts('', req.secure, 0));
export async function issueSession(userId) {
  const token = createAccessToken(userId);
  const expiresAt = new Date(Date.now() + 14 * 24 * 60 * 60 * 1000);
  await prisma.userSession.create({ data: { userId, tokenHash: tokenHash(token), expiresAt } });
  return token;
}
export function cookieToken(req) {
  const value = (req.headers.cookie || '').split(';').map(x => x.trim()).find(x => x.startsWith(SESSION_NAME + '='));
  if (!value) {
    return null;
  }
  try {
    return decodeURIComponent(value.slice(SESSION_NAME.length + 1));
  }
  catch {
    return null;
  }
}
export async function findSession(req) {
  const header = req.headers.authorization || '';
  const bearer = /^Bearer (\S+)$/i.exec(header)?.[1];
  const token = bearer || cookieToken(req);
  if (!token || token.length > 2048 || (token.includes('.') && !verifyAccessToken(token))) {
    return null;
  }
  const session = await prisma.userSession.findUnique({ where: { tokenHash: tokenHash(token) }, include: { user: true } });
  return session && session.expiresAt > new Date() ? session : null;
}
export async function deleteSession(req) {
  const bearer = /^Bearer (\S+)$/i.exec(req.headers.authorization || '')?.[1];
  const tokens = [cookieToken(req), bearer].filter(Boolean);
  for (const token of new Set(tokens)) {
    await prisma.userSession.deleteMany({ where: { tokenHash: tokenHash(token) } });
  }
}
export function requireAuth(req, res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'LOGIN_REQUIRED', 'Войдите в аккаунт'));
  }
  next();
}
export function requireAdmin(req, res, next) {
  if (!req.user) {
    return next(new ApiError(401, 'LOGIN_REQUIRED', 'Войдите в аккаунт организатора'));
  }
  if (req.user.role !== 'ADMIN') {
    return next(new ApiError(403, 'ACCESS_DENIED', 'Недостаточно прав'));
  }
  next();
}
const attempts = new Map();
export function rateLimitLogin(req) {
  const key = `${req.ip}:${String(req.body?.email || '').slice(0, 254).toLowerCase()}`;
  const entry = attempts.get(key);
  if (entry && entry.until > Date.now() && entry.count >= 8) {
    throw new ApiError(429, 'TOO_MANY_ATTEMPTS', 'Слишком много попыток входа. Попробуйте позже');
  }
  return {
    fail: () => {
      const old = attempts.get(key);
      const count = old && old.until > Date.now() ? old.count + 1 : 1;
      attempts.set(key, { count, until: Date.now() + 15 * 60 * 1000 });
    },
    success: () => attempts.delete(key)
  };
}
