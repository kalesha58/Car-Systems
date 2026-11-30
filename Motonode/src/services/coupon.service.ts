import type { AppliedCoupon } from '@utils/cartPricing';
import { api } from './api';

export interface IAvailableCoupon {
  code: string;
  description: string;
  type: 'percentage' | 'fixed';
  value: number;
  minSpend: number;
  maxDiscount?: number;
}

interface ICouponApiItem {
  code: string;
  description?: string;
  discountType: 'percentage' | 'fixed';
  discountValue: number;
  minOrderAmount?: number;
  maxDiscountAmount?: number;
}

/** Active coupons created in the admin panel. The server re-checks the code when the order is placed. */
export async function getAvailableCoupons(): Promise<IAvailableCoupon[]> {
  try {
    const response = await api.get<{ success: boolean; data?: ICouponApiItem[] }>('/user/coupons');
    return (response.data.data ?? []).map((c) => ({
      code: c.code,
      description:
        (c.description ?? '') + (c.minOrderAmount ? ` on orders above ₹${c.minOrderAmount}` : ''),
      type: c.discountType,
      value: c.discountValue,
      minSpend: c.minOrderAmount ?? 0,
      maxDiscount: c.maxDiscountAmount || undefined,
    }));
  } catch {
    return [];
  }
}

export function toAppliedCoupon(coupon: IAvailableCoupon): NonNullable<AppliedCoupon> {
  return {
    code: coupon.code,
    type: coupon.type,
    value: coupon.value,
    minSpend: coupon.minSpend,
    maxDiscount: coupon.maxDiscount,
  };
}
