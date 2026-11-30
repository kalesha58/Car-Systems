/**
 * Structured product details for helmets and riding gear.
 *
 * One list drives the dealer product form, the product page (Safety / Features / Specifications)
 * and the customer filters, so they always agree. Served to the app at GET /api/product-specs.
 */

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
  /** Shown as a filter on the customer side. */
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
  /** Category name in the store that uses this spec. */
  categoryName: string;
  /** Brand group used for the dealer brand dropdown and the brand filter. */
  brandGroup?: 'helmet' | 'riding_gear';
  sizes: string[];
  colorsEnabled: boolean;
  fields: ISpecField[];
  /** Riding gear: the dealer first picks a type, which adds its own fields and sizes. */
  gearTypes?: IGearType[];
}

const LETTER_SIZES = ['XS', 'S', 'M', 'L', 'XL', 'XXL', 'XXXL'];
const GENDER: ISpecField = {
  key: 'gender',
  label: 'For',
  type: 'single',
  section: 'specs',
  options: ['Men', 'Women', 'Unisex'],
};
const CE_CERTIFIED: ISpecField = {
  key: 'ceLevel',
  label: 'CE protection level',
  type: 'single',
  section: 'safety',
  options: ['Not CE certified', 'CE Level 1', 'CE Level 2'],
  filterable: true,
};
const WEATHER: ISpecField = {
  key: 'weather',
  label: 'Weather',
  type: 'multi',
  section: 'features',
  options: ['Summer', 'Winter', 'All Season', 'Waterproof', 'Rain'],
  filterable: true,
};

export const HELMET_SPEC: IProductKindSpec = {
  kind: 'helmet',
  label: 'Helmet',
  categoryName: 'Helmets',
  brandGroup: 'helmet',
  sizes: LETTER_SIZES,
  colorsEnabled: true,
  fields: [
    {
      key: 'helmetType',
      label: 'Helmet type',
      type: 'single',
      section: 'specs',
      required: true,
      filterable: true,
      options: ['Full Face', 'Modular', 'Open Face', 'Half Face', 'Off-Road / Motocross', 'Dual-Sport', 'Racing'],
    },
    {
      key: 'certifications',
      label: 'Certification',
      type: 'multi',
      section: 'safety',
      required: true,
      filterable: true,
      options: ['ISI/BIS', 'ECE 22.06', 'DOT', 'SNELL'],
    },
    {
      key: 'bisNumber',
      label: 'ISI/BIS licence number',
      type: 'text',
      section: 'safety',
      required: true,
      placeholder: 'e.g. CM/L-1234567',
    },
    {
      key: 'shellMaterial',
      label: 'Shell material',
      type: 'single',
      section: 'safety',
      filterable: true,
      options: ['ABS', 'Polycarbonate', 'Fiberglass', 'Carbon Fiber', 'Other'],
    },
    {
      key: 'protection',
      label: 'Protection',
      type: 'multi',
      section: 'safety',
      options: ['EPS liner', 'Chin protection'],
    },
    {
      key: 'visor',
      label: 'Visor',
      type: 'multi',
      section: 'features',
      options: [
        'Clear',
        'Tinted',
        'Smoked',
        'Photochromic',
        'Anti-Fog',
        'Scratch Resistant',
        'Pinlock Compatible',
        'Quick-Release Visor',
      ],
    },
    {
      key: 'features',
      label: 'Features',
      type: 'multi',
      section: 'features',
      filterable: true,
      options: [
        'Ventilation',
        'Sun Visor',
        'Bluetooth/Intercom Ready',
        'Removable Padding',
        'Washable Padding',
        'Breathable Interior',
        'Chin Curtain',
        'Breath Deflector',
        'Noise Reduction',
        'Quick-Release Strap',
        'Double-D Ring',
      ],
    },
    {
      key: 'fit',
      label: 'Head shape fit',
      type: 'single',
      section: 'specs',
      options: ['Round', 'Intermediate Oval', 'Long Oval'],
    },
    { key: 'weightGrams', label: 'Weight', type: 'number', section: 'specs', unit: 'g' },
    {
      key: 'finish',
      label: 'Finish',
      type: 'single',
      section: 'specs',
      options: ['Gloss', 'Matte', 'Metallic'],
    },
    {
      key: 'graphic',
      label: 'Design',
      type: 'single',
      section: 'specs',
      options: ['Solid', 'Graphic', 'Replica', 'Racing'],
    },
    GENDER,
  ],
};

const JACKET_FIELDS: ISpecField[] = [
  CE_CERTIFIED,
  {
    key: 'armour',
    label: 'Armour',
    type: 'multi',
    section: 'safety',
    filterable: true,
    options: ['Shoulder', 'Elbow', 'Back', 'Chest', 'Armour removable'],
  },
  {
    key: 'material',
    label: 'Material',
    type: 'multi',
    section: 'specs',
    filterable: true,
    options: ['Leather', 'Textile', 'Mesh', 'Cordura', 'Polyester', 'Nylon', 'Denim'],
  },
  WEATHER,
  {
    key: 'features',
    label: 'Features',
    type: 'multi',
    section: 'features',
    filterable: true,
    options: [
      'Water Resistant',
      'Windproof',
      'Breathable',
      'Ventilation',
      'Thermal Liner',
      'Removable Thermal Liner',
      'Reflective',
      'Connecting Zip',
      'Adjustable Cuffs',
      'Adjustable Waist',
    ],
  },
  {
    key: 'fitStyle',
    label: 'Fit',
    type: 'single',
    section: 'specs',
    options: ['Regular', 'Slim', 'Touring', 'Race'],
  },
  GENDER,
];

const PANTS_FIELDS: ISpecField[] = [
  CE_CERTIFIED,
  {
    key: 'armour',
    label: 'Armour',
    type: 'multi',
    section: 'safety',
    filterable: true,
    options: ['Knee', 'Hip', 'Shin', 'Armour removable'],
  },
  {
    key: 'material',
    label: 'Material',
    type: 'multi',
    section: 'specs',
    filterable: true,
    options: ['Leather', 'Textile', 'Denim', 'Kevlar Reinforced'],
  },
  WEATHER,
  {
    key: 'features',
    label: 'Features',
    type: 'multi',
    section: 'features',
    filterable: true,
    options: ['Thermal Liner', 'Ventilation', 'Stretch Panels', 'Reflective', 'Jacket Connection Zip'],
  },
  GENDER,
];

const GLOVE_FIELDS: ISpecField[] = [
  CE_CERTIFIED,
  {
    key: 'protection',
    label: 'Protection',
    type: 'multi',
    section: 'safety',
    filterable: true,
    options: ['Knuckle', 'Palm', 'Finger', 'Wrist', 'Finger Sliders', 'Palm Slider'],
  },
  {
    key: 'material',
    label: 'Material',
    type: 'multi',
    section: 'specs',
    filterable: true,
    options: ['Leather', 'Textile', 'Mesh', 'Synthetic Leather', 'Carbon Fiber'],
  },
  {
    key: 'features',
    label: 'Features',
    type: 'multi',
    section: 'features',
    filterable: true,
    options: [
      'Touchscreen Compatible',
      'Waterproof',
      'Breathable',
      'Ventilated',
      'Reflective',
      'Adjustable Wrist',
      'Double Closure',
    ],
  },
  GENDER,
];

const BOOT_FIELDS: ISpecField[] = [
  CE_CERTIFIED,
  {
    key: 'protection',
    label: 'Protection',
    type: 'multi',
    section: 'safety',
    filterable: true,
    options: ['Ankle', 'Heel', 'Toe', 'Shin', 'Gear Shift Pad'],
  },
  {
    key: 'material',
    label: 'Material',
    type: 'multi',
    section: 'specs',
    filterable: true,
    options: ['Leather', 'Synthetic', 'Textile', 'Microfiber'],
  },
  {
    key: 'features',
    label: 'Features',
    type: 'multi',
    section: 'features',
    filterable: true,
    options: [
      'Waterproof',
      'Breathable',
      'Reflective',
      'Anti-Slip Sole',
      'Reinforced Toe',
      'Reinforced Heel',
      'Replaceable Slider',
    ],
  },
  GENDER,
];

const PROTECTOR_FIELDS: ISpecField[] = [
  CE_CERTIFIED,
  {
    key: 'protectionArea',
    label: 'Protection area',
    type: 'multi',
    section: 'safety',
    filterable: true,
    options: ['Knee', 'Elbow', 'Back', 'Chest', 'Shoulder', 'Hip', 'Neck'],
  },
  {
    key: 'armourMaterial',
    label: 'Armour material',
    type: 'single',
    section: 'specs',
    options: ['Hard Shell', 'Soft Foam (Viscoelastic)', 'Hybrid'],
  },
  {
    key: 'features',
    label: 'Features',
    type: 'multi',
    section: 'features',
    options: ['Ventilation', 'Adjustable Straps', 'Removable Armour'],
  },
];

const RAIN_FIELDS: ISpecField[] = [
  {
    key: 'rainType',
    label: 'Type',
    type: 'single',
    section: 'specs',
    options: ['Jacket', 'Pants', 'Full Suit'],
  },
  {
    key: 'features',
    label: 'Features',
    type: 'multi',
    section: 'features',
    filterable: true,
    options: ['Seam Sealed', 'Breathable', 'Reflective', 'Hood', 'Adjustable Cuffs', 'Storage Bag'],
  },
  { key: 'waterproofRating', label: 'Waterproof rating', type: 'text', section: 'specs', placeholder: 'e.g. 10,000 mm' },
];

export const RIDING_GEAR_SPEC: IProductKindSpec = {
  kind: 'riding_gear',
  label: 'Riding gear',
  categoryName: 'Riding Gear',
  brandGroup: 'riding_gear',
  sizes: LETTER_SIZES,
  colorsEnabled: true,
  fields: [],
  gearTypes: [
    { id: 'jacket', label: 'Riding Jacket', sizes: LETTER_SIZES, fields: JACKET_FIELDS },
    { id: 'pants', label: 'Riding Pants', sizes: ['28', '30', '32', '34', '36', '38', '40', '42'], fields: PANTS_FIELDS },
    { id: 'gloves', label: 'Riding Gloves', sizes: ['XS', 'S', 'M', 'L', 'XL', 'XXL'], fields: GLOVE_FIELDS },
    { id: 'boots', label: 'Riding Boots', sizes: ['UK 6', 'UK 7', 'UK 8', 'UK 9', 'UK 10', 'UK 11', 'UK 12'], fields: BOOT_FIELDS },
    { id: 'suit', label: 'Riding Suit', sizes: LETTER_SIZES, fields: JACKET_FIELDS },
    { id: 'protector', label: 'Armour / Protector', sizes: ['S', 'M', 'L', 'XL', 'Free Size'], fields: PROTECTOR_FIELDS },
    { id: 'rain', label: 'Rain Gear', sizes: LETTER_SIZES, fields: RAIN_FIELDS },
    { id: 'base_layer', label: 'Base Layer', sizes: LETTER_SIZES, fields: [WEATHER, GENDER] },
    { id: 'reflective_vest', label: 'Reflective Vest', sizes: ['S', 'M', 'L', 'XL', 'Free Size'], fields: [] },
  ],
};

export const PRODUCT_KIND_SPECS: IProductKindSpec[] = [HELMET_SPEC, RIDING_GEAR_SPEC];

export const getKindSpec = (kind?: string | null): IProductKindSpec | undefined =>
  PRODUCT_KIND_SPECS.find(spec => spec.kind === kind);

export const getKindForCategoryName = (name?: string | null): ProductKind | undefined => {
  if (!name) return undefined;
  if (name === 'Spare Parts') return 'spare_part';
  return PRODUCT_KIND_SPECS.find(spec => spec.categoryName === name)?.kind;
};

/** Fields a product of this kind (and gear type) uses. */
export const fieldsFor = (kind: ProductKind, gearType?: string): ISpecField[] => {
  const spec = getKindSpec(kind);
  if (!spec) return [];
  const gear = spec.gearTypes?.find(g => g.id === gearType);
  return [...spec.fields, ...(gear?.fields ?? [])];
};

export const sizesFor = (kind: ProductKind, gearType?: string): string[] => {
  const spec = getKindSpec(kind);
  if (!spec) return [];
  return spec.gearTypes?.find(g => g.id === gearType)?.sizes ?? spec.sizes;
};
