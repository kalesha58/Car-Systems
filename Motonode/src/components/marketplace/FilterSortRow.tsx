import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { useColors } from '@hooks/useColors';

interface FilterSortRowProps {
  filterActive: boolean;
  activeFilterCount?: number;
  activeSortLabel?: string | null;
  onFilterPress: () => void;
}

export function FilterSortRow({
  filterActive,
  activeFilterCount = 0,
  activeSortLabel,
  onFilterPress,
}: FilterSortRowProps) {
  const colors = useColors();

  return (
    <View style={[styles.row, activeSortLabel ? styles.rowBetween : styles.rowEnd]}>
      {activeSortLabel ? (
        <Text
          style={[styles.sortSummary, { color: colors.textSecondary }]}
          numberOfLines={1}
        >
          Sorted: {activeSortLabel}
        </Text>
      ) : null}
      <Pressable
        style={[
          styles.pill,
          {
            backgroundColor: filterActive ? colors.primarySubtle : colors.card,
            borderColor: colors.primary,
          },
        ]}
        onPress={onFilterPress}
      >
        <Feather
          name="sliders"
          size={15}
          color={colors.primary}
        />
        <Text
          style={[
            styles.pillText,
            { color: colors.primary },
          ]}
        >
          Filter & Sort
        </Text>
        {filterActive && (
          <View style={[styles.countBadge, { backgroundColor: colors.primary }]}>
            <Text style={styles.countText}>{activeFilterCount}</Text>
          </View>
        )}
      </Pressable>
    </View>
  );
}

const styles = StyleSheet.create({
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingHorizontal: 16,
    paddingVertical: 10,
  },
  rowEnd: {
    justifyContent: 'flex-end',
  },
  rowBetween: {
    justifyContent: 'space-between',
  },
  sortSummary: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  pill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 20,
    borderWidth: 1,
  },
  pillText: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  countBadge: {
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  countText: {
    color: '#fff',
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
  },
});
