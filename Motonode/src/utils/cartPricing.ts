export type AppliedCoupon = {
  code: string;
  type: 'percentage' | 'fixed';
  value: number;
  minSpend?: number;
  maxDiscount?: number;
} | null;

export type CartPricingLine = {
  product: {
    price: number;
    originalPrice?: number;
    deliveryChargeType?: 'free' | 'paid';
    deliveryCharge?: number;
  };
  quantity: number;
};

export type CartPricingResult = {
  mrpSubtotal: number;
  saleSubtotal: number;
  productDiscount: number;
  couponDiscount: number;
  shipping: number;
  payable: number;
  amountSaved: number;
  couponCode: string | null;
};

function lineMrp(item: CartPricingLine): number {
  const mrp = item.product.originalPrice ?? item.product.price;
  return Math.max(mrp, item.product.price) * item.quantity;
}

function lineSale(item: CartPricingLine): number {
  return item.product.price * item.quantity;
}

/**
 * Delivery set by the dealer per product: free, or a fixed charge per product line (not per unit).
 * Matches the server's order total in server/src/services/user/orderService.ts.
 */
function lineDelivery(item: CartPricingLine): number {
  return item.product.deliveryChargeType === 'paid'
    ? Math.max(0, item.product.deliveryCharge ?? 0)
    : 0;
}

/** Same rule as server/src/utils/couponPricing.ts, which decides what is actually charged. */
function computeCouponDiscount(saleSubtotal: number, coupon: AppliedCoupon): number {
  if (!coupon || coupon.value <= 0 || saleSubtotal <= 0) return 0;
  if (coupon.minSpend && saleSubtotal < coupon.minSpend) return 0;
  let discount =
    coupon.type === 'percentage' ? Math.round(saleSubtotal * (coupon.value / 100)) : coupon.value;
  if (coupon.maxDiscount && coupon.maxDiscount > 0) discount = Math.min(discount, coupon.maxDiscount);
  return Math.min(saleSubtotal, discount);
}

export function computeCartPricing(
  items: CartPricingLine[],
  coupon: AppliedCoupon = null,
): CartPricingResult {
  let mrpSubtotal = 0;
  let saleSubtotal = 0;
  let shipping = 0;

  for (const item of items) {
    mrpSubtotal += lineMrp(item);
    saleSubtotal += lineSale(item);
    shipping += lineDelivery(item);
  }

  const productDiscount = Math.max(0, mrpSubtotal - saleSubtotal);
  const couponDiscount = computeCouponDiscount(saleSubtotal, coupon);
  const payable = Math.max(0, saleSubtotal - couponDiscount + shipping);
  const amountSaved = productDiscount + couponDiscount;

  return {
    mrpSubtotal,
    saleSubtotal,
    productDiscount,
    couponDiscount,
    shipping,
    payable,
    amountSaved,
    couponCode: coupon?.code ?? null,
  };
}
