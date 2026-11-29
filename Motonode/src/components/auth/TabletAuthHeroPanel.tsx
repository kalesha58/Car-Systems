import React, { useEffect, useRef } from 'react';
import {
  Animated,
  Image,
  Platform,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import LinearGradient from 'react-native-linear-gradient';

import { MotonodeAppLogo, TabletAuthHero } from '@assets/images/brand';

/**
 * Left hero panel for the tablet split-screen auth layout.
 *
 * Renders a cinematic garage background image with a dark gradient overlay,
 * the MotoNode logo, animated glow accents, and a bold brand tagline.
 */
export function TabletAuthHeroPanel() {
  // Pulsing glow animation
  const pulse = useRef(new Animated.Value(0.6)).current;

  useEffect(() => {
    const loop = Animated.loop(
      Animated.sequence([
        Animated.timing(pulse, {
          toValue: 1,
          duration: 1800,
          useNativeDriver: true,
        }),
        Animated.timing(pulse, {
          toValue: 0.6,
          duration: 1800,
          useNativeDriver: true,
        }),
      ]),
    );
    loop.start();
    return () => loop.stop();
  }, [pulse]);

  return (
    <View style={styles.container}>
      {/* Garage hero background image */}
      <Image
        source={TabletAuthHero}
        style={StyleSheet.absoluteFill}
        resizeMode="cover"
      />

      {/* Multi-stop gradient overlay: dark top → transparent mid → dark bottom */}
      <LinearGradient
        colors={[
          'rgba(10,10,10,0.82)',
          'rgba(10,10,10,0.28)',
          'rgba(10,10,10,0.75)',
        ]}
        locations={[0, 0.45, 1]}
        style={StyleSheet.absoluteFill}
        pointerEvents="none"
      />

      {/* Red neon accent top stripe */}
      <Animated.View
        style={[styles.accentStripeTop, { opacity: pulse }]}
        pointerEvents="none"
      />

      {/* Red neon accent bottom stripe */}
      <Animated.View
        style={[styles.accentStripeBottom, { opacity: pulse }]}
        pointerEvents="none"
      />

      {/* Glowing red circle — decorative */}
      <Animated.View
        style={[styles.glowCircle, { opacity: pulse }]}
        pointerEvents="none"
      />

      {/* Content: logo + tagline */}
      <View style={styles.content} pointerEvents="none">
        {/* Logo */}
        <View style={styles.logoWrap}>
          <Image
            source={MotonodeAppLogo}
            style={styles.logo}
            resizeMode="contain"
          />
        </View>

        {/* Brand name */}
        <View style={styles.brandRow}>
          <Text style={styles.brandText}>Moto</Text>
          <Text style={styles.brandAccent}>Node</Text>
        </View>

        {/* Tagline */}
        <Text style={styles.tagline}>
          India's Largest{'\n'}Automotive Platform
        </Text>

        {/* Bottom decorative pill badges */}
        <View style={styles.badgeRow}>
          {['Marketplace', 'Services', 'Community', 'AI Help'].map((label) => (
            <View key={label} style={styles.badge}>
              <Text style={styles.badgeText}>{label}</Text>
            </View>
          ))}
        </View>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#0A0A0A',
    overflow: 'hidden',
  },
  accentStripeTop: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#E60012',
    shadowColor: '#E60012',
    shadowOpacity: 0.9,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 0 16px 4px rgba(230,0,18,0.8)' }
      : {}),
  },
  accentStripeBottom: {
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
    height: 3,
    backgroundColor: '#E60012',
    shadowColor: '#E60012',
    shadowOpacity: 0.9,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 0 },
    ...(Platform.OS === 'web'
      ? { boxShadow: '0 0 16px 4px rgba(230,0,18,0.8)' }
      : {}),
  },
  glowCircle: {
    position: 'absolute',
    top: '30%',
    left: '50%',
    width: 320,
    height: 320,
    borderRadius: 160,
    marginLeft: -160,
    marginTop: -160,
    backgroundColor: 'rgba(230,0,18,0.06)',
    shadowColor: '#E60012',
    shadowOpacity: 0.3,
    shadowRadius: 80,
    shadowOffset: { width: 0, height: 0 },
  },
  content: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'flex-end',
    paddingBottom: 48,
    paddingHorizontal: 32,
  },
  logoWrap: {
    position: 'absolute',
    top: 48,
    alignSelf: 'center',
    backgroundColor: 'rgba(0,0,0,0.35)',
    borderRadius: 24,
    padding: 12,
    borderWidth: 1,
    borderColor: 'rgba(230,0,18,0.25)',
  },
  logo: {
    width: 80,
    height: 80,
  },
  brandRow: {
    flexDirection: 'row',
    alignItems: 'baseline',
    marginBottom: 10,
  },
  brandText: {
    fontSize: 42,
    fontFamily: 'Inter_700Bold',
    color: '#FFFFFF',
    letterSpacing: -0.5,
  },
  brandAccent: {
    fontSize: 42,
    fontFamily: 'Inter_700Bold',
    color: '#E60012',
    letterSpacing: -0.5,
    fontStyle: 'italic',
  },
  tagline: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    color: 'rgba(255,255,255,0.65)',
    textAlign: 'center',
    lineHeight: 22,
    marginBottom: 28,
    letterSpacing: 0.3,
  },
  badgeRow: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    justifyContent: 'center',
    gap: 8,
  },
  badge: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 20,
    backgroundColor: 'rgba(230,0,18,0.15)',
    borderWidth: 1,
    borderColor: 'rgba(230,0,18,0.35)',
  },
  badgeText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    color: 'rgba(255,255,255,0.85)',
    letterSpacing: 0.3,
  },
});
