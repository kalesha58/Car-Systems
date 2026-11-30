import React, { useEffect, useState } from 'react';
import {
  Image,
  Platform,
  Pressable,
  ScrollView,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from 'react-native-vector-icons/Feather';
import { ChromeHeader } from '@components/common';
import { CustomerStackRoutes } from '@constants/routes';
import { useServiceBooking } from '@context/ServiceBookingContext';
import { useMobileVerificationGate } from '@context/MobileVerificationContext';
import { useAuth } from '@context/AuthContext';
import { useWishlist } from '@context/WishlistContext';
import { useColors } from '@hooks/useColors';
import type { CustomerStackParamList } from '@navigation/CustomerNavigator';
import { getServiceById } from '@services/service.service';
import { getServiceCategories, type IServiceSection } from '@services/serviceCategory.service';
import type { IService } from '@app-types/service';
import { getApiErrorMessage } from '@utils/apiHelpers';
import { getServiceDurationLabel, getServiceId } from '@utils/displayMappers';
import { lightHaptic } from '@utils/haptics';
import { requireAccount } from '@utils/requireAccount';
import { ServiceDetailSkeleton } from '@components/loaders';
import { ImageWithPlaceholder } from '@components/common/ImageWithPlaceholder';

type ServiceDetailScreenProps = NativeStackScreenProps<
  CustomerStackParamList,
  typeof CustomerStackRoutes.ServiceDetail
>;

export function ServiceDetailScreen({ route, navigation }: ServiceDetailScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { startBooking } = useServiceBooking();
  const { runWithMobileCheck } = useMobileVerificationGate();
  const { user, logout } = useAuth();
  const { toggleWishlist, isWishlisted } = useWishlist();
  const { id } = route.params;
  const [service, setService] = useState<IService | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [sections, setSections] = useState<IServiceSection[]>([]);

  useEffect(() => {
    let cancelled = false;
    void getServiceCategories().then((res) => {
      if (!cancelled) setSections(res.sections);
    });
    return () => {
      cancelled = true;
    };
  }, []);

  useEffect(() => {
    let cancelled = false;

    const loadService = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await getServiceById(id);
        if (cancelled) return;
        const data = response.Response as any;
        let found = null;
        if (data) {
          if (Array.isArray(data.services)) {
            found = data.services[0];
          } else if (data.id || data._id) {
            found = data;
          }
        }
        if (found) {
          setService(found);
        } else {
          setError('Service not found');
        }
      } catch (err) {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Failed to load service'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadService();
    return () => {
      cancelled = true;
    };
  }, [id]);

  if (loading) {
    return <ServiceDetailSkeleton />;
  }

  if (!service) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <Text style={{ color: colors.textPrimary }}>{error ?? 'Service not found'}</Text>
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={{ color: colors.primary }}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const serviceId = getServiceId(service);
  const wishlisted = isWishlisted(serviceId);
  const durationLabel = getServiceDurationLabel(service);
  const serviceImages = service.images?.length ? service.images : [];

  // Everything below comes from what the dealer entered on the service form — no placeholder content.
  const section = sections.find((sec) => sec.serviceType === service.serviceType);
  const subCategoryIds = service.serviceSubCategories?.length
    ? service.serviceSubCategories
    : service.serviceSubCategory
      ? [service.serviceSubCategory]
      : [];
  const subCategoryLabels = subCategoryIds.map(
    (id) => section?.subcategories.find((sub) => sub.id === id)?.label ?? humanizeId(id),
  );
  const packageLabel = service.servicePackage
    ? section?.packages?.find((pkg) => pkg.value === service.servicePackage)?.label ??
      humanizeId(service.servicePackage)
    : null;
  const categoryLabel = service.category ?? section?.label ?? 'Service';
  const locationLabel = service.homeService ? 'Home Service' : 'At Service Center';
  const travelFeeLabel =
    service.travelFeeEnabled && service.travelFeePerKm
      ? `₹${service.travelFeePerKm}/km${
          service.travelFeeFreeKm ? ` after ${service.travelFeeFreeKm} km free` : ''
        }`
      : 'No travel fee';

  const highlights = [
    { icon: 'clock', title: 'Duration', sub: durationLabel },
    { icon: service.homeService ? 'home' : 'map-pin', title: 'Where', sub: locationLabel },
    packageLabel
      ? { icon: 'award', title: 'Package', sub: packageLabel }
      : service.vehicleType
        ? { icon: 'truck', title: 'Vehicle', sub: service.vehicleType }
        : null,
  ].filter((h): h is { icon: string; title: string; sub: string } => h !== null);

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ChromeHeader style={styles.header} contentPad={8}>
        <Pressable style={styles.headerSide} onPress={() => navigation.goBack()}>
          <Feather name="chevron-left" size={24} color={colors.headerForeground} />
        </Pressable>
        <Text
          style={[styles.headerTitle, { color: colors.headerForeground }]}
          numberOfLines={1}
        >
          {service.name}
        </Text>
        <View style={[styles.headerSide, styles.headerSideRight]}>
          <Pressable
            style={styles.iconBtn}
            onPress={async () => {
              lightHaptic();
              try {
                await Share.share({
                  message: `Check out ${service.name} — ₹${service.price} on Motonode!`,
                  title: service.name,
                });
              } catch {
                // dismissed
              }
            }}
          >
            <Feather name="share-2" size={20} color={colors.headerForeground} />
          </Pressable>
          <Pressable
            style={styles.iconBtn}
            onPress={() => {
              if (!requireAccount(user, logout, 'save items to your wishlist')) {
                return;
              }
              lightHaptic();
              toggleWishlist(serviceId);
            }}
          >
            <Feather
              name="heart"
              size={20}
              color={wishlisted ? colors.destructive : colors.headerForeground}
            />
          </Pressable>
        </View>
      </ChromeHeader>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ paddingBottom: 110 }}>
        <View style={styles.imageContainerRow}>
          <View style={styles.thumbnailSidebar}>
            {serviceImages.map((imgUri, idx) => (
              <Pressable
                key={idx}
                style={[
                  styles.thumbnailWrapper,
                  {
                    borderColor: activeImageIndex === idx ? colors.textPrimary : colors.border,
                    backgroundColor: colors.card,
                  },
                ]}
                onPress={() => {
                  lightHaptic();
                  setActiveImageIndex(idx);
                }}
              >
                <Image source={{ uri: imgUri }} style={styles.thumbnailImg} resizeMode="cover" />
              </Pressable>
            ))}
          </View>

          <View style={[styles.mainImagePanel, { backgroundColor: colors.muted }]}>
            <ImageWithPlaceholder
              uri={serviceImages[activeImageIndex]}
              style={styles.serviceImage}
              icon="tool"
              iconSize={36}
              label="No photo"
            />
            {serviceImages.length > 0 ? (
              <View style={styles.pageIndicator}>
                <Text style={styles.pageIndicatorText}>
                  {activeImageIndex + 1} / {serviceImages.length}
                </Text>
              </View>
            ) : null}
          </View>
        </View>

        <View style={[styles.content, { backgroundColor: colors.background }]}>
          <Text style={[styles.categoryText, { color: colors.link }]}>{categoryLabel}</Text>
          <Text style={[styles.name, { color: colors.textPrimary }]}>{service.name}</Text>

          <View style={styles.priceRow}>
            <Text style={[styles.priceText, { color: colors.textPrimary }]}>₹{service.price}</Text>
            {packageLabel ? (
              <View style={[styles.discountBadge, { backgroundColor: colors.primarySubtle }]}>
                <Text style={[styles.discountText, { color: colors.link }]}>{packageLabel}</Text>
              </View>
            ) : null}
          </View>

          {service.description ? (
            <Text style={[styles.description, { color: colors.textSecondary }]}>
              {service.description}
            </Text>
          ) : null}

          <View style={[styles.trustBadgesRow, { backgroundColor: colors.muted }]}>
            {highlights.map((h) => (
              <View key={h.title} style={styles.trustBadge}>
                <View style={[styles.trustIconWrapper, { backgroundColor: colors.card }]}>
                  <Feather name={h.icon} size={16} color={colors.icon} />
                </View>
                <Text style={[styles.trustTitle, { color: colors.textPrimary }]} numberOfLines={1}>
                  {h.title}
                </Text>
                <Text style={[styles.trustSub, { color: colors.textSecondary }]} numberOfLines={1}>
                  {h.sub}
                </Text>
              </View>
            ))}
          </View>

          {subCategoryLabels.length > 0 ? (
            <View style={[styles.sectionCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Service Includes</Text>
              {subCategoryLabels.map((label) => (
                <View key={label} style={styles.includeRow}>
                  <Feather name="check-circle" size={14} color={colors.success} style={{ marginTop: 2 }} />
                  <Text style={[styles.includeText, { color: colors.textSecondary }]}>{label}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {service.homeService ? (
            <View style={[styles.sectionCard, { borderColor: colors.border, backgroundColor: colors.card }]}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Home Service</Text>
              {service.serviceCoverageAreas ? (
                <View style={styles.includeRow}>
                  <Feather name="map" size={14} color={colors.icon} style={{ marginTop: 2 }} />
                  <Text style={[styles.includeText, { color: colors.textSecondary }]}>
                    Covers: {service.serviceCoverageAreas}
                  </Text>
                </View>
              ) : null}
              <View style={styles.includeRow}>
                <Feather name="navigation" size={14} color={colors.icon} style={{ marginTop: 2 }} />
                <Text style={[styles.includeText, { color: colors.textSecondary }]}>
                  Travel fee: {travelFeeLabel}
                </Text>
              </View>
            </View>
          ) : null}
        </View>
      </ScrollView>

      <View
        style={[
          styles.bottomBar,
          { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: bottomPad + 8 },
        ]}
      >
        <Pressable
          style={[styles.bookBtn, { backgroundColor: colors.primary }]}
          onPress={() => {
            if (!requireAccount(user, logout, 'book a service')) {
              return;
            }
            void runWithMobileCheck(async () => {
              lightHaptic();
              await startBooking(serviceId);
              navigation.navigate(CustomerStackRoutes.ServiceBookingDateTime, {
                serviceId,
              });
            });
          }}
        >
          <Feather name="calendar" size={18} color={colors.primaryForeground} />
          <View style={styles.bookBtnTextContainer}>
            <Text style={[styles.bookBtnText, { color: colors.primaryForeground }]}>Book Now</Text>
            <Text style={styles.bookBtnSub}>Get expert service for your vehicle</Text>
          </View>
        </Pressable>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 8,
    paddingBottom: 8,
    gap: 4,
  },
  headerSide: {
    flexDirection: 'row',
    alignItems: 'center',
    minWidth: 72,
  },
  headerSideRight: {
    justifyContent: 'flex-end',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 15,
    fontFamily: 'Inter_700Bold',
  },
  iconBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  imageContainerRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 12,
    height: 250,
  },
  thumbnailSidebar: {
    width: 54,
    gap: 8,
    justifyContent: 'center',
  },
  thumbnailWrapper: {
    width: 52,
    height: 52,
    borderRadius: 8,
    borderWidth: 2,
    overflow: 'hidden',
    padding: 2,
  },
  thumbnailImg: {
    width: '100%',
    height: '100%',
    borderRadius: 5,
  },
  mainImagePanel: {
    flex: 1,
    borderRadius: 20,
    overflow: 'hidden',
    height: '100%',
    position: 'relative',
  },
  serviceImage: { width: '100%', height: '100%' },
  pageIndicator: {
    position: 'absolute',
    bottom: 12,
    right: 12,
    backgroundColor: 'rgba(0,0,0,0.6)',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  pageIndicatorText: { color: '#fff', fontSize: 10, fontFamily: 'Inter_600SemiBold' },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  categoryText: { fontSize: 13, fontFamily: 'Inter_600SemiBold', marginBottom: 4 },
  name: { fontSize: 20, fontFamily: 'Inter_700Bold', lineHeight: 28, marginBottom: 8 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  starsContainer: { flexDirection: 'row', alignItems: 'center' },
  ratingScore: { fontSize: 13, fontFamily: 'Inter_700Bold' },
  reviewsCount: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 12 },
  priceText: { fontSize: 24, fontFamily: 'Inter_700Bold' },
  discountBadge: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  discountText: { fontSize: 10, fontFamily: 'Inter_700Bold' },
  description: { fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 20, marginBottom: 16 },
  trustBadgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: 16,
    padding: 12,
    marginVertical: 4,
    gap: 8,
  },
  trustBadge: {
    flex: 1,
    alignItems: 'center',
    gap: 6,
  },
  trustIconWrapper: {
    width: 36,
    height: 36,
    borderRadius: 18,
    alignItems: 'center',
    justifyContent: 'center',
  },
  trustTitle: { fontSize: 11, fontFamily: 'Inter_700Bold', textAlign: 'center' },
  trustSub: { fontSize: 10, fontFamily: 'Inter_400Regular', textAlign: 'center' },
  sectionCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginTop: 16,
  },
  sectionTitle: { fontSize: 14, fontFamily: 'Inter_700Bold', marginBottom: 10 },
  includeRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  includeText: { fontSize: 12, fontFamily: 'Inter_400Regular', flex: 1, lineHeight: 16 },
  bottomBar: {
    borderTopWidth: 1,
    padding: 16,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  bookBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 10,
    height: 48,
    borderRadius: 12,
    paddingHorizontal: 12,
  },
  bookBtnTextContainer: {
    alignItems: 'flex-start',
  },
  bookBtnText: { fontSize: 14, fontFamily: 'Inter_700Bold' },
  bookBtnSub: { color: 'rgba(255,255,255,0.7)', fontSize: 8, fontFamily: 'Inter_400Regular' },
});

function humanizeId(value: string): string {
  return value
    .split(/[_-]+/)
    .filter(Boolean)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(' ');
}
