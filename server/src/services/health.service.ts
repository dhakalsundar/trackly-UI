import mongoose from 'mongoose';

const DB_STATES: Record<number, string> = {
  0: 'disconnected',
  1: 'connected',
  2: 'connecting',
  3: 'disconnecting',
};

export interface HealthStatus {
  status: 'ok' | 'degraded';
  dbState: string;
  uptime: number;
}

/** Reports process uptime and the live Mongoose connection state. */
export function getHealthStatus(): HealthStatus {
  const readyState = mongoose.connection.readyState;
  return {
    status: readyState === 1 ? 'ok' : 'degraded',
    dbState: DB_STATES[readyState] ?? 'unknown',
    uptime: Math.floor(process.uptime()),
  };
}
