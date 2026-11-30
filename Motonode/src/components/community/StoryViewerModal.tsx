import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Alert,
  Image,
  Modal,
  Pressable,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from 'react-native-vector-icons/Feather';

import { ImageWithPlaceholder } from '@components/common/ImageWithPlaceholder';
import { useToast } from '@context/ToastContext';
import { deleteStory, getStoryByUserId, recordStoryView } from '@services/story.service';
import type { Story, StoryFeedEntry } from '../../types/story';
import { formatRelativeTime } from '@utils/formatRelativeTime';
import { lightHaptic } from '@utils/haptics';

interface StoryViewerModalProps {
  entry: StoryFeedEntry | null;
  onClose: () => void;
  onDeleted?: () => void;
  onAddMore?: () => void;
}

export function StoryViewerModal({
  entry,
  onClose,
  onDeleted,
  onAddMore,
}: StoryViewerModalProps) {
  const insets = useSafeAreaInsets();
  const { showToast } = useToast();
  const [story, setStory] = useState<Story | null>(null);
  const [loading, setLoading] = useState(false);
  const [index, setIndex] = useState(0);

  useEffect(() => {
    if (!entry) {
      setStory(null);
      setIndex(0);
      return;
    }

    let cancelled = false;
    setLoading(true);
    setIndex(0);
    getStoryByUserId(entry.userId)
      .then((res) => {
        if (!cancelled) {
          setStory(res.Response ?? null);
        }
      })
      .catch(() => {
        if (!cancelled) {
          showToast('Could not load story', 'error');
          onClose();
        }
      })
      .finally(() => {
        if (!cancelled) setLoading(false);
      });

    return () => {
      cancelled = true;
    };
  }, [entry, onClose, showToast]);

  const items = story?.items ?? [];
  const currentItem = items[index];

  useEffect(() => {
    if (!story || !entry || entry.isOwn || !currentItem) return;
    void recordStoryView(story.id, index).catch(() => {});
  }, [story, entry, currentItem, index]);

  const handleNext = () => {
    lightHaptic();
    if (index + 1 < items.length) {
      setIndex(index + 1);
    } else {
      onClose();
    }
  };

  const handlePrev = () => {
    lightHaptic();
    if (index > 0) {
      setIndex(index - 1);
    }
  };

  const handleDelete = () => {
    if (!story) return;
    Alert.alert('Delete story?', 'This removes your current story items.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          void (async () => {
            try {
              await deleteStory(story.id);
              showToast('Story deleted', 'success');
              onDeleted?.();
              onClose();
            } catch {
              showToast('Could not delete story', 'error');
            }
          })();
        },
      },
    ]);
  };

  return (
    <Modal
      visible={entry !== null}
      transparent={false}
      animationType="fade"
      statusBarTranslucent
      onRequestClose={onClose}
    >
      <View style={[styles.container, { paddingTop: insets.top + 8, paddingBottom: insets.bottom + 16 }]}>
        {items.length > 0 && (
          <View style={styles.progressRow}>
            {items.map((it, i) => (
              <View
                key={`${it.order}-${i}`}
                style={[
                  styles.progressTrack,
                  { backgroundColor: i <= index ? '#ffffff' : 'rgba(255,255,255,0.3)' },
                ]}
              />
            ))}
          </View>
        )}

        <View style={styles.topBar}>
          <View style={styles.authorRow}>
            <ImageWithPlaceholder
              uri={entry?.userAvatar}
              style={styles.avatar}
              icon="user"
              iconSize={16}
            />
            <View>
              <Text style={styles.authorName}>
                {entry?.isOwn ? 'Your story' : (entry?.userName ?? 'User')}
              </Text>
              {currentItem?.createdAt ? (
                <Text style={styles.time}>{formatRelativeTime(currentItem.createdAt)}</Text>
              ) : null}
            </View>
          </View>
          <View style={styles.topActions}>
            {entry?.isOwn && onAddMore && (
              <Pressable
                style={styles.topBtn}
                onPress={() => {
                  onClose();
                  onAddMore();
                }}
                hitSlop={8}
              >
                <Feather name="plus-circle" size={20} color="#ffffff" />
              </Pressable>
            )}
            {entry?.isOwn && story && (
              <Pressable style={styles.topBtn} onPress={handleDelete} hitSlop={8}>
                <Feather name="trash-2" size={20} color="#ffffff" />
              </Pressable>
            )}
            <Pressable style={styles.topBtn} onPress={onClose} hitSlop={8}>
              <Feather name="x" size={22} color="#ffffff" />
            </Pressable>
          </View>
        </View>

        <View style={styles.mediaWrap}>
          {loading ? (
            <ActivityIndicator size="large" color="#ffffff" />
          ) : currentItem?.type === 'image' ? (
            <Image
              source={{ uri: currentItem.mediaUrl }}
              style={styles.media}
              resizeMode="contain"
            />
          ) : currentItem ? (
            <View style={styles.videoFallback}>
              <Feather name="video" size={40} color="#ffffff" />
              <Text style={styles.videoFallbackText}>Video story</Text>
            </View>
          ) : null}

          <View style={styles.tapZones}>
            <Pressable style={styles.tapHalf} onPress={handlePrev} />
            <Pressable style={styles.tapHalf} onPress={handleNext} />
          </View>
        </View>

        {currentItem?.caption ? (
          <View style={styles.captionBar}>
            <Text style={styles.captionText}>{currentItem.caption}</Text>
          </View>
        ) : null}
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: '#000000',
  },
  progressRow: {
    flexDirection: 'row',
    gap: 4,
    paddingHorizontal: 12,
    marginBottom: 10,
  },
  progressTrack: {
    flex: 1,
    height: 2.5,
    borderRadius: 2,
  },
  topBar: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: 14,
    paddingBottom: 10,
  },
  authorRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  avatar: {
    width: 34,
    height: 34,
    borderRadius: 17,
  },
  authorName: {
    color: '#ffffff',
    fontSize: 14,
    fontFamily: 'Inter_600SemiBold',
  },
  time: {
    color: 'rgba(255,255,255,0.7)',
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
  topActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
  },
  topBtn: {
    padding: 4,
  },
  mediaWrap: {
    flex: 1,
    alignItems: 'center',
    justifyContent: 'center',
    position: 'relative',
  },
  media: {
    width: '100%',
    height: '100%',
  },
  videoFallback: {
    alignItems: 'center',
    gap: 10,
  },
  videoFallbackText: {
    color: '#ffffff',
    fontSize: 14,
    fontFamily: 'Inter_500Medium',
  },
  tapZones: {
    ...StyleSheet.absoluteFill,
    flexDirection: 'row',
  },
  tapHalf: {
    flex: 1,
  },
  captionBar: {
    paddingHorizontal: 20,
    paddingTop: 10,
  },
  captionText: {
    color: '#ffffff',
    fontSize: 14,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
});
