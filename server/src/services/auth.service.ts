import bcrypt from 'bcryptjs';
import { unlink } from 'node:fs/promises';
import { join } from 'node:path';
import { env } from '../config/env';
import { User, type UserDocument } from '../models';
import { AppError } from '../utils/app-error';
import {
  randomToken,
  sha256,
  signAccessToken,
  signRefreshToken,
  sixDigitCode,
  verifyRefreshToken,
} from '../utils/token';
import { passwordResetEmail, sendEmail, verificationEmail } from './email.service';

const BCRYPT_COST = 12;
const CODE_TTL_MS = 15 * 60 * 1000; // 15 min
const RESET_TTL_MS = 30 * 60 * 1000; // 30 min

export interface PublicUser {
  id: string;
  name: string;
  email: string;
  avatarUrl?: string;
  phoneNumber?: string;
  address?: string;
  role: string;
  status: string;
  emailVerified: boolean;
  baseCurrency: string;
  timezone: string;
  reminderDays: number[];
  channels: UserDocument['channels'];
  quietHours: UserDocument['quietHours'];
  notifyOn: UserDocument['notifyOn'];
  createdAt: Date;
}

export interface AuthTokens {
  accessToken: string;
  refreshToken: string;
}

export interface AuthResult extends AuthTokens {
  user: PublicUser;
}

function toPublicUser(user: UserDocument): PublicUser {
  return {
    id: user.id as string,
    name: user.name,
    email: user.email,
    avatarUrl: user.avatarUrl,
    phoneNumber: user.phoneNumber,
    address: user.address,
    role: user.role,
    status: user.status,
    emailVerified: user.emailVerified,
    baseCurrency: user.baseCurrency,
    timezone: user.timezone,
    reminderDays: user.reminderDays,
    channels: user.channels,
    quietHours: user.quietHours,
    notifyOn: user.notifyOn,
    createdAt: user.createdAt,
  };
}

/** Issues an access + refresh pair and stores the hash of the refresh token on the user (not saved here). */
function issueTokens(user: UserDocument): AuthTokens {
  const accessToken = signAccessToken(user.id as string, user.role);
  const refreshToken = signRefreshToken(user.id as string);
  user.refreshTokenHash = sha256(refreshToken);
  return { accessToken, refreshToken };
}

export async function register(input: {
  name: string;
  email: string;
  password: string;
}): Promise<AuthResult> {
  const existing = await User.findOne({ email: input.email });
  if (existing) {
    throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists.');
  }

  const passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
  const user = new User({
    name: input.name,
    email: input.email,
    passwordHash,
    emailVerified: true,
  });

  const tokens = issueTokens(user);
  await user.save();

  return { user: toPublicUser(user), ...tokens };
}

export async function verifyEmail(input: { email: string; code: string }): Promise<AuthResult> {
  const user = await User.findOne({ email: input.email }).select(
    '+verificationCode +verificationExpiresAt',
  );
  if (!user || !user.verificationCode || user.verificationCode !== input.code) {
    throw new AppError(400, 'INVALID_CODE', 'The verification code is invalid.');
  }
  if (!user.verificationExpiresAt || user.verificationExpiresAt < new Date()) {
    throw new AppError(400, 'CODE_EXPIRED', 'The verification code has expired. Request a new one.');
  }

  user.emailVerified = true;
  user.verificationCode = undefined;
  user.verificationExpiresAt = undefined;
  const tokens = issueTokens(user);
  await user.save();

  return { user: toPublicUser(user), ...tokens };
}

export async function resendCode(input: { email: string }): Promise<void> {
  const user = await User.findOne({ email: input.email });
  // Silent when the account doesn't exist or is already verified (no enumeration).
  if (!user || user.emailVerified) return;

  const code = sixDigitCode();
  user.verificationCode = code;
  user.verificationExpiresAt = new Date(Date.now() + CODE_TTL_MS);
  await user.save();

  const { subject, html } = verificationEmail(user.name, code);
  await sendEmail({ to: user.email, subject, html });
}

export async function login(input: { email: string; password: string }): Promise<AuthResult> {
  const user = await User.findOne({ email: input.email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  }

  const passwordOk = await user.comparePassword(input.password);
  if (!passwordOk) {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  }

  // Distinct codes are only revealed once the password is correct.
  if (user.status === 'suspended') {
    throw new AppError(403, 'ACCOUNT_SUSPENDED', 'This account has been suspended.');
  }
  if (user.status === 'deleted') {
    throw new AppError(401, 'INVALID_CREDENTIALS', 'Incorrect email or password.');
  }
  if (!user.emailVerified) {
    throw new AppError(403, 'EMAIL_NOT_VERIFIED', 'Please verify your email before signing in.');
  }

  user.lastActiveAt = new Date();
  const tokens = issueTokens(user);
  await user.save();

  return { user: toPublicUser(user), ...tokens };
}

export async function refresh(token: string | undefined): Promise<AuthResult> {
  if (!token) {
    throw new AppError(401, 'NO_REFRESH_TOKEN', 'No refresh token provided.');
  }

  let payload;
  try {
    payload = verifyRefreshToken(token);
  } catch {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid or expired refresh token.');
  }

  const user = await User.findById(payload.sub).select('+refreshTokenHash');
  if (!user || !user.refreshTokenHash) {
    throw new AppError(401, 'INVALID_REFRESH_TOKEN', 'Invalid or expired refresh token.');
  }

  // Reuse detection: a valid-but-non-current refresh token means the family is compromised.
  if (user.refreshTokenHash !== sha256(token)) {
    user.refreshTokenHash = undefined;
    await user.save();
    throw new AppError(401, 'TOKEN_REUSE_DETECTED', 'Session invalidated. Please sign in again.');
  }

  const tokens = issueTokens(user);
  await user.save();

  return { user: toPublicUser(user), ...tokens };
}

export async function logout(token: string | undefined): Promise<void> {
  if (!token) return;
  try {
    const payload = verifyRefreshToken(token);
    const user = await User.findById(payload.sub).select('+refreshTokenHash');
    if (user) {
      user.refreshTokenHash = undefined;
      await user.save();
    }
  } catch {
    // Best-effort: an invalid token still clears the client cookies in the controller.
  }
}

export async function forgotPassword(input: { email: string }): Promise<void> {
  const user = await User.findOne({ email: input.email });
  if (user && user.emailVerified) {
    const raw = randomToken(32);
    user.passwordResetToken = sha256(raw);
    user.passwordResetExpiresAt = new Date(Date.now() + RESET_TTL_MS);
    await user.save();

    const { subject, html } = passwordResetEmail(
      user.name,
      `${env.APP_URL}/reset-password/${raw}`,
    );
    await sendEmail({ to: user.email, subject, html });
  }
  // Always resolves — never reveal whether the email exists.
}

export async function resetPassword(input: { token: string; password: string }): Promise<void> {
  const hashed = sha256(input.token);
  const user = await User.findOne({
    passwordResetToken: hashed,
    passwordResetExpiresAt: { $gt: new Date() },
  }).select('+passwordResetToken +passwordResetExpiresAt');

  if (!user) {
    throw new AppError(400, 'INVALID_RESET_TOKEN', 'This reset link is invalid or has expired.');
  }

  user.passwordHash = await bcrypt.hash(input.password, BCRYPT_COST);
  user.passwordResetToken = undefined;
  user.passwordResetExpiresAt = undefined;
  user.refreshTokenHash = undefined; // invalidate all sessions
  await user.save();
}

export async function getMe(userId: string): Promise<PublicUser> {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }
  return toPublicUser(user);
}

function localUploadPath(storedPath?: string): string | undefined {
  if (!storedPath) return undefined;
  return join(process.cwd(), storedPath.replace(/^\//, ''));
}

async function removeFileIfExists(storedPath?: string): Promise<void> {
  const filePath = localUploadPath(storedPath);
  if (!filePath) return;
  await unlink(filePath).catch(() => undefined);
}

export async function updateMe(
  userId: string,
  input: {
    name: string;
    email?: string;
    phoneNumber?: string;
    address?: string;
    currentPassword?: string;
    newPassword?: string;
    confirmPassword?: string;
  },
  avatarUrl?: string,
): Promise<AuthResult> {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }

  if (input.currentPassword || input.newPassword) {
    if (!input.currentPassword || !input.newPassword) {
      throw new AppError(400, 'INVALID_PASSWORD', 'Current password and a new password are required.');
    }
    const passwordOk = await user.comparePassword(input.currentPassword);
    if (!passwordOk) {
      throw new AppError(400, 'INVALID_PASSWORD', 'Current password is incorrect.');
    }
    user.passwordHash = await bcrypt.hash(input.newPassword, BCRYPT_COST);
  }

  if (input.email && input.email !== user.email) {
    const emailInUse = await User.findOne({ email: input.email, _id: { $ne: user._id } });
    if (emailInUse) {
      throw new AppError(409, 'EMAIL_IN_USE', 'An account with this email already exists.');
    }
    user.email = input.email;
    user.emailVerified = false;
  }

  user.name = input.name;
  user.phoneNumber = input.phoneNumber ? input.phoneNumber : undefined;
  user.address = input.address ? input.address : undefined;

  if (avatarUrl !== undefined) {
    await removeFileIfExists(user.avatarUrl);
    user.avatarUrl = avatarUrl;
  }

  const tokens = issueTokens(user);
  await user.save();

  return { user: toPublicUser(user), ...tokens };
}

export async function removeAvatar(userId: string): Promise<AuthResult> {
  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError(404, 'USER_NOT_FOUND', 'User not found.');
  }

  await removeFileIfExists(user.avatarUrl);
  user.avatarUrl = undefined;
  const tokens = issueTokens(user);
  await user.save();
  return { user: toPublicUser(user), ...tokens };
}
