import express from 'express';
import cors from 'cors';
import { existsSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import authRoutes from './routes/authRoutes.js';
import ticketRoutes from './routes/ticketRoutes.js';
import { errorHandler } from './middleware/errorHandler.js';
import { seedDemoUsers } from './database/users.js';

const app = express();

if (process.env.HELPDESK_DEMO_ACCOUNTS === '1') seedDemoUsers();

app.disable('x-powered-by');
app.use(cors({ origin: process.env.CLIENT_ORIGIN || 'http://localhost:5173' }));
app.use('/api', (_request, response, next) => {
  response.set('Cache-Control', 'no-store');
  next();
});
app.use(express.json({ limit: '32kb' }));

app.get('/api/health', (_request, response) => response.json({ status: 'ok' }));
app.use('/api/auth', authRoutes);
app.use('/api/tickets', ticketRoutes);
app.use('/api', (_request, response) => response.status(404).json({ error: 'API-adressen ble ikke funnet.' }));

const sourceFolder = dirname(fileURLToPath(import.meta.url));
const frontendBuildFolder = join(sourceFolder, '..', '..', 'client', 'dist');
if (existsSync(frontendBuildFolder)) app.use(express.static(frontendBuildFolder));

app.use(errorHandler);

export default app;

// I produksjon leverer Express både API-et og React-bygg fra samme adresse.
// Ved utvikling kjører Vite frontend og videresender API-kall til Express.
