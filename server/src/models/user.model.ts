import bcrypt from 'bcryptjs';
import mongoose, { Schema, model, type Document, type Model } from 'mongoose';

export const USER_ROLES = ['user', 'admin', 'superadmin'] as const;
export type UserRole = (typeof USER_ROLES)[number];

export const USER_STATUSES = ['active', 'suspended', 'deleted'] as const;
export type UserStatus = (typeof USER_STATUSES)[number];

export interface UserChannels {
  email: boolean;
  push: boolean;
  sms: boolean;
}

export interface UserQuietHours {
  enabled: boolean;
  start: string;
  end: string;
}

export interface UserNotifyOn {
  renewal: boolean;
  trialEnding: boolean;
  priceIncrease: boolean;
  budget: boolean;
  weeklySummary: boolean;
  productUpdates: boolean;
}

export interface UserDocument extends Document {
  name: string;
  email: string;
  passwordHash: string;
  avatarUrl?: string;
  phoneNumber?: string;
  address?: string;
  emailVerified: boolean;
  verificationCode?: string;
  verificationExpiresAt?: Date;
  role: UserRole;
  status: UserStatus;
  baseCurrency: string;
  timezone: string;
  reminderDays: number[];
  channels: UserChannels;
  quietHours: UserQuietHours;
  notifyOn: UserNotifyOn;
  lastActiveAt?: Date;
  refreshTokenHash?: string;
  passwordResetToken?: string;
  passwordResetExpiresAt?: Date;
  createdAt: Date;
  updatedAt: Date;
  comparePassword(candidate: string): Promise<boolean>;
}

const userSchema = new Schema<UserDocument>(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    passwordHash: { type: String, required: true, select: false },
    avatarUrl: { type: String },
    phoneNumber: { type: String, trim: true },
    address: { type: String, trim: true },
    emailVerified: { type: Boolean, default: false },
    verificationCode: { type: String, select: false },
    verificationExpiresAt: { type: Date, select: false },
    role: { type: String, enum: USER_ROLES, default: 'user' },
    status: { type: String, enum: USER_STATUSES, default: 'active' },
    baseCurrency: { type: String, default: 'NPR' },
    timezone: { type: String, default: 'Asia/Kathmandu' },
    reminderDays: { type: [Number], default: [7, 1] },
    channels: {
      email: { type: Boolean, default: true },
      push: { type: Boolean, default: true },
      sms: { type: Boolean, default: false },
    },
    quietHours: {
      enabled: { type: Boolean, default: false },
      start: { type: String, default: '22:00' },
      end: { type: String, default: '07:00' },
    },
    notifyOn: {
      renewal: { type: Boolean, default: true },
      trialEnding: { type: Boolean, default: true },
      priceIncrease: { type: Boolean, default: true },
      budget: { type: Boolean, default: true },
      weeklySummary: { type: Boolean, default: false },
      productUpdates: { type: Boolean, default: false },
    },
    lastActiveAt: { type: Date },
    refreshTokenHash: { type: String, select: false },
    passwordResetToken: { type: String, select: false },
    passwordResetExpiresAt: { type: Date, select: false },
  },
  { timestamps: true },
);

userSchema.methods.comparePassword = function (
  this: UserDocument,
  candidate: string,
): Promise<boolean> {
  return bcrypt.compare(candidate, this.passwordHash);
};

export const User: Model<UserDocument> =
  (mongoose.models.User as Model<UserDocument>) ?? model<UserDocument>('User', userSchema);
