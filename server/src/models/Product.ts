import mongoose, { Document, Schema } from 'mongoose';

export type ProductStatus = 'active' | 'inactive' | 'out_of_stock';

export interface IProductDocument extends Document {
  name: string;
  brand: string;
  categoryId: string;
  price: number;
  originalPrice?: number;
  discountPercentage?: number;
  stock: number;
  status: ProductStatus;
  images: string[];
  description?: string;
  vehicleType?: string;
  tags: string[];
  specifications: Record<string, any>;
  userId: string;
  deliveryTimeMinutes?: number;
  isSparePart?: boolean;
  batteryTypeId?: string;
  voltageV?: number;
  vehicleBrandId?: string;
  vehicleModelId?: string;
  color?: string;
  weight?: string;
  emissionStandard?: string;
  fitsYear?: string;
  returnPolicy?: string;
  returnable?: boolean;
  returnDays?: number;
  deliveryChargeType?: 'free' | 'paid';
  deliveryCharge?: number;
  /** Helmet / riding gear details, checked against data/productSpecConfig.ts */
  productKind?: 'helmet' | 'riding_gear' | 'spare_part';
  gearType?: string;
  attributes?: Record<string, string | string[] | number>;
  /** Stock per size; when present, `stock` is their total. */
  sizeStock?: Array<{ size: string; stock: number }>;
  colors?: string[];
  commissionPercentage?: number;
  averageRating: number;
  reviewCount: number;
  createdAt: Date;
  updatedAt: Date;
}

const productSchema = new Schema<IProductDocument>(
  {
    name: {
      type: String,
      required: true,
      trim: true,
    },
    brand: {
      type: String,
      required: true,
      trim: true,
    },
    categoryId: {
      type: String,
      required: true,
    },
    price: {
      type: Number,
      required: true,
      min: 0,
    },
    originalPrice: {
      type: Number,
      min: 0,
    },
    discountPercentage: {
      type: Number,
      min: 0,
      max: 100,
    },
    stock: {
      type: Number,
      required: true,
      min: 0,
      default: 0,
    },
    status: {
      type: String,
      enum: ['active', 'inactive', 'out_of_stock'],
      default: 'active',
    },
    images: {
      type: [String],
      default: [],
    },
    description: {
      type: String,
      trim: true,
    },
    vehicleType: {
      type: String,
      trim: true,
    },
    tags: {
      type: [String],
      default: [],
    },
    specifications: {
      type: Schema.Types.Mixed,
      default: {},
    },
    userId: {
      type: String,
      required: true,
    },
    deliveryTimeMinutes: {
      type: Number,
      min: 0,
    },
    isSparePart: {
      type: Boolean,
      default: false,
    },
    color: {
      type: String,
      trim: true,
    },
    weight: {
      type: String,
      trim: true,
    },
    emissionStandard: {
      type: String,
      trim: true,
    },
    fitsYear: {
      type: String,
      trim: true,
    },
    returnPolicy: {
      type: String,
      trim: true,
    },
    returnable: {
      type: Boolean,
    },
    returnDays: {
      type: Number,
      min: 1,
      max: 60,
    },
    deliveryChargeType: {
      type: String,
      enum: ['free', 'paid'],
    },
    deliveryCharge: {
      type: Number,
      min: 0,
    },
    productKind: {
      type: String,
      enum: ['helmet', 'riding_gear', 'spare_part'],
      index: true,
    },
    gearType: {
      type: String,
      trim: true,
    },
    attributes: {
      type: Schema.Types.Mixed,
    },
    sizeStock: {
      type: [
        {
          _id: false,
          size: { type: String, required: true, trim: true },
          stock: { type: Number, required: true, min: 0 },
        },
      ],
      default: undefined,
    },
    colors: {
      type: [String],
      default: undefined,
    },
    batteryTypeId: {
      type: String,
      index: true,
    },
    voltageV: {
      type: Number,
      min: 1,
      max: 120,
    },
    vehicleBrandId: {
      type: String,
      index: true,
    },
    vehicleModelId: {
      type: String,
      index: true,
    },
    commissionPercentage: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },
    // Denormalized from the Review collection by recalculateProductRating().
    averageRating: {
      type: Number,
      default: 0,
      min: 0,
      max: 5,
    },
    reviewCount: {
      type: Number,
      default: 0,
      min: 0,
    },
  },
  {
    timestamps: true,
  },
);

// Indexes
productSchema.index({ categoryId: 1 });
productSchema.index({ status: 1 });
productSchema.index({ price: 1 });
productSchema.index({ userId: 1 });
productSchema.index({ vehicleType: 1 });
productSchema.index({ isSparePart: 1 });
productSchema.index({ averageRating: -1 });
productSchema.index({ name: 'text', description: 'text' });

export const Product = mongoose.model<IProductDocument>('Product', productSchema);

