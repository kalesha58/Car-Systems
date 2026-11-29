import React, { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { BottomSheet } from '@components/bottomSheet';
import { useAuth, useToast } from '@context/index';
import { useColors } from '@hooks/useColors';
import {
  createContentReport,
  type ReportTargetType,
} from '@services/report.service';
import { getApiErrorMessage } from '@utils/apiHelpers';
import { lightHaptic } from '@utils/haptics';
import { requireAccount } from '@utils/requireAccount';

export const REPORT_REASONS = [
  'Spam',
  'Harassment',
  'Hate or abuse',
  'Sexual content',
  'Scam or fraud',
  'Intellectual property',
  'Other',
] as const;

const OTHER_REASON = 'Other';

export type ReportContentSheetProps = {
  visible: boolean;
  onClose: () => void;
  targetType: ReportTargetType;
  targetId: string;
  targetOwnerId?: string;
  title?: string;
  onReported?: () => void;
};

export function ReportContentSheet({
  visible,
  onClose,
  targetType,
  targetId,
  targetOwnerId,
  title = 'Report',
  onReported,
}: ReportContentSheetProps) {
  const colors = useColors();
  const { user, logout } = useAuth();
  const { showToast } = useToast();
  const [reason, setReason] = useState<string | null>(null);
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!visible) {
      setReason(null);
      setNote('');
      setSubmitting(false);
      return;
    }
    if (user?.isGuest) {
      requireAccount(user, logout, 'report content');
      onClose();
    }
    // Intentionally omit onClose: parent often passes an inline callback.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [visible, user?.isGuest]);

  const resolvedReason = reason === OTHER_REASON ? note.trim() : (reason ?? '');
  const canSubmit = Boolean(resolvedReason) && !submitting && Boolean(targetId);

  const handleSubmit = async () => {
    if (!canSubmit) return;
    lightHaptic();
    setSubmitting(true);
    try {
      await createContentReport({
        targetType,
        targetId,
        reason: resolvedReason,
        note: reason === OTHER_REASON ? note.trim() : undefined,
        targetOwnerId,
      });
      showToast('Thanks. We’ll review this.', 'success');
      onClose();
      onReported?.();
    } catch (error) {
      showToast(getApiErrorMessage(error, 'Could not submit report'), 'error');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <BottomSheet visible={visible} onClose={onClose} presentation="sheet">
      <KeyboardAvoidingView behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <View style={styles.header}>
          <Text style={[styles.title, { color: colors.textPrimary }]}>{title}</Text>
          <Pressable onPress={onClose} hitSlop={8}>
            <Feather name="x" size={20} color={colors.textPrimary} />
          </Pressable>
        </View>
        <Text style={[styles.subtitle, { color: colors.textSecondary }]}>
          Motonode reviews reports and can remove content that breaks our Community Guidelines.
        </Text>

        <ScrollView
          style={styles.reasonList}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {REPORT_REASONS.map((item) => {
            const selected = reason === item;
            return (
              <Pressable
                key={item}
                style={[
                  styles.reasonRow,
                  { borderColor: colors.border },
                  selected && { backgroundColor: colors.muted },
                ]}
                onPress={() => {
                  lightHaptic();
                  setReason(item);
                }}
              >
                <Feather
                  name={selected ? 'check-circle' : 'circle'}
                  size={18}
                  color={selected ? colors.primary : colors.textTertiary}
                />
                <Text style={[styles.reasonText, { color: colors.textPrimary }]}>{item}</Text>
              </Pressable>
            );
          })}

          {reason === OTHER_REASON ? (
            <TextInput
              style={[
                styles.note,
                {
                  backgroundColor: colors.muted,
                  borderColor: colors.border,
                  color: colors.textPrimary,
                },
              ]}
              value={note}
              onChangeText={setNote}
              placeholder="Tell us a bit more"
              placeholderTextColor={colors.textTertiary}
              multiline
              maxLength={500}
              textAlignVertical="top"
            />
          ) : null}
        </ScrollView>

        <Pressable
          style={[
            styles.submit,
            { backgroundColor: canSubmit ? colors.primary : colors.muted },
          ]}
          disabled={!canSubmit}
          onPress={() => void handleSubmit()}
        >
          {submitting ? (
            <ActivityIndicator size="small" color={colors.primaryForeground} />
          ) : (
            <Text
              style={[
                styles.submitText,
                { color: canSubmit ? colors.primaryForeground : colors.textTertiary },
              ]}
            >
              Submit report
            </Text>
          )}
        </Pressable>
      </KeyboardAvoidingView>
    </BottomSheet>
  );
}

const styles = StyleSheet.create({
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    marginBottom: 6,
  },
  title: { fontSize: 18, fontFamily: 'Inter_700Bold' },
  subtitle: { fontSize: 12, fontFamily: 'Inter_400Regular', lineHeight: 18, marginBottom: 12 },
  reasonList: { maxHeight: 360 },
  reasonRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
    paddingVertical: 12,
    borderBottomWidth: StyleSheet.hairlineWidth,
  },
  reasonText: { fontSize: 14, fontFamily: 'Inter_500Medium' },
  note: {
    borderWidth: 1,
    borderRadius: 12,
    padding: 12,
    minHeight: 80,
    marginTop: 12,
    fontSize: 13,
    fontFamily: 'Inter_400Regular',
  },
  submit: {
    height: 48,
    borderRadius: 12,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: 16,
  },
  submitText: { fontSize: 14, fontFamily: 'Inter_700Bold' },
});
