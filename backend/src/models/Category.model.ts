import mongoose, { Document, Schema } from 'mongoose';

export type CategoryScope = 'system' | 'user';
export type CategoryType = 'expense' | 'income';

export interface ICategory extends Document {
  _id: mongoose.Types.ObjectId;
  userId: mongoose.Types.ObjectId | null;
  scope: CategoryScope;
  name: string;
  type: CategoryType;
  parentId: mongoose.Types.ObjectId | null;
  icon: string;
  color: string;
  isArchived: boolean;
  createdAt: Date;
  updatedAt: Date;
}

const categorySchema = new Schema<ICategory>(
  {
    userId: { type: Schema.Types.ObjectId, ref: 'User', default: null },
    scope: { type: String, enum: ['system', 'user'], required: true, default: 'user' },
    name: { type: String, required: true, trim: true, minlength: 1, maxlength: 48 },
    type: { type: String, enum: ['expense', 'income'], required: true },
    parentId: { type: Schema.Types.ObjectId, ref: 'Category', default: null },
    icon: { type: String, trim: true, default: 'tag', maxlength: 40 },
    color: { type: String, trim: true, default: '#8065FF', maxlength: 20 },
    isArchived: { type: Boolean, default: false }
  },
  { timestamps: true }
);

categorySchema.index({ scope: 1, userId: 1, type: 1 });

export const CategoryModel = mongoose.model<ICategory>('Category', categorySchema);
