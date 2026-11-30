import React, { useCallback, useState } from 'react';
import {
  ActivityIndicator,
  Image,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import Feather from 'react-native-vector-icons/Feather';

import { BookingPickerSheet } from '@components/booking/pickers/BookingPickerSheet';
import { ChromeHeader } from '@components/common';
import { DocumentUploadCard } from '@components/garage';
import { PhotoPermissionModal, PhotoPickerSheet } from '@components/modals';
import { CustomerStackRoutes } from '@constants/routes';
import { useAuth } from '@context/index';
import { useToast } from '@context/ToastContext';
import { useColors } from '@hooks/useColors';
import { usePhotoPicker } from '@hooks/usePhotoPicker';
import type { CustomerStackParamList } from '@navigation/CustomerNavigator';
import { updateUserVehicle } from '@services/userVehicle.service';
import { uploadImage } from '@services/upload.service';
import type { DropdownOption } from '../../../types/dropdown';
import type { UpdateVehicleRequest, VehicleDocuments } from '../../../types/userVehicle';
import { extractAuthErrorMessage } from '@utils/authErrors';
import { lightHaptic, successHaptic } from '@utils/haptics';

type Props = NativeStackScreenProps<CustomerStackParamList, typeof CustomerStackRoutes.EditVehicle>;

type PickerTarget = 'cover' | 'rc' | 'insurance' | 'pollution' | 'dl';
type DropdownField = 'year' | 'color' | 'relation';

const PLATE_REGEX = /^[A-Z0-9]{6,15}$/i;

const YEAR_OPTIONS: DropdownOption[] = Array.from({ length: 30 }, (_, i) => {
  const y = String(new Date().getFullYear() - i);
  return { label: y, value: y };
});

const COLOR_HEX: Record<string, string> = {
  White: '#FFFFFF',
  Black: '#1E293B',
  Silver: '#CBD5E1',
  Grey: '#64748B',
  Red: '#EF4444',
  Blue: '#3B82F6',
  Green: '#10B981',
  Yellow: '#F59E0B',
  Brown: '#92400E',
  Orange: '#F97316',
};

const COLOR_OPTIONS: DropdownOption[] = Object.keys(COLOR_HEX).map((c) => ({
  label: c,
  value: c,
}));

const RELATION_OPTIONS: DropdownOption[] = [
  { label: 'Father', value: 'Father' },
  { label: 'Mother', value: 'Mother' },
  { label: 'Spouse', value: 'Spouse' },
  { label: 'Sibling', value: 'Sibling' },
  { label: 'Friend', value: 'Friend' },
  { label: 'Client', value: 'Client' },
  { label: 'Other', value: 'Other' },
];

const DROPDOWN_TITLES: Record<DropdownField, string> = {
  year: 'Select Manufacturing Year',
  color: 'Select Color',
  relation: 'Select Owner Relation',
};

function isRemoteUrl(uri: string): boolean {
  return uri.startsWith('http://') || uri.startsWith('https://');
}

async function resolveUploadedUrl(uri: string | null): Promise<string | undefined> {
  if (!uri) return undefined;
  if (isRemoteUrl(uri)) return uri;
  return uploadImage(uri);
}

export function EditVehicleScreen({ route, navigation }: Props) {
  const { vehicle } = route.params;
  const colors = useColors();
  const { user } = useAuth();
  const { showToast } = useToast();

  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const [coverUri, setCoverUri] = useState<string | null>(vehicle.images?.[0] ?? null);
  const [brand, setBrand] = useState(vehicle.brand ?? '');
  const [model, setModel] = useState(vehicle.model ?? '');
  const [numberPlate, setNumberPlate] = useState(vehicle.numberPlate ?? '');
  const [year, setYear] = useState(vehicle.year ? String(vehicle.year) : '');
  const [color, setColor] = useState(vehicle.color ?? '');
  const [ownerName, setOwnerName] = useState(vehicle.ownerName || user?.name || '');
  const [isOwnVehicle, setIsOwnVehicle] = useState(vehicle.isOwnVehicle ?? true);
  const [relation, setRelation] = useState(
    vehicle.relation && vehicle.relation !== 'Self' ? vehicle.relation : 'Father',
  );

  const [rcUri, setRcUri] = useState<string | null>(vehicle.documents?.rc ?? null);
  const [insuranceUri, setInsuranceUri] = useState<string | null>(
    vehicle.documents?.insurance ?? null,
  );
  const [pollutionUri, setPollutionUri] = useState<string | null>(
    vehicle.documents?.pollution ?? null,
  );
  const [dlUri, setDlUri] = useState<string | null>(vehicle.documents?.dl ?? null);

  const [pickerTarget, setPickerTarget] = useState<PickerTarget>('cover');
  const [dropdownField, setDropdownField] = useState<DropdownField | null>(null);

  const handlePickedPhoto = useCallback(
    (uri: string) => {
      switch (pickerTarget) {
        case 'cover':
          setCoverUri(uri);
          break;
        case 'rc':
          setRcUri(uri);
          break;
        case 'insurance':
          setInsuranceUri(uri);
          break;
        case 'pollution':
          setPollutionUri(uri);
          break;
        case 'dl':
          setDlUri(uri);
          break;
      }
    },
    [pickerTarget],
  );

  const {
    pickerVisible,
    setPickerVisible,
    permissionVisible,
    permissionDenied,
    permissionLoading,
    pendingSource,
    openPicker,
    handlePhotoPickerSelect,
    handlePermissionAllow,
    handlePermissionDeny,
  } = usePhotoPicker({
    mediaType: 'photo',
    selectionLimit: 1,
    onPicked: handlePickedPhoto,
  });

  const openPhotoSelector = (target: PickerTarget) => {
    setPickerTarget(target);
    openPicker();
  };

  const openDropdown = (field: DropdownField) => {
    lightHaptic();
    setDropdownField(field);
  };

  const getDropdownOptions = (): DropdownOption[] => {
    switch (dropdownField) {
      case 'year':
        return YEAR_OPTIONS;
      case 'color':
        return COLOR_OPTIONS;
      case 'relation':
        return RELATION_OPTIONS;
      default:
        return [];
    }
  };

  const getSelectedDropdownValue = (): string => {
    switch (dropdownField) {
      case 'year':
        return year;
      case 'color':
        return color;
      case 'relation':
        return relation;
      default:
        return '';
    }
  };

  const handleSelectDropdown = (value: string) => {
    lightHaptic();
    switch (dropdownField) {
      case 'year':
        setYear(value);
        break;
      case 'color':
        setColor(value);
        break;
      case 'relation':
        setRelation(value);
        break;
    }
    setDropdownField(null);
  };

  const handleSave = async () => {
    if (saving) return;

    const trimmedBrand = brand.trim();
    const trimmedModel = model.trim();
    const cleanPlate = numberPlate.trim().replace(/\s+/g, '').toUpperCase();
    const trimmedOwner = ownerName.trim();

    if (!trimmedBrand) {
      setFormError('Please enter the vehicle brand / make.');
      return;
    }
    if (!trimmedModel) {
      setFormError('Please enter the vehicle model.');
      return;
    }
    if (!PLATE_REGEX.test(cleanPlate)) {
      setFormError('Enter a valid registration number (6–15 alphanumeric characters).');
      return;
    }

    setFormError(null);
    setSaving(true);
    try {
      const [uploadedCover, uploadedRc, uploadedInsurance, uploadedPollution, uploadedDl] =
        await Promise.all([
          resolveUploadedUrl(coverUri),
          resolveUploadedUrl(rcUri),
          resolveUploadedUrl(insuranceUri),
          resolveUploadedUrl(pollutionUri),
          resolveUploadedUrl(dlUri),
        ]);

      const nextImages = uploadedCover
        ? [uploadedCover, ...(vehicle.images?.slice(1) ?? [])].slice(0, 3)
        : vehicle.images && vehicle.images.length > 0
          ? vehicle.images
          : undefined;

      const documents: VehicleDocuments = {};
      if (uploadedRc !== undefined) {
        documents.rc = uploadedRc;
      } else if (vehicle.documents?.rc && !rcUri) {
        documents.rc = '';
      }
      if (uploadedInsurance !== undefined) {
        documents.insurance = uploadedInsurance;
      } else if (vehicle.documents?.insurance && !insuranceUri) {
        documents.insurance = '';
      }
      if (uploadedPollution !== undefined) {
        documents.pollution = uploadedPollution;
      } else if (vehicle.documents?.pollution && !pollutionUri) {
        documents.pollution = '';
      }
      if (uploadedDl !== undefined) {
        documents.dl = uploadedDl;
      } else if (vehicle.documents?.dl && !dlUri) {
        documents.dl = '';
      }

      const payload: UpdateVehicleRequest = {
        brand: trimmedBrand,
        model: trimmedModel,
        numberPlate: cleanPlate,
        ownerName: trimmedOwner || undefined,
        year: year ? parseInt(year, 10) : undefined,
        color: color.trim() || undefined,
        isOwnVehicle,
        relation: isOwnVehicle ? 'Self' : relation,
        ...(nextImages && nextImages.length > 0 ? { images: nextImages } : {}),
        ...(Object.keys(documents).length > 0 ? { documents } : {}),
      };

      await updateUserVehicle(vehicle.id, payload);
      successHaptic();
      showToast('Vehicle details updated!', 'success');
      navigation.goBack();
    } catch (err) {
      const message = extractAuthErrorMessage(err);
      setFormError(message);
      showToast(message, 'error');
    } finally {
      setSaving(false);
    }
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <ChromeHeader contentPad={8}>
        <View style={styles.headerRow}>
          <Pressable
            style={styles.headerBtn}
            onPress={() => {
              lightHaptic();
              navigation.goBack();
            }}
            hitSlop={8}
            disabled={saving}
          >
            <Feather name="arrow-left" size={22} color={colors.headerForeground} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.headerForeground }]}>
            Edit Vehicle Details
          </Text>
          <View style={styles.headerBtn} />
        </View>
      </ChromeHeader>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {formError ? (
            <View
              style={[
                styles.errorBanner,
                { backgroundColor: colors.primarySubtle, borderColor: colors.destructive },
              ]}
            >
              <Feather name="alert-circle" size={16} color={colors.destructive} />
              <Text style={[styles.errorBannerText, { color: colors.destructive }]}>
                {formError}
              </Text>
            </View>
          ) : null}

          {/* Cover Photo */}
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Vehicle Photo</Text>
          <Pressable
            style={[styles.coverCard, { borderColor: colors.border, backgroundColor: colors.card }]}
            onPress={() => openPhotoSelector('cover')}
          >
            {coverUri ? (
              <View style={styles.coverImageWrap}>
                <Image source={{ uri: coverUri }} style={styles.coverImage} resizeMode="cover" />
                <View style={styles.coverBadge}>
                  <Feather name="camera" size={12} color="#FFFFFF" />
                  <Text style={styles.coverBadgeText}>Change Photo</Text>
                </View>
              </View>
            ) : (
              <View style={[styles.coverPlaceholder, { backgroundColor: colors.primarySubtle }]}>
                <View style={[styles.coverIconCircle, { backgroundColor: colors.card }]}>
                  <Feather name="camera" size={22} color={colors.primary} />
                </View>
                <Text style={[styles.coverTitle, { color: colors.textPrimary }]}>
                  Add Vehicle Photo
                </Text>
                <Text style={[styles.coverSub, { color: colors.textSecondary }]}>
                  Upload a photo to show in your garage
                </Text>
              </View>
            )}
          </Pressable>

          {/* Vehicle Details */}
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Vehicle Information
          </Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>
                Registration Number *
              </Text>
              <TextInput
                value={numberPlate}
                onChangeText={(text) => setNumberPlate(text.toUpperCase())}
                placeholder="e.g. KA01AB1234"
                placeholderTextColor={colors.placeholder}
                autoCapitalize="characters"
                autoCorrect={false}
                maxLength={15}
                style={[
                  styles.input,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>

            <View style={styles.rowTwo}>
              <View style={[styles.fieldGroup, styles.flex]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Vehicle Make *</Text>
                <TextInput
                  value={brand}
                  onChangeText={setBrand}
                  placeholder="e.g. BMW"
                  placeholderTextColor={colors.placeholder}
                  style={[
                    styles.input,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>

              <View style={[styles.fieldGroup, styles.flex]}>
                <Text style={[styles.label, { color: colors.textSecondary }]}>Model *</Text>
                <TextInput
                  value={model}
                  onChangeText={setModel}
                  placeholder="e.g. X7"
                  placeholderTextColor={colors.placeholder}
                  style={[
                    styles.input,
                    {
                      color: colors.textPrimary,
                      backgroundColor: colors.background,
                      borderColor: colors.border,
                    },
                  ]}
                />
              </View>
            </View>

            <View style={styles.rowTwo}>
              <Pressable
                style={[
                  styles.selectBox,
                  styles.flex,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
                onPress={() => openDropdown('year')}
              >
                <Text style={[styles.selectLabel, { color: colors.textTertiary }]}>Year</Text>
                <View style={styles.selectValueRow}>
                  <Text
                    style={[
                      styles.selectValue,
                      { color: year ? colors.textPrimary : colors.placeholder },
                    ]}
                  >
                    {year || 'Select'}
                  </Text>
                  <Feather name="chevron-down" size={16} color={colors.textTertiary} />
                </View>
              </Pressable>

              <Pressable
                style={[
                  styles.selectBox,
                  styles.flex,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
                onPress={() => openDropdown('color')}
              >
                <Text style={[styles.selectLabel, { color: colors.textTertiary }]}>Color</Text>
                <View style={styles.selectValueRow}>
                  <View style={styles.colorRow}>
                    {color && COLOR_HEX[color] ? (
                      <View
                        style={[
                          styles.colorDot,
                          {
                            backgroundColor: COLOR_HEX[color],
                            borderColor: colors.border,
                          },
                        ]}
                      />
                    ) : null}
                    <Text
                      style={[
                        styles.selectValue,
                        { color: color ? colors.textPrimary : colors.placeholder },
                      ]}
                    >
                      {color || 'Select'}
                    </Text>
                  </View>
                  <Feather name="chevron-down" size={16} color={colors.textTertiary} />
                </View>
              </Pressable>
            </View>
          </View>

          {/* Owner Info */}
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>Owner Details</Text>
          <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
            <View style={styles.fieldGroup}>
              <Text style={[styles.label, { color: colors.textSecondary }]}>Owner Name</Text>
              <TextInput
                value={ownerName}
                onChangeText={setOwnerName}
                placeholder="Enter owner name"
                placeholderTextColor={colors.placeholder}
                style={[
                  styles.input,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>

            <View style={styles.ownRow}>
              <Text style={[styles.ownLabel, { color: colors.textPrimary }]}>
                Is this vehicle owned by you?
              </Text>
              <View style={styles.ownBtnRow}>
                {[true, false].map((val) => {
                  const selected = isOwnVehicle === val;
                  return (
                    <Pressable
                      key={String(val)}
                      style={[
                        styles.ownPill,
                        {
                          borderColor: selected ? colors.primary : colors.border,
                          backgroundColor: selected ? colors.primarySubtle : colors.background,
                        },
                      ]}
                      onPress={() => {
                        lightHaptic();
                        setIsOwnVehicle(val);
                      }}
                    >
                      <Text
                        style={[
                          styles.ownPillText,
                          { color: selected ? colors.primary : colors.textSecondary },
                        ]}
                      >
                        {val ? 'Yes' : 'No'}
                      </Text>
                    </Pressable>
                  );
                })}
              </View>
            </View>

            {!isOwnVehicle ? (
              <Pressable
                style={[
                  styles.selectBox,
                  { backgroundColor: colors.background, borderColor: colors.border },
                ]}
                onPress={() => openDropdown('relation')}
              >
                <Text style={[styles.selectLabel, { color: colors.textTertiary }]}>
                  Relation with Owner
                </Text>
                <View style={styles.selectValueRow}>
                  <Text style={[styles.selectValue, { color: colors.textPrimary }]}>
                    {relation}
                  </Text>
                  <Feather name="chevron-down" size={16} color={colors.textTertiary} />
                </View>
              </Pressable>
            ) : null}
          </View>

          {/* Documents */}
          <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>
            Vehicle Documents
          </Text>
          <View style={styles.docsList}>
            <DocumentUploadCard
              title="RC (Registration Certificate)"
              icon="file-text"
              iconColor={colors.primary}
              uri={rcUri}
              onPress={() => openPhotoSelector('rc')}
              onRemove={() => setRcUri(null)}
            />
            <DocumentUploadCard
              title="Insurance Certificate"
              icon="shield"
              iconColor={colors.success}
              uri={insuranceUri}
              onPress={() => openPhotoSelector('insurance')}
              onRemove={() => setInsuranceUri(null)}
            />
            <DocumentUploadCard
              title="PUC Certificate"
              icon="wind"
              iconColor={colors.info}
              uri={pollutionUri}
              onPress={() => openPhotoSelector('pollution')}
              onRemove={() => setPollutionUri(null)}
            />
            <DocumentUploadCard
              title="Driving License"
              icon="credit-card"
              iconColor={colors.warning}
              uri={dlUri}
              onPress={() => openPhotoSelector('dl')}
              onRemove={() => setDlUri(null)}
            />
          </View>
        </ScrollView>

        {/* Bottom Sticky Bar */}
        <View
          style={[
            styles.bottomBar,
            { backgroundColor: colors.card, borderTopColor: colors.border },
          ]}
        >
          <Pressable
            style={[styles.cancelBtn, { borderColor: colors.border }]}
            onPress={() => {
              lightHaptic();
              navigation.goBack();
            }}
            disabled={saving}
          >
            <Text style={[styles.cancelBtnText, { color: colors.textPrimary }]}>Cancel</Text>
          </Pressable>

          <Pressable
            style={[
              styles.saveBtn,
              { backgroundColor: colors.primary },
              saving && styles.saveBtnDisabled,
            ]}
            onPress={handleSave}
            disabled={saving}
          >
            {saving ? (
              <ActivityIndicator size="small" color={colors.primaryForeground} />
            ) : (
              <>
                <Feather name="check" size={16} color={colors.primaryForeground} />
                <Text style={[styles.saveBtnText, { color: colors.primaryForeground }]}>
                  Save Changes
                </Text>
              </>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      <PhotoPickerSheet
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onSelect={handlePhotoPickerSelect}
        title={pickerTarget === 'cover' ? 'Vehicle Cover Photo' : 'Upload Document'}
        subtitle="Take a photo or choose an image from your gallery"
      />

      <PhotoPermissionModal
        visible={permissionVisible}
        source={pendingSource ?? 'gallery'}
        variant={permissionDenied ? 'denied' : 'request'}
        loading={permissionLoading}
        onAllow={handlePermissionAllow}
        onDeny={handlePermissionDeny}
      />

      <BookingPickerSheet
        visible={dropdownField !== null}
        title={dropdownField ? DROPDOWN_TITLES[dropdownField] : ''}
        onClose={() => setDropdownField(null)}
      >
        {getDropdownOptions().map((option) => {
          const selected = getSelectedDropdownValue() === option.value;
          return (
            <Pressable
              key={option.value}
              style={[
                styles.pickerOption,
                {
                  backgroundColor: selected ? colors.primarySubtle : colors.muted,
                  borderColor: selected ? colors.primary : colors.border,
                },
              ]}
              onPress={() => handleSelectDropdown(option.value)}
            >
              <View style={styles.colorRow}>
                {dropdownField === 'color' && COLOR_HEX[option.value] ? (
                  <View
                    style={[
                      styles.colorDot,
                      {
                        backgroundColor: COLOR_HEX[option.value],
                        borderColor: colors.border,
                      },
                    ]}
                  />
                ) : null}
                <Text style={[styles.pickerOptionText, { color: colors.textPrimary }]}>
                  {option.label}
                </Text>
              </View>
              {selected ? <Feather name="check" size={16} color={colors.primary} /> : null}
            </Pressable>
          );
        })}
      </BookingPickerSheet>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  flex: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 4,
    paddingBottom: 6,
  },
  headerBtn: { width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 32,
    gap: 12,
  },
  errorBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    padding: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  errorBannerText: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
  },
  sectionTitle: {
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
    marginTop: 4,
  },
  coverCard: {
    borderRadius: 16,
    borderWidth: 1,
    overflow: 'hidden',
  },
  coverImageWrap: {
    height: 170,
    width: '100%',
  },
  coverImage: {
    width: '100%',
    height: '100%',
  },
  coverBadge: {
    position: 'absolute',
    right: 12,
    bottom: 12,
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    backgroundColor: 'rgba(15, 23, 42, 0.78)',
    paddingHorizontal: 10,
    paddingVertical: 6,
    borderRadius: 999,
  },
  coverBadgeText: {
    color: '#FFFFFF',
    fontSize: 11,
    fontFamily: 'Inter_600SemiBold',
  },
  coverPlaceholder: {
    paddingVertical: 24,
    paddingHorizontal: 16,
    alignItems: 'center',
    gap: 6,
  },
  coverIconCircle: {
    width: 48,
    height: 48,
    borderRadius: 24,
    alignItems: 'center',
    justifyContent: 'center',
    marginBottom: 4,
  },
  coverTitle: {
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
  },
  coverSub: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
  },
  card: {
    borderRadius: 16,
    borderWidth: 1,
    padding: 14,
    gap: 12,
  },
  fieldGroup: {
    gap: 6,
  },
  label: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  input: {
    height: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  rowTwo: {
    flexDirection: 'row',
    gap: 10,
  },
  selectBox: {
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    gap: 2,
  },
  selectLabel: {
    fontSize: 10,
    fontFamily: 'Inter_500Medium',
    textTransform: 'uppercase',
  },
  selectValueRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 2,
  },
  selectValue: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  colorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  colorDot: {
    width: 14,
    height: 14,
    borderRadius: 7,
    borderWidth: 1,
  },
  ownRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    gap: 10,
  },
  ownLabel: {
    flex: 1,
    fontSize: 13,
    fontFamily: 'Inter_500Medium',
  },
  ownBtnRow: {
    flexDirection: 'row',
    gap: 8,
  },
  ownPill: {
    paddingHorizontal: 14,
    paddingVertical: 6,
    borderRadius: 10,
    borderWidth: 1,
  },
  ownPillText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  docsList: {
    gap: 12,
  },
  bottomBar: {
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    borderTopWidth: 1,
  },
  cancelBtn: {
    flex: 1,
    height: 46,
    borderRadius: 12,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  cancelBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  saveBtn: {
    flex: 2,
    height: 46,
    borderRadius: 12,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  saveBtnDisabled: {
    opacity: 0.7,
  },
  saveBtnText: {
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
  },
  pickerOption: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 12,
    borderRadius: 12,
    borderWidth: 1,
  },
  pickerOptionText: {
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
});
