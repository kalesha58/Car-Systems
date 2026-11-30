import React, { useMemo, useRef } from 'react';
import {
  Animated,
  type GestureResponderEvent,
  Image,
  PanResponder,
  Pressable,
  StyleSheet,
  type ImageResizeMode,
} from 'react-native';

const MIN_SCALE = 1;
const MAX_SCALE = 4;
const DOUBLE_TAP_SCALE = 2.5;
const DOUBLE_TAP_MS = 280;

type Props = {
  uri: string;
  width: number;
  height: number;
  resizeMode?: ImageResizeMode;
  /** Lets the parent pager stop swiping while the image is zoomed in. */
  onZoomChange?: (zoomed: boolean) => void;
};

function touchDistance(e: GestureResponderEvent): number {
  const [a, b] = e.nativeEvent.touches;
  if (!a || !b) return 0;
  return Math.hypot(a.pageX - b.pageX, a.pageY - b.pageY);
}

/**
 * Pinch to zoom, drag while zoomed, double-tap to zoom in/out. Built on PanResponder so it needs
 * no extra native library and also works in the web build.
 */
export function ZoomableImage({ uri, width, height, resizeMode = 'contain', onZoomChange }: Props) {
  const scale = useRef(new Animated.Value(1)).current;
  const translateX = useRef(new Animated.Value(0)).current;
  const translateY = useRef(new Animated.Value(0)).current;

  const g = useRef({
    scale: 1,
    baseScale: 1,
    startDistance: 0,
    x: 0,
    y: 0,
    baseX: 0,
    baseY: 0,
    lastTap: 0,
  }).current;

  const clampTranslate = (value: number, size: number, s: number) => {
    const limit = ((s - 1) * size) / 2;
    return Math.max(-limit, Math.min(limit, value));
  };

  const animateTo = (s: number, x: number, y: number) => {
    g.scale = s;
    g.x = x;
    g.y = y;
    onZoomChange?.(s > 1.01);
    Animated.parallel([
      Animated.spring(scale, { toValue: s, useNativeDriver: true, friction: 7 }),
      Animated.spring(translateX, { toValue: x, useNativeDriver: true, friction: 7 }),
      Animated.spring(translateY, { toValue: y, useNativeDriver: true, friction: 7 }),
    ]).start();
  };

  const responder = useMemo(
    () =>
      PanResponder.create({
        // Take over from the pager only for a pinch, or for dragging an image that is zoomed in.
        onStartShouldSetPanResponderCapture: (e) => e.nativeEvent.touches.length === 2,
        onMoveShouldSetPanResponderCapture: (e) => e.nativeEvent.touches.length === 2 || g.scale > 1.01,
        onPanResponderGrant: (e) => {
          g.baseScale = g.scale;
          g.baseX = g.x;
          g.baseY = g.y;
          g.startDistance = touchDistance(e);
        },
        onPanResponderMove: (e, gesture) => {
          if (e.nativeEvent.touches.length === 2) {
            const distance = touchDistance(e);
            if (!g.startDistance) {
              g.startDistance = distance;
              g.baseScale = g.scale;
              return;
            }
            const next = Math.max(MIN_SCALE * 0.8, Math.min(MAX_SCALE, (g.baseScale * distance) / g.startDistance));
            g.scale = next;
            scale.setValue(next);
          } else if (g.scale > 1.01) {
            g.x = clampTranslate(g.baseX + gesture.dx, width, g.scale);
            g.y = clampTranslate(g.baseY + gesture.dy, height, g.scale);
            translateX.setValue(g.x);
            translateY.setValue(g.y);
          }
        },
        onPanResponderRelease: () => {
          g.startDistance = 0;
          if (g.scale <= 1.05) {
            animateTo(1, 0, 0);
          } else {
            animateTo(
              g.scale,
              clampTranslate(g.x, width, g.scale),
              clampTranslate(g.y, height, g.scale),
            );
          }
        },
        onPanResponderTerminationRequest: () => g.scale <= 1.01,
      }),
    // eslint-disable-next-line react-hooks/exhaustive-deps
    [width, height],
  );

  const handlePress = () => {
    const now = Date.now();
    if (now - g.lastTap < DOUBLE_TAP_MS) {
      g.lastTap = 0;
      if (g.scale > 1.01) animateTo(1, 0, 0);
      else animateTo(DOUBLE_TAP_SCALE, 0, 0);
    } else {
      g.lastTap = now;
    }
  };

  return (
    <Pressable onPress={handlePress} style={{ width, height }} accessibilityHint="Double-tap or pinch to zoom">
      <Animated.View
        {...responder.panHandlers}
        style={[
          styles.fill,
          { transform: [{ translateX }, { translateY }, { scale }] },
        ]}
      >
        <Image source={{ uri }} style={styles.fill} resizeMode={resizeMode} />
      </Animated.View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  fill: { width: '100%', height: '100%' },
});
