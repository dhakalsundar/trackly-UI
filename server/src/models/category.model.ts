import mongoose, { Schema, model, type Document, type Model, type Types } from 'mongoose';

export interface CategoryDocument extends Document {
  userId?: Types.ObjectId | null;
  name: string;
  color: string;
  icon?: string;
  isDefault: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<CategoryDocument>(
  {
    // null userId = system default category, available to every user.
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null, index: true },
    name: { type: String, required: true, trim: true },
    color: { type: String, required: true },
    icon: { type: String },
    isDefault: { type: Boolean, default: false },
  },
  { timestamps: true },
);

export const Category: Model<CategoryDocument> =
  (mongoose.models.Category as Model<CategoryDocument>) ??
  model<CategoryDocument>('Category', categorySchema);
