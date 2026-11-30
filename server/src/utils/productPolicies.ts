import { AppError } from './errorHandler';

export type DeliveryChargeType = 'free' | 'paid';

export interface IProductPolicyFields {
  returnable?: boolean;
  returnDays?: number;
  returnPolicy?: string;
  deliveryChargeType?: DeliveryChargeType;
  deliveryCharge?: number;
}

export const MAX_RETURN_DAYS = 60;

/**
 * Single rule for "can this product be returned, and for how long".
 * Structured fields win; older products fall back to the dealer's free-text policy,
 * where an empty or "no return" policy means not returnable.
 */
export const resolveReturnPolicy = (
  product: IProductPolicyFields,
): { returnable: boolean; returnDays?: number } => {
  if (product.returnable === false) return { returnable: false };
  if (product.returnable === true) {
    return { returnable: true, returnDays: product.returnDays || undefined };
  }
  const text = product.returnPolicy?.trim() ?? '';
  if (!text || /\b(no|non)[\s-]*return|not\s+returnable/i.test(text)) {
    return { returnable: false };
  }
  const days = text.match(/(\d+)\s*-?\s*days?/i);
  return { returnable: true, returnDays: days ? Number(days[1]) : undefined };
};

/** Delivery charge for one product line. Products without a setting fall back to the platform default. */
export const resolveDeliveryCharge = (
  product: IProductPolicyFields,
): { configured: boolean; charge: number } => {
  if (product.deliveryChargeType === 'free') return { configured: true, charge: 0 };
  if (product.deliveryChargeType === 'paid') {
    return { configured: true, charge: Math.max(0, product.deliveryCharge ?? 0) };
  }
  return { configured: false, charge: 0 };
};

/** Validates and normalises the policy fields sent by a dealer. Only touches keys that were sent. */
export const normalizePolicyInput = (data: {
  returnable?: boolean | null;
  returnDays?: number | null;
  deliveryChargeType?: DeliveryChargeType | null;
  deliveryCharge?: number | null;
}): Partial<Record<keyof IProductPolicyFields, any>> => {
  const out: Partial<Record<keyof IProductPolicyFields, any>> = {};

  if (data.returnable !== undefined) {
    out.returnable = data.returnable === null ? undefined : Boolean(data.returnable);
    if (out.returnable === true) {
      const days = Number(data.returnDays);
      if (!Number.isInteger(days) || days < 1 || days > MAX_RETURN_DAYS) {
        throw new AppError(`Return days must be a whole number from 1 to ${MAX_RETURN_DAYS}`, 400);
      }
      out.returnDays = days;
    } else {
      out.returnDays = undefined;
    }
  }

  if (data.deliveryChargeType !== undefined) {
    if (data.deliveryChargeType === null) {
      out.deliveryChargeType = undefined;
      out.deliveryCharge = undefined;
    } else if (data.deliveryChargeType === 'free') {
      out.deliveryChargeType = 'free';
      out.deliveryCharge = 0;
    } else if (data.deliveryChargeType === 'paid') {
      const charge = Number(data.deliveryCharge);
      if (!Number.isFinite(charge) || charge <= 0) {
        throw new AppError('Delivery charge must be more than 0 when delivery is paid', 400);
      }
      out.deliveryChargeType = 'paid';
      out.deliveryCharge = Math.round(charge * 100) / 100;
    } else {
      throw new AppError('Delivery charge type must be "free" or "paid"', 400);
    }
  }

  return out;
};
