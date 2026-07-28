import type { Request, Response } from 'express';
import * as authService from '../services/auth.service';
import { clearAuthCookies, REFRESH_COOKIE, setAuthCookies } from '../utils/cookies';

export async function register(req: Request, res: Response): Promise<void> {
  const { user, accessToken, refreshToken } = await authService.register(req.body);
  setAuthCookies(res, accessToken, refreshToken);
  res.status(201).json({ success: true, data: { user } });
}

export async function verifyEmail(req: Request, res: Response): Promise<void> {
  const { user, accessToken, refreshToken } = await authService.verifyEmail(req.body);
  setAuthCookies(res, accessToken, refreshToken);
  res.json({ success: true, data: { user } });
}

export async function resendCode(req: Request, res: Response): Promise<void> {
  await authService.resendCode(req.body);
  res.json({ success: true, data: { message: 'If the account exists, a new code has been sent.' } });
}

export async function login(req: Request, res: Response): Promise<void> {
  const { user, accessToken, refreshToken } = await authService.login(req.body);
  setAuthCookies(res, accessToken, refreshToken);
  res.json({ success: true, data: { user } });
}

export async function refresh(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  const { user, accessToken, refreshToken } = await authService.refresh(token);
  setAuthCookies(res, accessToken, refreshToken);
  res.json({ success: true, data: { user } });
}

export async function logout(req: Request, res: Response): Promise<void> {
  const token = req.cookies?.[REFRESH_COOKIE] as string | undefined;
  await authService.logout(token);
  clearAuthCookies(res);
  res.json({ success: true, data: { message: 'Logged out.' } });
}

export async function forgotPassword(req: Request, res: Response): Promise<void> {
  await authService.forgotPassword(req.body);
  res.json({
    success: true,
    data: { message: 'If an account exists for that email, a reset link has been sent.' },
  });
}

export async function resetPassword(req: Request, res: Response): Promise<void> {
  await authService.resetPassword(req.body);
  clearAuthCookies(res);
  res.json({ success: true, data: { message: 'Password updated. Please sign in.' } });
}

export async function me(req: Request, res: Response): Promise<void> {
  const user = await authService.getMe(req.user!.id);
  res.json({ success: true, data: { user } });
}

export async function updateMe(req: Request, res: Response): Promise<void> {
  const { user, accessToken, refreshToken } = await authService.updateMe(
    req.user!.id,
    req.body,
    req.file ? `/uploads/avatars/${req.file.filename}` : undefined,
  );
  setAuthCookies(res, accessToken, refreshToken);
  res.json({ success: true, data: { user } });
}

export async function removeAvatar(req: Request, res: Response): Promise<void> {
  const { user, accessToken, refreshToken } = await authService.removeAvatar(req.user!.id);
  setAuthCookies(res, accessToken, refreshToken);
  res.json({ success: true, data: { user } });
}
