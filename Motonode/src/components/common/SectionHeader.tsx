import React from 'react';
import { Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { useColors } from '@hooks/useColors';

interface SectionHeaderProps {
  title: string;
  onViewAll?: () => void;
}

export function SectionHeader({ title, onViewAll }: SectionHeaderProps) {
  const colors = useColors();
  const isWeb = Platform.OS === 'web';

  return (
    <View style={[styles.container, isWeb && styles.containerWeb]}>
      <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
      {onViewAll && (
        <Pressable
          style={({ pressed }) => [
            styles.viewAllBtn,
            { backgroundColor: colors.primarySubtle, opacity: pressed ? 0.75 : 1 },
          ]}
          onPress={onViewAll}
          hitSlop={8}
        >
          <Text style={[styles.viewAll, { color: colors.link }]}>View all</Text>
          <Feather name="chevron-right" size={14} color={colors.link} />
        </Pressable>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 12,
  },
  containerWeb: {
    marginBottom: 10,
  },
  title: { fontSize: 18, fontFamily: 'Inter_700Bold' },
  viewAllBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 14,
  },
  viewAll: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
});
