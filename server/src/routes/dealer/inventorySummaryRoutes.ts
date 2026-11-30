import { Router, Response } from 'express';
import { authMiddleware } from '../../middleware/authMiddleware';
import { dealerMiddleware } from '../../middleware/dealerMiddleware';
import { Product } from '../../models/Product';
import { Service } from '../../models/Service';
import { DealerVehicle } from '../../models/DealerVehicle';
import { errorHandler, IAppError } from '../../utils/errorHandler';

/** Matches the app's "low stock" rule (utils/displayMappers.getProductStockStatus). */
const LOW_STOCK_MAX = 10;

const router = Router();
router.use(authMiddleware);
router.use(dealerMiddleware);

/**
 * GET /api/dealer/inventory-summary
 * Counts for the dealer dashboard / profile, so the app doesn't download every product,
 * vehicle and service just to count them.
 */
router.get('/', async (req, res: Response) => {
  try {
    const dealerId = (req as { dealerId?: string }).dealerId!;
    const [products, lowStock, vehicles, services] = await Promise.all([
      Product.countDocuments({ userId: dealerId }),
      Product.countDocuments({ userId: dealerId, stock: { $lte: LOW_STOCK_MAX } }),
      DealerVehicle.countDocuments({ dealerId }),
      Service.countDocuments({ dealerId }),
    ]);
    res.status(200).json({ success: true, Response: { products, lowStock, vehicles, services } });
  } catch (error) {
    errorHandler(error as IAppError, res);
  }
});

export default router;
