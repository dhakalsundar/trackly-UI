import mongoose, { Schema, model, type Document, type Model, type Types } from 'mongoose';
import { BILLING_CYCLES, normaliseToMonthly, type BillingCycle } from '../utils/billing';

export const SUBSCRIPTION_STATUSES = ['active', 'paused', 'cancelled'] as const;
export type SubscriptionStatus = (typeof SUBSCRIPTION_STATUSES)[number];

export interface PriceHistoryEntry {
  amount: number;
  changedAt: Date;
}

export interface SubscriptionDocument extends Document {
  userId: Types.ObjectId;
  serviceId?: Types.ObjectId;
  name: string;
  planName?: string;
  amount: number;
  currency: string;
  billingCycle: BillingCycle;
  customIntervalDays?: number;
  nextBillingDate: Date;
  startedAt?: Date;
  category?: string;
  paymentMethod?: string;
  status: SubscriptionStatus;
  isTrial: boolean;
  trialEndsAt?: Date;
  reminderDaysOverride?: number[];
  notes?: string;
  isShared: boolean;
  splitCount: number;
  priceHistory: PriceHistoryEntry[];
  createdAt: Date;
  updatedAt: Date;
  // Virtuals
  readonly monthlyEquivalent: number;
  readonly yearlyEquivalent: number;
  // Internal: captured on load to detect amount changes in the pre-save hook.
  _originalAmount?: number;
}

const priceHistorySchema = new Schema<PriceHistoryEntry>(
  {
    amount: { type: Number, required: true },
    changedAt: { type: Date, required: true },
  },
  { _id: false },
);

const subscriptionSchema = new Schema<SubscriptionDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    serviceId: { type: Schema.Types.ObjectId, ref: 'Service' },
    name: { type: String, required: true, trim: true },
    planName: { type: String },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'NPR' },
    billingCycle: { type: String, enum: BILLING_CYCLES, required: true, default: 'monthly' },
    customIntervalDays: { type: Number },
    nextBillingDate: { type: Date, required: true, index: true },
    startedAt: { type: Date },
    category: { type: String },
    paymentMethod: { type: String },
    status: { type: String, enum: SUBSCRIPTION_STATUSES, default: 'active' },
    isTrial: { type: Boolean, default: false },
    trialEndsAt: { type: Date },
    reminderDaysOverride: { type: [Number] },
    notes: { type: String },
    isShared: { type: Boolean, default: false },
    splitCount: { type: Number, default: 1, min: 1 },
    priceHistory: { type: [priceHistorySchema], default: [] },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  },
);

subscriptionSchema.index({ userId: 1, nextBillingDate: 1 });

subscriptionSchema.virtual('monthlyEquivalent').get(function (this: SubscriptionDocument): number {
  return Math.round(normaliseToMonthly(this.amount, this.billingCycle, this.customIntervalDays));
});

subscriptionSchema.virtual('yearlyEquivalent').get(function (this: SubscriptionDocument): number {
  return Math.round(
    normaliseToMonthly(this.amount, this.billingCycle, this.customIntervalDays) * 12,
  );
});

// Capture the persisted amount when a doc is loaded, so the pre-save hook can detect changes.
subscriptionSchema.post('init', function (this: SubscriptionDocument): void {
  this._originalAmount = this.amount;
});

// On an existing doc, push the previous amount into priceHistory when the amount changes.
subscriptionSchema.pre('save', function (this: SubscriptionDocument, next): void {
  if (
    !this.isNew &&
    this.isModified('amount') &&
    typeof this._originalAmount === 'number' &&
    this._originalAmount !== this.amount
  ) {
    this.priceHistory.push({ amount: this._originalAmount, changedAt: new Date() });
    this._originalAmount = this.amount;
  }
  next();
});

export const Subscription: Model<SubscriptionDocument> =
  (mongoose.models.Subscription as Model<SubscriptionDocument>) ??
  model<SubscriptionDocument>('Subscription', subscriptionSchema);
