import type {
  ProductFilters,
  ServiceFilters,
  VehicleFilters,
} from '@components/marketplace/MarketplaceFilterSheet';
import type { IProduct } from '../types/product';
import type { IService } from '../types/service';
import type { IDealerVehicle } from '../types/vehicle';

function matchesProductPrice(price: number, range: ProductFilters['priceRange']) {
  if (range === 'all') return true;
  if (range === 'under1k') return price < 1000;
  if (range === '1k-5k') return price >= 1000 && price <= 5000;
  return price > 5000;
}

function matchesVehiclePrice(price: number, range: VehicleFilters['priceRange']) {
  if (range === 'all') return true;
  if (range === 'under5l') return price < 500000;
  if (range === '5l-15l') return price >= 500000 && price <= 1500000;
  return price > 1500000;
}

function matchesServicePrice(price: number, range: ServiceFilters['priceRange']) {
  if (range === 'all') return true;
  if (range === 'under1k') return price < 1000;
  if (range === '1k-3k') return price >= 1000 && price <= 3000;
  return price > 3000;
}

function isProductInStock(product: IProduct): boolean {
  return product.stock > 0 && product.status === 'active';
}

/** Spec value (string or list) contains any of the chosen options. */
function matchesSpec(value: unknown, chosen: string[]): boolean {
  if (!chosen.length) return true;
  const values = Array.isArray(value) ? value.map(String) : value === undefined ? [] : [String(value)];
  return chosen.some((c) => values.includes(c));
}

function toTimestamp(value?: string): number {
  if (!value) return 0;
  const ms = Date.parse(value);
  return Number.isNaN(ms) ? 0 : ms;
}

export function filterProducts(products: IProduct[], filters: ProductFilters) {
  const filtered = products.filter((product) => {
    // Category filter uses category names (it used to compare ids like "riding-gear" and never matched).
    if (filters.categories.length && !filters.categories.includes(product.category ?? '')) {
      return false;
    }
    if (filters.gearTypes?.length && !filters.gearTypes.includes(product.gearType ?? '')) {
      return false;
    }
    if (
      filters.sizes?.length &&
      !(product.sizeStock ?? []).some((s) => s.stock > 0 && filters.sizes.includes(s.size))
    ) {
      return false;
    }
    for (const [key, chosen] of Object.entries(filters.specs ?? {})) {
      if (!matchesSpec(product.attributes?.[key], chosen)) return false;
    }
    if (filters.vehicleBrands?.length && !filters.vehicleBrands.includes(product.vehicleBrandName ?? '')) {
      return false;
    }
    if (filters.brands.length && !filters.brands.includes(product.brand)) {
      return false;
    }
    if (!matchesProductPrice(product.price, filters.priceRange)) {
      return false;
    }
    if (filters.inStockOnly && !isProductInStock(product)) {
      return false;
    }
    return true;
  });

  switch (filters.sortBy) {
    case 'price-asc':
      return filtered.sort((a, b) => a.price - b.price);
    case 'price-desc':
      return filtered.sort((a, b) => b.price - a.price);
    case 'popular':
      return filtered.sort(
        (a, b) =>
          (b.reviewCount ?? 0) - (a.reviewCount ?? 0) ||
          (b.averageRating ?? 0) - (a.averageRating ?? 0) ||
          (b.discountPercentage ?? 0) - (a.discountPercentage ?? 0),
      );
    case 'rating':
      return filtered.sort(
        (a, b) =>
          (b.averageRating ?? 0) - (a.averageRating ?? 0) ||
          (b.reviewCount ?? 0) - (a.reviewCount ?? 0),
      );
    case 'discount':
      return filtered.sort(
        (a, b) => (b.discountPercentage ?? 0) - (a.discountPercentage ?? 0) || a.price - b.price,
      );
    case 'newest':
      return filtered.sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt));
    default:
      return filtered;
  }
}

export function filterVehicles(vehicles: IDealerVehicle[], filters: VehicleFilters) {
  const filtered = vehicles.filter((vehicle) => {
    const typeKey = vehicle.vehicleType?.toLowerCase() as 'car' | 'bike' | undefined;
    if (filters.types.length && typeKey && !filters.types.includes(typeKey)) {
      return false;
    }
    if (filters.fuels.length && vehicle.fuelType && !filters.fuels.includes(vehicle.fuelType)) {
      return false;
    }
    if (
      filters.transmissions.length &&
      vehicle.transmission &&
      !filters.transmissions.includes(vehicle.transmission)
    ) {
      return false;
    }
    if (filters.brands.length && !filters.brands.includes(vehicle.brand)) {
      return false;
    }
    if (!matchesVehiclePrice(vehicle.price, filters.priceRange)) {
      return false;
    }
    return true;
  });

  switch (filters.sortBy) {
    case 'price-asc':
      return filtered.sort((a, b) => a.price - b.price);
    case 'price-desc':
      return filtered.sort((a, b) => b.price - a.price);
    case 'year-desc':
      return filtered.sort((a, b) => (b.year ?? 0) - (a.year ?? 0));
    case 'newest':
      return filtered.sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt));
    default:
      return filtered;
  }
}

export function filterServices(services: IService[], filters: ServiceFilters) {
  const filtered = services.filter((service) => {
    if (filters.categories.length && service.category && !filters.categories.includes(service.category)) {
      return false;
    }
    if (filters.openNow && service.isActive === false) {
      return false;
    }
    if (!matchesServicePrice(service.price, filters.priceRange)) {
      return false;
    }
    return true;
  });

  switch (filters.sortBy) {
    case 'price-asc':
      return filtered.sort((a, b) => a.price - b.price);
    case 'price-desc':
      return filtered.sort((a, b) => b.price - a.price);
    case 'duration-asc':
      return filtered.sort((a, b) => (a.durationMinutes ?? 0) - (b.durationMinutes ?? 0));
    case 'newest':
      return filtered.sort((a, b) => toTimestamp(b.createdAt) - toTimestamp(a.createdAt));
    default:
      return filtered;
  }
}
