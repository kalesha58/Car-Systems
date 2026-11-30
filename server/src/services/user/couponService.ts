import {Coupon} from '../../models/Coupon';
import {logger} from '../../utils/logger';
import {AppError} from '../../utils/errorHandler';
import {computeCouponDiscount} from '../../utils/couponPricing';

/**
 * Get all active coupons for a user
 */
export const getAllCoupons = async (userId?: string): Promise<any[]> => {
  try {
    const now = new Date();
    const coupons = await Coupon.find({
      isActive: true,
      validFrom: {$lte: now},
      validUntil: {$gte: now},
    })
      .select('code discountType discountValue minOrderAmount maxDiscountAmount validFrom validUntil isActive')
      .lean();

    return coupons.map((coupon: any) => ({
      id: coupon._id.toString(),
      code: coupon.code,
      discountType: coupon.discountType,
      discountValue: coupon.discountValue,
      minOrderAmount: coupon.minOrderAmount || 0,
      maxDiscountAmount: coupon.maxDiscountAmount,
      validFrom: coupon.validFrom instanceof Date ? coupon.validFrom.toISOString() : coupon.validFrom,
      validUntil: coupon.validUntil instanceof Date ? coupon.validUntil.toISOString() : coupon.validUntil,
      isActive: coupon.isActive,
    }));
  } catch (error) {
    logger.error('Error getting coupons:', error);
    return [];
  }
};


/**
 * Check a coupon code against an order subtotal. Throws a readable error when it can't be used.
 * Does not count the use — call claimCouponUse once the order is saved.
 */
export const validateCouponForOrder = async (
  rawCode: string,
  subtotal: number,
): Promise<{ code: string; discount: number }> => {
  const code = rawCode.trim().toUpperCase();
  const coupon = await Coupon.findOne({ code });
  const now = new Date();
  if (!coupon || !coupon.isActive) {
    throw new AppError('This coupon code is not valid', 400);
  }
  if (coupon.validFrom > now || coupon.validUntil < now) {
    throw new AppError('This coupon has expired', 400);
  }
  if (coupon.usageLimit && coupon.usedCount >= coupon.usageLimit) {
    throw new AppError('This coupon has reached its usage limit', 400);
  }
  if (coupon.minOrderAmount && subtotal < coupon.minOrderAmount) {
    throw new AppError(`Add items worth ₹${coupon.minOrderAmount} or more to use this coupon`, 400);
  }
  const discount = computeCouponDiscount(subtotal, coupon);
  if (discount <= 0) {
    throw new AppError('This coupon does not apply to your order', 400);
  }
  return { code, discount };
};

/** Count one use, refusing if the limit was reached in the meantime. */
export const claimCouponUse = async (code: string): Promise<boolean> => {
  const result = await Coupon.updateOne(
    {
      code,
      $or: [{ usageLimit: { $exists: false } }, { usageLimit: null }, { usageLimit: 0 }, { $expr: { $lt: ['$usedCount', '$usageLimit'] } }],
    },
    { $inc: { usedCount: 1 } },
  );
  return result.modifiedCount === 1;
};
