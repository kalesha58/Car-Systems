import type { IProduct } from '@app-types/product';

/** "Within 3 days", or null when the dealer hasn't set a delivery time. */
export function formatDeliveryTime(deliveryTimeMinutes?: number): string | null {
  if (!deliveryTimeMinutes || deliveryTimeMinutes <= 0) return null;
  const days = Math.max(1, Math.round(deliveryTimeMinutes / (24 * 60)));
  return days === 1 ? 'Within 1 day' : `Within ${days} days`;
}

/** "Free delivery" / "₹49 delivery", or null when the dealer hasn't set it. */
export function formatDeliveryCharge(
  product: Pick<IProduct, 'deliveryChargeType' | 'deliveryCharge'>,
): string | null {
  if (product.deliveryChargeType === 'free') return 'Free delivery';
  if (product.deliveryChargeType === 'paid' && product.deliveryCharge) {
    return `₹${product.deliveryCharge} delivery`;
  }
  return null;
}
