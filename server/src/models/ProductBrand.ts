import mongoose, { Document, Schema } from 'mongoose';

export type ProductBrandStatus = 'active' | 'inactive';

/**
 * Which kinds of product a brand is offered for in the dealer form and customer filters.
 * Empty / missing means a general brand (spare parts, oils, tyres, batteries, accessories).
 */
export const PRODUCT_BRAND_GROUPS = ['general', 'helmet', 'riding_gear'] as const;
export type ProductBrandGroup = (typeof PRODUCT_BRAND_GROUPS)[number];

export interface IProductBrandDocument extends Document {
  name: string;
  status: ProductBrandStatus;
  sortOrder: number;
  groups: ProductBrandGroup[];
  createdAt: Date;
  updatedAt: Date;
}

const productBrandSchema = new Schema<IProductBrandDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['active', 'inactive'],
      default: 'active',
    },
    sortOrder: {
      type: Number,
      default: 0,
    },
    groups: {
      type: [{ type: String, enum: PRODUCT_BRAND_GROUPS }],
      default: [],
    },
  },
  {
    timestamps: true,
  },
);

productBrandSchema.index({ name: 1 }, { unique: true });
productBrandSchema.index({ status: 1 });
productBrandSchema.index({ groups: 1 });

export const ProductBrand = mongoose.model<IProductBrandDocument>('ProductBrand', productBrandSchema);
