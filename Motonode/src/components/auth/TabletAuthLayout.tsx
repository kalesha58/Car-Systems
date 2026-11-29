import React from 'react';
import {
  KeyboardAvoidingView,
  Platform,
  SafeAreaView,
  ScrollView,
  StyleSheet,
  View,
} from 'react-native';

import { useColors } from '@hooks/useColors';
import { TabletAuthHeroPanel } from './TabletAuthHeroPanel';

interface TabletAuthLayoutProps {
  /** Form content rendered in the right panel. */
  children: React.ReactNode;
}

/**
 * Split-screen layout shell for tablet / desktop auth screens.
 *
 * ┌──────────────────┬──────────────────┐
 * │  TabletAuthHero  │   Form Panel     │
 * │  (left 45%)      │   (right 55%)    │
 * └──────────────────┴──────────────────┘
 *
 * Used by LoginScreen and SignupScreen when isTablet || isDesktop.
 */
export function TabletAuthLayout({ children }: TabletAuthLayoutProps) {
  const colors = useColors();

  return (
    <View style={[styles.root, { backgroundColor: colors.background }]}>
      {/* Left hero panel */}
      <View style={styles.heroPanel}>
        <TabletAuthHeroPanel />
      </View>

      {/* Right form panel */}
      <View style={[styles.formPanel, { backgroundColor: colors.surface }]}>
        <SafeAreaView style={styles.safeArea}>
          <KeyboardAvoidingView
            behavior={Platform.OS === 'ios' ? 'padding' : 'height'}
            style={styles.flex}
          >
            <ScrollView
              contentContainerStyle={styles.scroll}
              showsVerticalScrollIndicator={false}
              keyboardShouldPersistTaps="handled"
            >
              {children}
            </ScrollView>
          </KeyboardAvoidingView>
        </SafeAreaView>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  root: {
    flex: 1,
    flexDirection: 'row',
  },
  heroPanel: {
    flex: 45,         // ~45% width
    overflow: 'hidden',
  },
  formPanel: {
    flex: 55,         // ~55% width
    shadowColor: '#000',
    shadowOpacity: 0.08,
    shadowRadius: 24,
    shadowOffset: { width: -4, height: 0 },
    ...(Platform.OS === 'web'
      ? { boxShadow: '-4px 0 24px rgba(0,0,0,0.08)' }
      : {}),
  },
  safeArea: {
    flex: 1,
    ...(Platform.OS === 'web' ? { paddingTop: 0 } : {}),
  },
  flex: { flex: 1 },
  scroll: {
    flexGrow: 1,
    paddingHorizontal: 48,
    paddingVertical: 56,
    justifyContent: 'center',
    maxWidth: 480,
    alignSelf: 'center',
    width: '100%',
  },
});
