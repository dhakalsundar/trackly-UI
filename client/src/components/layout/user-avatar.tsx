'use client';

import { cn } from '@/lib/cn';
import { api } from '@/lib/api';

function avatarSrc(url?: string): string | undefined {
  if (!url) return undefined;
  if (url.startsWith('http://') || url.startsWith('https://')) return url;
  return `${api.apiUrl}${url}`;
}

export function UserAvatar({
  name,
  avatarUrl,
  size = 40,
  className,
}: {
  name?: string;
  avatarUrl?: string;
  size?: number;
  className?: string;
}) {
  const src = avatarSrc(avatarUrl);
  const initial = name?.trim().slice(0, 1).toUpperCase() ?? 'U';

  return (
    <div
      className={cn('relative shrink-0 overflow-hidden rounded-full bg-primary/10 text-primary', className)}
      style={{ width: size, height: size }}
    >
      {src ? (
        <img src={src} alt={name ? `${name} profile picture` : 'Profile picture'} className="h-full w-full object-cover" />
      ) : (
        <div className="flex h-full w-full items-center justify-center bg-primary text-sm font-semibold text-white">
          {initial}
        </div>
      )}
    </div>
  );
}