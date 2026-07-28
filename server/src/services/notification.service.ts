import { Types } from 'mongoose';
import {
  Notification,
  User,
  type NotificationDocument,
  type NotificationType,
} from '../models';
import { AppError } from '../utils/app-error';
import { emitNotification } from '../utils/realtime';
import { notificationEmail, sendEmail } from './email.service';
import type { UpdatePreferencesInput } from '../validators/notification.validators';

const DAY_MS = 24 * 60 * 60 * 1000;

export interface ListFilters {
  type?: NotificationType;
  unread?: boolean;
}

/** In-app feed grouped into today / week / earlier, with an unread count. */
export async function listNotifications(userId: string, filters: ListFilters) {
  const query: Record<string, unknown> = { userId: new Types.ObjectId(userId), channel: 'inApp' };
  if (filters.type) query.type = filters.type;
  if (filters.unread) query.status = { $ne: 'read' };

  const items = await Notification.find(query).sort({ createdAt: -1 }).limit(200);

  const now = Date.now();
  const startOfToday = new Date();
  startOfToday.setHours(0, 0, 0, 0);

  const groups: { today: NotificationDocument[]; week: NotificationDocument[]; earlier: NotificationDocument[] } =
    { today: [], week: [], earlier: [] };
  for (const item of items) {
    const t = item.createdAt.getTime();
    if (t >= startOfToday.getTime()) groups.today.push(item);
    else if (t >= now - 7 * DAY_MS) groups.week.push(item);
    else groups.earlier.push(item);
  }

  const unreadCount = await Notification.countDocuments({
    userId: new Types.ObjectId(userId),
    channel: 'inApp',
    status: { $ne: 'read' },
  });

  return { groups, unreadCount };
}

export async function markRead(userId: string, id: string) {
  if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
  const notification = await Notification.findOneAndUpdate(
    { _id: id, userId },
    { $set: { status: 'read', readAt: new Date() } },
    { new: true },
  );
  if (!notification) throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
  return notification;
}

export async function markAllRead(userId: string): Promise<{ modified: number }> {
  const res = await Notification.updateMany(
    { userId, channel: 'inApp', status: { $ne: 'read' } },
    { $set: { status: 'read', readAt: new Date() } },
  );
  return { modified: res.modifiedCount };
}

export async function removeNotification(userId: string, id: string): Promise<void> {
  if (!Types.ObjectId.isValid(id)) throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
  const res = await Notification.deleteOne({ _id: id, userId });
  if (res.deletedCount === 0) throw new AppError(404, 'NOT_FOUND', 'Notification not found.');
}

export async function getPreferences(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  return {
    reminderDays: user.reminderDays,
    channels: user.channels,
    quietHours: user.quietHours,
    notifyOn: user.notifyOn,
  };
}

export async function updatePreferences(userId: string, input: UpdatePreferencesInput) {
  const user = await User.findById(userId);
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

  if (input.reminderDays) user.reminderDays = input.reminderDays;
  if (input.channels) user.channels = { ...user.channels, ...input.channels };
  if (input.quietHours) user.quietHours = { ...user.quietHours, ...input.quietHours };
  if (input.notifyOn) user.notifyOn = { ...user.notifyOn, ...input.notifyOn };
  await user.save();

  return getPreferences(userId);
}

export async function sendTest(userId: string) {
  const user = await User.findById(userId);
  if (!user) throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');

  const title = 'Test notification';
  const body = 'This is a test from Trackly. Your notifications are set up correctly.';
  const notification = await Notification.create({
    userId: user._id,
    type: 'system',
    title,
    body,
    channel: 'inApp',
    status: 'sent',
    sentAt: new Date(),
  });
  emitNotification(notification);

  if (user.channels.email) {
    const email = notificationEmail(title, body);
    await sendEmail({ to: user.email, subject: email.subject, html: email.html });
  }

  return notification;
}
