import { createHmac, randomUUID, timingSafeEqual } from 'node:crypto';

const encode = value => Buffer.from(JSON.stringify(value)).toString('base64url');

function signingSecret() {
  const secret = process.env.JWT_SECRET;
  if (!secret || Buffer.byteLength(secret) < 32) {
    throw new Error('JWT_SECRET должен содержать не меньше 32 символов. Добавьте его в .env');
  }
  return secret;
}

export function createAccessToken(userId) {
  const now = Math.floor(Date.now() / 1000);
  const header = encode({ typ: 'JWT', alg: 'HS256' });
  const payload = encode({
    iss: 'LOUD!',
    sub: String(userId),
    jti: randomUUID(),
    iat: now,
    exp: now + 14 * 86400
  });
  const body = `${header}.${payload}`;
  const signature = createHmac('sha256', signingSecret()).update(body).digest('base64url');
  return `${body}.${signature}`;
}

export function verifyAccessToken(token) {
  if (typeof token !== 'string' || token.length > 2048) {
    return null;
  }
  const parts = token.split('.');
  if (parts.length !== 3) {
    return null;
  }
  try {
    const header = JSON.parse(Buffer.from(parts[0], 'base64url').toString());
    if (header.alg !== 'HS256' || header.typ !== 'JWT') {
      return null;
    }
    const actual = createHmac('sha256', signingSecret()).update(`${parts[0]}.${parts[1]}`).digest();
    const given = Buffer.from(parts[2], 'base64url');
    if (given.length !== actual.length || !timingSafeEqual(actual, given)) {
      return null;
    }
    const payload = JSON.parse(Buffer.from(parts[1], 'base64url').toString());
    const now = Math.floor(Date.now() / 1000);
    if (payload.iss !== 'LOUD!' || !Number.isSafeInteger(Number(payload.sub)) ||
      !Number.isInteger(payload.exp) || payload.exp <= now ||
      !Number.isInteger(payload.iat) || payload.iat > now + 60) {
      return null;
    }
    return payload;
  } catch {
    return null;
  }
}
