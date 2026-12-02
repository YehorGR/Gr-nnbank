import { randomBytes } from 'node:crypto';

const configuredSecret = process.env.JWT_SECRET;
if (
  (process.env.NODE_ENV === 'production' || configuredSecret !== undefined) &&
  Buffer.byteLength(configuredSecret ?? '', 'utf8') < 32
) {
  throw new Error('JWT_SECRET må inneholde minst 32 byte.');
}

export const jwtSecret = configuredSecret ?? randomBytes(32);
export const sessionLifetimeSeconds = 8 * 60 * 60;

// jwtSecret er midlertidig ved lokal oppstart uten miljøvariabel. En omstart gjør da gamle tokens ugyldige.
