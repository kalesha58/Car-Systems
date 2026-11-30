/**
 * A service can cover several subcategories (e.g. a wash that is both Exterior and Interior).
 * `serviceSubCategories` is the source of truth; `serviceSubCategory` keeps the first entry so
 * older readers (bookings, admin panel, tyre requests) keep working.
 */

const escapeRegex = (value: string): string => value.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

/** Trim, drop empties and de-duplicate. Falls back to the legacy single value. */
export const normalizeSubCategories = (
  list?: string[] | null,
  single?: string | null,
): string[] => {
  const source = Array.isArray(list) ? list : single ? [single] : [];
  return Array.from(new Set(source.map(s => String(s).trim()).filter(Boolean)));
};

/** Read both fields from a stored service document. */
export const readSubCategories = (doc: {
  serviceSubCategories?: string[];
  serviceSubCategory?: string;
}): string[] =>
  doc.serviceSubCategories?.length
    ? doc.serviceSubCategories
    : doc.serviceSubCategory
      ? [doc.serviceSubCategory]
      : [];

/** Adds a subcategory match (on either field) to a Mongo filter without clobbering an existing $or. */
export const addSubCategoryFilter = (filter: Record<string, any>, value: string): void => {
  const regex = { $regex: escapeRegex(value.trim()), $options: 'i' };
  const clause = { $or: [{ serviceSubCategory: regex }, { serviceSubCategories: regex }] };
  filter.$and = [...(filter.$and ?? []), clause];
};
