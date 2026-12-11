import 'dotenv/config';
import express from 'express';
import http from 'http';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import { Server } from 'socket.io';

import connectDB from './config/db.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import socketMiddleware from './middleware/socketMiddleware.js';
import initSocket from './sockets/socketHandler.js';
import { seedDefaultSettings } from './controllers/settingsController.js';

// Route imports
import authRoutes from './routes/authRoutes.js';
import userRoutes from './routes/userRoutes.js';
import customerRoutes from './routes/customerRoutes.js';
import vehicleRoutes from './routes/vehicleRoutes.js';
import appointmentRoutes from './routes/appointmentRoutes.js';
import jobCardRoutes from './routes/jobCardRoutes.js';
import inventoryRoutes from './routes/inventoryRoutes.js';
import invoiceRoutes from './routes/invoiceRoutes.js';
import settingsRoutes from './routes/settingsRoutes.js';
import reportRoutes from './routes/reportRoutes.js';
import notificationRoutes from './routes/notificationRoutes.js';
import paymentRoutes from './routes/paymentRoutes.js';

// Connect to MongoDB, then initialise default settings.
// seedDefaultSettings uses $setOnInsert — it only inserts keys that don't
// already exist, so it is fully safe to run on every restart and will never
// overwrite real production data.
connectDB().then(() => {
  seedDefaultSettings();
}).catch(console.error);

const app = express();
const httpServer = http.createServer(app);

// ─── Socket.io Setup ───────────────────────────────────────────────────────
export const io = new Server(httpServer, {
  cors: { origin: process.env.CLIENT_URL, methods: ['GET', 'POST'], credentials: true },
});
initSocket(io);

// ─── Core Middleware ───────────────────────────────────────────────────────
app.use(helmet());
app.use(cors({ origin: process.env.CLIENT_URL, credentials: true }));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));
app.use(cookieParser());

// Attach io to every request (allows controllers to emit events)
app.use(socketMiddleware(io));

// ─── API Routes ───────────────────────────────────────────────────────────
app.use('/api/v1/auth', authRoutes);
app.use('/api/v1/users', userRoutes);
app.use('/api/v1/customers', customerRoutes);
app.use('/api/v1/vehicles', vehicleRoutes);
app.use('/api/v1/appointments', appointmentRoutes);
app.use('/api/v1/jobcards', jobCardRoutes);
app.use('/api/v1/inventory', inventoryRoutes);
app.use('/api/v1/invoices', invoiceRoutes);
app.use('/api/v1/settings', settingsRoutes);
app.use('/api/v1/reports', reportRoutes);
app.use('/api/v1/notifications', notificationRoutes);
app.use('/api/v1/payments', paymentRoutes);

// Health check
app.get('/api/v1/health', (_req, res) => {
  res.json({ status: 'OK', timestamp: new Date().toISOString() });
});

// ─── Error Handling ────────────────────────────────────────────────────────
app.use(notFound);
app.use(errorHandler);

export { httpServer };
export default app;
