/** Coupon discount on a subtotal. Mirrored by Motonode/src/utils/cartPricing.ts so the app shows the same number. */
export interface ICouponRule {
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number;
}

export const computeCouponDiscount = (subtotal: number, coupon: ICouponRule): number => {
  if (subtotal <= 0 || coupon.discountValue <= 0) return 0;
  if (coupon.minOrderAmount && subtotal < coupon.minOrderAmount) return 0;
  let discount =
    coupon.discountType === 'percentage'
      ? Math.round(subtotal * (coupon.discountValue / 100))
      : coupon.discountValue;
  if (coupon.maxDiscountAmount && coupon.maxDiscountAmount > 0) {
    discount = Math.min(discount, coupon.maxDiscountAmount);
  }
  return Math.min(discount, subtotal);
};
