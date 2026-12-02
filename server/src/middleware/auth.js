import jwt from 'jsonwebtoken';
import { jwtSecret } from '../config/authConfig.js';
import { getSessionUser } from '../database/sessions.js';

export function requireUser(request, response, next) {
  const authorization = request.get('Authorization') ?? '';
  const token = /^Bearer ([^\s]+)$/i.exec(authorization)?.[1];
  if (!token) return response.status(401).json({ error: 'Du må logge inn.' });

  let payload;
  try {
    payload = jwt.verify(token, jwtSecret, { algorithms: ['HS256'] });
  } catch {
    return response.status(401).json({ error: 'Økten er utløpt eller ugyldig. Logg inn på nytt.' });
  }

  const userId = Number(payload.sub);
  if (!Number.isSafeInteger(userId) || userId < 1 || typeof payload.jti !== 'string') {
    return response.status(401).json({ error: 'Økten er utløpt eller ugyldig. Logg inn på nytt.' });
  }
  const user = getSessionUser(payload.jti, userId, Math.floor(Date.now() / 1000));
  if (!user) return response.status(401).json({ error: 'Økten er utløpt eller ugyldig. Logg inn på nytt.' });

  request.user = user;
  request.sessionId = payload.jti;
  return next();
}

export function requireAdmin(request, response, next) {
  if (request.user.role !== 'admin') {
    return response.status(403).json({ error: 'Du har ikke tilgang til denne handlingen.' });
  }
  return next();
}

// requireUser validerer både signaturen og økten. Rollen leses fra databasen ved hver forespørsel.
