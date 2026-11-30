import React, { useState } from 'react';
import { Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { useColors } from '@hooks/useColors';
import { specFieldsFor, specSizesFor } from '@services/productSpec.service';
import type {
  IProductKindSpec,
  ISizeStock,
  ISpecField,
  SpecAttributes,
} from '../../types/productSpec';
import { lightHaptic } from '@utils/haptics';

type Props = {
  spec: IProductKindSpec;
  gearType: string;
  onGearTypeChange: (id: string) => void;
  attributes: SpecAttributes;
  onAttributesChange: (next: SpecAttributes) => void;
  sizeStock: ISizeStock[];
  onSizeStockChange: (next: ISizeStock[]) => void;
  colors: string[];
  onColorsChange: (next: string[]) => void;
};

const ACCENT = '#E60012';

/**
 * Dealer form section for helmets / riding gear. Fields, options and sizes all come from the
 * server's spec list, so this stays in step with the product page and customer filters.
 */
export function ProductSpecFields({
  spec,
  gearType,
  onGearTypeChange,
  attributes,
  onAttributesChange,
  sizeStock,
  onSizeStockChange,
  colors,
  onColorsChange,
}: Props) {
  const c = useColors();
  const [colorInput, setColorInput] = useState('');
  const needsGearType = Boolean(spec.gearTypes?.length);
  const fields = needsGearType && !gearType ? [] : specFieldsFor(spec, gearType);
  const sizes = needsGearType && !gearType ? [] : specSizesFor(spec, gearType);

  const setValue = (key: string, value: SpecAttributes[string] | undefined) => {
    const next = { ...attributes };
    if (value === undefined || value === '' || (Array.isArray(value) && value.length === 0)) delete next[key];
    else next[key] = value;
    onAttributesChange(next);
  };

  const chip = (label: string, selected: boolean, onPress: () => void) => (
    <Pressable
      key={label}
      onPress={() => {
        lightHaptic();
        onPress();
      }}
      style={[
        styles.chip,
        { backgroundColor: selected ? ACCENT : c.card, borderColor: selected ? ACCENT : c.border },
      ]}
      accessibilityState={{ selected }}
    >
      <Text style={[styles.chipText, { color: selected ? '#fff' : c.textSecondary }]}>{label}</Text>
    </Pressable>
  );

  const renderField = (field: ISpecField) => {
    const value = attributes[field.key];
    const label = `${field.label}${field.required ? ' *' : ''}${field.type === 'multi' ? ' (pick all that apply)' : ''}`;
    let control: React.ReactNode;
    if (field.type === 'single') {
      control = (
        <View style={styles.chipRow}>
          {(field.options ?? []).map((opt) =>
            chip(opt, value === opt, () => setValue(field.key, value === opt ? undefined : opt)),
          )}
        </View>
      );
    } else if (field.type === 'multi') {
      const list = Array.isArray(value) ? value : [];
      control = (
        <View style={styles.chipRow}>
          {(field.options ?? []).map((opt) =>
            chip(opt, list.includes(opt), () =>
              setValue(field.key, list.includes(opt) ? list.filter((v) => v !== opt) : [...list, opt]),
            ),
          )}
        </View>
      );
    } else {
      control = (
        <View style={styles.inputRow}>
          <TextInput
            style={[styles.input, { backgroundColor: c.card, borderColor: c.border, color: c.textPrimary }]}
            placeholder={field.placeholder ?? field.label}
            placeholderTextColor={c.textTertiary}
            keyboardType={field.type === 'number' ? 'numeric' : 'default'}
            value={value === undefined ? '' : String(value)}
            onChangeText={(t) =>
              setValue(
                field.key,
                field.type === 'number' ? (t.replace(/[^0-9.]/g, '') ? Number(t.replace(/[^0-9.]/g, '')) : undefined) : t,
              )
            }
          />
          {field.unit ? <Text style={[styles.unit, { color: c.textSecondary }]}>{field.unit}</Text> : null}
        </View>
      );
    }
    return (
      <View key={field.key} style={styles.field}>
        <Text style={[styles.label, { color: c.textSecondary }]}>{label}</Text>
        {control}
      </View>
    );
  };

  const toggleSize = (size: string) => {
    if (sizeStock.some((s) => s.size === size)) onSizeStockChange(sizeStock.filter((s) => s.size !== size));
    else onSizeStockChange([...sizeStock, { size, stock: 0 }].sort((a, b) => sizes.indexOf(a.size) - sizes.indexOf(b.size)));
  };

  const totalStock = sizeStock.reduce((sum, s) => sum + (s.stock || 0), 0);

  return (
    <View>
      {needsGearType ? (
        <View style={styles.field}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Type *</Text>
          <View style={styles.chipRow}>
            {spec.gearTypes!.map((g) =>
              chip(g.label, gearType === g.id, () => {
                if (gearType === g.id) return;
                onGearTypeChange(g.id);
                // Different types have different fields and sizes.
                onAttributesChange({});
                onSizeStockChange([]);
              }),
            )}
          </View>
        </View>
      ) : null}

      {fields.map(renderField)}

      {sizes.length > 0 ? (
        <View style={styles.field}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Sizes and stock * (tick each size you sell)</Text>
          <View style={styles.chipRow}>
            {sizes.map((size) => chip(size, sizeStock.some((s) => s.size === size), () => toggleSize(size)))}
          </View>
          {sizeStock.map((row) => (
            <View key={row.size} style={styles.stockRow}>
              <Text style={[styles.stockSize, { color: c.textPrimary }]}>{row.size}</Text>
              <TextInput
                style={[styles.input, styles.stockInput, { backgroundColor: c.card, borderColor: c.border, color: c.textPrimary }]}
                keyboardType="numeric"
                placeholder="Stock"
                placeholderTextColor={c.textTertiary}
                value={String(row.stock)}
                onChangeText={(t) => {
                  const stock = parseInt(t.replace(/[^0-9]/g, ''), 10) || 0;
                  onSizeStockChange(sizeStock.map((s) => (s.size === row.size ? { ...s, stock } : s)));
                }}
              />
              <Text style={[styles.unit, { color: c.textSecondary }]}>in stock</Text>
            </View>
          ))}
          {sizeStock.length > 0 ? (
            <Text style={[styles.hint, { color: c.textTertiary }]}>Total stock: {totalStock}</Text>
          ) : null}
        </View>
      ) : null}

      {spec.colorsEnabled && (!needsGearType || gearType) ? (
        <View style={styles.field}>
          <Text style={[styles.label, { color: c.textSecondary }]}>Colours</Text>
          <View style={styles.chipRow}>
            {colors.map((color) => (
              <Pressable
                key={color}
                onPress={() => onColorsChange(colors.filter((x) => x !== color))}
                style={[styles.chip, styles.colorChip, { borderColor: c.border, backgroundColor: c.card }]}
                accessibilityLabel={`Remove ${color}`}
              >
                <Text style={[styles.chipText, { color: c.textPrimary }]}>{color}</Text>
                <Feather name="x" size={12} color={c.textTertiary} />
              </Pressable>
            ))}
          </View>
          <View style={styles.inputRow}>
            <TextInput
              style={[styles.input, { backgroundColor: c.card, borderColor: c.border, color: c.textPrimary }]}
              placeholder="Add a colour, e.g. Matte Black"
              placeholderTextColor={c.textTertiary}
              value={colorInput}
              onChangeText={setColorInput}
              onSubmitEditing={() => {
                const v = colorInput.trim();
                if (v && !colors.includes(v)) onColorsChange([...colors, v]);
                setColorInput('');
              }}
              returnKeyType="done"
            />
            <Pressable
              style={[styles.addBtn, { borderColor: ACCENT }]}
              onPress={() => {
                const v = colorInput.trim();
                if (v && !colors.includes(v)) onColorsChange([...colors, v]);
                setColorInput('');
              }}
            >
              <Text style={styles.addBtnText}>Add</Text>
            </Pressable>
          </View>
        </View>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  field: { marginBottom: 14, gap: 6 },
  label: { fontSize: 11, fontFamily: 'Inter_600SemiBold' },
  chipRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  chip: { paddingHorizontal: 12, paddingVertical: 7, borderRadius: 10, borderWidth: 1 },
  colorChip: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  chipText: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  inputRow: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  input: { flex: 1, borderWidth: 1, borderRadius: 10, paddingHorizontal: 12, paddingVertical: 9, fontSize: 13 },
  unit: { fontSize: 12 },
  stockRow: { flexDirection: 'row', alignItems: 'center', gap: 10, marginTop: 6 },
  stockSize: { width: 52, fontSize: 13, fontFamily: 'Inter_700Bold' },
  stockInput: { flex: 0, width: 90 },
  hint: { fontSize: 11, marginTop: 4 },
  addBtn: { borderWidth: 1, borderRadius: 10, paddingHorizontal: 14, paddingVertical: 9 },
  addBtnText: { color: ACCENT, fontSize: 13, fontFamily: 'Inter_700Bold' },
});
