import React from 'react';
import { Image, Platform, Pressable, StyleSheet, Text, View } from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { useColors } from '@hooks/useColors';
import { cardShadow } from '@utils/shadows';
import type { IDealerVehicle } from '@app-types/vehicle';
import { getVehicleDisplayName } from '@utils/displayMappers';
import { getPrimaryVehicleImage } from '@utils/vehicleImages';

interface VehicleCardProps {
  vehicle: IDealerVehicle;
  style?: object;
  onNavigate?: () => void;
}

const isWeb = Platform.OS === 'web';

export function VehicleCard({ vehicle, style, onNavigate }: VehicleCardProps) {
  const colors = useColors();
  const imageUri = getPrimaryVehicleImage(vehicle);
  const typeLabel = vehicle.vehicleType === 'Bike' ? 'Bike' : 'Car';
  const conditionLabel =
    vehicle.condition === 'Certified Pre-owned' ? 'Certified' : vehicle.condition;

  return (
    <Pressable
      style={({ pressed }) => [
        styles.card,
        isWeb ? styles.cardFluid : styles.cardFixed,
        cardShadow,
        { backgroundColor: colors.card, opacity: pressed ? 0.95 : 1 },
        style,
      ]}
      onPress={onNavigate}
    >
      <View style={styles.imageOuter}>
        <View style={[styles.imageWrap, { backgroundColor: colors.muted }]}>
          <Image
            source={{ uri: imageUri }}
            style={styles.image}
            resizeMode="cover"
          />
          <View style={styles.typeBadge}>
            <Feather
              name={typeLabel === 'Bike' ? 'compass' : 'truck'}
              size={10}
              color="#ffffff"
            />
            <Text style={styles.typeText}>{typeLabel}</Text>
          </View>
          {conditionLabel ? (
            <View style={[styles.conditionBadge, { backgroundColor: colors.card }]}>
              <Text style={[styles.conditionText, { color: colors.primary }]}>
                {conditionLabel}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
      <View style={styles.info}>
        <Text style={[styles.brand, { color: colors.textSecondary }]} numberOfLines={1}>
          {vehicle.brand}
        </Text>
        <Text style={[styles.name, { color: colors.textPrimary }]} numberOfLines={1}>
          {getVehicleDisplayName(vehicle)}
        </Text>
        <View style={styles.specs}>
          {vehicle.fuelType ? (
            <View style={[styles.specChip, { backgroundColor: colors.surfaceSecondary }]}>
              <Feather name="droplet" size={10} color={colors.textSecondary} />
              <Text
                style={[
                  styles.specText,
                  isWeb && styles.specTextWeb,
                  { color: colors.textSecondary },
                ]}
              >
                {vehicle.fuelType}
              </Text>
            </View>
          ) : null}
          {vehicle.mileage != null ? (
            <View style={[styles.specChip, { backgroundColor: colors.surfaceSecondary }]}>
              <Feather name="trending-up" size={10} color={colors.textSecondary} />
              <Text
                style={[
                  styles.specText,
                  isWeb && styles.specTextWeb,
                  { color: colors.textSecondary },
                ]}
              >
                {vehicle.mileage.toLocaleString('en-IN')} km
              </Text>
            </View>
          ) : null}
          <View style={[styles.specChip, { backgroundColor: colors.surfaceSecondary }]}>
            <Feather name="calendar" size={10} color={colors.textSecondary} />
            <Text
              style={[
                styles.specText,
                isWeb && styles.specTextWeb,
                { color: colors.textSecondary },
              ]}
            >
              {vehicle.year}
            </Text>
          </View>
        </View>
        <View style={styles.footer}>
          <View style={styles.priceRow}>
            <Text style={[styles.price, { color: isWeb ? colors.primary : colors.textPrimary }]}>
              ₹{(vehicle.price / 100000).toFixed(2)}L
            </Text>
            {vehicle.allowTestDrive ? (
              <View style={styles.testDrivePill}>
                <Text style={styles.testDriveText}>Test Drive</Text>
              </View>
            ) : null}
          </View>
          {vehicle.dealer?.businessName ? (
            <View style={styles.dealerRow}>
              <Feather name="map-pin" size={10} color={colors.textTertiary} />
              <Text style={[styles.dealer, { color: colors.textSecondary }]} numberOfLines={1}>
                {vehicle.dealer.businessName}
              </Text>
            </View>
          ) : null}
        </View>
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { borderRadius: 16, overflow: 'hidden' },
  cardFixed: { width: 204 },
  cardFluid: { flex: 1, minWidth: 200, maxWidth: 280 },
  imageOuter: {
    paddingHorizontal: 10,
    paddingTop: 10,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 3 },
  },
  imageWrap: {
    position: 'relative',
    width: '100%',
    aspectRatio: 16 / 9,
    borderRadius: 12,
    overflow: 'hidden',
    elevation: 3,
  },
  image: { width: '100%', height: '100%' },
  typeBadge: {
    position: 'absolute',
    top: 8,
    left: 8,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  typeText: { color: '#ffffff', fontSize: 10, fontFamily: 'Inter_600SemiBold' },
  conditionBadge: {
    position: 'absolute',
    top: 8,
    right: 8,
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 12,
  },
  conditionText: { fontSize: 10, fontFamily: 'Inter_600SemiBold' },
  info: { padding: 12, flexGrow: 1 },
  brand: {
    fontSize: 10,
    fontFamily: 'Inter_700Bold',
    letterSpacing: 0.4,
    textTransform: 'uppercase',
  },
  name: { fontSize: 14, fontFamily: 'Inter_600SemiBold', marginTop: 2, marginBottom: 8 },
  specs: { flexDirection: 'row', gap: 6, marginBottom: 10, flexWrap: 'wrap' },
  specChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 6,
  },
  specText: { fontSize: 10, fontFamily: 'Inter_500Medium' },
  specTextWeb: { fontSize: 11 },
  footer: { marginTop: 'auto' },
  priceRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 6,
  },
  price: { fontSize: 17, fontFamily: 'Inter_700Bold' },
  testDrivePill: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 7,
    paddingVertical: 3,
    borderRadius: 8,
  },
  testDriveText: { color: '#166534', fontSize: 9, fontFamily: 'Inter_700Bold' },
  dealerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    marginTop: 6,
  },
  dealer: { fontSize: 11, fontFamily: 'Inter_400Regular', flex: 1 },
});
