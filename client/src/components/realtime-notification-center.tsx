'use client';

import { useEffect, useState } from 'react';
import { useQueryClient } from '@tanstack/react-query';
import { CheckCircle2, X } from 'lucide-react';
import { io, type Socket } from 'socket.io-client';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import { useMe } from '@/hooks/use-me';
import type { NotificationItem } from '@/lib/types';
import { cn } from '@/lib/cn';
import { notificationStyle } from './notifications/notification-style';

interface Popup extends NotificationItem {
  visible: boolean;
}

let socket: Socket | null = null;

function connectSocket(): Socket {
  socket ??= io(api.apiUrl, { withCredentials: true, transports: ['websocket'] });
  return socket;
}

export function RealtimeNotificationCenter() {
  const { data: user } = useMe();
  const queryClient = useQueryClient();
  const [popups, setPopups] = useState<Popup[]>([]);

  useEffect(() => {
    if (!user) return;
    const conn = connectSocket();

    const onNotification = (notification: NotificationItem) => {
      const popupId = `${notification.id}-${Date.now()}`;
      setPopups((current) => [...current, { ...notification, id: popupId, visible: false }]);
      window.setTimeout(() => {
        setPopups((current) => current.map((item) => (item.id === popupId ? { ...item, visible: true } : item)));
      }, 10);
      window.setTimeout(() => {
        setPopups((current) => current.filter((item) => item.id !== popupId));
      }, 5000);
      void queryClient.invalidateQueries({ queryKey: queryKeys.notifications() });
    };

    conn.on('notification:new', onNotification);
    return () => {
      conn.off('notification:new', onNotification);
    };
  }, [queryClient, user]);

  return (
    <div className="fixed right-4 top-4 z-[120] flex w-[min(92vw,22rem)] flex-col gap-3" aria-live="polite">
      {popups.map((popup) => {
        const style = notificationStyle(popup.type);
        const Icon = style.icon;
        return (
          <div
            key={popup.id}
            className={cn(
              'overflow-hidden rounded-card border bg-surface shadow-lg transition-all duration-300 dark:bg-admin-surface',
              popup.visible ? 'translate-x-0 opacity-100' : 'translate-x-4 opacity-0',
              style.tone,
            )}
          >
            <div className="flex items-start gap-3 p-4">
              <span className={cn('mt-0.5 flex h-10 w-10 shrink-0 items-center justify-center rounded-full border', style.tone)}>
                <Icon className="h-4 w-4" />
              </span>
              <div className="min-w-0 flex-1">
                <p className="text-sm font-semibold text-text dark:text-white">{popup.title}</p>
                <p className="mt-1 text-sm text-muted dark:text-slate-300">{popup.body}</p>
              </div>
              <button
                type="button"
                aria-label="Dismiss notification"
                onClick={() => setPopups((current) => current.filter((item) => item.id !== popup.id))}
                className="rounded p-1 text-muted hover:text-text"
              >
                <X className="h-4 w-4" />
              </button>
            </div>
          </div>
        );
      })}
    </div>
  );
}