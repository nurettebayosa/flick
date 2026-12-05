import Ionicons from '@expo/vector-icons/Ionicons'
import * as Haptics from 'expo-haptics'
import { useEffect } from 'react'
import { Image, Modal, StyleSheet, Text, View } from 'react-native'
import Animated, { Easing, FadeIn, ReduceMotion, useAnimatedStyle, useReducedMotion, useSharedValue, withDelay, withTiming } from 'react-native-reanimated'

import { C, pct, price, R } from '../theme'
import type { Watched } from '../watchlist'
import { PressScale } from './press-scale'

const EASE_OUT = Easing.bezier(0.23, 1, 0.32, 1)

export type Match = { w: Watched; now: number; gain: number }

// Rare moment, so it gets the delight budget: two badges meet in the middle, then the copy fades up.
export function MatchModal({ match, onClose, onOpen }: { match: Match | null; onClose: () => void; onOpen: (m: Match) => void }) {
  const reduced = useReducedMotion()
  const meet = useSharedValue(0)

  useEffect(() => {
    if (!match) return
    meet.set(0)
    meet.set(withDelay(80, withTiming(1, { duration: 520, easing: EASE_OUT, reduceMotion: ReduceMotion.System })))
    void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
  }, [match, meet])

  const left = useAnimatedStyle(() => ({
    opacity: meet.get(),
    transform: [{ translateX: reduced ? 0 : (1 - meet.get()) * -70 }, { rotate: `${(1 - meet.get()) * -10 - 6}deg` }],
  }))
  const right = useAnimatedStyle(() => ({
    opacity: meet.get(),
    transform: [{ translateX: reduced ? 0 : (1 - meet.get()) * 70 }, { rotate: `${(1 - meet.get()) * 10 + 6}deg` }],
  }))

  if (!match) return null
  const { w } = match
  return (
    <Modal visible transparent animationType="fade" onRequestClose={onClose} statusBarTranslucent>
      <View style={styles.scrim}>
        <Text style={styles.title}>It’s a Match!</Text>
        <Text style={styles.sub}>
          {w.symbol} is up {pct(match.gain)} since you swiped right on it.
        </Text>

        <View style={styles.pair}>
          <Animated.View style={[styles.badge, left]}>
            {w.image?.startsWith('http') ? (
              <Image source={{ uri: w.image }} style={styles.badgeImg} />
            ) : (
              <Text style={styles.badgeLetter}>{w.symbol.slice(0, 1)}</Text>
            )}
          </Animated.View>
          <Animated.View style={[styles.badge, styles.badgeStar, right]}>
            <Ionicons name="star" size={54} color={C.bg} />
          </Animated.View>
        </View>

        <Animated.View entering={FadeIn.delay(380).duration(260)} style={styles.prices}>
          <View style={styles.priceCol}>
            <Text style={styles.priceLabel}>When you swiped</Text>
            <Text style={styles.priceVal}>{price(w.addedPrice)}</Text>
          </View>
          <Ionicons name="arrow-forward" size={18} color={C.mute} />
          <View style={styles.priceCol}>
            <Text style={styles.priceLabel}>Now</Text>
            <Text style={[styles.priceVal, { color: C.up }]}>{price(match.now)}</Text>
          </View>
        </Animated.View>

        <View style={styles.actions}>
          <PressScale style={[styles.btn, styles.btnMain]} onPress={() => onOpen(match)}>
            <Text style={[styles.btnText, { color: C.bg }]}>See your matches</Text>
          </PressScale>
          <PressScale style={styles.btn} onPress={onClose}>
            <Text style={styles.btnText}>Keep swiping</Text>
          </PressScale>
        </View>
        <Text style={styles.fine}>Past moves don’t predict the next one.</Text>
      </View>
    </Modal>
  )
}

const styles = StyleSheet.create({
  scrim: { flex: 1, backgroundColor: 'rgba(14,14,17,0.96)', alignItems: 'center', justifyContent: 'center', padding: 28, gap: 18 },
  title: { color: C.honey, fontSize: 46, fontWeight: '900', fontStyle: 'italic', letterSpacing: -1.5, textAlign: 'center' },
  sub: { color: C.text, fontSize: 16, textAlign: 'center', lineHeight: 22 },
  pair: { flexDirection: 'row', marginVertical: 18 },
  badge: {
    width: 120,
    height: 120,
    borderRadius: 60,
    borderWidth: 4,
    borderColor: C.text,
    backgroundColor: C.raised,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
    marginHorizontal: -10,
  },
  badgeStar: { backgroundColor: C.honey },
  badgeImg: { width: '100%', height: '100%' },
  badgeLetter: { color: C.honey, fontSize: 48, fontWeight: '900' },
  prices: { flexDirection: 'row', alignItems: 'center', gap: 16 },
  priceCol: { alignItems: 'center' },
  priceLabel: { color: C.mute, fontSize: 12 },
  priceVal: { color: C.text, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  actions: { alignSelf: 'stretch', gap: 10, marginTop: 16 },
  btn: { height: 54, borderRadius: R.chip, borderWidth: 1.5, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  btnMain: { backgroundColor: C.honey, borderColor: C.honey },
  btnText: { color: C.text, fontSize: 16, fontWeight: '800' },
  fine: { color: C.faint, fontSize: 12 },
})
