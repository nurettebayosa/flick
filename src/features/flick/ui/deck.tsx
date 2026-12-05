import * as Haptics from 'expo-haptics'
import { useCallback, useEffect } from 'react'
import { StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { Gesture, GestureDetector } from 'react-native-gesture-handler'
import Animated, {
  Easing,
  interpolate,
  ReduceMotion,
  type SharedValue,
  useAnimatedReaction,
  useAnimatedStyle,
  useSharedValue,
  withSpring,
  withTiming,
} from 'react-native-reanimated'
import { scheduleOnRN } from 'react-native-worklets'

import type { Card } from '../api'
import { C, R } from '../theme'
import { TokenCard } from './token-card'

export type SwipeDir = 'left' | 'right' | 'up'

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)
const SNAP = { duration: 400, dampingRatio: 0.8, reduceMotion: ReduceMotion.System }
const X_COMMIT = 110
const Y_COMMIT = -130

// A card stack: drag the top card right to watch, left to skip, up to buy.
// Distance OR velocity commits a swipe, so a short flick is enough.
export function Deck({
  cards,
  index,
  onSwipe,
  onTap,
  register,
}: {
  cards: Card[]
  index: number
  onSwipe: (dir: SwipeDir, card: Card) => void
  onTap: (card: Card) => void
  register?: (fling: (dir: SwipeDir) => void) => void
}) {
  const { width } = useWindowDimensions()
  const cardWidth = width - 32
  // 0 = top card at rest, 1 = top card fully dragged away. Drives the card behind it.
  const drag = useSharedValue(0)

  const nextStyle = useAnimatedStyle(() => {
    const p = drag.get()
    return { transform: [{ translateY: interpolate(p, [0, 1], [14, 0]) }, { scale: interpolate(p, [0, 1], [0.95, 1]) }] }
  })

  const top = cards[index]
  const next = cards[index + 1]
  const third = cards[index + 2]
  return (
    <View style={styles.wrap}>
      {third ? (
        <View key={third.mint} style={[styles.layer, styles.third]} pointerEvents="none">
          <TokenCard card={third} width={cardWidth} />
        </View>
      ) : null}
      {next ? (
        <Animated.View key={next.mint} style={[styles.layer, nextStyle]} pointerEvents="none">
          <TokenCard card={next} width={cardWidth} />
        </Animated.View>
      ) : null}
      {top ? (
        // Keyed by mint: each new top card mounts with its own position at zero, so there is no reset frame.
        <SwipeCard key={top.mint} card={top} width={width} cardWidth={cardWidth} drag={drag} onSwipe={onSwipe} onTap={onTap} register={register} />
      ) : null}
    </View>
  )
}

function SwipeCard({
  card,
  width,
  cardWidth,
  drag,
  onSwipe,
  onTap,
  register,
}: {
  card: Card
  width: number
  cardWidth: number
  drag: SharedValue<number>
  onSwipe: (dir: SwipeDir, card: Card) => void
  onTap: (card: Card) => void
  register?: (fling: (dir: SwipeDir) => void) => void
}) {
  const x = useSharedValue(0)
  const y = useSharedValue(0)

  // The card behind was at full size while this one flew in; ease it back into its resting place.
  useEffect(() => {
    drag.set(withTiming(0, { duration: 220, easing: EASE_OUT }))
  }, [drag])

  const commit = useCallback(
    (dir: SwipeDir) => {
      if (dir === 'right') void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      else void Haptics.impactAsync(dir === 'up' ? Haptics.ImpactFeedbackStyle.Medium : Haptics.ImpactFeedbackStyle.Light)
      onSwipe(dir, card)
    },
    [onSwipe, card],
  )

  const fling = useCallback(
    (dir: SwipeDir) => {
      if (dir === 'up') {
        commit('up')
        return
      }
      drag.set(withTiming(1, { duration: 220, easing: EASE_OUT }))
      x.set(
        withTiming((dir === 'right' ? 1 : -1) * width * 1.4, { duration: 220, easing: EASE_OUT }, (done) => {
          if (done) scheduleOnRN(commit, dir)
        }),
      )
    },
    [commit, drag, width, x],
  )

  useEffect(() => register?.(fling), [fling, register])

  // One selection tick when a drag crosses the commit line, so the finger feels the threshold.
  useAnimatedReaction(
    () => (Math.abs(x.get()) > X_COMMIT || y.get() < Y_COMMIT ? 1 : 0),
    (now, prev) => {
      if (prev !== null && now !== prev && now === 1) scheduleOnRN(Haptics.selectionAsync)
    },
  )

  const pan = Gesture.Pan()
    .onUpdate((e) => {
      x.set(e.translationX)
      // Only upward drags count; pulling down meets rubber-band resistance.
      y.set(e.translationY < 0 ? e.translationY : e.translationY * 0.25)
      drag.set(Math.min(1, Math.abs(e.translationX) / 160 + Math.max(0, -e.translationY) / 260))
    })
    .onEnd((e) => {
      const fly = (dir: 'left' | 'right') => {
        'worklet'
        drag.set(withTiming(1, { duration: 200, easing: EASE_OUT }))
        x.set(
          withTiming((dir === 'right' ? 1 : -1) * width * 1.4, { duration: 200, easing: EASE_OUT }, (done) => {
            if (done) scheduleOnRN(commit, dir)
          }),
        )
      }
      if (x.get() > X_COMMIT || e.velocityX > 900) fly('right')
      else if (x.get() < -X_COMMIT || e.velocityX < -900) fly('left')
      else {
        // Up opens the buy sheet and the card stays on top, so it springs home either way.
        const buy = y.get() < Y_COMMIT || e.velocityY < -1100
        x.set(withSpring(0, { ...SNAP, velocity: e.velocityX }))
        y.set(withSpring(0, { ...SNAP, velocity: e.velocityY }))
        drag.set(withSpring(0, SNAP))
        if (buy) scheduleOnRN(commit, 'up')
      }
    })

  // A tap opens the profile; Exclusive gives the drag first claim, so a swipe never also counts as a tap.
  const tap = Gesture.Tap()
    .maxDuration(250)
    .onEnd((_e, ok) => {
      if (ok) scheduleOnRN(onTap, card)
    })
  const gesture = Gesture.Exclusive(pan, tap)

  const style = useAnimatedStyle(() => ({
    transform: [
      { translateX: x.get() },
      { translateY: y.get() },
      { rotate: `${interpolate(x.get(), [-width, 0, width], [-12, 0, 12])}deg` },
    ],
  }))
  const watchTag = useAnimatedStyle(() => ({ opacity: interpolate(x.get(), [20, X_COMMIT], [0, 1], 'clamp') }))
  const skipTag = useAnimatedStyle(() => ({ opacity: interpolate(x.get(), [-X_COMMIT, -20], [1, 0], 'clamp') }))
  const buyTag = useAnimatedStyle(() => ({ opacity: interpolate(y.get(), [Y_COMMIT, -30], [1, 0], 'clamp') }))

  return (
    <GestureDetector gesture={gesture}>
      <Animated.View style={[styles.layer, style]}>
        <TokenCard card={card} width={cardWidth} />
        <Animated.View style={[styles.tag, styles.tagWatch, watchTag]} pointerEvents="none">
          <Text style={[styles.tagText, { color: C.honey }]}>WATCH</Text>
        </Animated.View>
        <Animated.View style={[styles.tag, styles.tagSkip, skipTag]} pointerEvents="none">
          <Text style={[styles.tagText, { color: C.down }]}>SKIP</Text>
        </Animated.View>
        <View style={styles.tagBuyRow} pointerEvents="none">
          <Animated.View style={[styles.tagBuy, buyTag]}>
            <Text style={[styles.tagText, { color: C.up }]}>BUY</Text>
          </Animated.View>
        </View>
      </Animated.View>
    </GestureDetector>
  )
}

const styles = StyleSheet.create({
  wrap: { flex: 1, alignItems: 'center' },
  layer: { position: 'absolute', top: 0, borderRadius: R.card },
  third: { transform: [{ translateY: 28 }, { scale: 0.9 }], opacity: 0.6 },
  tag: { position: 'absolute', borderWidth: 3, borderRadius: 12, paddingHorizontal: 12, paddingVertical: 4 },
  tagWatch: { top: 26, left: 22, borderColor: C.honey, transform: [{ rotate: '-12deg' }] },
  tagSkip: { top: 26, right: 22, borderColor: C.down, transform: [{ rotate: '12deg' }] },
  tagBuyRow: { position: 'absolute', left: 0, right: 0, bottom: 96, alignItems: 'center' },
  tagBuy: {
    borderWidth: 3,
    borderRadius: 12,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderColor: C.up,
    backgroundColor: 'rgba(14,14,17,0.85)',
  },
  tagText: { fontSize: 26, fontWeight: '900', letterSpacing: 2 },
})
