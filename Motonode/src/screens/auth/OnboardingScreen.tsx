import React, { useRef, useState } from 'react';
import {
  Animated,
  FlatList,
  Platform,
  Pressable,
  SafeAreaView,
  StyleSheet,
  Text,
  View,
  useWindowDimensions,
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { useAuth } from '@context/index';
import { useBreakpoint } from '@hooks/useBreakpoint';
import { useColors } from '@hooks/useColors';
import { lightHaptic } from '@utils/haptics';

const SLIDES = [
  {
    id: '1',
    icon: 'shopping-bag',
    title: "India's Largest Auto Marketplace",
    subtitle:
      'Buy spare parts, riding gear, tyres, batteries — everything for your vehicle in one place.',
    color: '#6D6D6D',
  },
  {
    id: '2',
    icon: 'tool',
    title: 'Book Services Near You',
    subtitle:
      'Find and book trusted mechanics, detailing centers, and wash stations with just a tap.',
    color: '#10B981',
  },
  {
    id: '3',
    icon: 'cpu',
    title: 'AI Powered Automotive Help',
    subtitle:
      'Diagnose problems, find compatible parts, and get expert advice from our AI assistant 24/7.',
    color: '#7C3AED',
  },
  {
    id: '4',
    icon: 'users',
    title: 'Join the Community',
    subtitle:
      "Connect with fellow enthusiasts, share rides, and discover India's best automotive community.",
    color: '#F59E0B',
  },
];

export function OnboardingScreen() {
  const colors = useColors();
  const { completeOnboarding, loginAsGuest } = useAuth();
  const { isTablet, isDesktop } = useBreakpoint();
  const { width } = useWindowDimensions();
  const [activeIndex, setActiveIndex] = useState(0);
  const flatListRef = useRef<FlatList>(null);
  const scrollX = useRef(new Animated.Value(0)).current;

  const isWide = isTablet || isDesktop;
  const slideWidth = isWide ? Math.min(width, 640) : width;
  const iconSize = isWide ? 80 : 64;
  const iconContainerSize = isWide ? 180 : 140;
  const titleSize = isWide ? 32 : 28;
  const subtitleSize = isWide ? 17 : 16;

  const isLast = activeIndex === SLIDES.length - 1;

  const finish = async () => {
    await completeOnboarding();
    await loginAsGuest();
  };

  const goNext = () => {
    if (isLast) {
      finish();
    } else {
      flatListRef.current?.scrollToIndex({ index: activeIndex + 1 });
    }
    lightHaptic();
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <SafeAreaView style={[styles.safe, Platform.OS === 'web' && { paddingTop: 67 }]}>
        <Pressable style={styles.skipBtn} onPress={finish}>
          <Text style={[styles.skipText, { color: colors.textSecondary }]}>Skip</Text>
        </Pressable>

        {/* Center slides on wide screens */}
        <View style={isWide ? { flex: 1, alignItems: 'center' } : { flex: 1 }}>
          <Animated.FlatList
            ref={flatListRef}
            data={SLIDES}
            keyExtractor={(item) => item.id}
            horizontal
            pagingEnabled
            showsHorizontalScrollIndicator={false}
            scrollEventThrottle={16}
            style={isWide ? { width: slideWidth } : undefined}
            onScroll={Animated.event(
              [{ nativeEvent: { contentOffset: { x: scrollX } } }],
              { useNativeDriver: false },
            )}
            onMomentumScrollEnd={(e) => {
              setActiveIndex(Math.round(e.nativeEvent.contentOffset.x / slideWidth));
            }}
            renderItem={({ item }) => (
              <View style={[styles.slide, { width: slideWidth }]}>
                <View
                  style={[
                    styles.iconContainer,
                    {
                      backgroundColor: item.color + '20',
                      width: iconContainerSize,
                      height: iconContainerSize,
                      borderRadius: iconContainerSize / 2,
                    },
                  ]}
                >
                  <Feather name={item.icon as 'shopping-bag'} size={iconSize} color={item.color} />
                </View>
                <Text style={[styles.title, { color: colors.textPrimary, fontSize: titleSize }]}>
                  {item.title}
                </Text>
                <Text style={[styles.subtitle, { color: colors.textSecondary, fontSize: subtitleSize }]}>
                  {item.subtitle}
                </Text>
              </View>
            )}
          />
        </View>

        <View style={styles.bottom}>
          <View style={styles.dots}>
            {SLIDES.map((_, i) => {
              const inputRange = [(i - 1) * slideWidth, i * slideWidth, (i + 1) * slideWidth];
              const dotWidth = scrollX.interpolate({
                inputRange,
                outputRange: [8, 24, 8],
                extrapolate: 'clamp',
              });
              const opacity = scrollX.interpolate({
                inputRange,
                outputRange: [0.4, 1, 0.4],
                extrapolate: 'clamp',
              });
              return (
                <Animated.View
                  key={i}
                  style={[
                    styles.dot,
                    { width: dotWidth, opacity, backgroundColor: SLIDES[activeIndex].color },
                  ]}
                />
              );
            })}
          </View>

          <Pressable
            style={({ pressed }) => [
              styles.nextBtn,
              { backgroundColor: SLIDES[activeIndex].color, opacity: pressed ? 0.9 : 1 },
            ]}
            onPress={goNext}
          >
            {isLast ? (
              <Text style={styles.nextBtnText}>Get Started</Text>
            ) : (
              <Feather name="arrow-right" size={24} color="#fff" />
            )}
          </Pressable>
        </View>
      </SafeAreaView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  safe: { flex: 1 },
  skipBtn: { alignSelf: 'flex-end', padding: 16, paddingRight: 20 },
  skipText: { fontSize: 15, fontFamily: 'Inter_500Medium' },
  slide: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 40,
    paddingBottom: 40,
  },
  iconContainer: {
    width: 140,
    height: 140,
    borderRadius: 70,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 40,
  },
  title: {
    fontSize: 28,
    fontFamily: 'Inter_700Bold',
    textAlign: 'center',
    marginBottom: 16,
    lineHeight: 36,
  },
  subtitle: { fontSize: 16, fontFamily: 'Inter_400Regular', textAlign: 'center', lineHeight: 24 },
  bottom: { paddingHorizontal: 24, paddingBottom: 40, gap: 24, alignItems: 'center' },
  dots: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  dot: { height: 8, borderRadius: 4 },
  nextBtn: {
    width: 60,
    height: 60,
    borderRadius: 30,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 20,
    minWidth: 160,
  },
  nextBtnText: { color: '#fff', fontSize: 16, fontFamily: 'Inter_700Bold' },
});
