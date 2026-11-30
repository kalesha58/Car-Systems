import React, { useEffect, useRef, useState } from 'react';
import {
  FlatList,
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

import { ImageViewerModal } from '@components/marketplace/ImageViewerModal';
import { CustomerStackRoutes } from '@constants/routes';
import { useAuth, useCart, useWishlist, useToast } from '@context/index';
import { useColors } from '@hooks/useColors';
import { getProductById, getProducts } from '@services/product.service';
import type { IProduct } from '@app-types/product';
import type { IReviewSummary } from '@app-types/review';
import { getApiErrorMessage } from '@utils/apiHelpers';
import { getProductId, getProductImageUri } from '@utils/displayMappers';
import { OrderItemThumbnail } from '@components/orders/OrderItemThumbnail';
import { lightHaptic, successHaptic } from '@utils/haptics';
import { requireAccount } from '@utils/requireAccount';
import { ChromeHeader } from '@components/common';
import { ProductDetailSkeleton } from '@components/loaders';
import { ProductReviewsSection, StarRating } from '@components/reviews';
import { formatDeliveryTime } from '@utils/productDelivery';
import { cartLineKey, productNeedsSize } from '@context/index';
import { getProductSpecs, specFieldsFor } from '@services/productSpec.service';
import type { IProductKindSpec } from '../../../types/productSpec';

type CustomerStackParamList = {
  [CustomerStackRoutes.CustomerTabs]: undefined;
  [CustomerStackRoutes.Cart]: undefined;
  [CustomerStackRoutes.Search]: undefined;
  [CustomerStackRoutes.Notifications]: undefined;
  [CustomerStackRoutes.ProductDetail]: { id: string };
  [CustomerStackRoutes.VehicleDetail]: { id: string };
  [CustomerStackRoutes.AiAssistant]: undefined;
  [CustomerStackRoutes.DealerStore]: { id: string };
};

type ProductDetailScreenProps = NativeStackScreenProps<
  CustomerStackParamList,
  typeof CustomerStackRoutes.ProductDetail
>;

/**
 * Short return label from the dealer's return settings. Mirrors the server rule in
 * server/src/utils/productPolicies.ts: structured fields first, then the older free-text policy,
 * where an empty or "no return" policy means not returnable.
 */
function getReturnLabel(product: IProduct): { returnable: boolean; label: string } {
  if (product.returnable === false) return { returnable: false, label: 'No Returns' };
  if (product.returnable === true) {
    return {
      returnable: true,
      label: product.returnDays ? `${product.returnDays} Days Return` : 'Returns Accepted',
    };
  }
  const text = product.returnPolicy?.trim() ?? '';
  if (!text || /\b(no|non)[\s-]*return|not\s+returnable/i.test(text)) {
    return { returnable: false, label: 'No Returns' };
  }
  const days = text.match(/(\d+)\s*-?\s*days?/i);
  if (days) {
    return { returnable: true, label: `${days[1]} Days Return` };
  }
  return { returnable: true, label: 'Returns Accepted' };
}


export function ProductDetailScreen({ route, navigation }: ProductDetailScreenProps) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const { id } = route.params;
  const [product, setProduct] = useState<IProduct | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [relatedProducts, setRelatedProducts] = useState<IProduct[]>([]);
  // Kept in sync by the reviews section so the header reflects new submissions.
  const [ratingOverride, setRatingOverride] = useState<IReviewSummary | null>(null);
  const { addItem, items, updateQuantity } = useCart();
  const { toggleWishlist, isWishlisted } = useWishlist();
  const { showToast } = useToast();
  const { user, logout } = useAuth();
  
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;

  useEffect(() => {
    let cancelled = false;

    const loadProduct = async () => {
      try {
        setLoading(true);
        setError(null);
        const response = await getProductById(id);
        if (cancelled) return;
        const data = response.Response as any;
        let found = null;
        if (data) {
          if (Array.isArray(data.products)) {
            found = data.products[0];
          } else if (data.id || data._id) {
            found = data;
          }
        }
        if (found) {
          setProduct(found);
        } else {
          setError('Product not found');
        }
      } catch (err) {
        if (!cancelled) {
          setError(getApiErrorMessage(err, 'Failed to load product'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    };

    void loadProduct();
    return () => {
      cancelled = true;
    };
  }, [id]);

  // Load related products from the same dealer after the product loads
  useEffect(() => {
    if (!product) return;
    let cancelled = false;
    const loadRelated = async () => {
      try {
        const dealerId = product.dealerId || product.dealer?.id || '';
        if (!dealerId) return;
        const res = await getProducts({ dealerId, limit: 8 });
        if (cancelled) return;
        const all = res?.Response?.products ?? [];
        setRelatedProducts(all.filter((p: IProduct) => (p.id || (p as any)._id) !== productId));
      } catch {
        // silently ignore
      }
    };
    void loadRelated();
    return () => { cancelled = true; };
  // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [product?.id, product?.dealerId]);

  const productId = product ? getProductId(product) : id;
  const [selectedSize, setSelectedSize] = useState<string | null>(null);
  const [selectedColor, setSelectedColor] = useState<string | null>(null);
  const [specs, setSpecs] = useState<IProductKindSpec[]>([]);
  useEffect(() => {
    void getProductSpecs().then(setSpecs);
  }, []);
  const lineKey = product ? cartLineKey({ product, size: selectedSize ?? undefined }) : productId;
  const cartItem = items.find((i) => cartLineKey(i) === lineKey);
  const inCart = !!cartItem;
  const [localQty, setLocalQty] = useState(cartItem ? cartItem.quantity : 1);
  const [activeImageIndex, setActiveImageIndex] = useState(0);
  const [imagePanel, setImagePanel] = useState({ width: 0, height: 0 });
  const imagePanelWidth = imagePanel.width;
  const [viewerOpen, setViewerOpen] = useState(false);
  const imagePagerRef = useRef<FlatList<string>>(null);

  useEffect(() => {
    setLocalQty(cartItem ? cartItem.quantity : 1);
  }, [cartItem]);

  const productImages = (product?.images ?? []).filter(
    (uri) => uri && !uri.includes('placehold.co'),
  );

  if (loading) {
    return <ProductDetailSkeleton />;
  }

  if (!product) {
    return (
      <View style={[styles.container, styles.centered, { backgroundColor: colors.background }]}>
        <Text style={[styles.notFound, { color: colors.textPrimary }]}>
          {error ?? 'Product not found'}
        </Text>
        <Pressable onPress={() => navigation.goBack()}>
          <Text style={[styles.backLink, { color: colors.primary }]}>Go Back</Text>
        </Pressable>
      </View>
    );
  }

  const returnInfo = getReturnLabel(product);
  const deliveryChargeLabel =
    product.deliveryChargeType === 'free'
      ? 'Free Delivery'
      : product.deliveryChargeType === 'paid' && product.deliveryCharge
        ? `₹${product.deliveryCharge} Delivery`
        : 'Delivery';

  const discount = Math.round(product.discountPercentage ?? 0);
  const averageRating = ratingOverride?.averageRating ?? product.averageRating ?? 0;
  const reviewCount = ratingOverride?.reviewCount ?? product.reviewCount ?? 0;
  const inStock = product.stock > 0 && product.status === 'active';
  const dealerName = product.dealer?.businessName ?? 'Authorized Dealer';
  const dealerId = product.dealerId || product.dealer?.id || '';

  const wishlisted = isWishlisted(productId);

  const handleDecrease = () => {
    lightHaptic();
    if (localQty > 1) {
      const nextQty = localQty - 1;
      setLocalQty(nextQty);
      if (inCart) {
        updateQuantity(lineKey, nextQty);
      }
    } else if (localQty === 1 && inCart) {
      updateQuantity(lineKey, 0);
      setLocalQty(1);
    }
  };

  const handleIncrease = () => {
    lightHaptic();
    const nextQty = localQty + 1;
    setLocalQty(nextQty);
    if (inCart) {
      updateQuantity(lineKey, nextQty);
    }
  };

  const handleAddToCart = () => {
    if (!requireAccount(user, logout, 'add items to your cart')) {
      return;
    }
    if (needsSize && !selectedSize) {
      showToast('Please choose a size first', 'error');
      return;
    }
    successHaptic();
    addItem(product, {
      size: selectedSize ?? undefined,
      color: selectedColor ?? undefined,
      quantity: localQty,
    });
    showToast(
      `${product.name}${selectedSize ? ` (size ${selectedSize})` : ''} added to cart!`,
      'success',
    );
  };

  // Helmet / riding gear: sizes in stock, colours and details grouped for display.
  const needsSize = productNeedsSize(product);
  const kindSpec = specs.find((s) => s.kind === product.productKind);
  const gearLabel = kindSpec?.gearTypes?.find((g) => g.id === product.gearType)?.label;
  const specSections = (['safety', 'features', 'specs'] as const).map((section) => ({
    section,
    title: section === 'safety' ? 'Safety' : section === 'features' ? 'Features' : 'Specifications',
    rows: (kindSpec ? specFieldsFor(kindSpec, product.gearType) : [])
      .filter((f) => f.section === section && product.attributes?.[f.key] !== undefined)
      .map((f) => {
        const v = product.attributes![f.key];
        return { label: f.label, value: Array.isArray(v) ? v.join(', ') : `${v}${f.unit ? ` ${f.unit}` : ''}` };
      }),
  }));

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ChromeHeader style={styles.header} contentPad={8}>
        <Pressable style={styles.iconBtn} onPress={() => navigation.goBack()}>
          <Feather name="chevron-left" size={24} color={colors.headerForeground} />
        </Pressable>
        <View style={styles.headerRight}>
          <Pressable style={styles.iconBtn} onPress={async () => {
            lightHaptic();
            if (!product) return;
            try {
              await Share.share({
                message: `Check out ${product.name} by ${product.dealer?.businessName ?? 'Authorized Dealer'} — ₹${product.price.toLocaleString('en-IN')} on Motonode!`,
                title: product.name,
              });
            } catch {
              // dismissed
            }
          }}>
            <Feather name="share-2" size={20} color={colors.headerForeground} />
          </Pressable>
          <Pressable
            style={styles.iconBtn}
            onPress={() => {
              if (!requireAccount(user, logout, 'save items to your wishlist')) {
                return;
              }
              lightHaptic();
              toggleWishlist(productId);
              showToast(
                wishlisted
                  ? `${product?.name ?? 'Item'} removed from wishlist`
                  : `${product?.name ?? 'Item'} added to wishlist!`,
                wishlisted ? 'info' : 'success',
              );
            }}
          >
            <Feather name="heart" size={20} color={wishlisted ? colors.destructive : colors.headerForeground} />
          </Pressable>
        </View>
      </ChromeHeader>

      <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={styles.scrollContent}>
        {/* Product Image Panel with Left Sidebar Selector */}
        <View style={styles.imageContainerRow}>
          {/* Left Thumbnails Selector Sidebar */}
          {productImages.length > 0 ? (
            <View style={styles.thumbnailSidebar}>
            {productImages.map((imgUri, idx) => (
              <Pressable
                key={idx}
                style={[
                  styles.thumbnailWrapper,
                  { borderColor: activeImageIndex === idx ? '#E60012' : colors.border, backgroundColor: colors.card }
                ]}
                onPress={() => {
                  lightHaptic();
                  setActiveImageIndex(idx);
                  imagePagerRef.current?.scrollToIndex({ index: idx, animated: true });
                }}
              >
                <Image source={{ uri: imgUri }} style={styles.thumbnailImg} resizeMode="cover" />
              </Pressable>
            ))}
            </View>
          ) : null}

          {/* Main Product Image Panel */}
          <View
            style={[styles.mainImagePanel, { backgroundColor: colors.muted }]}
            onLayout={(e) =>
              setImagePanel({ width: e.nativeEvent.layout.width, height: e.nativeEvent.layout.height })
            }
          >
            {productImages.length > 0 && imagePanelWidth > 0 ? (
              // Swipe left/right between photos; tap to open the full-screen zoom viewer.
              <FlatList
                ref={imagePagerRef}
                style={StyleSheet.absoluteFill}
                data={productImages}
                keyExtractor={(uri, i) => `${i}-${uri}`}
                horizontal
                pagingEnabled
                showsHorizontalScrollIndicator={false}
                getItemLayout={(_, i) => ({ length: imagePanelWidth, offset: imagePanelWidth * i, index: i })}
                onMomentumScrollEnd={(e) =>
                  setActiveImageIndex(Math.round(e.nativeEvent.contentOffset.x / imagePanelWidth))
                }
                renderItem={({ item }) => (
                  <Pressable
                    style={{ width: imagePanelWidth, height: imagePanel.height }}
                    onPress={() => setViewerOpen(true)}
                    accessibilityLabel="Open photo"
                    accessibilityHint="Opens the photo full screen with zoom"
                  >
                    <Image source={{ uri: item }} style={styles.productImage} resizeMode="cover" />
                  </Pressable>
                )}
              />
            ) : productImages.length > 0 ? null : (
              <OrderItemThumbnail iconSize={48} style={styles.productImage} />
            )}
            {discount > 0 && (
              <View style={[styles.discountBadge, { backgroundColor: colors.destructive }]}>
                <Text style={styles.discountText}>{discount}% OFF</Text>
              </View>
            )}
            {productImages.length > 0 ? (
            <View style={styles.pageIndicator}>
              <Text style={styles.pageIndicatorText}>{activeImageIndex + 1} / {productImages.length}</Text>
            </View>
            ) : null}
            {productImages.length > 0 ? (
              <View style={styles.zoomHint} pointerEvents="none">
                <Feather name="maximize-2" size={12} color="#fff" />
              </View>
            ) : null}
          </View>
        </View>

        <ImageViewerModal
          visible={viewerOpen}
          images={productImages}
          initialIndex={activeImageIndex}
          onClose={(lastIndex) => {
            setViewerOpen(false);
            setActiveImageIndex(lastIndex);
            imagePagerRef.current?.scrollToIndex({ index: lastIndex, animated: false });
          }}
        />

        <View style={[styles.content, { backgroundColor: colors.background }]}>
          {/* Brand & Name */}
          <Text style={[styles.brand, { color: colors.textSecondary }]}>{product.brand}</Text>
          <Text style={[styles.name, { color: colors.textPrimary }]}>{product.name}</Text>

          {/* Rating Block */}
          {reviewCount > 0 ? (
            <View style={styles.ratingRow}>
              <StarRating rating={averageRating} size={14} />
              <Text style={[styles.ratingScore, { color: colors.textPrimary }]}>
                {averageRating.toFixed(1)}
              </Text>
              <Text style={[styles.reviewsCount, { color: colors.textSecondary }]}>
                ({reviewCount.toLocaleString('en-IN')} {reviewCount === 1 ? 'review' : 'reviews'})
              </Text>
            </View>
          ) : (
            <View style={styles.ratingRow}>
              <StarRating rating={0} size={14} />
              <Text style={[styles.reviewsCount, { color: colors.textSecondary }]}>No reviews yet</Text>
            </View>
          )}

          {/* Price Block */}
          <View style={styles.priceRow}>
            <Text style={[styles.price, { color: colors.textPrimary }]}>₹{product.price.toLocaleString('en-IN')}</Text>
            {product.originalPrice != null && product.originalPrice > product.price && (
              <Text style={[styles.originalPrice, { color: colors.textTertiary }]}>₹{product.originalPrice.toLocaleString('en-IN')}</Text>
            )}
            <View style={[styles.stockBadge, !inStock && { backgroundColor: '#FEE2E2' }]}>
              <Text style={[styles.stockText, !inStock && { color: '#B91C1C' }]}>
                {inStock ? 'In Stock' : 'Out of Stock'}
              </Text>
            </View>
          </View>

          {/* Trust Value Badges Row */}
          <View style={[styles.trustBadgesRow, { backgroundColor: colors.card, borderColor: colors.border, borderWidth: 1 }]}>
            <View style={styles.trustBadge}>
              <View style={[styles.trustIconWrapper, { backgroundColor: colors.background }]}>
                <Feather name="shield" size={16} color={colors.icon} />
              </View>
              <View>
                <Text style={[styles.trustTitle, { color: colors.textPrimary }]}>100% Genuine</Text>
                <Text style={[styles.trustSub, { color: colors.textSecondary }]}>Original Products</Text>
              </View>
            </View>

            <View style={styles.trustBadge}>
              <View style={[styles.trustIconWrapper, { backgroundColor: colors.background }]}>
                <Feather
                  name={returnInfo.returnable ? 'refresh-cw' : 'x-circle'}
                  size={16}
                  color={colors.icon}
                />
              </View>
              <View>
                <Text style={[styles.trustTitle, { color: colors.textPrimary }]}>Returns</Text>
                <Text style={[styles.trustSub, { color: colors.textSecondary }]}>{returnInfo.label}</Text>
              </View>
            </View>

            <View style={styles.trustBadge}>
              <View style={[styles.trustIconWrapper, { backgroundColor: colors.background }]}>
                <Feather name="truck" size={16} color={colors.icon} />
              </View>
              <View>
                <Text style={[styles.trustTitle, { color: colors.textPrimary }]}>{deliveryChargeLabel}</Text>
                <Text style={[styles.trustSub, { color: colors.textSecondary }]}>
                  {formatDeliveryTime(product.deliveryTimeMinutes) ?? 'Time not set'}
                </Text>
              </View>
            </View>
          </View>

          {product.returnPolicy?.trim() ? (
            <Text style={[styles.returnPolicyText, { color: colors.textSecondary }]}>
              Return policy: {product.returnPolicy.trim()}
            </Text>
          ) : null}

          {/* Clickable Dealer Card */}
          <Pressable
            style={[styles.dealerCard, { backgroundColor: colors.card, borderColor: colors.border }]}
            onPress={() => dealerId && navigation.navigate(CustomerStackRoutes.DealerStore, { id: dealerId })}
          >
            <View style={[styles.dealerIcon, { backgroundColor: colors.primary + '20' }]}>
              <Feather name="briefcase" size={20} color={colors.primary} />
            </View>
            <View style={styles.dealerInfo}>
              <Text style={[styles.dealerName, { color: colors.textPrimary }]}>{dealerName}</Text>
              <Text style={[styles.dealerLabel, { color: colors.textTertiary }]}>Authorized Dealer</Text>
            </View>
            <Feather name="chevron-right" size={18} color={colors.textSecondary} />
          </Pressable>

          {/* Size & colour (helmets / riding gear) */}
          {needsSize ? (
            <View style={styles.variantBlock}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Select size{selectedSize ? `: ${selectedSize}` : ''}
              </Text>
              <View style={styles.variantRow}>
                {(product.sizeStock ?? []).map((row) => {
                  const soldOut = row.stock <= 0;
                  const selected = selectedSize === row.size;
                  return (
                    <Pressable
                      key={row.size}
                      disabled={soldOut}
                      onPress={() => {
                        lightHaptic();
                        setSelectedSize(row.size);
                      }}
                      style={[
                        styles.variantChip,
                        {
                          borderColor: selected ? '#E60012' : colors.border,
                          backgroundColor: selected ? '#E60012' : colors.card,
                          opacity: soldOut ? 0.4 : 1,
                        },
                      ]}
                      accessibilityLabel={`Size ${row.size}${soldOut ? ', sold out' : ''}`}
                    >
                      <Text style={[styles.variantText, { color: selected ? '#fff' : colors.textPrimary }]}>
                        {row.size}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
              {selectedSize ? (
                <Text style={[styles.variantHint, { color: colors.textSecondary }]}>
                  {(() => {
                    const left = product.sizeStock?.find((r) => r.size === selectedSize)?.stock ?? 0;
                    return left <= 3 ? `Only ${left} left in this size` : 'In stock';
                  })()}
                </Text>
              ) : null}
            </View>
          ) : null}

          {product.colors?.length ? (
            <View style={styles.variantBlock}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
                Colour{selectedColor ? `: ${selectedColor}` : ''}
              </Text>
              <View style={styles.variantRow}>
                {product.colors.map((color) => {
                  const selected = selectedColor === color;
                  return (
                    <Pressable
                      key={color}
                      onPress={() => {
                        lightHaptic();
                        setSelectedColor(selected ? null : color);
                      }}
                      style={[
                        styles.variantChip,
                        {
                          borderColor: selected ? '#E60012' : colors.border,
                          backgroundColor: selected ? '#E60012' : colors.card,
                        },
                      ]}
                    >
                      <Text style={[styles.variantText, { color: selected ? '#fff' : colors.textPrimary }]}>
                        {color}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>
          ) : null}

          {/* Description Section */}
          <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginTop: 24 }]}>Description</Text>
          <Text style={[styles.description, { color: colors.textSecondary }]}>
            {product.description ?? 'No description available.'}
          </Text>

          {/* Helmet / riding gear details */}
          {specSections
            .filter((sec) => sec.rows.length > 0 && sec.section !== 'specs')
            .map((sec) => (
              <View key={sec.section} style={[styles.benefitsCard, { borderColor: colors.border }]}>
                <Text style={[styles.benefitsTitle, { color: colors.textPrimary }]}>{sec.title}</Text>
                {sec.rows.map((row) => (
                  <View key={row.label} style={styles.benefitRow}>
                    <Feather
                      name={sec.section === 'safety' ? 'shield' : 'check-circle'}
                      size={14}
                      color="#FF1A1A"
                      style={{ marginTop: 1 }}
                    />
                    <Text style={[styles.benefitText, { color: colors.textSecondary }]}>
                      <Text style={{ color: colors.textPrimary }}>{row.label}: </Text>
                      {row.value}
                    </Text>
                  </View>
                ))}
              </View>
            ))}

          {/* Specifications */}
          <View style={styles.specsHeader}>
            <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Specifications</Text>
            <Pressable style={styles.viewAllBtn}>
              <Text style={[styles.viewAllText, { color: colors.textSecondary }]}>View All</Text>
              <Feather name="chevron-right" size={12} color={colors.icon} />
            </Pressable>
          </View>

          {/* Specifications List — shown for any product with spec data */}
          {(() => {
            const specs: Array<{ label: string; value: string }> = [];
            // Helmet / riding gear specifications
            if (gearLabel) specs.push({ label: 'Type', value: gearLabel });
            specSections.find((sec) => sec.section === 'specs')?.rows.forEach((row) => specs.push(row));
            // Spare part specifics
            if (product.vehicleBrandName) specs.push({ label: 'Compatible Brand', value: product.vehicleBrandName });
            if (product.vehicleModelName) specs.push({ label: 'Compatible Model', value: product.vehicleModelName });
            if (product.fitsYear) specs.push({ label: 'Fits Year', value: product.fitsYear });
            if (product.emissionStandard) specs.push({ label: 'Emission Standard', value: product.emissionStandard });
            if (product.color) specs.push({ label: 'Color', value: product.color });
            if (product.weight) specs.push({ label: 'Weight', value: product.weight });
            // Battery specifics
            if (product.batteryTypeName) specs.push({ label: 'Battery Type', value: product.batteryTypeName });
            if (product.voltageV) specs.push({ label: 'Voltage', value: `${product.voltageV}V` });
            // Generic custom specs
            if (product.specifications) {
              Object.entries(product.specifications).forEach(([k, v]) => {
                specs.push({ label: k, value: String(v) });
              });
            }

            if (specs.length === 0) {
              return (
                <View style={[styles.specsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                  <Text style={[styles.specLabelText, { color: colors.textTertiary, textAlign: 'center', paddingVertical: 8 }]}>No specifications available</Text>
                </View>
              );
            }

            return (
              <View style={[styles.specsCard, { backgroundColor: colors.card, borderColor: colors.border }]}>
                {specs.map((item, index) => (
                  <View key={index}>
                    <View style={styles.specItemRow}>
                      <Text style={[styles.specLabelText, { color: colors.textSecondary }]}>{item.label}</Text>
                      <Text style={[styles.specValueText, { color: colors.textPrimary }]}>{item.value}</Text>
                    </View>
                    {index < specs.length - 1 && <View style={[styles.specDivider, { backgroundColor: colors.border }]} />}
                  </View>
                ))}
              </View>
            );
          })()}

          <ProductReviewsSection
            productId={productId}
            productName={product.name}
            onSummaryChange={setRatingOverride}
          />

          {/* Related Products Section */}
          {relatedProducts.length > 0 && (
            <View style={{ marginTop: 24, marginBottom: 8 }}>
              <Text style={[styles.sectionTitle, { color: colors.textPrimary, marginBottom: 12 }]}>More from this Dealer</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ gap: 12, paddingRight: 4 }}>
                {relatedProducts.map((rp) => {
                  const rpId = rp.id || (rp as any)._id;
                  const rpImage = getProductImageUri(rp);
                  return (
                    <Pressable
                      key={rpId}
                      onPress={() => {
                        lightHaptic();
                        navigation.push(CustomerStackRoutes.ProductDetail, { id: rpId });
                      }}
                      style={[styles.relatedCard, { backgroundColor: colors.card, borderColor: colors.border }]}
                    >
                      {rpImage ? (
                        <Image source={{ uri: rpImage }} style={styles.relatedImg} resizeMode="cover" />
                      ) : (
                        <View style={[styles.relatedImg, { backgroundColor: colors.muted, alignItems: 'center', justifyContent: 'center' }]}>
                          <Feather name="box" size={24} color={colors.textTertiary} />
                        </View>
                      )}
                      <View style={{ padding: 8 }}>
                        <Text style={[styles.relatedName, { color: colors.textPrimary }]} numberOfLines={2}>{rp.name}</Text>
                        <Text style={[styles.relatedPrice, { color: colors.primary }]}>₹{rp.price.toLocaleString('en-IN')}</Text>
                      </View>
                    </Pressable>
                  );
                })}
              </ScrollView>
            </View>
          )}
        </View>
      </ScrollView>

      {/* Sticky Bottom Bar */}
      <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border, paddingBottom: bottomPad + 8 }]}>
        <View style={[styles.quantityContainer, { backgroundColor: colors.background, borderColor: colors.border }]}>
          <Pressable style={styles.qtyBtn} onPress={handleDecrease}>
            <Feather name="minus" size={14} color={colors.textPrimary} />
          </Pressable>
          <Text style={[styles.qtyText, { color: colors.textPrimary }]}>{localQty}</Text>
          <Pressable style={styles.qtyBtn} onPress={handleIncrease}>
            <Feather name="plus" size={14} color={colors.textPrimary} />
          </Pressable>
        </View>

        {inCart ? (
          <Pressable
            style={[
              styles.cartBtn,
              { backgroundColor: colors.primary }
            ]}
            onPress={() => {
              lightHaptic();
              navigation.navigate(CustomerStackRoutes.Cart);
            }}
          >
            <Feather name="arrow-right" size={18} color="#fff" />
            <Text style={styles.cartBtnText}>Go to Cart</Text>
          </Pressable>
        ) : (
          <Pressable
            style={[
              styles.cartBtn,
              { backgroundColor: '#E60012' }
            ]}
            onPress={handleAddToCart}
          >
            <Feather name="shopping-cart" size={18} color="#fff" />
            <Text style={styles.cartBtnText}>Add to Cart</Text>
          </Pressable>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  variantBlock: { marginTop: 18 },
  variantRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: 8 },
  variantChip: { minWidth: 48, paddingHorizontal: 12, paddingVertical: 8, borderRadius: 10, borderWidth: 1, alignItems: 'center' },
  variantText: { fontSize: 13, fontFamily: 'Inter_700Bold' },
  variantHint: { fontSize: 12, marginTop: 6 },
  returnPolicyText: { fontSize: 12, lineHeight: 18, marginTop: 10 },
  container: { flex: 1 },
  centered: { alignItems: 'center', justifyContent: 'center' },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingBottom: 8,
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
  scrollContent: { paddingBottom: 110 },
  imageContainerRow: {
    flexDirection: 'row',
    paddingHorizontal: 16,
    marginTop: 12,
    gap: 12,
    height: 280,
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
    backgroundColor: '#ffffff',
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
    backgroundColor: '#F8FAFC',
  },
  productImage: { width: '100%', height: '100%' },
  discountBadge: {
    position: 'absolute',
    bottom: 12,
    left: 12,
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  discountText: { color: '#fff', fontSize: 10, fontFamily: 'Inter_700Bold' },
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
  zoomHint: {
    position: 'absolute',
    top: 12,
    right: 12,
    width: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: 'rgba(0,0,0,0.45)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  content: { paddingHorizontal: 16, paddingTop: 16 },
  brand: { fontSize: 13, fontFamily: 'Inter_600SemiBold', marginBottom: 4 },
  name: { fontSize: 20, fontFamily: 'Inter_700Bold', lineHeight: 28, marginBottom: 8 },
  ratingRow: { flexDirection: 'row', alignItems: 'center', gap: 6, marginBottom: 12 },
  starsContainer: { flexDirection: 'row', alignItems: 'center' },
  ratingScore: { fontSize: 13, fontFamily: 'Inter_700Bold' },
  reviewsCount: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  priceRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: 16 },
  price: { fontSize: 24, fontFamily: 'Inter_700Bold' },
  originalPrice: { fontSize: 14, fontFamily: 'Inter_400Regular', textDecorationLine: 'line-through' },
  stockBadge: {
    backgroundColor: '#DCFCE7',
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
  },
  stockText: { fontSize: 10, fontFamily: 'Inter_700Bold', color: '#15803D' },
  trustBadgesRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    borderRadius: 16,
    padding: 12,
    marginVertical: 4,
    gap: 8,
  },
  trustBadge: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    flex: 1,
  },
  trustIconWrapper: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: '#ffffff',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.03,
    shadowRadius: 2,
    elevation: 1,
  },
  trustTitle: { fontSize: 9, fontFamily: 'Inter_700Bold' },
  trustSub: { fontSize: 10, fontFamily: 'Inter_400Regular', marginTop: 1 },
  dealerCard: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 12,
    borderRadius: 16,
    marginTop: 16,
    borderWidth: 1,
  },
  dealerIcon: { width: 40, height: 40, borderRadius: 20, alignItems: 'center', justifyContent: 'center' },
  dealerInfo: { flex: 1 },
  dealerName: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  dealerLabel: { fontSize: 10, fontFamily: 'Inter_400Regular', marginTop: 2 },
  sectionTitle: { fontSize: 15, fontFamily: 'Inter_700Bold', marginBottom: 8 },
  description: { fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 20, marginBottom: 16 },
  benefitsCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginVertical: 12,
  },
  benefitsTitle: { fontSize: 13, fontFamily: 'Inter_700Bold', marginBottom: 10 },
  benefitRow: { flexDirection: 'row', gap: 8, marginBottom: 8 },
  benefitText: { fontSize: 12, fontFamily: 'Inter_400Regular', flex: 1, lineHeight: 16 },
  specsHeader: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 12,
  },
  viewAllBtn: { flexDirection: 'row', alignItems: 'center', gap: 2 },
  viewAllText: { fontSize: 12, fontFamily: 'Inter_600SemiBold' },
  bottomBar: {
    flexDirection: 'row',
    borderTopWidth: 1,
    padding: 16,
    alignItems: 'center',
    gap: 12,
    position: 'absolute',
    bottom: 0,
    left: 0,
    right: 0,
  },
  quantityContainer: {
    flexDirection: 'row',
    alignItems: 'center',
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 4,
    height: 48,
  },
  qtyBtn: {
    width: 36,
    height: 36,
    alignItems: 'center',
    justifyContent: 'center',
  },
  qtyText: {
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
    width: 24,
    textAlign: 'center',
  },
  cartBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    height: 48,
    borderRadius: 12,
  },
  cartBtnText: { color: '#fff', fontSize: 14, fontFamily: 'Inter_700Bold' },
  notFound: { fontSize: 18, fontFamily: 'Inter_600SemiBold', marginBottom: 12 },
  backLink: { fontSize: 15, fontFamily: 'Inter_500Medium' },
  specsCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    marginVertical: 12,
    gap: 2,
  },
  specItemRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    paddingVertical: 8,
  },
  specLabelText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  specValueText: {
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
  },
  specDivider: {
    height: 1,
  },
  relatedCard: {
    width: 140,
    borderRadius: 14,
    borderWidth: 1,
    overflow: 'hidden',
  },
  relatedImg: {
    width: '100%',
    height: 100,
  },
  relatedName: {
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
    lineHeight: 15,
    marginBottom: 4,
  },
  relatedPrice: {
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
  },
});
