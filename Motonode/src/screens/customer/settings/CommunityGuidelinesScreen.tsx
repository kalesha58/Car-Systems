import React from 'react';
import {
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  View,
} from 'react-native';
import type { NativeStackScreenProps } from '@react-navigation/native-stack';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import Feather from 'react-native-vector-icons/Feather';

import { CustomerStackRoutes } from '@constants/routes';
import { useColors } from '@hooks/useColors';
import type { CustomerStackParamList } from '@navigation/CustomerNavigator';

type Props = NativeStackScreenProps<
  CustomerStackParamList,
  typeof CustomerStackRoutes.CommunityGuidelines
>;

const LAST_UPDATED = 'September 2026';

const SECTIONS: Array<{ heading: string; body: string[] }> = [
  {
    heading: 'Be respectful',
    body: [
      'Community posts, reviews, groups and chat are for vehicle owners and dealers. Do not harass, threaten, or bully anyone.',
    ],
  },
  {
    heading: 'No spam, scams or illegal content',
    body: [
      'Do not post spam, fake listings, scams, sexual content, hate, or anything unlawful. Do not share other people’s private documents or data.',
    ],
  },
  {
    heading: 'Intellectual property',
    body: [
      'Only post photos, text and reviews you have the right to share. Do not copy another shop’s branding or photos without permission.',
    ],
  },
  {
    heading: 'How to report',
    body: [
      'On a community post, tap ⋯ and choose Report Post or Report User.',
      'In chat, long-press a message to Report Message, or use the header menu to Report User.',
      'On a product review, tap ⋯ to report it.',
    ],
  },
  {
    heading: 'How to block',
    body: [
      'Use Block User on a post, chat, or message. Blocked accounts cannot message you. Review or undo this any time from Profile → Settings → Blocked Accounts.',
    ],
  },
  {
    heading: 'What Motonode does',
    body: [
      'We review reports and can hide or remove content and restrict accounts that break these guidelines or our Terms. Reporting hides the item from your view immediately while we review it.',
    ],
  },
];

export function CommunityGuidelinesScreen({ navigation }: Props) {
  const colors = useColors();
  const insets = useSafeAreaInsets();
  const topPad = Platform.OS === 'web' ? 67 : insets.top;
  const bottomPad = Platform.OS === 'web' ? 34 : insets.bottom;

  return (
    <View style={[styles.container, { backgroundColor: colors.background }]}>
      <View style={[styles.header, { backgroundColor: colors.header, paddingTop: topPad + 12 }]}>
        <Pressable onPress={() => navigation.goBack()} style={styles.backBtn}>
          <Feather name="arrow-left" size={24} color="#fff" />
        </Pressable>
        <Text style={styles.headerTitle}>Community Guidelines</Text>
        <View style={styles.headerSpacer} />
      </View>

      <ScrollView
        contentContainerStyle={[styles.content, { paddingBottom: bottomPad + 24 }]}
        showsVerticalScrollIndicator={false}
      >
        <Text style={[styles.updated, { color: colors.textTertiary }]}>
          Last updated {LAST_UPDATED}
        </Text>
        <Text style={[styles.intro, { color: colors.textSecondary }]}>
          These rules apply to Social Hub, groups, chat and reviews. Breaking them can lead to
          content removal or account restriction.
        </Text>

        {SECTIONS.map((section) => (
          <View key={section.heading} style={styles.section}>
            <Text style={[styles.heading, { color: colors.textPrimary }]}>{section.heading}</Text>
            {section.body.map((paragraph) => (
              <Text key={paragraph} style={[styles.paragraph, { color: colors.textSecondary }]}>
                {paragraph}
              </Text>
            ))}
          </View>
        ))}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1 },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingBottom: 14,
  },
  backBtn: { padding: 4, marginRight: 8 },
  headerTitle: { flex: 1, fontSize: 18, fontFamily: 'Inter_700Bold', color: '#fff' },
  headerSpacer: { width: 32 },
  content: { padding: 16 },
  updated: { fontSize: 11, fontFamily: 'Inter_400Regular', marginBottom: 10 },
  intro: { fontSize: 13, fontFamily: 'Inter_400Regular', lineHeight: 20, marginBottom: 18 },
  section: { marginBottom: 18, gap: 6 },
  heading: { fontSize: 14, fontFamily: 'Inter_700Bold' },
  paragraph: { fontSize: 12, fontFamily: 'Inter_400Regular', lineHeight: 19 },
});
