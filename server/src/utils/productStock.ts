import { AppError } from './errorHandler';

type StockProduct = {
  name: string;
  stock: number;
  status?: string;
  sizeStock?: Array<{ size: string; stock: number }>;
};

/** Products listed with sizes (helmets, riding gear) track stock per size. */
export const hasSizes = (product: StockProduct): boolean => Boolean(product.sizeStock?.length);

/** Units available for this order line (per size when the product has sizes). */
export const availableStock = (product: StockProduct, size?: string): number => {
  if (!hasSizes(product)) return product.stock ?? 0;
  return product.sizeStock!.find(s => s.size === size)?.stock ?? 0;
};

/** A sized product needs a valid size on the order line. */
export const assertSizeChosen = (product: StockProduct, size?: string): void => {
  if (!hasSizes(product)) return;
  if (!size) throw new AppError(`Please choose a size for ${product.name}`, 400);
  if (!product.sizeStock!.some(s => s.size === size)) {
    throw new AppError(`Size ${size} is not available for ${product.name}`, 400);
  }
};

/**
 * Change stock by `delta` (negative to reserve, positive to restore). Keeps the per-size rows and
 * the total in step, and flips the product between active / out_of_stock. Caller saves the doc.
 */
export const adjustStock = (product: StockProduct, delta: number, size?: string): void => {
  if (hasSizes(product)) {
    const row = product.sizeStock!.find(s => s.size === size);
    if (row) row.stock = row.stock + delta;
    product.stock = product.sizeStock!.reduce((sum, s) => sum + Math.max(0, s.stock), 0);
  } else {
    product.stock = (product.stock || 0) + delta;
  }
  if (product.stock <= 0 && product.status === 'active') product.status = 'out_of_stock';
  if (product.stock > 0 && product.status === 'out_of_stock') product.status = 'active';
};
