export interface DropdownOption {
  label: string;
  value: string;
  /** Categories: helmet / riding gear / spare parts use their own fields and filters. */
  productKind?: 'helmet' | 'riding_gear' | 'spare_part';
  /** Product brands: which kinds of product the brand is offered for (empty = general). */
  groups?: string[];
}

export interface DropdownResponse {
  vehicleTypes: DropdownOption[];
  brands: DropdownOption[];
  models: DropdownOption[];
  availability: DropdownOption[];
  fuelTypes: DropdownOption[];
  transmission: DropdownOption[];
  condition: DropdownOption[];
  businessTypes: DropdownOption[];
  categories: DropdownOption[];
  batteryTypes: DropdownOption[];
  productBrands: DropdownOption[];
}

export interface DropdownApiResponse {
  success?: boolean;
  Response: DropdownResponse;
}
