/** Mirrors server/src/data/productSpecConfig.ts (served at GET /api/product-specs). */
export type ProductKind = 'helmet' | 'riding_gear' | 'spare_part';
export type SpecFieldType = 'single' | 'multi' | 'text' | 'number';
export type SpecSection = 'safety' | 'features' | 'specs';

export interface ISpecField {
  key: string;
  label: string;
  type: SpecFieldType;
  section: SpecSection;
  options?: string[];
  required?: boolean;
  filterable?: boolean;
  unit?: string;
  placeholder?: string;
}

export interface IGearType {
  id: string;
  label: string;
  sizes: string[];
  fields: ISpecField[];
}

export interface IProductKindSpec {
  kind: ProductKind;
  label: string;
  categoryName: string;
  brandGroup?: 'helmet' | 'riding_gear';
  sizes: string[];
  colorsEnabled: boolean;
  fields: ISpecField[];
  gearTypes?: IGearType[];
}

export type SpecValue = string | string[] | number;
export type SpecAttributes = Record<string, SpecValue>;
export interface ISizeStock {
  size: string;
  stock: number;
}
