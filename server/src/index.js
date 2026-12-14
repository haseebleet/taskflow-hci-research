import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { getDbMode, initDatabase } from './config/db.js';
import { seedDefaults } from './db/seed.js';
import { errorHandler, notFoundHandler } from './middleware/errorHandler.js';
import authRoutes from './routes/auth.routes.js';
import tasksRoutes from './routes/tasks.routes.js';
import expertiseRoutes from './routes/expertise.routes.js';
import experimentRoutes from './routes/experiment.routes.js';
import questionnairesRoutes from './routes/questionnaires.routes.js';
import researcherRoutes from './routes/researcher.routes.js';

const app = express();
const PORT = Number(process.env.PORT) || 5000;
const CLIENT_ORIGIN = process.env.CLIENT_ORIGIN || 'http://localhost:5173';

app.use(
  cors({
    origin: [CLIENT_ORIGIN, 'http://localhost:5173', 'http://127.0.0.1:5173'],
    credentials: true,
  })
);
app.use(express.json({ limit: '1mb' }));

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    service: 'TaskFlow HCI Research API',
    databaseMode: getDbMode(),
    timestamp: new Date().toISOString(),
  });
});

app.use('/api/auth', authRoutes);
app.use('/api/tasks', tasksRoutes);
app.use('/api/expertise', expertiseRoutes);
app.use('/api/experiment', experimentRoutes);
app.use('/api/questionnaires', questionnairesRoutes);
app.use('/api/researcher', researcherRoutes);

app.use(notFoundHandler);
app.use(errorHandler);

async function start() {
  await initDatabase();
  await seedDefaults();
  app.listen(PORT, () => {
    console.log(`[TaskFlow API] Running on http://localhost:${PORT} (DB: ${getDbMode()})`);
  });
}

start().catch((err) => {
  console.error('[TaskFlow API] Failed to start:', err);
  process.exit(1);
});
