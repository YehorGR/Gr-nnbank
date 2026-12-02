import { randomBytes, randomUUID } from 'node:crypto';
import bcrypt from 'bcryptjs';
import jwt from 'jsonwebtoken';
import { jwtSecret, sessionLifetimeSeconds } from '../config/authConfig.js';
import { findUser, isValidPassword, normalizeUsername, passwordCost } from '../database/users.js';
import { createSession, removeSession } from '../database/sessions.js';

const unknownUserHash = bcrypt.hashSync(randomBytes(32).toString('hex'), passwordCost);
const invalidCredentials = { error: 'Feil brukernavn eller passord.' };

export async function login(request, response) {
  const username = normalizeUsername(request.body?.username);
  const password = request.body?.password;
  if (!username || !isValidPassword(password)) {
    return response.status(400).json({ error: 'Oppgi et gyldig brukernavn og passord.' });
  }

  const account = findUser.get(username);
  const verified = await bcrypt.compare(password, account?.password_hash ?? unknownUserHash);
  if (!account || !verified) return response.status(401).json(invalidCredentials);

  const now = Math.floor(Date.now() / 1000);
  const sessionId = randomUUID();
  const token = jwt.sign({ iat: now }, jwtSecret, {
    algorithm: 'HS256',
    subject: String(account.id),
    jwtid: sessionId,
    expiresIn: sessionLifetimeSeconds
  });
  const saved = createSession({
    id: sessionId,
    userId: account.id,
    passwordHash: account.password_hash,
    expiresAt: now + sessionLifetimeSeconds
  }, now);
  if (!saved) return response.status(401).json(invalidCredentials);

  const user = { id: account.id, username: account.username, role: account.role };
  return response.json({ token, user });
}

export function getIdentity(request, response) {
  return response.json({ user: request.user });
}

export function logout(request, response) {
  removeSession(request.sessionId, request.user.id);
  return response.status(204).end();
}

// login bruker også bcrypt ved ukjent brukernavn. Klienten får samme svar som ved feil passord.
// logout fjerner økten i SQLite. Tokenet kan dermed ikke brukes igjen etter utlogging.
