import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useDeck, type Card } from './api'
import { C, R } from './theme'
import { BuySheet } from './ui/buy-sheet'
import { Deck, type SwipeDir } from './ui/deck'
import { PressScale } from './ui/press-scale'
import { $watchlist, watch } from './watchlist'

export function DiscoverScreen() {
  const insets = useSafeAreaInsets()
  const deck = useDeck()
  const watched = useStore($watchlist)
  const [index, setIndex] = useState(0)
  const [history, setHistory] = useState<number[]>([])
  const [buying, setBuying] = useState<Card | null>(null)
  const [toast, setToast] = useState<string | null>(null)
  const flingRef = useRef<((d: SwipeDir) => void) | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const cards = useMemo(() => {
    const seen = new Set<string>()
    const out: Card[] = []
    for (const p of deck.data?.pages ?? []) {
      for (const c of p.cards) {
        if (seen.has(c.mint)) continue
        seen.add(c.mint)
        out.push(c)
      }
    }
    return out
  }, [deck.data])

  // Prefetch the next page while there are still a few cards left, so the stack never runs dry.
  useEffect(() => {
    if (cards.length - index < 5 && deck.hasNextPage && !deck.isFetchingNextPage) void deck.fetchNextPage()
  }, [cards.length, index, deck])

  const say = useCallback((msg: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast(msg)
    toastTimer.current = setTimeout(() => setToast(null), 1600)
  }, [])

  const onSwipe = useCallback(
    (dir: SwipeDir, card: Card) => {
      if (dir === 'up') {
        setBuying(card)
        return
      }
      if (dir === 'right') {
        watch(card)
        say(`${card.symbol} added to Watchlist`)
      }
      setHistory((h) => [...h, index])
      setIndex((i) => i + 1)
    },
    [index, say],
  )

  const register = useCallback((f: (d: SwipeDir) => void) => {
    flingRef.current = f
  }, [])

  const top = cards[index]
  const remaining = Math.max(0, cards.length - index)

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <Header watchCount={watched.length} />

      <View style={styles.deckArea}>
        {deck.isPending ? (
          <Centered>
            <ActivityIndicator color={C.honey} size="large" />
            <Text style={styles.mute}>Finding today’s movers…</Text>
          </Centered>
        ) : deck.isError ? (
          <Centered>
            <Ionicons name="cloud-offline-outline" size={40} color={C.mute} />
            <Text style={styles.emptyTitle}>Can’t reach the market</Text>
            <Text style={styles.mute}>Check your connection and try again.</Text>
            <PressScale style={styles.retry} onPress={() => deck.refetch()}>
              <Text style={styles.retryText}>Try again</Text>
            </PressScale>
          </Centered>
        ) : !top ? (
          <Centered>
            <Ionicons name="checkmark-done-circle-outline" size={44} color={C.honey} />
            <Text style={styles.emptyTitle}>You’re all caught up</Text>
            <Text style={styles.mute}>New trending tokens land every few minutes.</Text>
            <PressScale
              style={styles.retry}
              onPress={() => {
                setIndex(0)
                setHistory([])
                void deck.refetch()
              }}
            >
              <Text style={styles.retryText}>Refresh the deck</Text>
            </PressScale>
          </Centered>
        ) : (
          <Deck cards={cards} index={index} onSwipe={onSwipe} register={register} />
        )}
      </View>

      <View style={[styles.actions, { paddingBottom: 12 }]}>
        <RoundButton
          icon="arrow-undo"
          size={48}
          color={C.mute}
          label="Undo"
          disabled={!history.length}
          onPress={() => {
            setIndex(history[history.length - 1] ?? 0)
            setHistory((h) => h.slice(0, -1))
          }}
        />
        <RoundButton icon="close" size={64} color={C.down} label="Skip" disabled={!top} onPress={() => flingRef.current?.('left')} />
        <RoundButton icon="flash" size={72} color={C.up} label="Buy" filled disabled={!top} onPress={() => top && setBuying(top)} />
        <RoundButton icon="star" size={64} color={C.honey} label="Watch" disabled={!top} onPress={() => flingRef.current?.('right')} />
        <View style={styles.counter}>
          <Text style={styles.counterNum}>{remaining}</Text>
          <Text style={styles.counterLabel}>left</Text>
        </View>
      </View>

      {toast ? (
        <Animated.View
          entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(160)}
          style={[styles.toast, { top: insets.top + 60 }]}
          pointerEvents="none"
        >
          <Ionicons name="star" size={14} color={C.honey} />
          <Text style={styles.toastText}>{toast}</Text>
        </Animated.View>
      ) : null}

      <BuySheet card={buying} onClose={() => setBuying(null)} />
    </View>
  )
}

function Header({ watchCount }: { watchCount: number }) {
  const { account } = useMobileWallet()
  return (
    <View style={styles.header}>
      <View>
        <Text style={styles.brand}>Flick</Text>
        <Text style={styles.tagline}>Trending Solana tokens, one swipe at a time</Text>
      </View>
      {account ? <WalletChip address={account.address} /> : <Text style={styles.mute}>{watchCount} watched</Text>}
    </View>
  )
}

function WalletChip({ address }: { address: Address }) {
  const domain = useGetPrimarySkrDomain(address)
  const label = domain.data ? `${domain.data}.skr` : `${address.slice(0, 4)}…${address.slice(-4)}`
  return (
    <View style={styles.walletChip}>
      <View style={styles.dot} />
      <Text style={styles.walletText} numberOfLines={1}>
        {label}
      </Text>
    </View>
  )
}

function RoundButton({
  icon,
  size,
  color,
  label,
  filled,
  disabled,
  onPress,
}: {
  icon: keyof typeof Ionicons.glyphMap
  size: number
  color: string
  label: string
  filled?: boolean
  disabled?: boolean
  onPress: () => void
}) {
  return (
    <PressScale
      accessibilityLabel={label}
      disabled={disabled}
      onPress={onPress}
      style={[
        styles.round,
        { width: size, height: size, borderRadius: size / 2, borderColor: color },
        filled && { backgroundColor: color },
        disabled && { opacity: 0.35 },
      ]}
    >
      <Ionicons name={icon} size={size * 0.42} color={filled ? C.bg : color} />
    </PressScale>
  )
}

function Centered({ children }: { children: React.ReactNode }) {
  return <View style={styles.centered}>{children}</View>
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', paddingHorizontal: 20, marginBottom: 14 },
  brand: { color: C.honey, fontSize: 30, fontWeight: '900', letterSpacing: -1 },
  tagline: { color: C.mute, fontSize: 13 },
  walletChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 150,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: R.chip,
    backgroundColor: C.raised,
  },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: C.up },
  walletText: { color: C.text, fontSize: 13, fontWeight: '700' },
  deckArea: { flex: 1 },
  centered: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
  emptyTitle: { color: C.text, fontSize: 20, fontWeight: '800', textAlign: 'center' },
  mute: { color: C.mute, fontSize: 14, textAlign: 'center' },
  retry: { marginTop: 8, paddingHorizontal: 20, paddingVertical: 12, borderRadius: R.chip, backgroundColor: C.honey },
  retryText: { color: C.bg, fontWeight: '800' },
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingTop: 10 },
  round: { alignItems: 'center', justifyContent: 'center', borderWidth: 2, backgroundColor: C.card },
  counter: { width: 48, alignItems: 'center' },
  counterNum: { color: C.text, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  counterLabel: { color: C.faint, fontSize: 11 },
  toast: {
    position: 'absolute',
    alignSelf: 'center',
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    paddingHorizontal: 14,
    paddingVertical: 9,
    borderRadius: R.chip,
    backgroundColor: C.raised,
    borderWidth: 1,
    borderColor: C.line,
  },
  toastText: { color: C.text, fontSize: 13, fontWeight: '700' },
})
