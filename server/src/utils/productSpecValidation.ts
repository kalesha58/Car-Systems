import {
  fieldsFor,
  getKindSpec,
  ProductKind,
  sizesFor,
  ISpecField,
} from '../data/productSpecConfig';
import { AppError } from './errorHandler';

export type SpecValue = string | string[] | number;

export interface IProductSpecInput {
  gearType?: string | null;
  attributes?: Record<string, unknown> | null;
  sizeStock?: Array<{ size: string; stock: number }> | null;
  colors?: string[] | null;
}

export interface INormalizedProductSpec {
  productKind?: ProductKind;
  gearType?: string;
  attributes?: Record<string, SpecValue>;
  sizeStock?: Array<{ size: string; stock: number }>;
  colors?: string[];
  /** Total of sizeStock, used as the product's stock when sizes are tracked. */
  totalStock?: number;
}

const isEmpty = (v: unknown) =>
  v === undefined || v === null || v === '' || (Array.isArray(v) && v.length === 0);

const cleanValue = (field: ISpecField, raw: unknown): SpecValue | undefined => {
  if (isEmpty(raw)) return undefined;
  switch (field.type) {
    case 'single': {
      const value = String(raw).trim();
      if (field.options && !field.options.includes(value)) {
        throw new AppError(`"${value}" is not a valid ${field.label}`, 400);
      }
      return value;
    }
    case 'multi': {
      const list = (Array.isArray(raw) ? raw : [raw]).map(v => String(v).trim()).filter(Boolean);
      const invalid = field.options ? list.find(v => !field.options!.includes(v)) : undefined;
      if (invalid) throw new AppError(`"${invalid}" is not a valid ${field.label}`, 400);
      const unique = Array.from(new Set(list));
      return unique.length ? unique : undefined;
    }
    case 'number': {
      const n = Number(raw);
      if (!Number.isFinite(n) || n <= 0) throw new AppError(`${field.label} must be a positive number`, 400);
      return n;
    }
    default:
      return String(raw).trim().slice(0, 200) || undefined;
  }
};

/**
 * Check helmet / riding gear details against the shared spec list and return clean values.
 * Products of other kinds get no structured details.
 */
export const normalizeProductSpec = (
  kind: ProductKind | undefined,
  input: IProductSpecInput,
): INormalizedProductSpec => {
  const spec = getKindSpec(kind);
  if (!kind || !spec) return { productKind: kind };

  let gearType: string | undefined;
  if (spec.gearTypes?.length) {
    gearType = input.gearType ? String(input.gearType) : undefined;
    if (!gearType || !spec.gearTypes.some(g => g.id === gearType)) {
      throw new AppError(`Please choose the type of ${spec.label.toLowerCase()}`, 400);
    }
  }

  const attributes: Record<string, SpecValue> = {};
  const raw = input.attributes ?? {};
  for (const field of fieldsFor(kind, gearType)) {
    const value = cleanValue(field, raw[field.key]);
    if (value === undefined) {
      if (field.required) throw new AppError(`${field.label} is required`, 400);
      continue;
    }
    attributes[field.key] = value;
  }

  // Helmets sold in India must carry BIS certification (ISI mark).
  if (kind === 'helmet') {
    const certs = (attributes.certifications as string[] | undefined) ?? [];
    if (!certs.includes('ISI/BIS')) {
      throw new AppError('Helmets must be ISI/BIS certified to be listed', 400);
    }
  }

  const allowedSizes = sizesFor(kind, gearType);
  const sizeStock: Array<{ size: string; stock: number }> = [];
  for (const row of input.sizeStock ?? []) {
    const size = String(row?.size ?? '').trim();
    const stock = Number(row?.stock);
    if (!size) continue;
    if (!allowedSizes.includes(size)) throw new AppError(`Size "${size}" is not valid here`, 400);
    if (!Number.isInteger(stock) || stock < 0) throw new AppError(`Stock for size ${size} must be 0 or more`, 400);
    if (sizeStock.some(s => s.size === size)) continue;
    sizeStock.push({ size, stock });
  }
  if (sizeStock.length === 0) throw new AppError('Add at least one size with its stock', 400);
  sizeStock.sort((a, b) => allowedSizes.indexOf(a.size) - allowedSizes.indexOf(b.size));

  const colors = spec.colorsEnabled
    ? Array.from(new Set((input.colors ?? []).map(c => String(c).trim()).filter(Boolean))).slice(0, 12)
    : [];

  return {
    productKind: kind,
    gearType,
    attributes,
    sizeStock,
    colors,
    totalStock: sizeStock.reduce((sum, s) => sum + s.stock, 0),
  };
};
