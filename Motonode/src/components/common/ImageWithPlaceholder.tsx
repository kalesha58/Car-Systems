import React, { useEffect, useState } from 'react';
import {
  Image,
  StyleSheet,
  Text,
  View,
  type ImageResizeMode,
  type ImageStyle,
  type StyleProp,
  type ViewStyle,
} from 'react-native';
import Feather from 'react-native-vector-icons/Feather';

import { useColors } from '@hooks/useColors';

type Props = {
  uri?: string | null;
  style?: StyleProp<ImageStyle>;
  /** Feather icon shown when there is no image. */
  icon?: string;
  iconSize?: number;
  /** Optional caption under the icon, e.g. "No photo". */
  label?: string;
  resizeMode?: ImageResizeMode;
};

/**
 * Shows the image when there is one; otherwise (or if it fails to load) a plain block with an
 * icon. Used everywhere a dealer or customer may not have uploaded a picture, instead of
 * showing an unrelated stock photo.
 */
export function ImageWithPlaceholder({
  uri,
  style,
  icon = 'image',
  iconSize = 20,
  label,
  resizeMode = 'cover',
}: Props) {
  const colors = useColors();
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    setFailed(false);
  }, [uri]);

  if (uri && !failed) {
    return (
      <Image
        source={{ uri }}
        style={[styles.base, style]}
        resizeMode={resizeMode}
        onError={() => setFailed(true)}
      />
    );
  }

  return (
    <View
      style={[styles.base, styles.placeholder, { backgroundColor: colors.surfaceSecondary }, style as StyleProp<ViewStyle>]}
      accessibilityLabel={label ?? 'No image'}
    >
      <Feather name={icon} size={iconSize} color={colors.textTertiary} />
      {label ? <Text style={[styles.label, { color: colors.textTertiary }]}>{label}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  base: { overflow: 'hidden' },
  placeholder: { alignItems: 'center', justifyContent: 'center', gap: 4 },
  label: { fontSize: 11, fontFamily: 'Inter_600SemiBold' },
});
