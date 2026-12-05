import Ionicons from '@expo/vector-icons/Ionicons'
import { useEffect } from 'react'
import { Pressable, StyleSheet, Text, View } from 'react-native'
import Animated, {
  cancelAnimation,
  Easing,
  FadeOut,
  useAnimatedStyle,
  useReducedMotion,
  useSharedValue,
  withRepeat,
  withSequence,
  withTiming,
} from 'react-native-reanimated'

import { C, R } from '../theme'

const EASE = Easing.bezier(0.77, 0, 0.175, 1)

// First-run explanation: a hand drags right, then left, then up, over the deck. Gone after one tap or swipe.
export function Coach({ onDone }: { onDone: () => void }) {
  const reduced = useReducedMotion()
  const x = useSharedValue(0)
  const y = useSharedValue(0)

  useEffect(() => {
    if (reduced) return
    const move = (to: number) => withTiming(to, { duration: 520, easing: EASE })
    const rest = (ms: number) => withTiming(0, { duration: ms, easing: EASE })
    x.set(withRepeat(withSequence(move(90), rest(420), move(-90), rest(420), withTiming(0, { duration: 1240 })), -1))
    y.set(withRepeat(withSequence(withTiming(0, { duration: 1880 }), move(-110), rest(420)), -1))
    return () => {
      cancelAnimation(x)
      cancelAnimation(y)
    }
  }, [reduced, x, y])

  const hand = useAnimatedStyle(() => ({
    transform: [{ translateX: x.get() }, { translateY: y.get() }, { rotate: `${x.get() / 9}deg` }],
  }))

  return (
    <Animated.View exiting={FadeOut.duration(180)} style={styles.wrap}>
      <Pressable style={styles.fill} onPress={onDone} accessibilityLabel="Got it, hide the tips">
        <View style={styles.center}>
          <Animated.View style={hand}>
            <Ionicons name="hand-left" size={64} color={C.text} />
          </Animated.View>
        </View>
        <View style={styles.legend}>
          <Row icon="star" color={C.honey} text="Swipe right to watch" />
          <Row icon="close" color={C.down} text="Swipe left to skip" />
          <Row icon="flash" color={C.up} text="Swipe up to buy" />
          <Row icon="expand" color={C.text} text="Tap the card for the full profile" />
        </View>
        <Text style={styles.tap}>Tap anywhere to start</Text>
      </Pressable>
    </Animated.View>
  )
}

function Row({ icon, color, text }: { icon: keyof typeof Ionicons.glyphMap; color: string; text: string }) {
  return (
    <View style={styles.row}>
      <View style={[styles.dot, { borderColor: color }]}>
        <Ionicons name={icon} size={14} color={color} />
      </View>
      <Text style={styles.rowText}>{text}</Text>
    </View>
  )
}

const styles = StyleSheet.create({
  wrap: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(14,14,17,0.82)', borderRadius: R.card, zIndex: 10 },
  fill: { flex: 1, justifyContent: 'center', alignItems: 'center', gap: 28, padding: 24 },
  center: { height: 160, justifyContent: 'center', alignItems: 'center' },
  legend: { gap: 12, alignSelf: 'stretch', backgroundColor: C.card, borderRadius: 22, padding: 18 },
  row: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  dot: { width: 30, height: 30, borderRadius: 15, borderWidth: 1.5, alignItems: 'center', justifyContent: 'center' },
  rowText: { color: C.text, fontSize: 15, fontWeight: '600' },
  tap: { color: C.mute, fontSize: 13 },
})
