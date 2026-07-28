import mongoose, { Schema, model, type Document, type Model, type Types } from 'mongoose';

export interface CategoryBudget {
  category: string;
  limit: number;
}

export interface BudgetDocument extends Document {
  userId: Types.ObjectId;
  monthlyLimit: number;
  currency: string;
  thresholds: number[];
  categoryBudgets: CategoryBudget[];
  createdAt: Date;
  updatedAt: Date;
}

const categoryBudgetSchema = new Schema<CategoryBudget>(
  {
    category: { type: String, required: true },
    limit: { type: Number, required: true, min: 0 },
  },
  { _id: false },
);

const budgetSchema = new Schema<BudgetDocument>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    monthlyLimit: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'NPR' },
    thresholds: { type: [Number], default: [80, 100] },
    categoryBudgets: { type: [categoryBudgetSchema], default: [] },
  },
  { timestamps: true },
);

export const Budget: Model<BudgetDocument> =
  (mongoose.models.Budget as Model<BudgetDocument>) ??
  model<BudgetDocument>('Budget', budgetSchema);
