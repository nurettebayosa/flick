import type { ReactNode } from 'react'
import { Pressable, type PressableProps, type StyleProp, type ViewStyle } from 'react-native'
import Animated, { Easing, useAnimatedStyle, useSharedValue, withTiming } from 'react-native-reanimated'

const AnimatedPressable = Animated.createAnimatedComponent(Pressable)
const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)

// Feedback on press-in (scale 0.97, 120ms), commit on release. Used by every tappable in Flick.
export function PressScale({
  children,
  style,
  ...rest
}: Omit<PressableProps, 'style' | 'children'> & { style?: StyleProp<ViewStyle>; children: ReactNode }) {
  const s = useSharedValue(1)
  const a = useAnimatedStyle(() => ({ transform: [{ scale: s.get() }] }))
  return (
    <AnimatedPressable
      accessibilityRole="button"
      hitSlop={6}
      pressRetentionOffset={12}
      onPressIn={() => s.set(withTiming(0.97, { duration: 120, easing: EASE_OUT }))}
      onPressOut={() => s.set(withTiming(1, { duration: 160, easing: EASE_OUT }))}
      style={[style, a]}
      {...rest}
    >
      {children}
    </AnimatedPressable>
  )
}
