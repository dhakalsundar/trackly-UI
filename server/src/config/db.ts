import mongoose from 'mongoose';
import { env } from './env';

/**
 * Connects Mongoose to MongoDB Atlas.
 *
 * A failed initial connection is non-fatal: the HTTP server stays up so that
 * `GET /api/health` can still report `dbState: "disconnected"`. Mongoose retries
 * in the background once a valid URI is reachable.
 */
export async function connectDb(): Promise<void> {
  mongoose.connection.on('connected', () => {
    console.log('✓ MongoDB connected');
  });
  mongoose.connection.on('error', (err: Error) => {
    console.error('✗ MongoDB error:', err.message);
  });
  mongoose.connection.on('disconnected', () => {
    console.warn('… MongoDB disconnected');
  });

  try {
    await mongoose.connect(env.MONGODB_URI, { serverSelectionTimeoutMS: 5000 });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error('✗ Initial MongoDB connection failed (server will stay up):', message);
  }
}

export async function disconnectDb(): Promise<void> {
  await mongoose.connection.close();
}
