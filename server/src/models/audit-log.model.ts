import mongoose, { Schema, model, type Document, type Model, type Types } from 'mongoose';

export interface AuditLogDocument extends Document {
  adminId: Types.ObjectId;
  action: string;
  targetType?: string;
  targetId?: string;
  ip?: string;
  userAgent?: string;
  meta?: unknown;
  createdAt: Date;
}

const IMMUTABLE_MESSAGE = 'AuditLog is immutable and cannot be modified or removed';

const auditLogSchema = new Schema<AuditLogDocument>(
  {
    adminId: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
    action: { type: String, required: true, index: true },
    targetType: { type: String },
    targetId: { type: String },
    ip: { type: String },
    userAgent: { type: String },
    meta: { type: Schema.Types.Mixed },
  },
  { timestamps: { createdAt: true, updatedAt: false } },
);

// Immutable: allow the initial insert only; block every update/delete path.
auditLogSchema.pre('save', function (next): void {
  if (!this.isNew) {
    next(new Error(IMMUTABLE_MESSAGE));
    return;
  }
  next();
});

const blockMutation = function (next: (err?: Error) => void): void {
  next(new Error(IMMUTABLE_MESSAGE));
};

for (const op of [
  'updateOne',
  'updateMany',
  'findOneAndUpdate',
  'replaceOne',
  'deleteOne',
  'deleteMany',
  'findOneAndDelete',
  'findOneAndReplace',
] as const) {
  auditLogSchema.pre(op, blockMutation);
}

export const AuditLog: Model<AuditLogDocument> =
  (mongoose.models.AuditLog as Model<AuditLogDocument>) ??
  model<AuditLogDocument>('AuditLog', auditLogSchema);
