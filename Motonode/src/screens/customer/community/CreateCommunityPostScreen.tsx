import React, { useMemo, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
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
import {
  launchCamera,
  launchImageLibrary,
  type ImagePickerResponse,
} from 'react-native-image-picker';
import Feather from 'react-native-vector-icons/Feather';

import { BookingPickerSheet } from '@components/booking/pickers/BookingPickerSheet';
import { ChromeHeader } from '@components/common';
import { PhotoPermissionModal, PhotoPickerSheet, type PhotoPickerOption } from '@components/modals';
import { CustomerStackRoutes } from '@constants/routes';
import { useAuth } from '@context/index';
import { useMobileVerificationGate } from '@context/MobileVerificationContext';
import { useToast } from '@context/ToastContext';
import { useColors } from '@hooks/useColors';
import type { CustomerStackParamList } from '@navigation/CustomerNavigator';
import { createPost } from '@services/post.service';
import { uploadImagesBatch } from '@services/upload.service';
import { getString, setString } from '@storage/index';
import { StorageKeys } from '@storage/keys';
import type { CreatePostRequest, PostLocation } from '../../../types/post';
import { extractAuthErrorMessage } from '@utils/authErrors';
import {
  getPlaceDetails,
  getPlaceSuggestions,
  reverseGeocodeForAddress,
  type PlaceSuggestion,
} from '@utils/geocoding';
import {
  ensureLocationReady,
  getCurrentPosition,
  handleGeoError,
} from '@utils/getCurrentPosition';
import { lightHaptic, successHaptic } from '@utils/haptics';
import { requireAccount } from '@utils/requireAccount';
import {
  hasPhotoPermission,
  requestPhotoPermission,
  type PhotoSource,
} from '@utils/photoPermissions';
import { ImageWithPlaceholder } from '@components/common/ImageWithPlaceholder';

type Props = NativeStackScreenProps<
  CustomerStackParamList,
  typeof CustomerStackRoutes.CreateCommunityPost
>;

const MAX_TEXT_LENGTH = 2000;
const MAX_IMAGES = 10;

type PostType = 'text' | 'photo' | 'quote' | 'poll';
type Privacy = 'public' | 'community';

const POST_TYPES: { id: PostType; label: string; icon: string }[] = [
  { id: 'text', label: 'Text', icon: 'file-text' },
  { id: 'photo', label: 'Photo', icon: 'image' },
  { id: 'quote', label: 'Quote', icon: 'message-square' },
  { id: 'poll', label: 'Poll', icon: 'bar-chart-2' },
];

const ATTACHMENTS: { id: string; label: string; icon: string; color: string }[] = [
  { id: 'media', label: 'Photo', icon: 'image', color: '#E60012' },
  { id: 'feeling', label: 'Feeling', icon: 'smile', color: '#F59E0B' },
  { id: 'location', label: 'Location', icon: 'map-pin', color: '#10B981' },
  { id: 'hashtag', label: 'Hashtag', icon: 'hash', color: '#3B82F6' },
  { id: 'tag', label: 'Tag People', icon: 'user-plus', color: '#8B5CF6' },
];

const CATEGORIES: { id: string; label: string; icon: string }[] = [
  { id: 'life', label: 'My Life', icon: 'heart' },
  { id: 'inspiration', label: 'Inspiration', icon: 'star' },
  { id: 'tips', label: 'Tips & Tricks', icon: 'zap' },
  { id: 'cars', label: 'Cars & Bikes', icon: 'truck' },
  { id: 'more', label: 'More...', icon: 'more-horizontal' },
];

interface PostBackgroundOption {
  id: string;
  label: string;
  bg: string | null;
  textColor?: string;
  swatch: string;
}

const BACKGROUND_OPTIONS: PostBackgroundOption[] = [
  { id: 'default', label: 'Default', bg: null, swatch: '#FFFFFF' },
  { id: 'rose', label: 'Crimson Mist', bg: '#FFF1F2', textColor: '#881337', swatch: '#FFE4E6' },
  { id: 'amber', label: 'Warm Sunset', bg: '#FEF3C7', textColor: '#78350F', swatch: '#FDE68A' },
  { id: 'mint', label: 'Emerald Mint', bg: '#ECFDF5', textColor: '#064E3B', swatch: '#A7F3D0' },
  { id: 'sky', label: 'Ocean Blue', bg: '#EFF6FF', textColor: '#1E3A8A', swatch: '#BFDBFE' },
  { id: 'lavender', label: 'Royal Violet', bg: '#F5F3FF', textColor: '#4C1D95', swatch: '#DDD6FE' },
  { id: 'dark', label: 'Midnight Slate', bg: '#0F172A', textColor: '#F8FAFC', swatch: '#0F172A' },
];

const FEELING_OPTIONS: { id: string; label: string; emoji: string }[] = [
  { id: 'excited', label: 'Excited', emoji: '🤩' },
  { id: 'cruising', label: 'Cruising', emoji: '🏎️' },
  { id: 'proud', label: 'Proud', emoji: '🏆' },
  { id: 'grateful', label: 'Grateful', emoji: '🙏' },
  { id: 'inspired', label: 'Inspired', emoji: '💡' },
  { id: 'relaxed', label: 'Relaxed', emoji: '😎' },
  { id: 'adventurous', label: 'Adventurous', emoji: '🏔️' },
  { id: 'mechanic', label: 'Mechanic Mode', emoji: '🔧' },
];

const TRENDING_HASHTAGS = [
  '#RoadTrip',
  '#CarCare',
  '#BikeLife',
  '#Supercars',
  '#Detailing',
  '#Motonode',
  '#EVLife',
  '#WeekendDrive',
];

const EXTRA_CATEGORIES: { id: string; label: string; icon: string }[] = [
  { id: 'roadtrips', label: 'Road Trips', icon: 'map' },
  { id: 'reviews', label: 'Reviews', icon: 'message-circle' },
  { id: 'maintenance', label: 'Maintenance', icon: 'tool' },
  { id: 'meets', label: 'Events & Meets', icon: 'calendar' },
  { id: 'mods', label: 'Mods & Builds', icon: 'sliders' },
  { id: 'offroad', label: 'Off-Road', icon: 'compass' },
];

interface TextStyleOption {
  id: 'regular' | 'bold' | 'italic' | 'headline';
  label: string;
  fontSize: number;
  fontFamily: string;
  fontStyle?: 'normal' | 'italic';
}

const TEXT_STYLES: TextStyleOption[] = [
  { id: 'regular', label: 'Regular', fontSize: 15, fontFamily: 'Inter_400Regular' },
  { id: 'bold', label: 'Bold', fontSize: 15, fontFamily: 'Inter_700Bold' },
  {
    id: 'italic',
    label: 'Italic',
    fontSize: 15,
    fontFamily: 'Inter_500Medium',
    fontStyle: 'italic',
  },
  { id: 'headline', label: 'Headline', fontSize: 19, fontFamily: 'Inter_700Bold' },
];

const STICKER_OPTIONS = ['🚗', '🏍️', '🔥', '🏁', '⚡', '🛠️', '❤️', '👏', '🤩', '🛣️', '🏆', '💨'];

export function CreateCommunityPostScreen({ navigation }: Props) {
  const colors = useColors();
  const { user, logout } = useAuth();
  const { runWithMobileCheck } = useMobileVerificationGate();
  const { showToast } = useToast();

  const [text, setText] = useState('');
  const [postType, setPostType] = useState<PostType>('text');
  const [quoteAuthor, setQuoteAuthor] = useState('');
  const [pollOptions, setPollOptions] = useState<string[]>(['', '']);
  const [feeling, setFeeling] = useState<{ label: string; emoji: string } | null>(null);
  const [hashtags, setHashtags] = useState<string[]>([]);
  const [hashtagInput, setHashtagInput] = useState('');
  const [taggedPeople, setTaggedPeople] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [stickers, setStickers] = useState<string[]>([]);
  const [selectedTextStyle, setSelectedTextStyle] = useState<TextStyleOption>(TEXT_STYLES[0]);

  const [category, setCategory] = useState('life');
  const [privacy, setPrivacy] = useState<Privacy>('public');
  const [imageUris, setImageUris] = useState<string[]>([]);
  const [location, setLocation] = useState<PostLocation | null>(null);
  const [locationSheetVisible, setLocationSheetVisible] = useState(false);
  const [manualLocationText, setManualLocationText] = useState('');
  const [placeSuggestions, setPlaceSuggestions] = useState<PlaceSuggestion[]>([]);
  const [fetchingLiveLocation, setFetchingLiveLocation] = useState(false);

  const [selectedBackground, setSelectedBackground] = useState<PostBackgroundOption>(
    BACKGROUND_OPTIONS[0],
  );
  const [backgroundSheetVisible, setBackgroundSheetVisible] = useState(false);
  const [feelingSheetVisible, setFeelingSheetVisible] = useState(false);
  const [hashtagSheetVisible, setHashtagSheetVisible] = useState(false);
  const [tagSheetVisible, setTagSheetVisible] = useState(false);
  const [moreCatSheetVisible, setMoreCatSheetVisible] = useState(false);
  const [textStyleSheetVisible, setTextStyleSheetVisible] = useState(false);
  const [stickerSheetVisible, setStickerSheetVisible] = useState(false);

  const [submitting, setSubmitting] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [pickerVisible, setPickerVisible] = useState(false);
  const [permissionVisible, setPermissionVisible] = useState(false);
  const [permissionDenied, setPermissionDenied] = useState(false);
  const [permissionLoading, setPermissionLoading] = useState(false);
  const [pendingSource, setPendingSource] = useState<PhotoSource | null>(null);

  const avatar = user?.avatar;
  const displayName = user?.name ?? 'You';
  const filledPollOptions = pollOptions.map((o) => o.trim()).filter(Boolean);
  const canSubmit =
    (text.trim().length > 0 ||
      imageUris.length > 0 ||
      (postType === 'poll' && filledPollOptions.length >= 2) ||
      stickers.length > 0) &&
    !submitting &&
    !uploading;

  const formattedPostBody = useMemo(() => {
    const parts: string[] = [];
    const base = text.trim();
    if (base) {
      if (postType === 'quote') {
        parts.push(`“${base}”${quoteAuthor.trim() ? `\n— ${quoteAuthor.trim()}` : ''}`);
      } else {
        parts.push(base);
      }
    }
    if (postType === 'poll' && filledPollOptions.length > 0) {
      const pollLines = filledPollOptions.map((opt, idx) => `${idx + 1}. ${opt}`).join('\n');
      parts.push(`📊 Poll:\n${pollLines}`);
    }
    if (feeling) {
      parts.push(`Feeling ${feeling.label} ${feeling.emoji}`);
    }
    if (taggedPeople.length > 0) {
      parts.push(`With ${taggedPeople.map((p) => `@${p}`).join(' ')}`);
    }
    if (hashtags.length > 0) {
      parts.push(hashtags.join(' '));
    }
    if (stickers.length > 0) {
      parts.push(stickers.join(' '));
    }
    return parts.join('\n\n');
  }, [text, postType, quoteAuthor, filledPollOptions, feeling, taggedPeople, hashtags, stickers]);

  const previewText = useMemo(() => {
    if (formattedPostBody) return formattedPostBody;
    return 'This is how your post will appear in the community feed.';
  }, [formattedPostBody]);

  const applyPickedImages = (response: ImagePickerResponse) => {
    if (response.didCancel || response.errorCode) {
      if (response.errorCode === 'permission') {
        setPendingSource(null);
        setPermissionDenied(true);
        setPermissionVisible(true);
      }
      return;
    }

    const picked = (response.assets ?? [])
      .map((asset) => asset.uri)
      .filter((uri): uri is string => Boolean(uri));

    if (picked.length > 0) {
      setImageUris((current) => [...current, ...picked].slice(0, MAX_IMAGES));
      setPostType('photo');
    }
  };

  const openNativePicker = (source: PhotoSource) => {
    const remaining = MAX_IMAGES - imageUris.length;
    const options = {
      mediaType: 'photo' as const,
      selectionLimit: source === 'gallery' ? remaining : 1,
      quality: 0.8 as const,
      maxWidth: 1600,
      maxHeight: 1600,
      includeBase64: false,
    };

    if (source === 'camera') {
      launchCamera(options, applyPickedImages);
    } else {
      launchImageLibrary(options, applyPickedImages);
    }
  };

  const beginPhotoPick = async (source: PhotoSource) => {
    setPendingSource(source);

    const rationaleAccepted = await getString(StorageKeys.PHOTO_PERMISSION_RATIONALE);
    const systemGranted = await hasPhotoPermission(source);

    if (rationaleAccepted === 'true' && systemGranted) {
      openNativePicker(source);
      setPendingSource(null);
      return;
    }

    setPermissionDenied(false);
    setPermissionVisible(true);
  };

  const handlePhotoPickerSelect = (option: PhotoPickerOption) => {
    lightHaptic();
    void beginPhotoPick(option);
  };

  const handlePermissionAllow = async () => {
    if (!pendingSource) return;

    setPermissionLoading(true);
    try {
      await setString(StorageKeys.PHOTO_PERMISSION_RATIONALE, 'true');
      const granted = await requestPhotoPermission(pendingSource);

      if (granted) {
        setPermissionVisible(false);
        const source = pendingSource;
        setPendingSource(null);
        setPermissionDenied(false);
        openNativePicker(source);
        return;
      }

      setPermissionDenied(true);
    } finally {
      setPermissionLoading(false);
    }
  };

  const handlePermissionDeny = () => {
    setPermissionVisible(false);
    setPermissionDenied(false);
    setPendingSource(null);
  };

  const openPhotoPicker = () => {
    lightHaptic();
    if (imageUris.length >= MAX_IMAGES) {
      Alert.alert('Limit reached', `You can add up to ${MAX_IMAGES} photos.`);
      return;
    }
    setPickerVisible(true);
  };

  const handleAttachment = (id: string) => {
    lightHaptic();
    switch (id) {
      case 'media':
        openPhotoPicker();
        break;
      case 'location':
        setManualLocationText(location?.address ?? '');
        setPlaceSuggestions([]);
        setLocationSheetVisible(true);
        break;
      case 'feeling':
        setFeelingSheetVisible(true);
        break;
      case 'hashtag':
        setHashtagInput('');
        setHashtagSheetVisible(true);
        break;
      case 'tag':
        setTagInput('');
        setTagSheetVisible(true);
        break;
    }
  };

  const toggleHashtag = (rawTag: string) => {
    const clean = rawTag.trim().replace(/^#+/, '');
    if (!clean) return;
    const formatted = `#${clean}`;
    lightHaptic();
    setHashtags((prev) =>
      prev.includes(formatted) ? prev.filter((t) => t !== formatted) : [...prev, formatted],
    );
  };

  const handleAddTagPerson = () => {
    const clean = tagInput.trim().replace(/^@+/, '');
    if (!clean) return;
    lightHaptic();
    setTaggedPeople((prev) => (prev.includes(clean) ? prev : [...prev, clean]));
    setTagInput('');
  };

  const updatePollOption = (index: number, value: string) => {
    setPollOptions((prev) => prev.map((item, i) => (i === index ? value : item)));
  };

  const addPollOption = () => {
    if (pollOptions.length >= 4) return;
    lightHaptic();
    setPollOptions((prev) => [...prev, '']);
  };

  const removePollOption = (index: number) => {
    if (pollOptions.length <= 2) return;
    lightHaptic();
    setPollOptions((prev) => prev.filter((_, i) => i !== index));
  };

  const handleUseLiveLocation = async () => {
    if (fetchingLiveLocation) return;
    lightHaptic();
    setFetchingLiveLocation(true);
    try {
      const ready = await ensureLocationReady();
      if (!ready) return;

      const position = await getCurrentPosition();
      const { latitude, longitude } = position.coords;
      const geocoded = await reverseGeocodeForAddress(latitude, longitude);
      const addressLabel =
        geocoded?.city && geocoded?.state
          ? `${geocoded.city}, ${geocoded.state}`
          : geocoded?.formattedAddress || `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;

      setLocation({
        latitude,
        longitude,
        address: addressLabel,
      });
      setLocationSheetVisible(false);
      successHaptic();
      showToast('Live location attached!', 'success');
    } catch (err) {
      if (err && typeof err === 'object' && 'code' in err) {
        handleGeoError(err as Parameters<typeof handleGeoError>[0], 'CommunityPostLocation');
      } else {
        showToast('Could not detect your current location.', 'error');
      }
    } finally {
      setFetchingLiveLocation(false);
    }
  };

  const handleManualLocationChange = (value: string) => {
    setManualLocationText(value);
    if (value.trim().length < 3) {
      setPlaceSuggestions([]);
      return;
    }
    void getPlaceSuggestions(value.trim()).then((results) => {
      setPlaceSuggestions(results.slice(0, 4));
    });
  };

  const handleSelectSuggestion = async (suggestion: PlaceSuggestion) => {
    lightHaptic();
    const details = await getPlaceDetails(suggestion.placeId);
    setLocation({
      latitude: details?.latitude ?? 0,
      longitude: details?.longitude ?? 0,
      address: details?.formattedAddress || suggestion.description,
    });
    setLocationSheetVisible(false);
    successHaptic();
  };

  const handleApplyManualLocation = () => {
    const trimmed = manualLocationText.trim();
    if (!trimmed) {
      Alert.alert('Enter location', 'Please enter a city, area, or landmark.');
      return;
    }
    lightHaptic();
    setLocation({
      latitude: 0,
      longitude: 0,
      address: trimmed,
    });
    setLocationSheetVisible(false);
    successHaptic();
  };

  const removeImage = (index: number) => {
    setImageUris((current) => current.filter((_, i) => i !== index));
  };

  const handleSubmit = async () => {
    if (!canSubmit) return;

    if (!requireAccount(user, logout, 'create a community post')) {
      return;
    }

    await runWithMobileCheck(async () => {
      lightHaptic();
      setSubmitting(true);
      setError(null);

      try {
        let uploadedUrls: string[] = [];
        if (imageUris.length > 0) {
          setUploading(true);
          uploadedUrls = await uploadImagesBatch(imageUris.map((uri) => ({ uri })));
          setUploading(false);
        }

        const postData: CreatePostRequest = {
          text: formattedPostBody || text.trim(),
          images: uploadedUrls.length > 0 ? uploadedUrls : undefined,
          ...(location ? { location } : {}),
        };

        await createPost(postData);
        successHaptic();
        navigation.goBack();
      } catch (err) {
        setError(extractAuthErrorMessage(err));
      } finally {
        setSubmitting(false);
        setUploading(false);
      }
    });
  };

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <PhotoPickerSheet
        visible={pickerVisible}
        onClose={() => setPickerVisible(false)}
        onSelect={handlePhotoPickerSelect}
      />

      <PhotoPermissionModal
        visible={permissionVisible && pendingSource !== null}
        source={pendingSource ?? 'gallery'}
        variant={permissionDenied ? 'denied' : 'request'}
        loading={permissionLoading}
        onAllow={handlePermissionAllow}
        onDeny={handlePermissionDeny}
      />

      <ChromeHeader contentPad={8}>
        <View style={styles.headerRow}>
          <Pressable style={styles.headerBtn} onPress={() => navigation.goBack()} hitSlop={8}>
            <Feather name="arrow-left" size={22} color={colors.headerForeground} />
          </Pressable>
          <Text style={[styles.headerTitle, { color: colors.headerForeground }]}>
            Create Community Post
          </Text>
          <Pressable
            style={[styles.postHeaderBtn, !canSubmit && styles.postHeaderBtnDisabled]}
            onPress={handleSubmit}
            disabled={!canSubmit}
            hitSlop={8}
          >
            {submitting || uploading ? (
              <ActivityIndicator size="small" color={colors.primary} />
            ) : (
              <Text
                style={[
                  styles.postHeaderText,
                  { color: canSubmit ? colors.primary : colors.textTertiary },
                ]}
              >
                Post
              </Text>
            )}
          </Pressable>
        </View>
      </ChromeHeader>

      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          contentContainerStyle={styles.scrollContent}
        >
          {/* Composer */}
          <View
            style={[
              styles.card,
              {
                backgroundColor: selectedBackground.bg ?? colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.composerTop}>
              <ImageWithPlaceholder uri={avatar} style={styles.avatar} icon="user" />
              <TextInput
                style={[
                  styles.composerInput,
                  {
                    color: selectedBackground.textColor ?? colors.textPrimary,
                    fontSize: selectedTextStyle.fontSize,
                    fontFamily: selectedTextStyle.fontFamily,
                    fontStyle: selectedTextStyle.fontStyle ?? 'normal',
                  },
                ]}
                placeholder={
                  postType === 'quote'
                    ? 'Write your favorite quote or thought...'
                    : postType === 'poll'
                      ? 'Ask a question for your poll...'
                      : "What's on your mind? Share your thoughts, moments or inspiration..."
                }
                placeholderTextColor={
                  selectedBackground.bg === '#0F172A'
                    ? 'rgba(248, 250, 252, 0.55)'
                    : colors.placeholder
                }
                multiline
                value={text}
                onChangeText={setText}
                maxLength={MAX_TEXT_LENGTH}
                textAlignVertical="top"
              />
            </View>
            <Text
              style={[
                styles.charCount,
                {
                  color:
                    selectedBackground.bg === '#0F172A'
                      ? 'rgba(248, 250, 252, 0.65)'
                      : colors.textTertiary,
                },
              ]}
            >
              {text.length}/{MAX_TEXT_LENGTH}
            </Text>

            {location?.address || feeling || taggedPeople.length > 0 || hashtags.length > 0 || stickers.length > 0 ? (
              <View style={styles.composerBadgesWrap}>
                {location?.address ? (
                  <View
                    style={[
                      styles.selectedLocationPill,
                      { backgroundColor: colors.muted, borderColor: colors.border },
                    ]}
                  >
                    <Feather name="map-pin" size={13} color={colors.success} />
                    <Text
                      style={[styles.selectedLocationText, { color: colors.textPrimary }]}
                      numberOfLines={1}
                    >
                      {location.address}
                    </Text>
                    <Pressable
                      onPress={() => {
                        lightHaptic();
                        setLocation(null);
                      }}
                      hitSlop={6}
                    >
                      <Feather name="x" size={14} color={colors.textTertiary} />
                    </Pressable>
                  </View>
                ) : null}

                {feeling ? (
                  <View
                    style={[
                      styles.selectedLocationPill,
                      { backgroundColor: colors.muted, borderColor: colors.border },
                    ]}
                  >
                    <Text style={styles.badgeEmoji}>{feeling.emoji}</Text>
                    <Text style={[styles.selectedLocationText, { color: colors.textPrimary }]}>
                      Feeling {feeling.label}
                    </Text>
                    <Pressable onPress={() => setFeeling(null)} hitSlop={6}>
                      <Feather name="x" size={14} color={colors.textTertiary} />
                    </Pressable>
                  </View>
                ) : null}

                {taggedPeople.map((person) => (
                  <View
                    key={person}
                    style={[
                      styles.selectedLocationPill,
                      { backgroundColor: colors.muted, borderColor: colors.border },
                    ]}
                  >
                    <Feather name="user" size={12} color={colors.primary} />
                    <Text style={[styles.selectedLocationText, { color: colors.textPrimary }]}>
                      @{person}
                    </Text>
                    <Pressable
                      onPress={() =>
                        setTaggedPeople((prev) => prev.filter((item) => item !== person))
                      }
                      hitSlop={6}
                    >
                      <Feather name="x" size={14} color={colors.textTertiary} />
                    </Pressable>
                  </View>
                ))}

                {hashtags.map((tag) => (
                  <View
                    key={tag}
                    style={[
                      styles.selectedLocationPill,
                      { backgroundColor: colors.muted, borderColor: colors.border },
                    ]}
                  >
                    <Text style={[styles.selectedLocationText, { color: colors.primary }]}>
                      {tag}
                    </Text>
                    <Pressable
                      onPress={() => setHashtags((prev) => prev.filter((item) => item !== tag))}
                      hitSlop={6}
                    >
                      <Feather name="x" size={14} color={colors.textTertiary} />
                    </Pressable>
                  </View>
                ))}

                {stickers.length > 0 ? (
                  <View
                    style={[
                      styles.selectedLocationPill,
                      { backgroundColor: colors.muted, borderColor: colors.border },
                    ]}
                  >
                    <Text style={styles.badgeEmoji}>{stickers.join(' ')}</Text>
                    <Pressable onPress={() => setStickers([])} hitSlop={6}>
                      <Feather name="x" size={14} color={colors.textTertiary} />
                    </Pressable>
                  </View>
                ) : null}
              </View>
            ) : null}

            {imageUris.length > 0 && (
              <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.mediaRow}>
                {imageUris.map((uri, index) => (
                  <View key={`${uri}-${index}`} style={styles.mediaThumbWrap}>
                    <Image source={{ uri }} style={styles.mediaThumb} />
                    <Pressable style={styles.removeMedia} onPress={() => removeImage(index)}>
                      <Feather name="x" size={12} color="#fff" />
                    </Pressable>
                  </View>
                ))}
              </ScrollView>
            )}
          </View>

          {/* Post type */}
          <SectionLabel
            title="Post Type"
            hint="Choose one"
            colors={colors}
          />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
            {POST_TYPES.map((type) => {
              const selected = postType === type.id;
              return (
                <Pressable
                  key={type.id}
                  style={[
                    styles.typeChip,
                    {
                      backgroundColor: colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => {
                    lightHaptic();
                    if (type.id === 'photo') {
                      openPhotoPicker();
                    } else {
                      setPostType(type.id);
                    }
                  }}
                >
                  <Feather
                    name={type.icon}
                    size={18}
                    color={selected ? colors.primary : colors.icon}
                  />
                  <Text
                    style={[
                      styles.typeChipLabel,
                      { color: selected ? colors.primary : colors.textSecondary },
                    ]}
                  >
                    {type.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {postType === 'quote' ? (
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <Text style={[styles.subBuilderTitle, { color: colors.textPrimary }]}>
                Quote Attribution (Optional)
              </Text>
              <TextInput
                value={quoteAuthor}
                onChangeText={setQuoteAuthor}
                placeholder="Author or source (e.g. Enzo Ferrari)"
                placeholderTextColor={colors.placeholder}
                style={[
                  styles.manualLocationInput,
                  {
                    color: colors.textPrimary,
                    backgroundColor: colors.background,
                    borderColor: colors.border,
                  },
                ]}
              />
            </View>
          ) : null}

          {postType === 'poll' ? (
            <View style={[styles.card, { backgroundColor: colors.card, borderColor: colors.border }]}>
              <View style={styles.pollHeaderRow}>
                <Text style={[styles.subBuilderTitle, { color: colors.textPrimary }]}>
                  Poll Options
                </Text>
                {pollOptions.length < 4 ? (
                  <Pressable onPress={addPollOption} hitSlop={8}>
                    <Text style={[styles.addPollOptionText, { color: colors.primary }]}>
                      + Add Option
                    </Text>
                  </Pressable>
                ) : null}
              </View>
              {pollOptions.map((opt, idx) => (
                <View key={idx} style={styles.pollOptionRow}>
                  <TextInput
                    value={opt}
                    onChangeText={(val) => updatePollOption(idx, val)}
                    placeholder={`Option ${idx + 1}`}
                    placeholderTextColor={colors.placeholder}
                    style={[
                      styles.manualLocationInput,
                      {
                        color: colors.textPrimary,
                        backgroundColor: colors.background,
                        borderColor: colors.border,
                      },
                    ]}
                  />
                  {pollOptions.length > 2 ? (
                    <Pressable onPress={() => removePollOption(idx)} hitSlop={8}>
                      <Feather name="x-circle" size={18} color={colors.textTertiary} />
                    </Pressable>
                  ) : null}
                </View>
              ))}
            </View>
          ) : null}

          {/* Attachments */}
          <SectionLabel title="Add to your post (optional)" colors={colors} />
          <View style={styles.attachRow}>
            {ATTACHMENTS.map((item) => (
              <Pressable key={item.id} style={styles.attachItem} onPress={() => handleAttachment(item.id)}>
                <View style={[styles.attachIcon, { backgroundColor: `${item.color}18` }]}>
                  <Feather name={item.icon} size={18} color={item.color} />
                </View>
                <Text style={[styles.attachLabel, { color: colors.textSecondary }]}>{item.label}</Text>
              </Pressable>
            ))}
          </View>

          {/* Categories */}
          <SectionLabel title="Categories (optional)" hint="Select a category" colors={colors} />
          <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.hRow}>
            {[
              ...CATEGORIES.filter((c) => c.id !== 'more'),
              ...EXTRA_CATEGORIES.filter((c) => c.id === category),
              ...CATEGORIES.filter((c) => c.id === 'more'),
            ].map((cat) => {
              const selected = category === cat.id;
              return (
                <Pressable
                  key={cat.id}
                  style={[
                    styles.categoryPill,
                    {
                      backgroundColor: colors.card,
                      borderColor: selected ? colors.primary : colors.border,
                    },
                  ]}
                  onPress={() => {
                    lightHaptic();
                    if (cat.id === 'more') {
                      setMoreCatSheetVisible(true);
                    } else {
                      setCategory(cat.id);
                    }
                  }}
                >
                  <Feather
                    name={cat.icon}
                    size={14}
                    color={selected ? colors.primary : colors.icon}
                  />
                  <Text
                    style={[
                      styles.categoryLabel,
                      { color: selected ? colors.primary : colors.textSecondary },
                    ]}
                  >
                    {cat.label}
                  </Text>
                </Pressable>
              );
            })}
          </ScrollView>

          {/* Privacy */}
          <SectionLabel title="Privacy" colors={colors} />
          <Text style={[styles.privacySub, { color: colors.textTertiary }]}>
            Who can see this post?
          </Text>
          <View style={styles.privacyRow}>
            <PrivacyCard
              title="Public"
              description="Anyone in the community can see this"
              icon="globe"
              selected={privacy === 'public'}
              onPress={() => {
                lightHaptic();
                setPrivacy('public');
              }}
              colors={colors}
            />
            <PrivacyCard
              title="Community Only"
              description="Only community members can see this"
              icon="users"
              selected={privacy === 'community'}
              onPress={() => {
                lightHaptic();
                setPrivacy('community');
              }}
              colors={colors}
            />
          </View>

          {/* Preview */}
          <SectionLabel title="Preview" hint="See how your post will look" colors={colors} />
          <View
            style={[
              styles.previewCard,
              {
                backgroundColor: selectedBackground.bg ?? colors.card,
                borderColor: colors.border,
              },
            ]}
          >
            <View style={styles.previewHeader}>
              <ImageWithPlaceholder uri={avatar} style={styles.previewAvatar} icon="user" iconSize={14} />
              <View style={styles.previewMeta}>
                <Text
                  style={[
                    styles.previewName,
                    { color: selectedBackground.textColor ?? colors.textPrimary },
                  ]}
                >
                  {displayName}
                </Text>
                <View style={styles.previewSubRow}>
                  <Text
                    style={[
                      styles.previewTime,
                      {
                        color:
                          selectedBackground.bg === '#0F172A'
                            ? 'rgba(248, 250, 252, 0.7)'
                            : colors.textTertiary,
                      },
                    ]}
                  >
                    Just now
                  </Text>
                  <Feather
                    name="globe"
                    size={10}
                    color={
                      selectedBackground.bg === '#0F172A'
                        ? 'rgba(248, 250, 252, 0.7)'
                        : colors.textTertiary
                    }
                  />
                  <Text
                    style={[
                      styles.previewTime,
                      {
                        color:
                          selectedBackground.bg === '#0F172A'
                            ? 'rgba(248, 250, 252, 0.7)'
                            : colors.textTertiary,
                      },
                    ]}
                  >
                    {privacy === 'public' ? 'Public' : 'Community'}
                  </Text>
                  {location?.address ? (
                    <>
                      <Feather name="map-pin" size={10} color={colors.success} />
                      <Text
                        style={[
                          styles.previewTime,
                          {
                            color:
                              selectedBackground.bg === '#0F172A'
                                ? 'rgba(248, 250, 252, 0.85)'
                                : colors.textSecondary,
                          },
                        ]}
                        numberOfLines={1}
                      >
                        {location.address}
                      </Text>
                    </>
                  ) : null}
                </View>
              </View>
              <Feather
                name="more-vertical"
                size={16}
                color={
                  selectedBackground.bg === '#0F172A'
                    ? 'rgba(248, 250, 252, 0.7)'
                    : colors.textTertiary
                }
              />
            </View>
            <Text
              style={[
                styles.previewBody,
                {
                  color: selectedBackground.textColor ?? colors.textPrimary,
                  fontSize: selectedTextStyle.fontSize,
                  fontFamily: selectedTextStyle.fontFamily,
                  fontStyle: selectedTextStyle.fontStyle ?? 'normal',
                },
              ]}
            >
              {previewText}
            </Text>
            {(imageUris[0] ?? null) && (
              <Image source={{ uri: imageUris[0] }} style={styles.previewImage} resizeMode="cover" />
            )}
          </View>

          {error ? (
            <Text style={[styles.errorText, { color: colors.destructive }]}>{error}</Text>
          ) : null}

          <View style={styles.bottomSpacer} />
        </ScrollView>

        {/* Bottom action bar */}
        <View style={[styles.bottomBar, { backgroundColor: colors.card, borderTopColor: colors.border }]}>
          <View style={styles.bottomTools}>
            <Pressable
              style={styles.toolBtn}
              onPress={() => {
                lightHaptic();
                setBackgroundSheetVisible(true);
              }}
            >
              <Feather
                name="droplet"
                size={18}
                color={selectedBackground.bg ? colors.primary : colors.icon}
              />
              <Text
                style={[
                  styles.toolLabel,
                  { color: selectedBackground.bg ? colors.primary : colors.textSecondary },
                ]}
              >
                Background
              </Text>
            </Pressable>
            <Pressable
              style={styles.toolBtn}
              onPress={() => {
                lightHaptic();
                setTextStyleSheetVisible(true);
              }}
            >
              <Feather
                name="type"
                size={18}
                color={selectedTextStyle.id !== 'regular' ? colors.primary : colors.icon}
              />
              <Text
                style={[
                  styles.toolLabel,
                  {
                    color:
                      selectedTextStyle.id !== 'regular'
                        ? colors.primary
                        : colors.textSecondary,
                  },
                ]}
              >
                Text Style
              </Text>
            </Pressable>
            <Pressable
              style={styles.toolBtn}
              onPress={() => {
                lightHaptic();
                setStickerSheetVisible(true);
              }}
            >
              <Feather
                name="smile"
                size={18}
                color={stickers.length > 0 ? colors.primary : colors.icon}
              />
              <Text
                style={[
                  styles.toolLabel,
                  { color: stickers.length > 0 ? colors.primary : colors.textSecondary },
                ]}
              >
                Sticker
              </Text>
            </Pressable>
          </View>
          <Pressable
            style={[
              styles.submitBtn,
              { backgroundColor: canSubmit ? colors.primary : colors.disabled },
            ]}
            onPress={handleSubmit}
            disabled={!canSubmit}
          >
            {submitting || uploading ? (
              <ActivityIndicator size="small" color={colors.primaryForeground} />
            ) : (
              <Text style={[styles.submitBtnText, { color: colors.primaryForeground }]}>
                Post to Community
              </Text>
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>

      {/* Location Picker Sheet */}
      <BookingPickerSheet
        visible={locationSheetVisible}
        title="Add Location"
        onClose={() => setLocationSheetVisible(false)}
      >
        <Pressable
          style={[
            styles.liveLocationBtn,
            { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
          ]}
          onPress={handleUseLiveLocation}
          disabled={fetchingLiveLocation}
        >
          {fetchingLiveLocation ? (
            <ActivityIndicator size="small" color={colors.primary} />
          ) : (
            <Feather name="navigation" size={18} color={colors.primary} />
          )}
          <View style={styles.flex}>
            <Text style={[styles.liveLocationTitle, { color: colors.primary }]}>
              {fetchingLiveLocation ? 'Detecting live location...' : 'Use Current Live Location'}
            </Text>
            <Text style={[styles.liveLocationSub, { color: colors.textSecondary }]}>
              Automatically detect your GPS position
            </Text>
          </View>
        </Pressable>

        <View style={styles.manualLocationWrap}>
          <Text style={[styles.manualLocationLabel, { color: colors.textSecondary }]}>
            Or enter location manually
          </Text>
          <View style={styles.manualLocationRow}>
            <TextInput
              value={manualLocationText}
              onChangeText={handleManualLocationChange}
              placeholder="City, area, or landmark..."
              placeholderTextColor={colors.placeholder}
              style={[
                styles.manualLocationInput,
                {
                  color: colors.textPrimary,
                  backgroundColor: colors.background,
                  borderColor: colors.border,
                },
              ]}
            />
            <Pressable
              style={[styles.applyLocationBtn, { backgroundColor: colors.primary }]}
              onPress={handleApplyManualLocation}
            >
              <Text style={[styles.applyLocationText, { color: colors.primaryForeground }]}>
                Apply
              </Text>
            </Pressable>
          </View>

          {placeSuggestions.map((item) => (
            <Pressable
              key={item.placeId}
              style={[
                styles.suggestionRow,
                { backgroundColor: colors.muted, borderColor: colors.border },
              ]}
              onPress={() => void handleSelectSuggestion(item)}
            >
              <Feather name="map-pin" size={14} color={colors.primary} />
              <View style={styles.flex}>
                <Text style={[styles.suggestionMain, { color: colors.textPrimary }]} numberOfLines={1}>
                  {item.mainText || item.description}
                </Text>
                {item.secondaryText ? (
                  <Text style={[styles.suggestionSub, { color: colors.textSecondary }]} numberOfLines={1}>
                    {item.secondaryText}
                  </Text>
                ) : null}
              </View>
            </Pressable>
          ))}
        </View>
      </BookingPickerSheet>

      {/* Background Picker Sheet */}
      <BookingPickerSheet
        visible={backgroundSheetVisible}
        title="Choose Post Background"
        onClose={() => setBackgroundSheetVisible(false)}
      >
        <View style={styles.bgGrid}>
          {BACKGROUND_OPTIONS.map((option) => {
            const active = selectedBackground.id === option.id;
            return (
              <Pressable
                key={option.id}
                style={[
                  styles.bgOptionCard,
                  {
                    backgroundColor: colors.muted,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => {
                  lightHaptic();
                  setSelectedBackground(option);
                  setBackgroundSheetVisible(false);
                }}
              >
                <View
                  style={[
                    styles.bgSwatch,
                    { backgroundColor: option.swatch, borderColor: colors.border },
                  ]}
                >
                  {active ? (
                    <Feather
                      name="check"
                      size={16}
                      color={option.id === 'dark' ? '#FFFFFF' : colors.primary}
                    />
                  ) : null}
                </View>
                <Text style={[styles.bgLabel, { color: colors.textPrimary }]}>{option.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </BookingPickerSheet>

      {/* Feeling Picker Sheet */}
      <BookingPickerSheet
        visible={feelingSheetVisible}
        title="How are you feeling?"
        onClose={() => setFeelingSheetVisible(false)}
      >
        <View style={styles.bgGrid}>
          {FEELING_OPTIONS.map((item) => {
            const active = feeling?.label === item.label;
            return (
              <Pressable
                key={item.id}
                style={[
                  styles.bgOptionCard,
                  {
                    backgroundColor: active ? colors.primarySubtle : colors.muted,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => {
                  lightHaptic();
                  setFeeling(active ? null : { label: item.label, emoji: item.emoji });
                  setFeelingSheetVisible(false);
                }}
              >
                <Text style={styles.sheetEmoji}>{item.emoji}</Text>
                <Text style={[styles.bgLabel, { color: colors.textPrimary }]}>{item.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </BookingPickerSheet>

      {/* Hashtag Picker Sheet */}
      <BookingPickerSheet
        visible={hashtagSheetVisible}
        title="Add Hashtags"
        onClose={() => setHashtagSheetVisible(false)}
      >
        <View style={styles.manualLocationRow}>
          <TextInput
            value={hashtagInput}
            onChangeText={setHashtagInput}
            placeholder="Type a hashtag (e.g. RoadTrip)"
            placeholderTextColor={colors.placeholder}
            style={[
              styles.manualLocationInput,
              {
                color: colors.textPrimary,
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          />
          <Pressable
            style={[styles.applyLocationBtn, { backgroundColor: colors.primary }]}
            onPress={() => {
              toggleHashtag(hashtagInput);
              setHashtagInput('');
            }}
          >
            <Text style={[styles.applyLocationText, { color: colors.primaryForeground }]}>Add</Text>
          </Pressable>
        </View>
        <View style={styles.chipsWrap}>
          {TRENDING_HASHTAGS.map((tag) => {
            const active = hashtags.includes(tag);
            return (
              <Pressable
                key={tag}
                style={[
                  styles.sheetChip,
                  {
                    backgroundColor: active ? colors.primarySubtle : colors.muted,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => toggleHashtag(tag)}
              >
                <Text
                  style={[
                    styles.sheetChipText,
                    { color: active ? colors.primary : colors.textPrimary },
                  ]}
                >
                  {tag}
                </Text>
              </Pressable>
            );
          })}
        </View>
      </BookingPickerSheet>

      {/* Tag People Sheet */}
      <BookingPickerSheet
        visible={tagSheetVisible}
        title="Tag People"
        onClose={() => setTagSheetVisible(false)}
      >
        <View style={styles.manualLocationRow}>
          <TextInput
            value={tagInput}
            onChangeText={setTagInput}
            placeholder="Enter name or @username"
            placeholderTextColor={colors.placeholder}
            style={[
              styles.manualLocationInput,
              {
                color: colors.textPrimary,
                backgroundColor: colors.background,
                borderColor: colors.border,
              },
            ]}
          />
          <Pressable
            style={[styles.applyLocationBtn, { backgroundColor: colors.primary }]}
            onPress={handleAddTagPerson}
          >
            <Text style={[styles.applyLocationText, { color: colors.primaryForeground }]}>Tag</Text>
          </Pressable>
        </View>
        {taggedPeople.length > 0 ? (
          <View style={styles.chipsWrap}>
            {taggedPeople.map((person) => (
              <Pressable
                key={person}
                style={[
                  styles.sheetChip,
                  { backgroundColor: colors.primarySubtle, borderColor: colors.primary },
                ]}
                onPress={() => setTaggedPeople((prev) => prev.filter((item) => item !== person))}
              >
                <Text style={[styles.sheetChipText, { color: colors.primary }]}>
                  @{person} ×
                </Text>
              </Pressable>
            ))}
          </View>
        ) : null}
      </BookingPickerSheet>

      {/* More Categories Sheet */}
      <BookingPickerSheet
        visible={moreCatSheetVisible}
        title="More Categories"
        onClose={() => setMoreCatSheetVisible(false)}
      >
        <View style={styles.bgGrid}>
          {EXTRA_CATEGORIES.map((cat) => {
            const active = category === cat.id;
            return (
              <Pressable
                key={cat.id}
                style={[
                  styles.bgOptionCard,
                  {
                    backgroundColor: active ? colors.primarySubtle : colors.muted,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => {
                  lightHaptic();
                  setCategory(cat.id);
                  setMoreCatSheetVisible(false);
                }}
              >
                <Feather
                  name={cat.icon}
                  size={16}
                  color={active ? colors.primary : colors.icon}
                />
                <Text style={[styles.bgLabel, { color: colors.textPrimary }]}>{cat.label}</Text>
              </Pressable>
            );
          })}
        </View>
      </BookingPickerSheet>

      {/* Text Style Sheet */}
      <BookingPickerSheet
        visible={textStyleSheetVisible}
        title="Choose Text Style"
        onClose={() => setTextStyleSheetVisible(false)}
      >
        {TEXT_STYLES.map((option) => {
          const active = selectedTextStyle.id === option.id;
          return (
            <Pressable
              key={option.id}
              style={[
                styles.suggestionRow,
                {
                  backgroundColor: active ? colors.primarySubtle : colors.muted,
                  borderColor: active ? colors.primary : colors.border,
                },
              ]}
              onPress={() => {
                lightHaptic();
                setSelectedTextStyle(option);
                setTextStyleSheetVisible(false);
              }}
            >
              <Text
                style={[
                  styles.flex,
                  {
                    color: colors.textPrimary,
                    fontSize: option.fontSize,
                    fontFamily: option.fontFamily,
                    fontStyle: option.fontStyle ?? 'normal',
                  },
                ]}
              >
                {option.label} — Sample preview text
              </Text>
              {active ? <Feather name="check" size={16} color={colors.primary} /> : null}
            </Pressable>
          );
        })}
      </BookingPickerSheet>

      {/* Stickers Sheet */}
      <BookingPickerSheet
        visible={stickerSheetVisible}
        title="Add Stickers"
        onClose={() => setStickerSheetVisible(false)}
      >
        <View style={styles.stickerGrid}>
          {STICKER_OPTIONS.map((emoji) => {
            const active = stickers.includes(emoji);
            return (
              <Pressable
                key={emoji}
                style={[
                  styles.stickerItem,
                  {
                    backgroundColor: active ? colors.primarySubtle : colors.muted,
                    borderColor: active ? colors.primary : colors.border,
                  },
                ]}
                onPress={() => {
                  lightHaptic();
                  setStickers((prev) =>
                    prev.includes(emoji) ? prev.filter((s) => s !== emoji) : [...prev, emoji],
                  );
                }}
              >
                <Text style={styles.stickerEmoji}>{emoji}</Text>
              </Pressable>
            );
          })}
        </View>
      </BookingPickerSheet>
    </View>
  );
}

function SectionLabel({
  title,
  hint,
  colors,
}: {
  title: string;
  hint?: string;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <View style={styles.sectionLabelRow}>
      <Text style={[styles.sectionTitle, { color: colors.textPrimary }]}>{title}</Text>
      {hint ? (
        <Text style={[styles.sectionHint, { color: colors.textTertiary }]}>{hint}</Text>
      ) : null}
    </View>
  );
}

function PrivacyCard({
  title,
  description,
  icon,
  selected,
  onPress,
  colors,
}: {
  title: string;
  description: string;
  icon: string;
  selected: boolean;
  onPress: () => void;
  colors: ReturnType<typeof useColors>;
}) {
  return (
    <Pressable
      style={[
        styles.privacyCard,
        {
          backgroundColor: colors.card,
          borderColor: selected ? colors.primary : colors.border,
        },
      ]}
      onPress={onPress}
    >
      <View style={styles.privacyCardTop}>
        <View style={[styles.privacyIconWrap, { backgroundColor: colors.muted }]}>
          <Feather name={icon} size={16} color={selected ? colors.primary : colors.icon} />
        </View>
        <View
          style={[
            styles.radioOuter,
            { borderColor: selected ? colors.primary : colors.border },
          ]}
        >
          {selected ? <View style={[styles.radioInner, { backgroundColor: colors.primary }]} /> : null}
        </View>
      </View>
      <Text style={[styles.privacyTitle, { color: colors.textPrimary }]}>{title}</Text>
      <Text style={[styles.privacyDesc, { color: colors.textTertiary }]}>{description}</Text>
    </Pressable>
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
    paddingBottom: 12,
  },
  headerBtn: {
    width: 40,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    fontSize: 16,
    fontFamily: 'Inter_600SemiBold',
  },
  postHeaderBtn: {
    minWidth: 48,
    height: 40,
    alignItems: 'center',
    justifyContent: 'center',
  },
  postHeaderBtnDisabled: { opacity: 0.5 },
  postHeaderText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  scrollContent: {
    padding: 16,
    gap: 14,
  },
  card: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
  },
  composerTop: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  avatar: { width: 40, height: 40, borderRadius: 20 },
  composerInput: {
    flex: 1,
    minHeight: 100,
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    lineHeight: 22,
    paddingTop: 4,
  },
  charCount: {
    textAlign: 'right',
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    marginTop: 8,
  },
  mediaRow: { marginTop: 12 },
  mediaThumbWrap: { marginRight: 8, position: 'relative' },
  mediaThumb: { width: 72, height: 72, borderRadius: 10 },
  removeMedia: {
    position: 'absolute',
    top: 4,
    right: 4,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: 'rgba(0,0,0,0.55)',
    alignItems: 'center',
    justifyContent: 'center',
  },
  sectionLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginTop: 4,
  },
  sectionTitle: { fontSize: 14, fontFamily: 'Inter_600SemiBold' },
  sectionHint: { fontSize: 11, fontFamily: 'Inter_400Regular' },
  hRow: { gap: 10, paddingVertical: 2 },
  typeChip: {
    width: 72,
    height: 72,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
  },
  typeChipLabel: { fontSize: 11, fontFamily: 'Inter_500Medium' },
  attachRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
  },
  attachItem: { alignItems: 'center', width: 64, gap: 6 },
  attachIcon: {
    width: 44,
    height: 44,
    borderRadius: 22,
    alignItems: 'center',
    justifyContent: 'center',
  },
  attachLabel: {
    fontSize: 10,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
  categoryPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
  },
  categoryLabel: { fontSize: 12, fontFamily: 'Inter_500Medium' },
  privacySub: {
    fontSize: 12,
    fontFamily: 'Inter_400Regular',
    marginTop: -8,
  },
  privacyRow: { flexDirection: 'row', gap: 10 },
  privacyCard: {
    flex: 1,
    borderWidth: 1.5,
    borderRadius: 14,
    padding: 12,
    gap: 6,
  },
  privacyCardTop: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  privacyIconWrap: {
    width: 32,
    height: 32,
    borderRadius: 16,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioOuter: {
    width: 18,
    height: 18,
    borderRadius: 9,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  radioInner: { width: 10, height: 10, borderRadius: 5 },
  privacyTitle: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  privacyDesc: { fontSize: 10, fontFamily: 'Inter_400Regular', lineHeight: 14 },
  previewCard: {
    borderWidth: 1,
    borderRadius: 16,
    padding: 14,
    gap: 10,
  },
  previewHeader: { flexDirection: 'row', alignItems: 'center', gap: 10 },
  previewAvatar: { width: 36, height: 36, borderRadius: 18 },
  previewMeta: { flex: 1, gap: 2 },
  previewName: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  previewSubRow: { flexDirection: 'row', alignItems: 'center', gap: 4 },
  previewTime: { fontSize: 10, fontFamily: 'Inter_400Regular' },
  previewBody: { fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 19 },
  previewImage: {
    width: '100%',
    height: 160,
    borderRadius: 12,
  },
  errorText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
  bottomSpacer: { height: 100 },
  bottomBar: {
    borderTopWidth: StyleSheet.hairlineWidth,
    paddingHorizontal: 16,
    paddingTop: 10,
    paddingBottom: Platform.OS === 'ios' ? 28 : 16,
    gap: 12,
  },
  bottomTools: {
    flexDirection: 'row',
    justifyContent: 'space-around',
  },
  toolBtn: { alignItems: 'center', gap: 4 },
  toolLabel: { fontSize: 10, fontFamily: 'Inter_400Regular' },
  submitBtn: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  submitBtnText: {
    fontSize: 15,
    fontFamily: 'Inter_600SemiBold',
  },
  selectedLocationPill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 10,
    paddingVertical: 7,
    borderRadius: 10,
    borderWidth: 1,
    alignSelf: 'flex-start',
  },
  selectedLocationText: {
    fontSize: 12,
    fontFamily: 'Inter_500Medium',
    maxWidth: 240,
  },
  liveLocationBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 14,
    borderWidth: 1,
  },
  liveLocationTitle: {
    fontSize: 14,
    fontFamily: 'Inter_700Bold',
  },
  liveLocationSub: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
    marginTop: 2,
  },
  manualLocationWrap: {
    gap: 8,
    marginTop: 4,
  },
  manualLocationLabel: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  manualLocationRow: {
    flexDirection: 'row',
    gap: 8,
  },
  manualLocationInput: {
    flex: 1,
    height: 44,
    borderWidth: 1,
    borderRadius: 12,
    paddingHorizontal: 12,
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  applyLocationBtn: {
    paddingHorizontal: 16,
    height: 44,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
  },
  applyLocationText: {
    fontSize: 13,
    fontFamily: 'Inter_700Bold',
  },
  suggestionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 10,
    borderWidth: 1,
  },
  suggestionMain: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  suggestionSub: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
  bgGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
  },
  bgOptionCard: {
    width: '48%',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    padding: 10,
    borderRadius: 12,
    borderWidth: 1.5,
  },
  bgSwatch: {
    width: 32,
    height: 32,
    borderRadius: 16,
    borderWidth: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  bgLabel: {
    flex: 1,
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  composerBadgesWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 6,
  },
  badgeEmoji: {
    fontSize: 14,
  },
  subBuilderTitle: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  pollHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  addPollOptionText: {
    fontSize: 12,
    fontFamily: 'Inter_700Bold',
  },
  pollOptionRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  sheetEmoji: {
    fontSize: 20,
  },
  chipsWrap: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 8,
    marginTop: 4,
  },
  sheetChip: {
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: 999,
    borderWidth: 1,
  },
  sheetChipText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  stickerGrid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 10,
    justifyContent: 'space-between',
  },
  stickerItem: {
    width: '22%',
    aspectRatio: 1,
    borderRadius: 14,
    borderWidth: 1.5,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stickerEmoji: {
    fontSize: 28,
  },
});
