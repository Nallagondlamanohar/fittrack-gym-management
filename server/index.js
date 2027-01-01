import fs from 'node:fs';
import path from 'node:path';
import express from 'express';
import cors from 'cors';
import { initSchema } from './db.js';
import { seedDatabase } from './seed.js';
import { getUserFromToken, extractToken } from './auth.js';
import { addSseClient } from './events.js';

import authRoutes from './routes/auth.js';
import coachesRoutes from './routes/coaches.js';
import clientsRoutes from './routes/clients.js';
import workoutsRoutes from './routes/workouts.js';
import dietsRoutes from './routes/diets.js';
import assessmentsRoutes from './routes/assessments.js';
import progressRoutes from './routes/progress.js';
import systemRoutes from './routes/system.js';

initSchema();
seedDatabase({ reset: false });

const app = express();
const PORT = Number(process.env.PORT) || 4000;

app.use(cors());
app.use(express.json({ limit: '5mb' }));

// Health check
app.get('/api/health', (_req, res) => {
  res.json({ status: 'ok', service: 'FitTrack API', timestamp: new Date().toISOString() });
});

// Real-time Server-Sent Events stream (authenticated)
app.get('/api/events', (req, res) => {
  const token = extractToken(req);
  const user = getUserFromToken(token);
  if (!user) {
    return res.status(401).json({ error: 'Unauthorized SSE connection' });
  }

  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache, no-transform');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders();

  res.write(`event: connected\ndata: ${JSON.stringify({ userId: user.id, role: user.role })}\n\n`);
  const remove = addSseClient(res, user);

  req.on('close', () => {
    remove();
    res.end();
  });
});

// API Routes
app.use('/api/auth', authRoutes);
app.use('/api/coaches', coachesRoutes);
app.use('/api/clients', clientsRoutes);
app.use('/api/workouts', workoutsRoutes);
app.use('/api/diets', dietsRoutes);
app.use('/api/assessments', assessmentsRoutes);
app.use('/api/progress', progressRoutes);
app.use('/api', systemRoutes);

// Serve built frontend in production
const distDir = path.resolve(process.cwd(), 'dist');
if (fs.existsSync(distDir)) {
  app.use(express.static(distDir));
  app.get(/^(?!\/api).*/, (_req, res) => {
    res.sendFile(path.join(distDir, 'index.html'));
  });
}

// Global error handler
app.use((err, _req, res, _next) => {
  console.error('API Error:', err);
  res.status(500).json({ error: 'Internal server error.' });
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`FitTrack backend running on http://0.0.0.0:${PORT}`);
});
