import express from 'express';
import cors from 'cors';
import dotenv from 'dotenv';
import { initDb } from './db';
import { authMiddleware } from './middleware/auth';
import usersRouter from './routes/users';
import marketsRouter from './routes/markets';
import betsRouter from './routes/bets';

dotenv.config();

const app = express();
const port = process.env.PORT || 3000;

// Initialize Database schema and seed data
initDb();

// Apply Global Middleware
app.use(cors({
  origin: '*', // Allow all origins for the wedding setting
  methods: ['GET', 'POST', 'PUT', 'DELETE'],
  allowedHeaders: ['Content-Type', 'Authorization', 'X-Admin-Token']
}));
app.use(express.json());
app.use(authMiddleware);

// API Routes
app.use('/api/users', usersRouter);
app.use('/api/markets', marketsRouter);
app.use('/api/bets', betsRouter);

// Basic health check route
app.get('/health', (req, res) => {
  res.json({ status: 'ok', time: new Date() });
});

// Start Server
app.listen(port, () => {
  console.log(`Backend server running on port ${port}`);
});
