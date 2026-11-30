import {
  ProductBrand,
  IProductBrandDocument,
  PRODUCT_BRAND_GROUPS,
  ProductBrandGroup,
} from '../../models/ProductBrand';
import { AppError } from '../../utils/errorHandler';
import { Product } from '../../models/Product';
import { NotFoundError, ConflictError } from '../../utils/errorHandler';
import { logger } from '../../utils/logger';

export interface IProductBrand {
  id: string;
  name: string;
  status: 'active' | 'inactive';
  sortOrder: number;
  groups: ProductBrandGroup[];
  products?: number;
  createdAt: string;
}

export interface IGetProductBrandsRequest {
  search?: string;
  status?: 'active' | 'inactive';
  group?: ProductBrandGroup;
}

export interface ICreateProductBrandRequest {
  name: string;
  status?: 'active' | 'inactive';
  sortOrder?: number;
  groups?: ProductBrandGroup[];
}

export interface IUpdateProductBrandRequest {
  name?: string;
  status?: 'active' | 'inactive';
  sortOrder?: number;
  groups?: ProductBrandGroup[];
}

const normalizeGroups = (groups: unknown): ProductBrandGroup[] => {
  if (groups === undefined || groups === null) return [];
  if (!Array.isArray(groups)) throw new AppError('groups must be a list', 400);
  const invalid = groups.find(g => !PRODUCT_BRAND_GROUPS.includes(g));
  if (invalid) throw new AppError(`Unknown brand group "${invalid}"`, 400);
  return Array.from(new Set(groups as ProductBrandGroup[]));
};

const productBrandToInterface = async (doc: IProductBrandDocument): Promise<IProductBrand> => {
  const products = await Product.countDocuments({ brand: doc.name });

  return {
    id: (doc._id as any).toString(),
    name: doc.name,
    status: doc.status,
    sortOrder: doc.sortOrder ?? 0,
    groups: doc.groups ?? [],
    products,
    createdAt: doc.createdAt?.toISOString() || new Date().toISOString(),
  };
};

export const getProductBrands = async (query: IGetProductBrandsRequest): Promise<IProductBrand[]> => {
  const filter: Record<string, unknown> = {};

  if (query.search) {
    filter.name = { $regex: query.search, $options: 'i' };
  }

  if (query.status) {
    filter.status = query.status;
  }

  if (query.group === 'general') {
    filter.$or = [{ groups: { $size: 0 } }, { groups: { $exists: false } }, { groups: 'general' }];
  } else if (query.group) {
    filter.groups = query.group;
  }

  const brands = await ProductBrand.find(filter).sort({ sortOrder: 1, name: 1 });
  return Promise.all(brands.map(productBrandToInterface));
};

export const getProductBrandById = async (id: string): Promise<IProductBrand> => {
  const doc = await ProductBrand.findById(id);
  if (!doc) {
    throw new NotFoundError('Product brand not found');
  }
  return productBrandToInterface(doc);
};

export const createProductBrand = async (data: ICreateProductBrandRequest): Promise<IProductBrand> => {
  const existing = await ProductBrand.findOne({ name: { $regex: new RegExp(`^${data.name}$`, 'i') } });
  if (existing) {
    throw new ConflictError('Product brand with this name already exists');
  }

  const doc = new ProductBrand({
    name: data.name.trim(),
    status: data.status || 'active',
    sortOrder: data.sortOrder ?? 0,
    groups: normalizeGroups(data.groups),
  });

  await doc.save();
  logger.info(`Product brand created: ${doc.name}`);
  return productBrandToInterface(doc);
};

export const updateProductBrand = async (
  id: string,
  data: IUpdateProductBrandRequest,
): Promise<IProductBrand> => {
  const doc = await ProductBrand.findById(id);
  if (!doc) {
    throw new NotFoundError('Product brand not found');
  }

  const previousName = doc.name;

  if (data.name !== undefined) {
    const existing = await ProductBrand.findOne({
      name: { $regex: new RegExp(`^${data.name}$`, 'i') },
      _id: { $ne: id },
    });
    if (existing) {
      throw new ConflictError('Product brand with this name already exists');
    }
    doc.name = data.name.trim();
  }

  if (data.status !== undefined) {
    doc.status = data.status;
  }

  if (data.sortOrder !== undefined) {
    doc.sortOrder = data.sortOrder;
  }

  if (data.groups !== undefined) {
    doc.groups = normalizeGroups(data.groups);
  }

  await doc.save();

  if (data.name !== undefined && data.name.trim() !== previousName) {
    await Product.updateMany({ brand: previousName }, { brand: doc.name });
  }

  return productBrandToInterface(doc);
};

export const deleteProductBrand = async (id: string): Promise<void> => {
  const doc = await ProductBrand.findById(id);
  if (!doc) {
    throw new NotFoundError('Product brand not found');
  }

  const inUse = await Product.countDocuments({ brand: doc.name });
  if (inUse > 0) {
    throw new ConflictError('Cannot delete product brand that is used by products');
  }

  await ProductBrand.findByIdAndDelete(id);
  logger.info(`Product brand deleted: ${id}`);
};
