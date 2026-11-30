import { computeCouponDiscount } from '../couponPricing';

describe('computeCouponDiscount', () => {
  it('applies percentage and fixed discounts', () => {
    expect(computeCouponDiscount(3000, { discountType: 'percentage', discountValue: 10 })).toBe(300);
    expect(computeCouponDiscount(1500, { discountType: 'fixed', discountValue: 200 })).toBe(200);
  });

  it('respects the minimum order and the maximum discount', () => {
    expect(computeCouponDiscount(999, { discountType: 'fixed', discountValue: 200, minOrderAmount: 1000 })).toBe(0);
    expect(
      computeCouponDiscount(10000, { discountType: 'percentage', discountValue: 20, maxDiscountAmount: 500 }),
    ).toBe(500);
  });

  it('never discounts more than the subtotal', () => {
    expect(computeCouponDiscount(150, { discountType: 'fixed', discountValue: 200 })).toBe(150);
    expect(computeCouponDiscount(0, { discountType: 'fixed', discountValue: 200 })).toBe(0);
  });
});
