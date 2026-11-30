import React, { useEffect, useRef, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Animated,
  Dimensions,
  Image,
  Pressable,
  Share,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { PostCommentsSheet } from '@components/community/PostCommentsSheet';
import { ReportContentSheet } from '@components/moderation/ReportContentSheet';
import { useAuth } from '@context/index';
import { useToast } from '@context/ToastContext';
import { useColors } from '@hooks/useColors';
import { blockUser } from '@services/block.service';
import { deletePost, likePost, unlikePost } from '@services/post.service';
import { appendStoryFromPost } from '@services/story.service';
import type { ReportTargetType } from '@services/report.service';
import type { Post } from '../../types/post';
import { formatRelativeTime } from '@utils/formatRelativeTime';
import { lightHaptic } from '@utils/haptics';
import { requireAccount } from '@utils/requireAccount';
import { ImageWithPlaceholder } from '@components/common/ImageWithPlaceholder';

const FEED_WIDTH = Dimensions.get('window').width;

interface CommunityPostCardProps {
  post: Post;
  isSaved?: boolean;
  onToggleSave?: (postId: string) => void;
  onPostUpdated?: (post: Post) => void;
  onUserBlocked?: (userId: string) => void;
  onPostHidden?: (postId: string) => void;
}

function formatCount(count: number) {
  if (count >= 1000) {
    return `${(count / 1000).toFixed(1).replace(/\.0$/, '')}K`;
  }
  return String(count);
}

export function CommunityPostCard({
  post,
  isSaved,
  onToggleSave,
  onPostUpdated,
  onUserBlocked,
  onPostHidden,
}: CommunityPostCardProps) {
  const colors = useColors();
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const [liked, setLiked] = useState(Boolean(post.isLiked));
  const [likes, setLikes] = useState(post.likes);
  const [liking, setLiking] = useState(false);
  const [localSaved, setLocalSaved] = useState(false);
  const [commentsVisible, setCommentsVisible] = useState(false);
  const [reportTarget, setReportTarget] = useState<{
    targetType: ReportTargetType;
    targetId: string;
    title: string;
  } | null>(null);
  const saved = isSaved ?? localSaved;
  const isOwnPost = Boolean(user?.id && user.id === post.userId);
  const lastTapRef = useRef(0);
  const heartScale = useRef(new Animated.Value(0)).current;
  const heartOpacity = useRef(new Animated.Value(0)).current;

  useEffect(() => {
    setLiked(Boolean(post.isLiked));
    setLikes(post.likes);
  }, [post.isLiked, post.likes]);

  const triggerHeartBurst = () => {
    heartScale.setValue(0.4);
    heartOpacity.setValue(1);
    Animated.sequence([
      Animated.spring(heartScale, {
        toValue: 1.15,
        friction: 4,
        tension: 140,
        useNativeDriver: true,
      }),
      Animated.parallel([
        Animated.timing(heartScale, {
          toValue: 0.9,
          duration: 220,
          useNativeDriver: true,
        }),
        Animated.timing(heartOpacity, {
          toValue: 0,
          duration: 220,
          useNativeDriver: true,
        }),
      ]),
    ]).start();
  };

  const handleImagePress = () => {
    const now = Date.now();
    if (now - lastTapRef.current < 300) {
      lastTapRef.current = 0;
      lightHaptic();
      triggerHeartBurst();
      if (!liked && !liking) {
        void handleLike();
      }
      return;
    }
    lastTapRef.current = now;
  };

  const userName = post.userName ?? 'User';
  const avatar = post.userAvatar;
  const image = post.images?.[0];
  const commentCount = post.comments?.length ?? 0;
  const subtitle = post.location?.address;
  const timeLabel = formatRelativeTime(post.createdAt);

  const handleLike = async () => {
    if (liking) return;
    lightHaptic();
    setLiking(true);

    const wasLiked = liked;
    setLiked(!wasLiked);
    setLikes((count) => (wasLiked ? Math.max(0, count - 1) : count + 1));

    try {
      const response = wasLiked ? await unlikePost(post.id) : await likePost(post.id);
      if (response.Response) {
        setLiked(Boolean(response.Response.isLiked));
        setLikes(response.Response.likes);
        onPostUpdated?.(response.Response);
      }
    } catch {
      setLiked(wasLiked);
      setLikes(post.likes);
    } finally {
      setLiking(false);
    }
  };

  const handleSave = () => {
    lightHaptic();
    if (!requireAccount(user, logout, 'save posts')) {
      return;
    }
    if (onToggleSave) {
      onToggleSave(post.id);
      return;
    }
    const next = !localSaved;
    setLocalSaved(next);
    showToast(next ? 'Post saved!' : 'Removed from saved posts', next ? 'success' : 'info');
  };

  const handleOpenComments = () => {
    lightHaptic();
    setCommentsVisible(true);
  };

  const handleShare = async () => {
    lightHaptic();
    try {
      await Share.share({
        message: post.text
          ? `${userName}: ${post.text}`
          : `Check out this post from ${userName} on Motonode`,
      });
    } catch {
      // dismissed
    }
  };

  const requireSignedIn = (action: string): boolean => {
    return requireAccount(user, logout, action);
  };

  const confirmBlock = () => {
    if (!requireSignedIn('block this user')) return;
    Alert.alert(
      'Block user',
      `Block ${userName}? You can unblock them later from Settings → Blocked Accounts.`,
      [
        { text: 'Cancel', style: 'cancel' },
        {
          text: 'Block',
          style: 'destructive',
          onPress: () => {
            void (async () => {
              try {
                await blockUser(post.userId);
                showToast(`${userName} has been blocked`, 'success');
                onUserBlocked?.(post.userId);
              } catch {
                showToast('Could not block this user', 'error');
              }
            })();
          },
        },
      ],
    );
  };

  const confirmDeleteOwn = () => {
    Alert.alert('Delete post?', 'This permanently removes your post from the community.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deletePost(post.id);
              showToast('Post deleted', 'success');
              onPostHidden?.(post.id);
            } catch {
              showToast('Could not delete this post', 'error');
            }
          })();
        },
      },
    ]);
  };

  const openReport = (targetType: ReportTargetType, targetId: string, title: string) => {
    if (!requireSignedIn('report')) return;
    setReportTarget({ targetType, targetId, title });
  };

  const handleMore = () => {
    lightHaptic();
    const options: Array<{ text: string; style?: 'cancel' | 'destructive'; onPress?: () => void }> = [
      { text: 'Share', onPress: () => void handleShare() },
    ];
    if (isOwnPost) {
      if (image) {
        options.push({
          text: 'Add to Your Story',
          onPress: () => {
            void (async () => {
              try {
                await appendStoryFromPost(post.id, {
                  caption: post.text?.trim() || undefined,
                });
                showToast('Added to your story!', 'success');
              } catch {
                showToast('Could not add to story', 'error');
              }
            })();
          },
        });
      }
      options.push({ text: 'Delete post', style: 'destructive', onPress: confirmDeleteOwn });
    } else {
      options.push({
        text: 'Report Post',
        onPress: () => openReport('post', post.id, 'Report Post'),
      });
      options.push({
        text: 'Report User',
        onPress: () => openReport('user', post.userId, 'Report User'),
      });
      options.push({ text: 'Block User', style: 'destructive', onPress: confirmBlock });
    }
    options.push({ text: 'Cancel', style: 'cancel' });
    Alert.alert(userName, undefined, options);
  };

  return (
    <View style={[styles.card, { backgroundColor: colors.card, borderBottomColor: colors.border }]}>
      <View style={styles.header}>
        <ImageWithPlaceholder uri={avatar} style={styles.avatar} icon="user" iconSize={16} />
        <View style={styles.userInfo}>
          <Text style={[styles.userName, { color: colors.textPrimary }]}>{userName}</Text>
          {subtitle ? (
            <Text style={[styles.location, { color: colors.textSecondary }]}>{subtitle}</Text>
          ) : null}
        </View>
        <Pressable style={styles.moreBtn} hitSlop={8} onPress={handleMore}>
          <Feather name="more-horizontal" size={20} color={colors.textPrimary} />
        </Pressable>
      </View>

      {image ? (
        <Pressable onPress={handleImagePress} style={styles.postImageWrap}>
          <Image source={{ uri: image }} style={styles.postImage} resizeMode="cover" />
          <Animated.View
            pointerEvents="none"
            style={[
              styles.heartBurstOverlay,
              {
                opacity: heartOpacity,
                transform: [{ scale: heartScale }],
              },
            ]}
          >
            <Feather name="heart" size={68} color="#E60012" />
          </Animated.View>
        </Pressable>
      ) : post.text ? (
        <View style={[styles.textOnlyBody, { backgroundColor: colors.muted }]}>
          <Text style={[styles.textOnlyContent, { color: colors.textPrimary }]}>{post.text}</Text>
        </View>
      ) : null}

      <View style={styles.actions}>
        <View style={styles.actionsLeft}>
          <Pressable style={styles.actionBtn} onPress={handleLike} hitSlop={6} disabled={liking}>
            {liking ? (
              <ActivityIndicator size="small" color={colors.link} />
            ) : (
              <Feather
                name="heart"
                size={24}
                color={liked ? colors.destructive : colors.textPrimary}
              />
            )}
          </Pressable>
          <Pressable style={styles.actionBtn} onPress={handleOpenComments} hitSlop={6}>
            <Feather name="message-circle" size={24} color={colors.textPrimary} />
          </Pressable>
          <Pressable style={styles.actionBtn} onPress={() => void handleShare()} hitSlop={6}>
            <Feather name="send" size={22} color={colors.textPrimary} />
          </Pressable>
        </View>
        <Pressable style={styles.actionBtn} hitSlop={6} onPress={handleSave}>
          <Feather
            name="bookmark"
            size={22}
            color={saved ? colors.primary : colors.textPrimary}
          />
        </Pressable>
      </View>

      <Text style={[styles.likes, { color: colors.textPrimary }]}>
        {formatCount(likes)} likes
      </Text>

      {image && post.text ? (
        <Text style={styles.caption} numberOfLines={3}>
          <Text style={[styles.captionUser, { color: colors.textPrimary }]}>{userName} </Text>
          <Text style={[styles.captionText, { color: colors.textPrimary }]}>{post.text}</Text>
        </Text>
      ) : null}

      {commentCount > 0 && (
        <Pressable style={styles.commentsLink} onPress={handleOpenComments}>
          <Text style={[styles.commentsText, { color: colors.textTertiary }]}>
            View all {commentCount} {commentCount === 1 ? 'comment' : 'comments'}
          </Text>
        </Pressable>
      )}

      {timeLabel ? (
        <Text style={[styles.time, { color: colors.textTertiary }]}>{timeLabel}</Text>
      ) : null}

      <PostCommentsSheet
        visible={commentsVisible}
        post={post}
        onClose={() => setCommentsVisible(false)}
        onPostUpdated={onPostUpdated}
      />

      <ReportContentSheet
        visible={reportTarget != null}
        onClose={() => setReportTarget(null)}
        targetType={reportTarget?.targetType ?? 'post'}
        targetId={reportTarget?.targetId ?? post.id}
        targetOwnerId={post.userId}
        title={reportTarget?.title ?? 'Report'}
        onReported={() => {
          if (reportTarget?.targetType === 'user') {
            onUserBlocked?.(post.userId);
          } else {
            onPostHidden?.(post.id);
          }
        }}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    borderBottomWidth: StyleSheet.hairlineWidth,
    paddingBottom: 12,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 10,
    gap: 10,
  },
  avatar: { width: 32, height: 32, borderRadius: 16 },
  userInfo: { flex: 1 },
  userName: { fontSize: 13, fontFamily: 'Inter_600SemiBold' },
  location: { fontSize: 11, fontFamily: 'Inter_400Regular', marginTop: 1 },
  moreBtn: { padding: 4 },
  postImageWrap: {
    width: FEED_WIDTH,
    height: FEED_WIDTH,
    position: 'relative',
    justifyContent: 'center',
    alignItems: 'center',
  },
  postImage: {
    width: FEED_WIDTH,
    height: FEED_WIDTH,
  },
  heartBurstOverlay: {
    position: 'absolute',
    alignItems: 'center',
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.35,
    shadowRadius: 6,
  },
  textOnlyBody: {
    marginHorizontal: 12,
    borderRadius: 12,
    padding: 16,
    minHeight: 120,
    justifyContent: 'center',
  },
  textOnlyContent: {
    fontSize: 15,
    fontFamily: 'Inter_400Regular',
    lineHeight: 22,
  },
  actions: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 10,
    paddingTop: 8,
    paddingBottom: 4,
  },
  actionsLeft: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 14,
  },
  actionBtn: {
    padding: 2,
    minWidth: 28,
    alignItems: 'center',
  },
  likes: {
    paddingHorizontal: 12,
    fontSize: 13,
    fontFamily: 'Inter_600SemiBold',
    marginBottom: 4,
  },
  caption: {
    paddingHorizontal: 12,
    fontSize: 13,
    lineHeight: 18,
  },
  captionUser: { fontFamily: 'Inter_600SemiBold' },
  captionText: { fontFamily: 'Inter_400Regular' },
  commentsLink: { paddingHorizontal: 12, paddingTop: 4 },
  commentsText: { fontSize: 13, fontFamily: 'Inter_400Regular' },
  time: {
    paddingHorizontal: 12,
    paddingTop: 4,
    fontSize: 10,
    fontFamily: 'Inter_400Regular',
    textTransform: 'uppercase',
    letterSpacing: 0.3,
  },
});
