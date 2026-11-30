import mongoose from 'mongoose';
import { getKindForCategoryName } from '../data/productSpecConfig';
import { VehicleBrand } from '../models/VehicleBrand';
import { VehicleModel } from '../models/VehicleModel';
import { DropdownOption } from '../models/DropdownOption';
import { Category, CategoryTileGroup } from '../models/Category';
import { BatteryType } from '../models/BatteryType';
import { ProductBrand } from '../models/ProductBrand';
import { Product } from '../models/Product';
import { DealerVehicle } from '../models/DealerVehicle';
import { Service } from '../models/Service';
import { logger } from '../utils/logger';

const ACTIVE_SERVICE_FILTER = { isActive: { $ne: false } };

type LeanCategory = {
  _id: mongoose.Types.ObjectId;
  name: string;
  imageUrl?: string;
  sortOrder?: number;
  tileGroup?: CategoryTileGroup;
  productKind?: "helmet" | "riding_gear" | "spare_part";
};

export interface IDropdownOption {
  label: string;
  value: string;
}

/** Category row for storefront + forms; optional tile metadata from Mongo Category. */
export interface IDropdownCategoryOption extends IDropdownOption {
  imageUrl?: string;
  sortOrder?: number;
  tileGroup?: 'products' | 'vehicles' | 'services';
  productKind?: 'helmet' | 'riding_gear' | 'spare_part';
  activeProductCount?: number;
}

export interface IDropdownResponse {
  vehicleTypes: IDropdownOption[];
  brands: IDropdownOption[];
  models: IDropdownOption[];
  availability: IDropdownOption[];
  fuelTypes: IDropdownOption[];
  transmission: IDropdownOption[];
  condition: IDropdownOption[];
  businessTypes: IDropdownOption[];
  categories: IDropdownCategoryOption[];
  /** Available dealer listings (cars/bikes for sale) — used by Store home Vehicle Categories. */
  dealerVehicleCount?: number;
  /** Active dealer services — used by Store home Service Categories. */
  activeServiceCount?: number;
  /** Active services grouped by serviceType (e.g. tire_service). */
  serviceTypeCounts?: Record<string, number>;
  batteryTypes: IDropdownOption[];
  productBrands: Array<IDropdownOption & { groups: string[] }>;
}

export const getDropdownOptions = async (
  vehicleType?: string,
  brandId?: string,
  storeTiles?: boolean,
): Promise<IDropdownResponse> => {
  try {
    // Fetch vehicle types from DropdownOption
    const vehicleTypeOptions = await DropdownOption.find({
      type: 'vehicleType',
      status: 'active',
    })
      .sort({ order: 1 })
      .lean();

    // Fetch brands - filter by vehicleType if provided
    const brandFilter: any = { status: 'active' };
    if (vehicleType) {
      brandFilter.type = vehicleType;
    }
    const brands = await VehicleBrand.find(brandFilter).sort({ name: 1 }).lean();

    // Fetch models - filter by brandId if provided
    const modelFilter: any = { status: 'active' };
    if (brandId) {
      modelFilter.brandId = brandId;
    }
    const models = await VehicleModel.find(modelFilter).sort({ name: 1 }).lean();

    // Fetch availability options
    const availabilityOptions = await DropdownOption.find({
      type: 'availability',
      status: 'active',
    })
      .sort({ order: 1 })
      .lean();

    // Fetch fuel types
    const fuelTypeOptions = await DropdownOption.find({
      type: 'fuelType',
      status: 'active',
    })
      .sort({ order: 1 })
      .lean();

    // Fetch transmission options
    const transmissionOptions = await DropdownOption.find({
      type: 'transmission',
      status: 'active',
    })
      .sort({ order: 1 })
      .lean();

    // Fetch condition options
    const conditionOptions = await DropdownOption.find({
      type: 'condition',
      status: 'active',
    })
      .sort({ order: 1 })
      .lean();

    // Fetch business types
    const businessTypeOptions = await DropdownOption.find({
      type: 'businessType',
      status: 'active',
    })
      .sort({ order: 1 })
      .lean();

    // Fetch categories (Store tiles may include imageUrl, sortOrder, tileGroup)
    const categories = await Category.find({ status: 'active' })
      .sort({ sortOrder: 1, name: 1 })
      .lean<LeanCategory[]>();

    const [productCountRows, dealerVehicleCount, serviceTypeCountRows, activeServiceCount] =
      await Promise.all([
      Product.aggregate<{ _id: string; count: number }>([
        { $match: { status: 'active' } },
        { $group: { _id: '$categoryId', count: { $sum: 1 } } },
      ]),
      storeTiles
        ? DealerVehicle.countDocuments({ availability: 'available' })
        : Promise.resolve(undefined),
      storeTiles
        ? Service.aggregate<{ _id: string; count: number }>([
            { $match: ACTIVE_SERVICE_FILTER },
            { $group: { _id: '$serviceType', count: { $sum: 1 } } },
          ])
        : Promise.resolve([]),
      storeTiles
        ? Service.countDocuments(ACTIVE_SERVICE_FILTER)
        : Promise.resolve(undefined),
    ]);
    const activeProductCountByCategory = new Map<string, number>(
      productCountRows.map((row) => [String(row._id), row.count]),
    );
    const serviceTypeCounts: Record<string, number> = {};
    for (const row of serviceTypeCountRows) {
      if (row._id) {
        serviceTypeCounts[String(row._id)] = row.count;
      }
    }

    let categoryOptions: IDropdownCategoryOption[] = categories.map((category) => {
      const categoryId = category._id.toString();
      return {
        label: category.name,
        value: categoryId,
        imageUrl: category.imageUrl,
        sortOrder: category.sortOrder ?? 0,
        tileGroup: category.tileGroup,
        productKind: category.productKind ?? getKindForCategoryName(category.name),
        activeProductCount: activeProductCountByCategory.get(categoryId) ?? 0,
      };
    });

    if (storeTiles) {
      categoryOptions = categoryOptions.filter((cat) => (cat.activeProductCount ?? 0) > 0);
    }

    const batteryTypes = await BatteryType.find({ status: 'active' })
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    const productBrands = await ProductBrand.find({ status: 'active' })
      .sort({ sortOrder: 1, name: 1 })
      .lean();

    // Map to IDropdownOption format
    return {
      vehicleTypes: vehicleTypeOptions.map((opt) => ({
        label: opt.label,
        value: opt.value,
      })),
      brands: brands.map((brand) => ({
        label: brand.name,
        value: (brand._id as any).toString(),
      })),
      models: models.map((model) => ({
        label: model.name,
        value: (model._id as any).toString(),
      })),
      availability: availabilityOptions.map((opt) => ({
        label: opt.label,
        value: opt.value,
      })),
      fuelTypes: fuelTypeOptions.map((opt) => ({
        label: opt.label,
        value: opt.value,
      })),
      transmission: transmissionOptions.map((opt) => ({
        label: opt.label,
        value: opt.value,
      })),
      condition: conditionOptions.map((opt) => ({
        label: opt.label,
        value: opt.value,
      })),
      businessTypes: businessTypeOptions.map((opt) => ({
        label: opt.label,
        value: opt.value,
      })),
      categories: categoryOptions,
      ...(storeTiles
        ? {
            dealerVehicleCount: dealerVehicleCount ?? 0,
            activeServiceCount: activeServiceCount ?? 0,
            serviceTypeCounts,
          }
        : {}),
      batteryTypes: batteryTypes.map((type) => ({
        label: type.name,
        value: type._id.toString(),
      })),
      productBrands: productBrands.map((brand) => ({
        label: brand.name,
        value: brand.name,
        groups: (brand as { groups?: string[] }).groups ?? [],
      })),
    };
  } catch (error) {
    logger.error('Error fetching dropdown options:', error);
    throw error;
  }
};

