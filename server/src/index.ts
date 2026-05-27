/**
 * @file index.ts
 * @description Server entry point.
 * Loads environment variables, connects to MongoDB, then starts Express.
 */

import 'dotenv/config';
import createApp from './app';
import { connectDB } from './config/db';

const PORT = process.env.PORT || 5000;

const startServer = async (): Promise<void> => {
  // 1. Connect to MongoDB before accepting any requests.
  await connectDB();

  // 2. Create the Express app (middleware + routes).
  const app = createApp();

  // 3. Start listening.
  app.listen(PORT, () => {
    console.log(
      `🚀 [Server] Anti-Gravity API running on http://localhost:${PORT} in ${process.env.NODE_ENV || 'development'} mode`
    );
  });
};

startServer().catch((error) => {
  console.error('❌ [Server] Failed to start:', error);
  process.exit(1);
});
