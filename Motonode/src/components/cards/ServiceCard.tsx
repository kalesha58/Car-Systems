import React from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { useColors } from '@hooks/useColors';
import { cardShadow } from '@utils/shadows';
import type { IService } from '@app-types/service';
import { getServiceDurationLabel } from '@utils/displayMappers';

interface ServiceCardProps {
  service: IService;
  style?: object;
  variant?: 'compact' | 'list';
  onNavigate?: () => void;
  onBookPress?: () => void;
}

const isWeb = Platform.OS === 'web';

export function ServiceCard({
  service,
  style,
  variant = 'compact',
  onNavigate,
  onBookPress,
}: ServiceCardProps) {
  const colors = useColors();
  const imageUri = service.images?.[0] || '';
  const dealerName = service.dealer?.businessName || '';
  const isList = variant === 'list';

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        isList ? styles.cardList : isWeb ? styles.cardCompactWeb : styles.cardCompact,
        cardShadow,
        { backgroundColor: colors.card, borderColor: colors.border, opacity: pressed ? 0.95 : 1 },
        style,
      ]}
      onPress={onNavigate}
    >
      {imageUri ? (
        <Image
          source={{ uri: imageUri }}
          style={[styles.image, isList ? styles.imageList : styles.imageCompact]}
          resizeMode="cover"
        />
      ) : (
        <View
          style={[
            styles.image,
            isList ? styles.imageList : styles.imageCompact,
            styles.imagePlaceholder,
            { backgroundColor: colors.surfaceSecondary },
          ]}
        >
          <Feather name="tool" size={28} color={colors.textTertiary} />
        </View>
      )}

      <View
        style={[
          styles.homeBadge,
          {
            backgroundColor: colors.card,
            borderColor: colors.border,
          },
        ]}
      >
        <Feather
          name={service.homeService ? 'home' : 'tool'}
          size={10}
          color={service.homeService ? colors.primary : colors.textSecondary}
        />
        <Text
          style={[
            styles.homeBadgeText,
            { color: service.homeService ? colors.primary : colors.textSecondary },
          ]}
        >
          {service.homeService ? 'Home Service' : 'At Center'}
        </Text>
      </View>

      {service.servicePackage === 'premium' ? (
        <View style={styles.premiumBadge}>
          <Text style={styles.premiumBadgeText}>Premium</Text>
        </View>
      ) : null}

      <View
        style={[
          styles.info,
          isList && styles.infoList,
          isWeb && !isList && styles.infoWeb,
        ]}
      >
        <View>
          <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
            {service.name}
          </Text>
          <View style={styles.dealerRow}>
            <Feather name="map-pin" size={10} color={colors.textTertiary} />
            <Text style={[styles.dealer, { color: colors.textSecondary }]} numberOfLines={1}>
              {dealerName || 'Verified Partner'}
            </Text>
          </View>

          <View style={styles.meta}>
            <View style={[styles.metaChip, { backgroundColor: colors.surfaceSecondary }]}>
              <Feather name="clock" size={10} color={colors.textSecondary} />
              <Text style={[styles.metaText, { color: colors.textSecondary }]} numberOfLines={1}>
                {getServiceDurationLabel(service)}
              </Text>
            </View>
            {service.category ? (
              <View style={[styles.metaChip, { backgroundColor: colors.primarySubtle }]}>
                <Text style={[styles.categoryChipText, { color: colors.primary }]} numberOfLines={1}>
                  {service.category}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={styles.footer}>
          <Text style={[styles.price, { color: colors.textPrimary }]} numberOfLines={1}>
            ₹{service.price.toLocaleString('en-IN')}
          </Text>
          {onBookPress ? (
            <Pressable
              style={[styles.bookBtn, { backgroundColor: colors.primary }]}
              onPress={onBookPress}
            >
              <Text style={styles.bookBtnText}>Book</Text>
            </Pressable>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: {
    borderRadius: 16,
    overflow: 'hidden',
    borderWidth: 1,
  },
  cardCompact: {
    width: 200,
    marginBottom: 0,
  },
  cardCompactWeb: {
    flex: 1,
    minWidth: 170,
    marginBottom: 0,
  },
  cardList: {
    width: '100%',
    marginBottom: 12,
  },
  image: {
    width: '100%',
  },
  imageCompact: {
    height: 120,
  },
  imageList: {
    height: 140,
  },
  imagePlaceholder: {
    alignItems: 'center',
    justifyContent: 'center',
  },
  homeBadge: {
    position: 'absolute',
    top: 10,
    left: 10,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  homeBadgeText: {
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
  },
  premiumBadge: {
    position: 'absolute',
    top: 10,
    right: 10,
    backgroundColor: 'rgba(15, 23, 42, 0.8)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  premiumBadgeText: {
    color: '#FBBF24',
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
  },
  info: {
    paddingHorizontal: 12,
    paddingTop: 10,
    paddingBottom: 12,
    minHeight: 118,
    flexGrow: 1,
    justifyContent: 'space-between',
  },
  infoWeb: {
    minHeight: 96,
  },
  infoList: {
    minHeight: 122,
  },
  name: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  dealerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 3,
  },
  dealer: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    flex: 1,
  },
  meta: {
    flexDirection: 'row',
    alignItems: 'center',
    flexWrap: 'wrap',
    gap: 6,
    marginTop: 8,
  },
  metaChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  metaText: {
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
  },
  categoryChipText: {
    fontSize: 10,
    fontFamily: 'Inter_600SemiBold',
    textTransform: 'capitalize',
  },
  footer: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 8,
    gap: 8,
  },
  price: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
    flexShrink: 1,
  },
  bookBtn: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 16,
  },
  bookBtnText: {
    color: '#fff',
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
});
