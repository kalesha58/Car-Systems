import React from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';

import { useColors } from '@hooks/useColors';

export interface SegmentedTab {
  label: string;
  key: string;
}

interface SegmentedTabsProps {
  tabs: readonly SegmentedTab[];
  activeTab: number;
  onTabChange: (index: number) => void;
  counts: Record<string, number>;
}

export function SegmentedTabs({ tabs, activeTab, onTabChange, counts }: SegmentedTabsProps) {
  const colors = useColors();

  return (
    <View
      style={[
        styles.container,
        { backgroundColor: colors.muted, borderColor: colors.border },
      ]}
    >
      <View style={styles.row}>
        {tabs.map((tab, i) => {
          const isActive = activeTab === i;
          const count = counts[tab.key] ?? 0;

          return (
            <Pressable
              key={tab.key}
              style={[styles.tab, isActive && { backgroundColor: colors.primary }]}
              onPress={() => onTabChange(i)}
            >
              <View style={styles.tabContent}>
                <Text
                  style={[
                    styles.tabText,
                    isActive
                      ? { color: colors.white, fontFamily: 'Inter_700Bold' }
                      : { color: colors.textSecondary, fontFamily: 'Inter_500Medium' },
                  ]}
                  numberOfLines={1}
                  adjustsFontSizeToFit
                  minimumFontScale={0.85}
                >
                  {tab.label}
                </Text>
                <View
                  style={[
                    styles.badge,
                    isActive ? styles.badgeActive : { backgroundColor: colors.border },
                  ]}
                >
                  <Text
                    style={[
                      styles.badgeText,
                      isActive
                        ? { color: colors.white }
                        : { color: colors.textSecondary },
                    ]}
                  >
                    {count}
                  </Text>
                </View>
              </View>
            </Pressable>
          );
        })}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    borderRadius: 12,
    borderWidth: 1,
    padding: 4,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 2,
  },
  tab: {
    flexGrow: 1,
    flexShrink: 1,
    borderRadius: 8,
    overflow: 'hidden',
  },
  tabContent: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 4,
    paddingHorizontal: 6,
    paddingVertical: 9,
  },
  tabText: {
    fontSize: 12,
    flexShrink: 1,
  },
  badge: {
    paddingHorizontal: 5,
    paddingVertical: 2,
    borderRadius: 10,
    minWidth: 18,
    alignItems: 'center',
  },
  badgeActive: {
    backgroundColor: 'rgba(255, 255, 255, 0.24)',
  },
  badgeText: {
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
  },
});
