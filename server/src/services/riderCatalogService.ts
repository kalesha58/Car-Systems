import { Category } from '../models/Category';
import { ProductBrand, ProductBrandGroup } from '../models/ProductBrand';
import { HELMET_SPEC, RIDING_GEAR_SPEC } from '../data/productSpecConfig';
import { logger } from '../utils/logger';

export const HELMET_BRANDS = [
  'Axor', 'MT', 'SMK', 'LS2', 'Studds', 'Vega', 'Arai', 'AGV', 'Shoei', 'Royal Enfield', 'Steelbird',
];

export const RIDING_GEAR_BRANDS = [
  'Rynox', 'ViaTerra', 'Solace', 'Royal Enfield', 'Alpinestars', 'Dainese', "REV'IT", 'LS2', 'Scoyco',
  'Raida', 'Biking Brotherhood', 'Tarmac', 'Scala', 'Fox Racing', 'Leatt', 'Klim', 'Held', 'Furygan',
  'Spidi', 'TCX', 'Forma', 'Sidi', "O'Neal", 'Acerbis', 'Five Gloves',
];

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Create the brand if missing; otherwise add the group to its existing groups. Never removes anything. */
export const ensureBrandInGroup = async (
  name: string,
  group: ProductBrandGroup,
  sortOrder: number,
): Promise<void> => {
  const existing = await ProductBrand.findOne({ name: { $regex: new RegExp(`^${escapeRegex(name)}$`, 'i') } });
  if (!existing) {
    await ProductBrand.create({ name, status: 'active', sortOrder, groups: [group] });
    logger.info(`Added ${group} brand: ${name}`);
    return;
  }
  const groups = existing.groups?.length ? existing.groups : (['general'] as ProductBrandGroup[]);
  if (!groups.includes(group)) {
    existing.groups = [...groups, group];
    await existing.save();
    logger.info(`Added ${group} to brand: ${existing.name}`);
  }
};

const RIDER_CATEGORIES = [
  {
    spec: HELMET_SPEC,
    description: 'Full face, modular, open face and off-road helmets — ISI/BIS certified.',
    sortOrder: 14,
  },
  {
    spec: RIDING_GEAR_SPEC,
    description: 'Riding jackets, pants, gloves, boots, armour and rain gear.',
    sortOrder: 15,
  },
];

/**
 * Make sure the Helmets / Riding Gear categories and their brands exist. Idempotent and additive:
 * runs at server start so a deploy is enough, and is also exposed as `npm run seed:rider-gear`.
 */
export const ensureRiderCatalog = async (options: { skipIfPresent?: boolean } = {}): Promise<void> => {
  if (options.skipIfPresent) {
    // Cheap check so server start-up stays fast once everything exists.
    const [categories, helmetBrands] = await Promise.all([
      Category.countDocuments({ productKind: { $in: ['helmet', 'riding_gear'] } }),
      ProductBrand.countDocuments({ groups: 'helmet' }),
    ]);
    if (categories >= 2 && helmetBrands > 0) return;
  }
  for (const { spec, description, sortOrder } of RIDER_CATEGORIES) {
    const existing = await Category.findOne({ name: spec.categoryName });
    if (!existing) {
      await Category.create({
        name: spec.categoryName,
        description,
        status: 'active',
        tileGroup: 'products',
        sortOrder,
        productKind: spec.kind,
      });
      logger.info(`Added category: ${spec.categoryName}`);
    } else if (existing.productKind !== spec.kind) {
      existing.productKind = spec.kind;
      await existing.save();
    }
  }
  await Category.updateOne({ name: 'Spare Parts', productKind: { $ne: 'spare_part' } }, { $set: { productKind: 'spare_part' } });

  for (const [i, name] of HELMET_BRANDS.entries()) await ensureBrandInGroup(name, 'helmet', 100 + i);
  for (const [i, name] of RIDING_GEAR_BRANDS.entries()) await ensureBrandInGroup(name, 'riding_gear', 200 + i);
  await ensureBrandInGroup('Other', 'helmet', 99);
  await ensureBrandInGroup('Other', 'riding_gear', 99);
};
