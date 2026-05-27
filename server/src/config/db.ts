/**
 * @file db.ts
 * @description Mongoose connection utility.
 * Handles initial connection, error events, and graceful process termination.
 * Call `connectDB()` once at server startup (in index.ts).
 */

import mongoose from 'mongoose';

// ─── Connection Options ────────────────────────────────────────────────────────
// Mongoose 7+ uses the new Server Discovery and Monitoring engine by default.
// We keep the options object explicit for clarity and future tuning.
const MONGOOSE_OPTIONS: mongoose.ConnectOptions = {
  // Maximum number of sockets the connection pool will hold open.
  maxPoolSize: 10,
  // How long (ms) to wait before a socket times out on send / receive.
  serverSelectionTimeoutMS: 5_000,
  // The time (ms) driver waits before killing and replacing a socket.
  socketTimeoutMS: 45_000,
};

// ─── Connection State Tracking ────────────────────────────────────────────────
// Caches the connection promise so hot-reloads (Next.js / ts-node-dev)
// don't open a new connection on every file change.
let isConnected = false;

/**
 * Establishes a connection to MongoDB via Mongoose.
 * Safe to call multiple times — will skip if already connected.
 */
export const connectDB = async (): Promise<void> => {
  if (isConnected) {
    console.log('⚡ [DB] Reusing existing MongoDB connection.');
    return;
  }

  const uri = process.env.MONGODB_URI;

  if (!uri) {
    // Hard fail at startup — no URI means the server is misconfigured.
    throw new Error(
      '❌ [DB] MONGODB_URI is not defined in environment variables. ' +
        'Add it to your server/.env file.'
    );
  }

  try {
    await mongoose.connect(uri, MONGOOSE_OPTIONS);
    isConnected = true;
    console.log(`✅ [DB] MongoDB connected: ${mongoose.connection.host}`);
  } catch (error) {
    console.error('❌ [DB] Initial connection failed:', error);
    // Exit the process — the server cannot run without a DB.
    process.exit(1);
  }
};

// ─── Mongoose Event Listeners ──────────────────────────────────────────────────
// These fire after the initial connection is established and cover
// network drops, replica-set failovers, etc.

mongoose.connection.on('connected', () => {
  console.log('🟢 [DB] Mongoose connection open.');
});

mongoose.connection.on('error', (err: Error) => {
  console.error('🔴 [DB] Mongoose connection error:', err.message);
});

mongoose.connection.on('disconnected', () => {
  console.warn('🟡 [DB] Mongoose disconnected. Attempting to reconnect…');
  isConnected = false;
});

// ─── Graceful Shutdown ─────────────────────────────────────────────────────────
// Ensures open cursors / transactions are closed before the process exits.
// Covers SIGINT (Ctrl+C), SIGTERM (Docker / Kubernetes stop), and nodemon restarts.

const gracefulShutdown = async (signal: string): Promise<void> => {
  console.log(`\n🛑 [DB] ${signal} received. Closing Mongoose connection…`);
  await mongoose.connection.close();
  console.log('🔒 [DB] Mongoose connection closed. Exiting process.');
  process.exit(0);
};

process.on('SIGINT', () => gracefulShutdown('SIGINT'));
process.on('SIGTERM', () => gracefulShutdown('SIGTERM'));
// nodemon sends SIGUSR2 for restarts
process.once('SIGUSR2', async () => {
  await mongoose.connection.close();
  process.kill(process.pid, 'SIGUSR2');
});

export default connectDB;
