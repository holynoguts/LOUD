import { Router } from 'express';
import { prisma } from '../config/prisma.js';
import { requireAuth, requireAdmin } from '../services/auth.service.js';
import { asyncHandler } from '../utils/asyncHandler.js';
import { ApiError } from '../utils/ApiError.js';
import {
  textField,
  supportId,
  assertSupportAccess,
  validateCategory,
  validateStatus
} from '../services/support.service.js';
import { supportBotReply, supportBotIntent } from '../services/support-bot.service.js';
import { smtpAvailable, sendMail, supportReplyEmail } from '../services/mail.service.js';
const router = Router();
router.use(requireAuth);
const supportLanguage = value => ['ru', 'en', 'kk'].includes(value) ? value : 'ru';
const summaryInclude = {
  user: { select: { id: true, name: true, email: true } },
  _count: { select: { messages: true } }
};
const detailInclude = {
  user: { select: { id: true, name: true, email: true } },
  messages: {
    orderBy: [{ createdAt: 'asc' }, { id: 'asc' }],
    take: 100,
    include: { sender: { select: { id: true, name: true, role: true } } }
  }
};
router.get('/me',
  asyncHandler(async (req, res) => {
    const rows = await prisma.supportRequest.findMany({
      where: { userId: req.user.id, status: { not: 'RESOLVED' } },
      orderBy: { updatedAt: 'desc' },
      take: 100,
      include: summaryInclude
    });
    res.json(rows);
  }));
router.post('/requests',
  asyncHandler(async (req, res) => {
    const subject = textField(req.body?.subject, 'Тема', 5, 120);
    const message = textField(req.body?.message, 'Сообщение', 10, 2000);
    const category = validateCategory(req.body?.category || 'OTHER');
    const language = supportLanguage(req.body?.language);
    const open = await prisma.supportRequest.count({ where: { userId: req.user.id, status: { not: 'RESOLVED' } } });
    if (open >= 8) {
      throw new ApiError(429,
        'SUPPORT_LIMIT',
        'У вас уже есть 8 открытых обращений. Дождитесь ответа или продолжите переписку в существующем обращении.');
    }
    const needsHuman = supportBotIntent(message, category) === 'human';
    const request = await prisma.supportRequest.create({
      data: {
        userId: req.user.id,
        subject,
        category,
        status: needsHuman ? 'IN_PROGRESS' : 'OPEN',
        messages: {
          create: [
            { senderId: req.user.id, body: message },
            { isBot: true, body: supportBotReply(message, category, language) }
          ]
        }
      },
      include: detailInclude
    });
    res.status(201).json(request);
  }));
router.get('/admin',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const status = req.query.status ? validateStatus(String(req.query.status)) : null;
    const rows = await prisma.supportRequest.findMany({
      where: status ? { status } : {},
      include: summaryInclude,
      orderBy: [{ status: 'asc' }, { updatedAt: 'desc' }],
      take: 150
    });
    res.json(rows);
  }));
router.get('/requests/:id',
  asyncHandler(async (req, res) => {
    const id = supportId(req.params.id);
    const request = await prisma.supportRequest.findUnique({ where: { id }, include: detailInclude });
    assertSupportAccess(request, req.user);
    res.json(request);
  }));
router.post('/requests/:id/messages',
  asyncHandler(async (req, res) => {
    const id = supportId(req.params.id);
    const message = textField(req.body?.message, 'Сообщение', 2, 2000);
    const request = await prisma.supportRequest.findUnique({
      where: { id },
      select: {
        id: true,
        userId: true,
        status: true,
        subject: true,
        category: true,
        user: { select: { email: true, name: true } }
      }
    });
    assertSupportAccess(request, req.user);
    if (request.status === 'RESOLVED') {
      throw new ApiError(409, 'CHAT_CLOSED', 'Этот чат уже закрыт');
    }
    const count = await prisma.supportMessage.count({ where: { requestId: id } });
    const needsHuman = req.user.role !== 'ADMIN' && supportBotIntent(message, request.category) === 'human';
    if (count >= 100) {
      throw new ApiError(409, 'THREAD_LIMIT', 'В этом обращении достигнут лимит сообщений. Создайте новое обращение.');
    }
    const updated = await prisma.$transaction(async (tx) => {
      await tx.supportMessage.create({ data: { requestId: id, senderId: req.user.id, body: message } });
      if (req.user.role !== 'ADMIN' && request.status === 'OPEN' && count < 98) {
        await tx.supportMessage.create({
          data: {
            requestId: id,
            isBot: true,
            body: supportBotReply(message, request.category, supportLanguage(req.body?.language))
          }
        });
      }
      return tx.supportRequest.update({
        where: { id },
        data: {
          status: req.user.role === 'ADMIN' || needsHuman || request.status === 'IN_PROGRESS' ? 'IN_PROGRESS' : 'OPEN'
        },
        include: detailInclude
      });
    });
    if (req.user.role === 'ADMIN') {
      if (smtpAvailable()) {
        try {
          await sendMail({
            to: request.user.email,
            ...supportReplyEmail({ name: request.user.name, subject: request.subject, id, message })
          });
        }
        catch (error) {
          console.error('Не удалось отправить письмо поддержки:', error.message);
        }
      }
    }
    res.status(201).json(updated);
  }));
router.patch('/requests/:id/resolve',
  asyncHandler(async (req, res) => {
    const id = supportId(req.params.id);
    const request = await prisma.supportRequest.findUnique({ where: { id } });
    assertSupportAccess(request, req.user);
    if (request.status === 'RESOLVED') {
      return res.json(request);
    }
    const updated = await prisma.supportRequest.update({ where: { id }, data: { status: 'RESOLVED' } });
    res.json(updated);
  }));
router.patch('/admin/requests/:id/status',
  requireAdmin,
  asyncHandler(async (req, res) => {
    const id = supportId(req.params.id);
    const status = validateStatus(req.body?.status);
    const updated = await prisma.supportRequest.update({ where: { id }, data: { status }, include: detailInclude });
    res.json(updated);
  }));
export default router;
