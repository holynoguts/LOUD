import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { ApiError } from '../utils/ApiError.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import {
  publicUser,
  normalizeEmail,
  validateName,
  validatePassword,
  passwordMatches,
  hashPassword,
  issueSession,
  setSessionCookie,
  clearSessionCookie,
  deleteSession,
  requireAuth,
  rateLimitLogin
} from '../services/auth.service.js';

const router = Router();

async function register(req, res) {
  const email = normalizeEmail(req.body?.email);
  const name = validateName(req.body?.name);
  const password = validatePassword(req.body?.password);

  const existingUser = await prisma.user.findUnique({
    where: { email },
    select: { id: true }
  });
  if (existingUser) {
    throw new ApiError(409, 'EMAIL_EXISTS', 'Этот email уже зарегистрирован');
  }

  const user = await prisma.user.create({
    data: { email, name, passwordHash: await hashPassword(password) }
  });
  const token = await issueSession(user.id);
  setSessionCookie(res, token, req);

  res.status(201).json({ user: publicUser(user), accessToken: token });
}

async function login(req, res) {
  const loginAttempt = rateLimitLogin(req);
  const email = normalizeEmail(req.body?.email);
  const password = req.body?.password;

  if (typeof password !== 'string') {
    throw new ApiError(400, 'VALIDATION_ERROR', 'Укажи пароль');
  }

  const user = await prisma.user.findUnique({ where: { email } });
  const correctPassword = user && await passwordMatches(password, user.passwordHash);

  if (!correctPassword) {
    loginAttempt.fail();
    throw new ApiError(401, 'INVALID_CREDENTIALS', 'Неверный email или пароль');
  }

  loginAttempt.success();
  const token = await issueSession(user.id);
  setSessionCookie(res, token, req);
  res.json({ user: publicUser(user), accessToken: token });
}

async function logout(req, res) {
  await deleteSession(req);
  clearSessionCookie(res, req);
  res.json({ ok: true });
}

function currentUser(req, res) {
  res.json({ user: req.user ? publicUser(req.user) : null });
}

async function myBookings(req, res) {
  const bookings = await prisma.booking.findMany({
    where: { userId: req.user.id },
    include: {
      event: {
        include: {
          artist: true,
          venue: true,
          performers: { include: { artist: true } }
        }
      },
      tickets: { orderBy: { serial: 'asc' } }
    },
    orderBy: { createdAt: 'desc' }
  });

  const myOrders = bookings.map(booking => ({
    ...booking,
    tickets: booking.tickets.filter(ticket => (
      (ticket.ownerUserId ?? booking.userId) === req.user.id
    ))
  }));

  res.set('Cache-Control', 'no-store');
  res.json(myOrders);
}

async function updateProfile(req, res) {
  const name = validateName(req.body?.name);
  const user = await prisma.user.update({
    where: { id: req.user.id },
    data: { name }
  });
  res.json({ user: publicUser(user) });
}

router.post('/register', asyncHandler(register));
router.post('/login', asyncHandler(login));
router.post('/logout', asyncHandler(logout));
router.get('/me', asyncHandler(currentUser));
router.get('/me/bookings', requireAuth, asyncHandler(myBookings));
router.patch('/me', requireAuth, asyncHandler(updateProfile));

export default router;
