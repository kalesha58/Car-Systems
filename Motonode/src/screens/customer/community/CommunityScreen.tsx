import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  FlatList,
  Pressable,
  RefreshControl,
  StyleSheet,
  Text,
  View,
  ScrollView,
} from 'react-native';
import { useFocusEffect, useNavigation } from '@react-navigation/native';
import type { CompositeNavigationProp } from '@react-navigation/native';
import type { BottomTabNavigationProp } from '@react-navigation/bottom-tabs';
import type { NativeStackNavigationProp } from '@react-navigation/native-stack';
import Feather from 'react-native-vector-icons/Feather';

import { CommunityPostCard } from '@components/cards/CommunityPostCard';
import { CommunityStoriesRow } from '@components/community/CommunityStoriesRow';
import { StoryViewerModal } from '@components/community/StoryViewerModal';
import { ChromeHeader } from '@components/common';
import { CommunityFeedSkeleton } from '@components/loaders';
import { PhotoPermissionModal, PhotoPickerSheet } from '@components/modals';
import { CustomerStackRoutes, CustomerTabRoutes } from '@constants/routes';
import { useAuth } from '@context/index';
import { useMobileVerificationGate } from '@context/MobileVerificationContext';
import { useToast } from '@context/ToastContext';
import { useColors } from '@hooks/useColors';
import { usePhotoPicker } from '@hooks/usePhotoPicker';
import { useTabBarBottomPadding } from '@hooks/useTabBarBottomPadding';
import type { CustomerStackParamList } from '@navigation/CustomerNavigator';
import type { CustomerTabParamList } from '@navigation/CustomerTabsNavigator';
import { createPost, getPosts } from '@services/post.service';
import { appendStoryFromPost, getStoryFeed } from '@services/story.service';
import { uploadImage } from '@services/upload.service';
import { getJSON, setJSON, StorageKeys } from '@storage/index';
import type { Post } from '../../../types/post';
import type { StoryFeedEntry } from '../../../types/story';
import { extractAuthErrorMessage } from '@utils/authErrors';
import { lightHaptic } from '@utils/haptics';
import { requireAccount } from '@utils/requireAccount';

type CommunityNavigationProp = CompositeNavigationProp<
  BottomTabNavigationProp<CustomerTabParamList, typeof CustomerTabRoutes.Community>,
  NativeStackNavigationProp<CustomerStackParamList>
>;

export function CommunityScreen() {
  const colors = useColors();
  const navigation = useNavigation<CommunityNavigationProp>();
  const { user, logout } = useAuth();
  const { runWithMobileCheck } = useMobileVerificationGate();
  const { showToast } = useToast();
  const tabBarPadding = useTabBarBottomPadding();

  const [posts, setPosts] = useState<Post[]>([]);
  const [storyFeed, setStoryFeed] = useState<StoryFeedEntry[]>([]);
  const [savedPostIds, setSavedPostIds] = useState<string[]>([]);
  const [showSavedOnly, setShowSavedOnly] = useState(false);
  const [uploadingStory, setUploadingStory] = useState(false);
  const [activeStoryEntry, setActiveStoryEntry] = useState<StoryFeedEntry | null>(null);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let cancelled = false;
    getJSON<string[]>(StorageKeys.SAVED_POSTS).then((ids) => {
      if (!cancelled) setSavedPostIds(ids ?? []);
    });
    return () => {
      cancelled = true;
    };
  }, [user?.id]);

  const loadCommunity = useCallback(async (opts?: { showLoader?: boolean }) => {
    const showLoader = opts?.showLoader ?? false;

    if (user?.isGuest) {
      setPosts([]);
      setStoryFeed([]);
      setError('Sign in to view the community feed.');
      setLoading(false);
      setRefreshing(false);
      return;
    }

    if (showLoader) setLoading(true);
    setError(null);

    try {
      const [postsResponse, storiesResponse] = await Promise.all([
        getPosts(),
        getStoryFeed(),
      ]);

      if (postsResponse.success !== false && Array.isArray(postsResponse.Response)) {
        setPosts(postsResponse.Response);
      } else {
        setPosts([]);
      }

      if (storiesResponse.success !== false && Array.isArray(storiesResponse.Response)) {
        setStoryFeed(storiesResponse.Response);
      } else {
        setStoryFeed([]);
      }
    } catch (err) {
      setError(extractAuthErrorMessage(err));
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  }, [user?.isGuest]);

  useFocusEffect(
    useCallback(() => {
      void loadCommunity({ showLoader: posts.length === 0 });
    }, [loadCommunity, posts.length]),
  );

  const handleRefresh = () => {
    lightHaptic();
    setRefreshing(true);
    void loadCommunity();
  };

  const handlePostUpdated = (updated: Post) => {
    setPosts((current) => current.map((post) => (post.id === updated.id ? updated : post)));
  };

  const handleUserBlocked = (userId: string) => {
    setPosts((current) => current.filter((post) => post.userId !== userId));
  };

  const handlePostHidden = (postId: string) => {
    setPosts((current) => current.filter((post) => post.id !== postId));
  };

  const handleToggleSave = (postId: string) => {
    const wasSaved = savedPostIds.includes(postId);
    const updated = wasSaved
      ? savedPostIds.filter((id) => id !== postId)
      : [...savedPostIds, postId];
    setSavedPostIds(updated);
    void setJSON(StorageKeys.SAVED_POSTS, updated);
    showToast(
      wasSaved ? 'Removed from saved posts' : 'Post saved!',
      wasSaved ? 'info' : 'success',
    );
  };

  const savedSet = useMemo(() => new Set(savedPostIds), [savedPostIds]);
  const displayedPosts = useMemo(
    () => (showSavedOnly ? posts.filter((post) => savedSet.has(post.id)) : posts),
    [posts, savedSet, showSavedOnly],
  );

  const handleCreate = () => {
    lightHaptic();
    if (!requireAccount(user, logout, 'create a community post')) {
      return;
    }
    void runWithMobileCheck(() => {
      navigation.navigate(CustomerStackRoutes.CreateCommunityPost);
    });
  };

  const handleStoryAssetPicked = useCallback(
    async (asset: { uri: string; type?: string }) => {
      const isVideo =
        asset.type?.startsWith('video/') ||
        /\.(mp4|mov|m4v|avi|mkv|webm)(\?|$)/i.test(asset.uri);
      if (isVideo) {
        Alert.alert(
          'Video Upload Unavailable',
          'Short video stories require server-side video upload support, which is not enabled yet. Please choose a photo for your story.',
        );
        return;
      }

      setUploadingStory(true);
      try {
        const uploadedUrl = await uploadImage(asset.uri);
        const created = await createPost({
          text: 'Shared a story',
          images: [uploadedUrl],
        });
        if (created.Response?.id) {
          await appendStoryFromPost(created.Response.id);
        }
        await loadCommunity();
        showToast('Added to your story!', 'success');
      } catch (err) {
        showToast(extractAuthErrorMessage(err), 'error');
      } finally {
        setUploadingStory(false);
      }
    },
    [loadCommunity, showToast],
  );

  const {
    pickerVisible: storyPickerVisible,
    setPickerVisible: setStoryPickerVisible,
    permissionVisible: storyPermissionVisible,
    permissionDenied: storyPermissionDenied,
    permissionLoading: storyPermissionLoading,
    pendingSource: storyPendingSource,
    openPicker: openStoryPicker,
    handlePhotoPickerSelect: handleStoryPickerSelect,
    handlePermissionAllow: handleStoryPermissionAllow,
    handlePermissionDeny: handleStoryPermissionDeny,
  } = usePhotoPicker({
    mediaType: 'mixed',
    onPickedAsset: handleStoryAssetPicked,
  });

  const handleAddStoryPress = () => {
    if (uploadingStory) return;
    if (!requireAccount(user, logout, 'add to your story')) {
      return;
    }
    void runWithMobileCheck(() => {
      openStoryPicker();
    });
  };

  const listHeader = showSavedOnly ? (
    <View
      style={[
        styles.savedBanner,
        { backgroundColor: colors.muted, borderBottomColor: colors.border },
      ]}
    >
      <View style={styles.savedBannerLeft}>
        <Feather name="bookmark" size={16} color={colors.primary} />
        <Text style={[styles.savedBannerText, { color: colors.textPrimary }]}>
          Saved Posts ({displayedPosts.length})
        </Text>
      </View>
      <Pressable
        style={[styles.showAllBtn, { borderColor: colors.primary }]}
        onPress={() => {
          lightHaptic();
          setShowSavedOnly(false);
        }}
      >
        <Text style={[styles.showAllText, { color: colors.primary }]}>Show All</Text>
      </Pressable>
    </View>
  ) : (
    <CommunityStoriesRow
      stories={storyFeed}
      loading={loading && storyFeed.length === 0}
      uploadingOwnStory={uploadingStory}
      ownAvatar={user?.avatar}
      ownLabel="Your story"
      onAddStoryPress={handleAddStoryPress}
      onStoryPress={(entry) => setActiveStoryEntry(entry)}
    />
  );

  return (
    <View style={[styles.container, { backgroundColor: colors.card }]}>
      <ChromeHeader contentPad={10}>
        <View style={styles.headerRow}>
          <Text style={[styles.headerTitle, { color: colors.headerForeground }]}>Community</Text>
          <View style={styles.headerActions}>
            <Pressable
              style={styles.iconBtn}
              onPress={() => {
                lightHaptic();
                navigation.navigate(CustomerStackRoutes.CommunityGuidelines);
              }}
              hitSlop={6}
            >
              <Feather name="info" size={21} color={colors.headerForeground} />
            </Pressable>
            <Pressable
              style={[
                styles.iconBtn,
                showSavedOnly && { backgroundColor: colors.primary, borderRadius: 16 },
              ]}
              onPress={() => {
                lightHaptic();
                if (!requireAccount(user, logout, 'view saved posts')) {
                  return;
                }
                setShowSavedOnly((prev) => !prev);
              }}
              hitSlop={6}
            >
              <Feather name="bookmark" size={20} color={colors.headerForeground} />
              {savedPostIds.length > 0 && !showSavedOnly && (
                <View style={[styles.savedDotBadge, { backgroundColor: colors.primary }]}>
                  <Text style={styles.savedDotText}>
                    {savedPostIds.length > 99 ? '99+' : savedPostIds.length}
                  </Text>
                </View>
              )}
            </Pressable>
            <Pressable
              style={styles.iconBtn}
              onPress={() => {
                lightHaptic();
                if (!requireAccount(user, logout, 'chat')) {
                  return;
                }
                navigation.navigate(CustomerStackRoutes.ChatList);
              }}
              hitSlop={6}
            >
              <Feather name="message-square" size={21} color={colors.headerForeground} />
            </Pressable>
          </View>
        </View>
      </ChromeHeader>

      {loading && posts.length === 0 ? (
        <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 12 }}>
          {listHeader}
          <CommunityFeedSkeleton />
        </ScrollView>
      ) : (
        <FlatList
          data={displayedPosts}
          keyExtractor={(item) => item.id}
          showsVerticalScrollIndicator={false}
          contentContainerStyle={{ paddingBottom: tabBarPadding + 80, flexGrow: 1 }}
          ListHeaderComponent={listHeader}
          refreshControl={
            <RefreshControl
              refreshing={refreshing}
              onRefresh={handleRefresh}
              tintColor={colors.link}
              colors={[colors.link]}
            />
          }
          renderItem={({ item }) => (
            <CommunityPostCard
              post={item}
              isSaved={savedSet.has(item.id)}
              onToggleSave={handleToggleSave}
              onPostUpdated={handlePostUpdated}
              onUserBlocked={handleUserBlocked}
              onPostHidden={handlePostHidden}
            />
          )}
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather
                name={showSavedOnly ? 'bookmark' : 'users'}
                size={48}
                color={colors.textTertiary}
              />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                {showSavedOnly
                  ? 'No saved posts yet. Tap the bookmark icon on any post to save it here.'
                  : (error ?? 'No posts yet')}
              </Text>
            </View>
          }
        />
      )}

      {/* Floating Action Button (FAB) for Create Post */}
      <Pressable
        style={[
          styles.fabBtn,
          {
            backgroundColor: colors.primary,
            bottom: tabBarPadding + 16,
          },
        ]}
        onPress={handleCreate}
      >
        <Feather name="plus" size={24} color={colors.white} />
      </Pressable>

      <PhotoPickerSheet
        visible={storyPickerVisible}
        onClose={() => setStoryPickerVisible(false)}
        onSelect={handleStoryPickerSelect}
        title="Add to Your Story"
        subtitle="Take a photo or choose media from your phone"
      />

      <PhotoPermissionModal
        visible={storyPermissionVisible}
        source={storyPendingSource ?? 'gallery'}
        variant={storyPermissionDenied ? 'denied' : 'request'}
        loading={storyPermissionLoading}
        onAllow={handleStoryPermissionAllow}
        onDeny={handleStoryPermissionDeny}
      />

      <StoryViewerModal
        entry={activeStoryEntry}
        onClose={() => setActiveStoryEntry(null)}
        onDeleted={() => void loadCommunity()}
        onAddMore={handleAddStoryPress}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 8,
    paddingBottom: 10,
  },
  headerTitle: {
    fontSize: 22,
    fontFamily: 'Inter_700Bold',
    letterSpacing: -0.3,
  },
  headerActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  iconBtn: {
    width: 32,
    height: 32,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  savedDotBadge: {
    position: 'absolute',
    top: -1,
    right: -2,
    minWidth: 16,
    height: 16,
    borderRadius: 8,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 3,
  },
  savedDotText: {
    color: '#ffffff',
    fontSize: 9,
    fontFamily: 'Inter_700Bold',
  },
  savedBanner: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingVertical: 10,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  savedBannerLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  savedBannerText: {
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
  },
  showAllBtn: {
    paddingHorizontal: 10,
    paddingVertical: 4,
    borderRadius: 12,
    borderWidth: 1,
  },
  showAllText: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  fabBtn: {
    position: 'absolute',
    right: 16,
    width: 50,
    height: 50,
    borderRadius: 25,
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.15,
    shadowRadius: 8,
    shadowOffset: { width: 0, height: 4 },
    elevation: 6,
  },
  centered: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    padding: 60,
    gap: 12,
  },
  emptyText: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
    paddingHorizontal: 24,
  },
});
