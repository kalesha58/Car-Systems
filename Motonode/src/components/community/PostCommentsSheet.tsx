import React, { useState } from 'react';
import {
  ActivityIndicator,
  FlatList,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { BottomSheet } from '@components/bottomSheet';
import { ImageWithPlaceholder } from '@components/common/ImageWithPlaceholder';
import { useAuth } from '@context/index';
import { useToast } from '@context/ToastContext';
import { useColors } from '@hooks/useColors';
import { addComment } from '@services/post.service';
import type { Post, PostComment } from '../../types/post';
import { getApiErrorMessage } from '@utils/apiHelpers';
import { formatRelativeTime } from '@utils/formatRelativeTime';
import { lightHaptic } from '@utils/haptics';
import { requireAccount } from '@utils/requireAccount';

interface PostCommentsSheetProps {
  visible: boolean;
  post: Post;
  onClose: () => void;
  onPostUpdated?: (post: Post) => void;
}

export function PostCommentsSheet({
  visible,
  post,
  onClose,
  onPostUpdated,
}: PostCommentsSheetProps) {
  const colors = useColors();
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const [text, setText] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const comments: PostComment[] = post.comments ?? [];

  const handleSubmit = async () => {
    const trimmed = text.trim();
    if (!trimmed || submitting) return;
    if (!requireAccount(user, logout, 'comment on posts')) {
      return;
    }

    lightHaptic();
    setSubmitting(true);
    try {
      const response = await addComment(post.id, trimmed);
      if (response.Response) {
        onPostUpdated?.(response.Response);
      }
      setText('');
    } catch (err) {
      showToast(getApiErrorMessage(err, 'Could not post comment'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet
      visible={visible}
      onClose={onClose}
      presentation="sheet"
      maxHeightRatio={0.78}
      contentStyle={styles.sheet}
    >
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        style={styles.flex}
      >
        <View style={[styles.header, { borderBottomColor: colors.border }]}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>
            Comments ({comments.length})
          </Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Feather name="x" size={20} color={colors.textPrimary} />
          </Pressable>
        </View>

        <FlatList
          data={comments}
          keyExtractor={(item) => item.id}
          style={styles.list}
          contentContainerStyle={[
            styles.listContent,
            comments.length === 0 && styles.emptyListContent,
          ]}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={
            <View style={styles.empty}>
              <Feather name="message-circle" size={32} color={colors.textTertiary} />
              <Text style={[styles.emptyText, { color: colors.textSecondary }]}>
                No comments yet. Be the first to comment!
              </Text>
            </View>
          }
          renderItem={({ item }) => (
            <View style={styles.commentRow}>
              <ImageWithPlaceholder
                uri={item.userAvatar}
                style={styles.avatar}
                icon="user"
                iconSize={14}
              />
              <View style={styles.commentBody}>
                <View style={styles.commentMeta}>
                  <Text style={[styles.author, { color: colors.textPrimary }]}>
                    {item.userName ?? 'User'}
                  </Text>
                  <Text style={[styles.time, { color: colors.textTertiary }]}>
                    {formatRelativeTime(item.createdAt)}
                  </Text>
                </View>
                <Text style={[styles.commentText, { color: colors.textPrimary }]}>
                  {item.text}
                </Text>
              </View>
            </View>
          )}
        />

        <View style={[styles.composer, { borderTopColor: colors.border }]}>
          <TextInput
            style={[
              styles.input,
              {
                backgroundColor: colors.muted,
                color: colors.textPrimary,
                borderColor: colors.border,
              },
            ]}
            placeholder="Write a comment..."
            placeholderTextColor={colors.textTertiary}
            value={text}
            onChangeText={setText}
            multiline
            maxLength={500}
          />
          <Pressable
            style={[
              styles.sendBtn,
              {
                backgroundColor: text.trim() ? colors.primary : colors.border,
              },
            ]}
            onPress={() => void handleSubmit()}
            disabled={!text.trim() || submitting}
          >
            {submitting ? (
              <ActivityIndicator size="small" color="#ffffff" />
            ) : (
              <Feather name="send" size={16} color="#ffffff" />
            )}
          </Pressable>
        </View>
      </KeyboardAvoidingView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  sheet: {
    height: '72%',
  },
  flex: {
    flex: 1,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingBottom: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  title: {
    fontSize: 16,
    fontFamily: 'Inter_700Bold',
  },
  list: {
    flex: 1,
  },
  listContent: {
    paddingVertical: 12,
    gap: 14,
  },
  emptyListContent: {
    flexGrow: 1,
    justifyContent: 'center',
  },
  empty: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 32,
    gap: 8,
  },
  emptyText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    textAlign: 'center',
  },
  commentRow: {
    flexDirection: 'row',
    alignItems: 'flex-start',
    gap: 10,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
  },
  commentBody: {
    flex: 1,
  },
  commentMeta: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginBottom: 2,
  },
  author: {
    fontSize: 12,
    fontFamily: 'Inter_600SemiBold',
  },
  time: {
    fontSize: 11,
    fontFamily: 'Inter_400Regular',
  },
  commentText: {
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
    lineHeight: 18,
  },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: 10,
    paddingTop: 10,
    borderTopWidth: StyleSheet.hairlineWidth,
  },
  input: {
    flex: 1,
    minHeight: 40,
    maxHeight: 100,
    borderRadius: 20,
    borderWidth: 1,
    paddingHorizontal: 14,
    paddingVertical: 9,
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  sendBtn: {
    width: 40,
    height: 40,
    borderRadius: 20,
    alignItems: 'center',
    justifyContent: 'center',
  },
});
