import type { Server as HttpServer } from 'node:http';
import { Server as SocketIOServer } from 'socket.io';
import { env } from '../config/env';
import { type NotificationDocument } from '../models';
import { ACCESS_COOKIE } from './cookies';
import { verifyAccessToken } from './token';

interface SocketUser {
  id: string;
  role: string;
}

let io: SocketIOServer | null = null;

function parseCookies(header?: string): Record<string, string> {
  if (!header) return {};
  return header.split(';').reduce<Record<string, string>>((acc, part) => {
    const [rawKey, ...rawValue] = part.trim().split('=');
    if (!rawKey) return acc;
    acc[decodeURIComponent(rawKey)] = decodeURIComponent(rawValue.join('=') ?? '');
    return acc;
  }, {});
}

function serializeNotification(notification: NotificationDocument) {
  return {
    id: notification.id as string,
    type: notification.type,
    title: notification.title,
    body: notification.body,
    status: notification.status,
    createdAt: notification.createdAt.toISOString(),
    subscriptionId: notification.subscriptionId ? String(notification.subscriptionId) : undefined,
  };
}

export function initRealtime(server: HttpServer): SocketIOServer {
  if (io) return io;

  io = new SocketIOServer(server, { cors: { origin: env.CLIENT_URL, credentials: true } });

  io.use((socket, next) => {
    const cookies = parseCookies(socket.handshake.headers.cookie);
    const token = cookies[ACCESS_COOKIE];
    if (!token) return next(new Error('UNAUTHENTICATED'));
    try {
      const payload = verifyAccessToken(token);
      (socket.data as SocketUser).id = payload.sub;
      (socket.data as SocketUser).role = payload.role;
      next();
    } catch {
      next(new Error('UNAUTHENTICATED'));
    }
  });

  io.on('connection', (socket) => {
    socket.join(`user:${(socket.data as SocketUser).id}`);
  });

  return io;
}

export function closeRealtime(): void {
  io?.close();
  io = null;
}

export function emitNotification(notification: NotificationDocument): void {
  if (!io || notification.channel !== 'inApp') return;
  io.to(`user:${notification.userId.toString()}`).emit('notification:new', serializeNotification(notification));
}