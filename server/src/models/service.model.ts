import mongoose, { Schema, model, type Document, type Model } from 'mongoose';
import { BILLING_CYCLES, type BillingCycle } from '../utils/billing';

export interface ServiceDocument extends Document {
  name: string;
  slug: string;
  logoUrl?: string;
  website?: string;
  category: string;
  defaultPrice: number;
  defaultCurrency: string;
  defaultCycle: BillingCycle;
  cancellationSteps: string[];
  cancellationUrl?: string;
  isActive: boolean;
  usageCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const serviceSchema = new Schema<ServiceDocument>(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true, trim: true },
    logoUrl: { type: String },
    website: { type: String },
    category: { type: String, required: true },
    defaultPrice: { type: Number, default: 0 },
    defaultCurrency: { type: String, default: 'NPR' },
    defaultCycle: { type: String, enum: BILLING_CYCLES, default: 'monthly' },
    cancellationSteps: { type: [String], default: [] },
    cancellationUrl: { type: String },
    isActive: { type: Boolean, default: true },
    usageCount: { type: Number, default: 0 },
  },
  { timestamps: true },
);

export const Service: Model<ServiceDocument> =
  (mongoose.models.Service as Model<ServiceDocument>) ??
  model<ServiceDocument>('Service', serviceSchema);
