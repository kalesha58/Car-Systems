import React from 'react';
import { Image, StyleSheet, View } from 'react-native';

import { MotonodeAppLogo } from '@assets/images/brand';
import { useColors } from '@hooks/useColors';

const SIZE = 112;

/** Circular brand badge for the auth screens (login, signup, OTP). */
export function AuthLogo() {
  const colors = useColors();

  return (
    <View style={[styles.ring, { borderColor: `${colors.primary}26`, shadowColor: colors.primary }]}>
      <View style={[styles.badge, { backgroundColor: colors.card }]}>
        <Image source={MotonodeAppLogo} style={styles.image} resizeMode="cover" />
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  ring: {
    alignSelf: 'center',
    marginTop: 48,
    marginBottom: 20,
    padding: 5,
    borderRadius: (SIZE + 10) / 2,
    borderWidth: 1.5,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.18,
    shadowRadius: 18,
    elevation: 6,
  },
  badge: {
    width: SIZE,
    height: SIZE,
    borderRadius: SIZE / 2,
    overflow: 'hidden',
    alignItems: 'center',
    justifyContent: 'center',
  },
  image: {
    // Slight overscale crops the square artwork's white margins inside the circle.
    width: SIZE * 1.12,
    height: SIZE * 1.12,
  },
});
