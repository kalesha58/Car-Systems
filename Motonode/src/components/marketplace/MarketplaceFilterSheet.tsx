import React, { useEffect, useMemo, useState } from 'react';
import {
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { BottomSheet } from '@components/bottomSheet';
import { useColors } from '@hooks/useColors';
import { lightHaptic } from '@utils/haptics';
import type { IProduct } from '../../types/product';
import type { IProductKindSpec } from '../../types/productSpec';

export type MarketplaceFilterTab = 'products' | 'vehicles' | 'services';

export type ProductSortOption =
  | 'default'
  | 'price-asc'
  | 'price-desc'
  | 'popular'
  | 'rating'
  | 'discount'
  | 'newest';

export type VehicleSortOption = 'default' | 'price-asc' | 'price-desc' | 'year-desc' | 'newest';

export type ServiceSortOption =
  | 'default'
  | 'price-asc'
  | 'price-desc'
  | 'duration-asc'
  | 'newest';

export interface ProductFilters {
  sortBy: ProductSortOption;
  /** Category names, matched against the product's category. */
  categories: string[];
  brands: string[];
  priceRange: 'all' | 'under1k' | '1k-5k' | '5k+';
  inStockOnly: boolean;
  /** Helmets / riding gear */
  gearTypes: string[];
  sizes: string[];
  /** Spec field key → selected options (e.g. helmetType: ['Full Face']). */
  specs: Record<string, string[]>;
  /** Spare parts: fits this vehicle brand. */
  vehicleBrands: string[];
}

export interface VehicleFilters {
  sortBy: VehicleSortOption;
  types: ('car' | 'bike')[];
  fuels: string[];
  transmissions: string[];
  brands: string[];
  priceRange: 'all' | 'under5l' | '5l-15l' | '15l+';
}

export interface ServiceFilters {
  sortBy: ServiceSortOption;
  categories: string[];
  openNow: boolean;
  priceRange: 'all' | 'under1k' | '1k-3k' | '3k+';
}

export const DEFAULT_PRODUCT_FILTERS: ProductFilters = {
  sortBy: 'default',
  categories: [],
  brands: [],
  priceRange: 'all',
  inStockOnly: false,
  gearTypes: [],
  sizes: [],
  specs: {},
  vehicleBrands: [],
};

export const DEFAULT_VEHICLE_FILTERS: VehicleFilters = {
  sortBy: 'default',
  types: [],
  fuels: [],
  transmissions: [],
  brands: [],
  priceRange: 'all',
};

export const DEFAULT_SERVICE_FILTERS: ServiceFilters = {
  sortBy: 'default',
  categories: [],
  openNow: false,
  priceRange: 'all',
};

const PRODUCT_SORT_OPTIONS: readonly { id: ProductSortOption; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'price-asc', label: 'Price: Low to High' },
  { id: 'price-desc', label: 'Price: High to Low' },
  { id: 'popular', label: 'Most Popular' },
  { id: 'rating', label: 'Top Rated' },
  { id: 'discount', label: 'Highest Discount' },
  { id: 'newest', label: 'Newest' },
];

const VEHICLE_SORT_OPTIONS: readonly { id: VehicleSortOption; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'price-asc', label: 'Price: Low to High' },
  { id: 'price-desc', label: 'Price: High to Low' },
  { id: 'year-desc', label: 'Year: Newest First' },
  { id: 'newest', label: 'Newest Added' },
];

const SERVICE_SORT_OPTIONS: readonly { id: ServiceSortOption; label: string }[] = [
  { id: 'default', label: 'Default' },
  { id: 'price-asc', label: 'Price: Low to High' },
  { id: 'price-desc', label: 'Price: High to Low' },
  { id: 'duration-asc', label: 'Duration: Shortest First' },
  { id: 'newest', label: 'Newest' },
];

export function getActiveSortLabel(
  tab: MarketplaceFilterTab,
  productFilters: ProductFilters,
  vehicleFilters: VehicleFilters,
  serviceFilters: ServiceFilters,
): string | null {
  if (tab === 'products') {
    if (productFilters.sortBy === 'default') return null;
    return PRODUCT_SORT_OPTIONS.find((o) => o.id === productFilters.sortBy)?.label ?? null;
  }
  if (tab === 'vehicles') {
    if (vehicleFilters.sortBy === 'default') return null;
    return VEHICLE_SORT_OPTIONS.find((o) => o.id === vehicleFilters.sortBy)?.label ?? null;
  }
  if (serviceFilters.sortBy === 'default') return null;
  return SERVICE_SORT_OPTIONS.find((o) => o.id === serviceFilters.sortBy)?.label ?? null;
}

const VEHICLE_BRANDS = ['KTM', 'Royal Enfield', 'Tata', 'Hyundai'];
const SERVICE_CATEGORIES = [
  { id: 'detailing', label: 'Detailing' },
  { id: 'servicing', label: 'Servicing' },
  { id: 'wash', label: 'Car Wash' },
];

interface MarketplaceFilterSheetProps {
  visible: boolean;
  tab: MarketplaceFilterTab;
  productFilters: ProductFilters;
  vehicleFilters: VehicleFilters;
  serviceFilters: ServiceFilters;
  /** Products currently listed — categories and brands are built from these. */
  products?: IProduct[];
  /** Helmet / riding gear field list from the server. */
  specs?: IProductKindSpec[];
  onClose: () => void;
  onApply: (
    tab: MarketplaceFilterTab,
    filters: ProductFilters | VehicleFilters | ServiceFilters,
  ) => void;
}

function Chip({
  label,
  selected,
  onPress,
}: {
  label: string;
  selected: boolean;
  onPress: () => void;
}) {
  const colors = useColors();

  return (
    <Pressable
      style={[
        styles.chip,
        {
          backgroundColor: selected ? '#F2F2F2' : colors.card,
          borderColor: selected ? '#E60012' : colors.border,
        },
      ]}
      onPress={onPress}
    >
      <Text
        style={[
          styles.chipText,
          { color: selected ? '#E60012' : colors.textSecondary },
        ]}
      >
        {label}
      </Text>
    </Pressable>
  );
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  const colors = useColors();

  return (
    <View style={styles.section}>
      <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{title}</Text>
      <View style={styles.chipRow}>{children}</View>
    </View>
  );
}

function ToggleRow({
  label,
  value,
  onToggle,
}: {
  label: string;
  value: boolean;
  onToggle: () => void;
}) {
  const colors = useColors();

  return (
    <Pressable style={styles.toggleRow} onPress={onToggle}>
      <Text style={[styles.toggleLabel, { color: colors.textPrimary }]}>{label}</Text>
      <View
        style={[
          styles.toggleTrack,
          { backgroundColor: value ? '#E60012' : colors.muted },
        ]}
      >
        <View style={[styles.toggleThumb, value && styles.toggleThumbOn]} />
      </View>
    </Pressable>
  );
}

export function countActiveFilters(
  tab: MarketplaceFilterTab,
  productFilters: ProductFilters,
  vehicleFilters: VehicleFilters,
  serviceFilters: ServiceFilters,
) {
  if (tab === 'products') {
    let count = 0;
    if (productFilters.sortBy !== 'default') count += 1;
    if (productFilters.categories.length) count += 1;
    if (productFilters.brands.length) count += 1;
    if (productFilters.priceRange !== 'all') count += 1;
    if (productFilters.inStockOnly) count += 1;
    if (productFilters.gearTypes.length) count += 1;
    if (productFilters.sizes.length) count += 1;
    if (productFilters.vehicleBrands.length) count += 1;
    count += Object.values(productFilters.specs).filter((v) => v.length).length;
    return count;
  }
  if (tab === 'vehicles') {
    let count = 0;
    if (vehicleFilters.sortBy !== 'default') count += 1;
    if (vehicleFilters.types.length) count += 1;
    if (vehicleFilters.fuels.length) count += 1;
    if (vehicleFilters.transmissions.length) count += 1;
    if (vehicleFilters.brands.length) count += 1;
    if (vehicleFilters.priceRange !== 'all') count += 1;
    return count;
  }
  let count = 0;
  if (serviceFilters.sortBy !== 'default') count += 1;
  if (serviceFilters.categories.length) count += 1;
  if (serviceFilters.openNow) count += 1;
  if (serviceFilters.priceRange !== 'all') count += 1;
  return count;
}

export function MarketplaceFilterSheet({
  visible,
  tab,
  productFilters,
  vehicleFilters,
  serviceFilters,
  products = [],
  specs = [],
  onClose,
  onApply,
}: MarketplaceFilterSheetProps) {
  const colors = useColors();
  const [draftProducts, setDraftProducts] = useState(productFilters);
  const [draftVehicles, setDraftVehicles] = useState(vehicleFilters);
  const [draftServices, setDraftServices] = useState(serviceFilters);

  useEffect(() => {
    if (visible) {
      setDraftProducts(productFilters);
      setDraftVehicles(vehicleFilters);
      setDraftServices(serviceFilters);
    }
  }, [visible, productFilters, vehicleFilters, serviceFilters]);

  const title =
    tab === 'products'
      ? 'Filter & Sort Products'
      : tab === 'vehicles'
        ? 'Filter & Sort Vehicles'
        : 'Filter & Sort Services';

  const toggleList = <T extends string>(list: T[], value: T) =>
    list.includes(value) ? list.filter((item) => item !== value) : [...list, value];

  // ── Product filters are built from what is actually listed, per category ──
  const categoryNames = useMemo(
    () => Array.from(new Set(products.map((p) => p.category).filter((c): c is string => Boolean(c)))).sort(),
    [products],
  );
  const selectedCategory = draftProducts.categories.length === 1 ? draftProducts.categories[0] : null;
  const inCategory = useMemo(
    () => (selectedCategory ? products.filter((p) => p.category === selectedCategory) : products),
    [products, selectedCategory],
  );
  const kindSpec = useMemo(() => {
    if (!selectedCategory) return undefined;
    const kind = inCategory.find((p) => p.productKind)?.productKind;
    return specs.find((s) => s.kind === kind || s.categoryName === selectedCategory);
  }, [selectedCategory, inCategory, specs]);
  const isSpareParts =
    selectedCategory === 'Spare Parts' || (!!selectedCategory && inCategory.some((p) => p.isSparePart));
  const brandChoices = useMemo(
    () => Array.from(new Set(inCategory.map((p) => p.brand).filter(Boolean))).sort(),
    [inCategory],
  );
  const vehicleBrandChoices = useMemo(
    () =>
      Array.from(
        new Set(inCategory.map((p) => p.vehicleBrandName).filter((b): b is string => Boolean(b))),
      ).sort(),
    [inCategory],
  );
  const specFilterFields = useMemo(() => {
    if (!kindSpec) return [];
    const gearIds = draftProducts.gearTypes.length
      ? draftProducts.gearTypes
      : (kindSpec.gearTypes ?? []).map((g) => g.id);
    const fields = [
      ...kindSpec.fields,
      ...(kindSpec.gearTypes ?? []).filter((g) => gearIds.includes(g.id)).flatMap((g) => g.fields),
    ].filter((f) => f.filterable && f.options?.length);
    // Same field across gear types (e.g. "features") → one filter with all options.
    const merged = new Map<string, { key: string; label: string; options: string[] }>();
    for (const f of fields) {
      const prev = merged.get(f.key);
      merged.set(f.key, {
        key: f.key,
        label: f.label,
        options: Array.from(new Set([...(prev?.options ?? []), ...(f.options ?? [])])),
      });
    }
    return Array.from(merged.values());
  }, [kindSpec, draftProducts.gearTypes]);
  const sizeChoices = useMemo(() => {
    if (!kindSpec) return [];
    const gearIds = draftProducts.gearTypes;
    const lists = kindSpec.gearTypes?.length
      ? kindSpec.gearTypes.filter((g) => !gearIds.length || gearIds.includes(g.id)).map((g) => g.sizes)
      : [kindSpec.sizes];
    return Array.from(new Set(lists.flat()));
  }, [kindSpec, draftProducts.gearTypes]);

  /** Picking a different category clears the filters that belong to the old one. */
  const selectCategory = (name: string) =>
    setDraftProducts((prev) => ({
      ...prev,
      categories: prev.categories.length === 1 && prev.categories[0] === name ? [] : [name],
      brands: [],
      gearTypes: [],
      sizes: [],
      specs: {},
      vehicleBrands: [],
    }));

  const handleReset = () => {
    lightHaptic();
    if (tab === 'products') setDraftProducts(DEFAULT_PRODUCT_FILTERS);
    if (tab === 'vehicles') setDraftVehicles(DEFAULT_VEHICLE_FILTERS);
    if (tab === 'services') setDraftServices(DEFAULT_SERVICE_FILTERS);
  };

  const handleApply = () => {
    lightHaptic();
    if (tab === 'products') onApply('products', draftProducts);
    if (tab === 'vehicles') onApply('vehicles', draftVehicles);
    if (tab === 'services') onApply('services', draftServices);
    onClose();
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} presentation="panel" contentStyle={styles.sheetPad}>
      <View style={styles.header}>
        <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
        <Pressable onPress={onClose} hitSlop={8}>
          <Feather name="x" size={20} color={colors.textPrimary} />
        </Pressable>
      </View>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.body}>
        {tab === 'products' && (
          <>
            <Section title="Sort By">
              {PRODUCT_SORT_OPTIONS.map((opt) => (
                <Chip
                  key={opt.id}
                  label={opt.label}
                  selected={draftProducts.sortBy === opt.id}
                  onPress={() =>
                    setDraftProducts((prev) => ({ ...prev, sortBy: opt.id }))
                  }
                />
              ))}
            </Section>

            <Section title="Category">
              {categoryNames.length === 0 ? (
                <Text style={{ color: colors.textSecondary }}>No categories yet</Text>
              ) : null}
              {categoryNames.map((name) => (
                <Chip
                  key={name}
                  label={name}
                  selected={draftProducts.categories.includes(name)}
                  onPress={() => selectCategory(name)}
                />
              ))}
            </Section>

            {kindSpec?.gearTypes?.length ? (
              <Section title="Type">
                {kindSpec.gearTypes.map((g) => (
                  <Chip
                    key={g.id}
                    label={g.label}
                    selected={draftProducts.gearTypes.includes(g.id)}
                    onPress={() =>
                      setDraftProducts((prev) => ({ ...prev, gearTypes: toggleList(prev.gearTypes, g.id) }))
                    }
                  />
                ))}
              </Section>
            ) : null}

            {brandChoices.length > 0 ? (
              <Section title="Brand">
                {brandChoices.map((brand) => (
                  <Chip
                    key={brand}
                    label={brand}
                    selected={draftProducts.brands.includes(brand)}
                    onPress={() =>
                      setDraftProducts((prev) => ({ ...prev, brands: toggleList(prev.brands, brand) }))
                    }
                  />
                ))}
              </Section>
            ) : null}

            {isSpareParts && vehicleBrandChoices.length > 0 ? (
              <Section title="Fits vehicle">
                {vehicleBrandChoices.map((vb) => (
                  <Chip
                    key={vb}
                    label={vb}
                    selected={draftProducts.vehicleBrands.includes(vb)}
                    onPress={() =>
                      setDraftProducts((prev) => ({ ...prev, vehicleBrands: toggleList(prev.vehicleBrands, vb) }))
                    }
                  />
                ))}
              </Section>
            ) : null}

            {sizeChoices.length > 0 ? (
              <Section title="Size">
                {sizeChoices.map((size) => (
                  <Chip
                    key={size}
                    label={size}
                    selected={draftProducts.sizes.includes(size)}
                    onPress={() =>
                      setDraftProducts((prev) => ({ ...prev, sizes: toggleList(prev.sizes, size) }))
                    }
                  />
                ))}
              </Section>
            ) : null}

            {specFilterFields.map((field) => (
              <Section key={field.key} title={field.label}>
                {field.options.map((opt) => {
                  const selected = (draftProducts.specs[field.key] ?? []).includes(opt);
                  return (
                    <Chip
                      key={opt}
                      label={opt}
                      selected={selected}
                      onPress={() =>
                        setDraftProducts((prev) => ({
                          ...prev,
                          specs: { ...prev.specs, [field.key]: toggleList(prev.specs[field.key] ?? [], opt) },
                        }))
                      }
                    />
                  );
                })}
              </Section>
            ))}

            <Section title="Price Range">
              {[
                { id: 'all', label: 'All Prices' },
                { id: 'under1k', label: 'Under ₹1,000' },
                { id: '1k-5k', label: '₹1,000 – ₹5,000' },
                { id: '5k+', label: 'Above ₹5,000' },
              ].map((range) => (
                <Chip
                  key={range.id}
                  label={range.label}
                  selected={draftProducts.priceRange === range.id}
                  onPress={() =>
                    setDraftProducts((prev) => ({
                      ...prev,
                      priceRange: range.id as ProductFilters['priceRange'],
                    }))
                  }
                />
              ))}
            </Section>

            <ToggleRow
              label="In stock only"
              value={draftProducts.inStockOnly}
              onToggle={() =>
                setDraftProducts((prev) => ({ ...prev, inStockOnly: !prev.inStockOnly }))
              }
            />
          </>
        )}

            {tab === 'vehicles' && (
              <>
                <Section title="Sort By">
                  {VEHICLE_SORT_OPTIONS.map((opt) => (
                    <Chip
                      key={opt.id}
                      label={opt.label}
                      selected={draftVehicles.sortBy === opt.id}
                      onPress={() =>
                        setDraftVehicles((prev) => ({ ...prev, sortBy: opt.id }))
                      }
                    />
                  ))}
                </Section>

                <Section title="Vehicle Type">
                  {[
                    { id: 'car', label: 'Car' },
                    { id: 'bike', label: 'Bike' },
                  ].map((type) => (
                    <Chip
                      key={type.id}
                      label={type.label}
                      selected={draftVehicles.types.includes(type.id as 'car' | 'bike')}
                      onPress={() =>
                        setDraftVehicles((prev) => ({
                          ...prev,
                          types: toggleList(prev.types, type.id as 'car' | 'bike'),
                        }))
                      }
                    />
                  ))}
                </Section>

                <Section title="Fuel Type">
                  {['Petrol', 'Electric', 'Diesel'].map((fuel) => (
                    <Chip
                      key={fuel}
                      label={fuel}
                      selected={draftVehicles.fuels.includes(fuel)}
                      onPress={() =>
                        setDraftVehicles((prev) => ({
                          ...prev,
                          fuels: toggleList(prev.fuels, fuel),
                        }))
                      }
                    />
                  ))}
                </Section>

                <Section title="Transmission">
                  {['Manual', 'Automatic'].map((trans) => (
                    <Chip
                      key={trans}
                      label={trans}
                      selected={draftVehicles.transmissions.includes(trans)}
                      onPress={() =>
                        setDraftVehicles((prev) => ({
                          ...prev,
                          transmissions: toggleList(prev.transmissions, trans),
                        }))
                      }
                    />
                  ))}
                </Section>

                <Section title="Brand">
                  {VEHICLE_BRANDS.map((brand) => (
                    <Chip
                      key={brand}
                      label={brand}
                      selected={draftVehicles.brands.includes(brand)}
                      onPress={() =>
                        setDraftVehicles((prev) => ({
                          ...prev,
                          brands: toggleList(prev.brands, brand),
                        }))
                      }
                    />
                  ))}
                </Section>

                <Section title="Price Range">
                  {[
                    { id: 'all', label: 'All Prices' },
                    { id: 'under5l', label: 'Under ₹5 Lakh' },
                    { id: '5l-15l', label: '₹5 – ₹15 Lakh' },
                    { id: '15l+', label: 'Above ₹15 Lakh' },
                  ].map((range) => (
                    <Chip
                      key={range.id}
                      label={range.label}
                      selected={draftVehicles.priceRange === range.id}
                      onPress={() =>
                        setDraftVehicles((prev) => ({
                          ...prev,
                          priceRange: range.id as VehicleFilters['priceRange'],
                        }))
                      }
                    />
                  ))}
                </Section>
              </>
            )}

            {tab === 'services' && (
              <>
                <Section title="Sort By">
                  {SERVICE_SORT_OPTIONS.map((opt) => (
                    <Chip
                      key={opt.id}
                      label={opt.label}
                      selected={draftServices.sortBy === opt.id}
                      onPress={() =>
                        setDraftServices((prev) => ({ ...prev, sortBy: opt.id }))
                      }
                    />
                  ))}
                </Section>

                <Section title="Service Type">
                  {SERVICE_CATEGORIES.map((cat) => (
                    <Chip
                      key={cat.id}
                      label={cat.label}
                      selected={draftServices.categories.includes(cat.id)}
                      onPress={() =>
                        setDraftServices((prev) => ({
                          ...prev,
                          categories: toggleList(prev.categories, cat.id),
                        }))
                      }
                    />
                  ))}
                </Section>

                <Section title="Price Range">
                  {[
                    { id: 'all', label: 'All Prices' },
                    { id: 'under1k', label: 'Under ₹1,000' },
                    { id: '1k-3k', label: '₹1,000 – ₹3,000' },
                    { id: '3k+', label: 'Above ₹3,000' },
                  ].map((range) => (
                    <Chip
                      key={range.id}
                      label={range.label}
                      selected={draftServices.priceRange === range.id}
                      onPress={() =>
                        setDraftServices((prev) => ({
                          ...prev,
                          priceRange: range.id as ServiceFilters['priceRange'],
                        }))
                      }
                    />
                  ))}
                </Section>

                <ToggleRow
                  label="Open now only"
                  value={draftServices.openNow}
                  onToggle={() =>
                    setDraftServices((prev) => ({ ...prev, openNow: !prev.openNow }))
                  }
                />
              </>
            )}
          </ScrollView>

          <View style={[styles.footer, { borderTopColor: colors.border }]}>
            <Pressable style={[styles.resetBtn, { borderColor: colors.border }]} onPress={handleReset}>
              <Text style={[styles.resetText, { color: colors.textPrimary }]}>Reset</Text>
            </Pressable>
            <Pressable style={styles.applyBtn} onPress={handleApply}>
              <Text style={styles.applyText}>Apply Filters</Text>
            </Pressable>
          </View>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheetPad: {
    flexGrow: 0,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
    marginBottom: 8,
  },
  title: { fontSize: 17, fontFamily: 'Inter_700Bold' },
  body: { paddingBottom: 12, gap: 18, flexGrow: 1 },
  section: { gap: 10 },
  sectionTitle: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  chipText: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  toggleRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingVertical: 4,
  },
  toggleLabel: { fontSize: 13, fontFamily: 'Inter_500Medium' },
  toggleTrack: {
    width: 44,
    height: 26,
    borderRadius: 13,
    padding: 3,
    justifyContent: 'center',
  },
  toggleThumb: {
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: '#fff',
  },
  toggleThumbOn: { alignSelf: 'flex-end' },
  footer: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 20,
    paddingTop: 12,
    borderTopWidth: 1,
  },
  resetBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  resetText: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  applyBtn: {
    flex: 2,
    height: 46,
    borderRadius: 12,
    backgroundColor: '#E60012',
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyText: { color: '#fff', fontSize: 14, fontFamily: 'Inter_700Bold' },
});
