import mongoose from 'mongoose';
import { Product, IProductDocument } from '../../models/Product';
import { Category } from '../../models/Category';
import { BusinessRegistration } from '../../models/BusinessRegistration';
import { resolveBatteryTypeName } from '../../utils/batteryProduct';
import { resolveDealerCatalogIds } from '../../utils/dealerCatalogIds';
import { resolveVehicleBrandModelNames } from '../../utils/vehicleProductMapping';
import { VehicleBrand } from '../../models/VehicleBrand';
import { VehicleModel } from '../../models/VehicleModel';
import { NotFoundError } from '../../utils/errorHandler';
import { logger } from '../../utils/logger';

export interface IGetUserProductsRequest {
  page?: number;
  limit?: number;
  search?: string;
  category?: string;
  categoryId?: string;
  vehicleType?: 'Car' | 'Bike';
  vehicleBrandId?: string;
  vehicleModelId?: string;
  minPrice?: number;
  maxPrice?: number;
  sortBy?: string;
  sortOrder?: 'asc' | 'desc';
  dealerId?: string;
}

export interface IDealerInfo {
  id: string;
  businessName: string;
  type: string;
  phone?: string;
  address: string;
  gst?: string;
}

export interface IProductWithDealer {
  id: string;
  dealerId: string;
  name: string;
  brand: string;
  price: number;
  originalPrice?: number;
  discountPercentage?: number;
  stock: number;
  images: string[];
  description?: string;
  category?: string;
  vehicleType?: 'Car' | 'Bike';
  specifications?: Record<string, any>;
  tags?: string[];
  status: string;
  deliveryTimeMinutes?: number;
  returnPolicy?: string;
  returnable?: boolean;
  returnDays?: number;
  deliveryChargeType?: 'free' | 'paid';
  deliveryCharge?: number;
  productKind?: 'helmet' | 'riding_gear' | 'spare_part';
  gearType?: string;
  attributes?: Record<string, string | string[] | number>;
  sizeStock?: Array<{ size: string; stock: number }>;
  colors?: string[];
  isSparePart?: boolean;
  batteryTypeId?: string;
  batteryTypeName?: string;
  voltageV?: number;
  vehicleBrandId?: string;
  vehicleModelId?: string;
  vehicleBrandName?: string;
  vehicleModelName?: string;
  averageRating: number;
  reviewCount: number;
  dealer?: IDealerInfo;
  createdAt: string;
  updatedAt: string;
}

export interface IPaginationResponse {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
}

/**
 * Safely get category by ID with ObjectId validation
 * Returns null if categoryId is invalid or category not found
 */
const getCategoryByIdSafe = async (categoryId: string): Promise<{ name: string } | null> => {
  try {
    // Validate that categoryId is a valid MongoDB ObjectId
    if (!categoryId || !mongoose.Types.ObjectId.isValid(categoryId)) {
      logger.warn(`Invalid categoryId provided: ${categoryId}`);
      return null;
    }

    const category = await Category.findById(categoryId);
    return category ? { name: category.name } : null;
  } catch (error) {
    logger.error(`Error fetching category with ID ${categoryId}:`, error);
    return null;
  }
};

/**
 * Get dealer information by userId or BusinessRegistration document id
 */
const getDealerInfoByUserId = async (userId: string): Promise<IDealerInfo | null> => {
  try {
    let businessRegistration = await BusinessRegistration.findOne({ userId });

    if (!businessRegistration && mongoose.Types.ObjectId.isValid(userId)) {
      businessRegistration = await BusinessRegistration.findById(userId);
    }

    if (!businessRegistration || businessRegistration.status !== 'approved') {
      return null;
    }

    return {
      id: (businessRegistration._id as any).toString(),
      businessName: businessRegistration.businessName,
      type: businessRegistration.type,
      address: businessRegistration.address,
      gst: businessRegistration.gst,
    };
  } catch (error) {
    logger.error('Error getting dealer info by userId:', error);
    return null;
  }
};

/**
 * Load categories, dealers and vehicle names for a whole page of products in a few queries,
 * instead of several lookups per product.
 */
const loadListLookups = async (products: IProductDocument[]) => {
  const validIds = (ids: Array<string | undefined>) =>
    Array.from(new Set(ids.filter((id): id is string => !!id && mongoose.Types.ObjectId.isValid(id))));
  const categoryIds = validIds(products.map(p => String(p.categoryId)));
  const dealerIds = validIds(products.map(p => String(p.userId)));
  const brandIds = validIds(products.map(p => p.vehicleBrandId));
  const modelIds = validIds(products.map(p => p.vehicleModelId));

  const [categories, regsById, regsByUser, brands, models] = await Promise.all([
    categoryIds.length ? Category.find({ _id: { $in: categoryIds } }).select('name').lean() : [],
    dealerIds.length
      ? BusinessRegistration.find({ _id: { $in: dealerIds }, status: 'approved' })
          .select('businessName type address gst userId')
          .lean()
      : [],
    dealerIds.length
      ? BusinessRegistration.find({ userId: { $in: dealerIds }, status: 'approved' })
          .select('businessName type address gst userId')
          .lean()
      : [],
    brandIds.length ? VehicleBrand.find({ _id: { $in: brandIds } }).select('name').lean() : [],
    modelIds.length ? VehicleModel.find({ _id: { $in: modelIds } }).select('name').lean() : [],
  ]);

  const toDealer = (r: any): IDealerInfo => ({
    id: String(r._id),
    businessName: r.businessName,
    type: r.type,
    address: r.address,
    gst: r.gst,
  });
  const dealers = new Map<string, IDealerInfo>();
  for (const r of regsById as any[]) dealers.set(String(r._id), toDealer(r));
  for (const r of regsByUser as any[]) if (r.userId) dealers.set(String(r.userId), toDealer(r));

  return {
    categories: new Map((categories as any[]).map(c => [String(c._id), { name: c.name as string }])),
    dealers,
    vehicleBrands: new Map((brands as any[]).map(b => [String(b._id), b.name as string])),
    vehicleModels: new Map((models as any[]).map(m => [String(m._id), m.name as string])),
  };
};

/**
 * Convert product document to IProductWithDealer interface
 */
const productToIProductWithDealer = async (
  productDoc: IProductDocument,
): Promise<IProductWithDealer> => {
  // Independent lookups — run together instead of one after another.
  const [category, dealerInfo, vehicleNames, batteryTypeName] = await Promise.all([
    getCategoryByIdSafe(productDoc.categoryId),
    getDealerInfoByUserId(productDoc.userId),
    resolveVehicleBrandModelNames(productDoc.vehicleBrandId, productDoc.vehicleModelId),
    resolveBatteryTypeName(productDoc.batteryTypeId),
  ]);

  return {
    id: (productDoc._id as any).toString(),
    dealerId: productDoc.userId,
    name: productDoc.name,
    brand: productDoc.brand,
    price: productDoc.price,
    originalPrice: productDoc.originalPrice,
    discountPercentage: productDoc.discountPercentage,
    stock: productDoc.stock,
    images: productDoc.images,
    description: productDoc.description,
    category: category?.name || undefined,
    vehicleType: productDoc.vehicleType as 'Car' | 'Bike' | undefined,
    specifications: productDoc.specifications || {},
    tags: productDoc.tags || [],
    status: productDoc.status,
    deliveryTimeMinutes: productDoc.deliveryTimeMinutes,
    returnPolicy: productDoc.returnPolicy,
    returnable: productDoc.returnable,
    returnDays: productDoc.returnDays,
    deliveryChargeType: productDoc.deliveryChargeType,
    deliveryCharge: productDoc.deliveryCharge,
    productKind: productDoc.productKind,
    gearType: productDoc.gearType,
    attributes: productDoc.attributes,
    sizeStock: productDoc.sizeStock,
    colors: productDoc.colors,
    isSparePart: productDoc.isSparePart,
    batteryTypeId: productDoc.batteryTypeId,
    batteryTypeName,
    voltageV: productDoc.voltageV,
    vehicleBrandId: productDoc.vehicleBrandId,
    vehicleModelId: productDoc.vehicleModelId,
    vehicleBrandName: vehicleNames.vehicleBrandName,
    vehicleModelName: vehicleNames.vehicleModelName,
    averageRating: productDoc.averageRating ?? 0,
    reviewCount: productDoc.reviewCount ?? 0,
    dealer: dealerInfo || undefined,
    createdAt: productDoc.createdAt?.toISOString() || new Date().toISOString(),
    updatedAt: productDoc.updatedAt?.toISOString() || new Date().toISOString(),
  };
};

/**
 * Get all products for users (marketplace) with dealer information
 * Only returns active products from approved dealers
 */
export const getAllProductsForUsers = async (
  query: IGetUserProductsRequest,
): Promise<{ products: IProductWithDealer[]; pagination: IPaginationResponse }> => {
  try {
    logger.info(`[getAllProductsForUsers] Called with query:`, JSON.stringify(query, null, 2));
    const page = query.page || 1;
    const limit = query.limit || 10;
    const skip = (page - 1) * limit;

    const filter: any = {
      status: 'active', // Only show active products
    };

    if (query.search) {
      filter.$or = [
        { name: { $regex: query.search, $options: 'i' } },
        { brand: { $regex: query.search, $options: 'i' } },
        { description: { $regex: query.search, $options: 'i' } },
      ];
    }

    if (query.categoryId && mongoose.Types.ObjectId.isValid(query.categoryId)) {
      filter.categoryId = query.categoryId;
    } else if (query.category) {
      const category = await Category.findOne({ name: { $regex: query.category, $options: 'i' } });
      if (category) {
        filter.categoryId = (category._id as any).toString();
      }
    }

    if (query.vehicleType) {
      filter.vehicleType = query.vehicleType;
    }

    if (query.vehicleBrandId) {
      filter.vehicleBrandId = query.vehicleBrandId;
    }

    if (query.vehicleModelId) {
      filter.vehicleModelId = query.vehicleModelId;
    }

    if (query.minPrice !== undefined || query.maxPrice !== undefined) {
      filter.price = {};
      if (query.minPrice !== undefined) filter.price.$gte = query.minPrice;
      if (query.maxPrice !== undefined) filter.price.$lte = query.maxPrice;
    }

    // Only filter by dealerId if explicitly specified in query
    if (query.dealerId) {
      const catalogIds = await resolveDealerCatalogIds(query.dealerId);
      filter.userId = catalogIds.length > 1 ? { $in: catalogIds } : catalogIds[0] ?? query.dealerId;
      logger.info(`[getAllProductsForUsers] Filtering products by dealerId: ${query.dealerId}`);
    }

    const sortBy = query.sortBy || 'createdAt';
    const sortOrder = query.sortOrder === 'asc' ? 1 : -1;
    const sort: any = { [sortBy]: sortOrder };

    logger.info(`[getAllProductsForUsers] Final filter:`, JSON.stringify(filter, null, 2));
    logger.info(`[getAllProductsForUsers] Sort:`, JSON.stringify(sort, null, 2));
    logger.info(`[getAllProductsForUsers] Pagination: page=${page}, limit=${limit}, skip=${skip}`);

    // Fetch products directly - no BusinessRegistration filtering
    const [products, total] = await Promise.all([
      Product.find(filter).sort(sort).skip(skip).limit(limit),
      Product.countDocuments(filter),
    ]);

    logger.info(`[getAllProductsForUsers] Found ${products.length} products (total: ${total})`);

    // Convert products - no dealer info assignment needed
    // Backend already ensures only approved dealers can add products
    const lookups = await loadListLookups(products);
    const productsWithDealer = await Promise.all(
      products.map(async (productDoc: IProductDocument) => {
        const category = lookups.categories.get(String(productDoc.categoryId));
        const dealerInfo = lookups.dealers.get(String(productDoc.userId));

        return {
          id: (productDoc._id as any).toString(),
          dealerId: productDoc.userId,
          name: productDoc.name,
          brand: productDoc.brand,
          price: productDoc.price,
          originalPrice: productDoc.originalPrice,
          discountPercentage: productDoc.discountPercentage,
          stock: productDoc.stock,
          images: productDoc.images,
          description: productDoc.description,
          category: category?.name || undefined,
          vehicleType: productDoc.vehicleType as 'Car' | 'Bike' | undefined,
          specifications: productDoc.specifications || {},
          tags: productDoc.tags || [],
          status: productDoc.status,
          deliveryTimeMinutes: productDoc.deliveryTimeMinutes,
          returnPolicy: productDoc.returnPolicy,
          returnable: productDoc.returnable,
          returnDays: productDoc.returnDays,
          deliveryChargeType: productDoc.deliveryChargeType,
          deliveryCharge: productDoc.deliveryCharge,
          productKind: productDoc.productKind,
          gearType: productDoc.gearType,
          attributes: productDoc.attributes,
          sizeStock: productDoc.sizeStock,
          colors: productDoc.colors,
          isSparePart: productDoc.isSparePart,
          vehicleBrandId: productDoc.vehicleBrandId,
          vehicleModelId: productDoc.vehicleModelId,
          vehicleBrandName: productDoc.vehicleBrandId
            ? lookups.vehicleBrands.get(productDoc.vehicleBrandId)
            : undefined,
          vehicleModelName: productDoc.vehicleModelId
            ? lookups.vehicleModels.get(productDoc.vehicleModelId)
            : undefined,
          averageRating: productDoc.averageRating ?? 0,
          reviewCount: productDoc.reviewCount ?? 0,
          dealer: dealerInfo ?? undefined,
          createdAt: productDoc.createdAt?.toISOString() || new Date().toISOString(),
          updatedAt: productDoc.updatedAt?.toISOString() || new Date().toISOString(),
        };
      }),
    );

    logger.info(`[getAllProductsForUsers] Returning ${productsWithDealer.length} products (all from approved dealers)`);

    return {
      products: productsWithDealer,
      pagination: {
        page,
        limit,
        total,
        totalPages: Math.ceil(total / limit),
      },
    };
  } catch (error) {
    logger.error('Error getting products for users:', error);
    throw error;
  }
};

/**
 * Get product by ID for users with dealer information
 */
export const getProductByIdForUsers = async (productId: string): Promise<IProductWithDealer> => {
  try {
    const product = await Product.findById(productId);

    if (!product) {
      throw new NotFoundError('Product not found');
    }

    if (product.status !== 'active') {
      throw new NotFoundError('Product not available');
    }

    // No BusinessRegistration check needed - backend already ensures only approved dealers can add products
    return await productToIProductWithDealer(product);
  } catch (error) {
    logger.error('Error getting product by ID for users:', error);
    throw error;
  }
};

