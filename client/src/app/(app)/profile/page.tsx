'use client';

import { useEffect, useMemo, useRef, useState } from 'react';
import { zodResolver } from '@hookform/resolvers/zod';
import { useQueryClient } from '@tanstack/react-query';
import { Camera, Trash2, Upload } from 'lucide-react';
import { useForm } from 'react-hook-form';
import { useRouter } from 'next/navigation';
import { api } from '@/lib/api';
import { queryKeys } from '@/lib/query';
import type { User } from '@/lib/types';
import { profileSchema, type ProfileValues } from '@/lib/validators';
import { useMe } from '@/hooks/use-me';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { useToast } from '@/components/ui/toast';
import { UserAvatar } from '@/components/layout/user-avatar';

export default function ProfilePage() {
  const { data: user } = useMe();
  const queryClient = useQueryClient();
  const router = useRouter();
  const { toast } = useToast();
  const fileRef = useRef<HTMLInputElement | null>(null);
  const [avatarFile, setAvatarFile] = useState<File | null>(null);
  const [previewUrl, setPreviewUrl] = useState<string | undefined>(undefined);
  const [saving, setSaving] = useState(false);
  const [removing, setRemoving] = useState(false);

  const defaults = useMemo<ProfileValues>(
    () => ({
      name: user?.name ?? '',
      email: user?.email ?? '',
      phoneNumber: user?.phoneNumber ?? '',
      address: user?.address ?? '',
      currentPassword: '',
      newPassword: '',
      confirmPassword: '',
    }),
    [user],
  );

  const { register, handleSubmit, reset, formState: { errors } } = useForm<ProfileValues>({
    resolver: zodResolver(profileSchema),
    values: defaults,
  });

  useEffect(() => {
    if (!avatarFile) {
      setPreviewUrl(user?.avatarUrl);
      return;
    }
    const url = URL.createObjectURL(avatarFile);
    setPreviewUrl(url);
    return () => URL.revokeObjectURL(url);
  }, [avatarFile, user?.avatarUrl]);

  async function save(values: ProfileValues) {
    setSaving(true);
    try {
      const form = new FormData();
      form.append('name', values.name);
      if (values.email) form.append('email', values.email);
      if (values.phoneNumber !== undefined) form.append('phoneNumber', values.phoneNumber);
      if (values.address !== undefined) form.append('address', values.address);
      if (values.currentPassword) form.append('currentPassword', values.currentPassword);
      if (values.newPassword) form.append('newPassword', values.newPassword);
      if (values.confirmPassword) form.append('confirmPassword', values.confirmPassword);
      if (avatarFile) form.append('avatar', avatarFile);

      const result = await api.patch<{ user: User }>('/api/auth/me', form);
      await queryClient.setQueryData(queryKeys.me, result.user);
      reset({
        name: result.user.name,
        email: result.user.email,
        phoneNumber: result.user.phoneNumber ?? '',
        address: result.user.address ?? '',
        currentPassword: '',
        newPassword: '',
        confirmPassword: '',
      });
      setAvatarFile(null);
      toast('Profile updated', 'success');
      router.refresh();
    } catch {
      toast('Could not save profile. Please try again.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function removeAvatar() {
    setRemoving(true);
    try {
      const result = await api.del<{ user: User }>('/api/auth/me/avatar');
      await queryClient.setQueryData(queryKeys.me, result.user);
      setAvatarFile(null);
      if (fileRef.current) fileRef.current.value = '';
      toast('Profile picture removed', 'success');
    } catch {
      toast('Could not remove profile picture.', 'error');
    } finally {
      setRemoving(false);
    }
  }

  return (
    <div className="mx-auto grid max-w-5xl gap-6 lg:grid-cols-[320px_1fr]">
      <Card className="space-y-5">
        <div>
          <p className="text-sm font-medium uppercase tracking-wide text-muted">Profile picture</p>
          <h1 className="mt-1 text-2xl font-bold text-text">Edit profile</h1>
          <p className="mt-2 text-sm text-muted">Update your identity, contact details, and security settings.</p>
        </div>

        <div className="flex flex-col items-center gap-4 rounded-2xl border border-dashed border-border bg-background/60 p-6 text-center">
          <div className="relative">
            <UserAvatar name={user?.name} avatarUrl={previewUrl} size={112} className="ring-4 ring-white dark:ring-admin-bg" />
            <span className="absolute -bottom-1 -right-1 flex h-8 w-8 items-center justify-center rounded-full bg-primary text-white shadow-lg">
              <Camera className="h-4 w-4" />
            </span>
          </div>
          <div className="flex flex-wrap justify-center gap-2">
            <label className="inline-flex cursor-pointer items-center gap-2 rounded-card bg-primary px-4 py-2 text-sm font-medium text-white hover:bg-primary/90">
              <Upload className="h-4 w-4" />
              <span>Upload photo</span>
              <input
                ref={fileRef}
                type="file"
                accept="image/*"
                className="hidden"
                onChange={(event) => setAvatarFile(event.target.files?.[0] ?? null)}
              />
            </label>
            <Button type="button" variant="ghost" onClick={removeAvatar} disabled={!user?.avatarUrl || removing}>
              <Trash2 className="mr-2 h-4 w-4" /> Remove photo
            </Button>
          </div>
          <p className="text-xs text-muted">JPG, PNG, or WebP. Max 2 MB.</p>
        </div>
      </Card>

      <Card>
        <form onSubmit={handleSubmit(save)} className="grid gap-5">
          <div className="grid gap-4 md:grid-cols-2">
            <Input label="Full name" placeholder="Your full name" error={errors.name?.message} {...register('name')} />
            <Input label="Email" placeholder="name@example.com" error={errors.email?.message} {...register('email')} />
            <Input label="Phone number" placeholder="+977 98xxxxxxx" error={errors.phoneNumber?.message} {...register('phoneNumber')} />
            <Input label="Address" placeholder="Kathmandu, Nepal" error={errors.address?.message} {...register('address')} />
          </div>

          <div className="grid gap-4 md:grid-cols-3">
            <Input label="Current password" type="password" error={errors.currentPassword?.message} {...register('currentPassword')} />
            <Input label="New password" type="password" error={errors.newPassword?.message} {...register('newPassword')} />
            <Input label="Confirm password" type="password" error={errors.confirmPassword?.message} {...register('confirmPassword')} />
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-border pt-4 dark:border-admin-border">
            <p className="text-sm text-muted">Changes apply everywhere immediately after save.</p>
            <Button type="submit" disabled={saving}>{saving ? 'Saving…' : 'Save profile'}</Button>
          </div>
        </form>
      </Card>
    </div>
  );
}