import type { IProductKindSpec, ISpecField, ProductKind } from '../types/productSpec';
import { publicApi } from './api';

let cache: IProductKindSpec[] | null = null;

/** Helmet / riding gear fields and options. Cached for the session. */
export async function getProductSpecs(): Promise<IProductKindSpec[]> {
  if (cache) return cache;
  try {
    const response = await publicApi.get<{ success: boolean; Response?: { specs?: IProductKindSpec[] } }>(
      '/product-specs',
    );
    const specs = response.data.Response?.specs ?? [];
    if (specs.length) cache = specs;
    return specs;
  } catch {
    return [];
  }
}

export function findSpec(specs: IProductKindSpec[], kind?: ProductKind | string | null) {
  return specs.find((s) => s.kind === kind);
}

export function specFieldsFor(spec: IProductKindSpec, gearType?: string): ISpecField[] {
  const gear = spec.gearTypes?.find((g) => g.id === gearType);
  return [...spec.fields, ...(gear?.fields ?? [])];
}

export function specSizesFor(spec: IProductKindSpec, gearType?: string): string[] {
  return spec.gearTypes?.find((g) => g.id === gearType)?.sizes ?? spec.sizes;
}
