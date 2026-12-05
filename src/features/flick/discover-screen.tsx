import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import type { Address } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import { useRouter } from 'expo-router'
import { useCallback, useEffect, useMemo, useRef, useState } from 'react'
import { ActivityIndicator, StyleSheet, Text, View } from 'react-native'
import Animated, { FadeIn, FadeOut, ReduceMotion } from 'react-native-reanimated'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useGetPrimarySkrDomain } from '@/features/wallet/data-access/use-get-primary-skr-domain'
import { useDeck, usePrices, type Card } from './api'
import { $coached, $prefs, activeFilterCount, markCoached, passes } from './prefs'
import { C, R } from './theme'
import { BuySheet } from './ui/buy-sheet'
import { Coach } from './ui/coach'
import { Deck, type SwipeDir } from './ui/deck'
import { MatchModal, type Match } from './ui/match-modal'
import { PrefsSheet } from './ui/prefs-sheet'
import { PressScale } from './ui/press-scale'
import { ShareHost } from './ui/share-card'
import { TokenProfile } from './ui/token-profile'
import { $watchlist, markMatched, MATCH_PCT, watch, type Watched } from './watchlist'

export function DiscoverScreen() {
  const insets = useSafeAreaInsets()
  const router = useRouter()
  const deck = useDeck()
  const prefs = useStore($prefs)
  const coached = useStore($coached)
  const watched = useStore($watchlist)
  // Swiped mints, newest last. The deck is "everything that passes the filters and is not swiped yet",
  // so changing a filter never loses your place and Undo is just a pop.
  const [seen, setSeen] = useState<string[]>([])
  const [buying, setBuying] = useState<Card | null>(null)
  const [profile, setProfile] = useState<Card | null>(null)
  const [prefsOpen, setPrefsOpen] = useState(false)
  const [toast, setToast] = useState<string | null>(null)
  const flingRef = useRef<((d: SwipeDir) => void) | null>(null)
  const toastTimer = useRef<ReturnType<typeof setTimeout> | null>(null)

  const all = useMemo(() => {
    const ids = new Set<string>()
    const out: Card[] = []
    for (const p of deck.data?.pages ?? []) {
      for (const c of p.cards) {
        if (ids.has(c.mint)) continue
        ids.add(c.mint)
        out.push(c)
      }
    }
    return out
  }, [deck.data])
  const matching = useMemo(() => all.filter((c) => passes(c, prefs)), [all, prefs])
  const cards = useMemo(() => {
    const s = new Set(seen)
    return matching.filter((c) => !s.has(c.mint))
  }, [matching, seen])

  // Keep a few cards in hand: when the stack runs low, pull the next page.
  const { hasNextPage, isFetchingNextPage, isPending, fetchNextPage } = deck
  useEffect(() => {
    if (cards.length < 5 && hasNextPage && !isFetchingNextPage && !isPending) void fetchNextPage()
  }, [cards.length, hasNextPage, isFetchingNextPage, isPending, fetchNextPage])

  // Matches: a watched token up MATCH_PCT since it was saved, not celebrated yet. Derived, not stored in state.
  const pending = watched.filter((w) => !w.matchedAt).slice(0, 30)
  const prices = usePrices(pending.map((w) => w.mint))
  const match = findMatch(pending, prices.data)

  const say = useCallback((msg: string) => {
    if (toastTimer.current) clearTimeout(toastTimer.current)
    setToast(msg)
    toastTimer.current = setTimeout(() => setToast(null), 1600)
  }, [])

  const onSwipe = useCallback(
    (dir: SwipeDir, card: Card) => {
      if (!coached) markCoached()
      if (dir === 'up') {
        setBuying(card)
        return
      }
      if (dir === 'right') {
        watch(card)
        say(`${card.symbol} added to Watchlist`)
      }
      setSeen((s) => [...s, card.mint])
    },
    [coached, say],
  )

  const register = useCallback((f: (d: SwipeDir) => void) => {
    flingRef.current = f
  }, [])

  const top = cards[0]
  const filters = activeFilterCount(prefs)

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <View style={{ flex: 1 }}>
          <Text style={styles.brand}>Flick</Text>
          <Text style={styles.tagline}>Trending Solana tokens, one swipe at a time</Text>
        </View>
        <WalletChip />
        <PressScale accessibilityLabel="Filters" style={styles.filterBtn} onPress={() => setPrefsOpen(true)}>
          <Ionicons name="options-outline" size={20} color={C.text} />
          {filters ? (
            <View style={styles.badge}>
              <Text style={styles.badgeText}>{filters}</Text>
            </View>
          ) : null}
        </PressScale>
      </View>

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
          isFetchingNextPage ? (
            <Centered>
              <ActivityIndicator color={C.honey} />
            </Centered>
          ) : filters && !matching.length ? (
            <Centered>
              <Ionicons name="funnel-outline" size={40} color={C.honey} />
              <Text style={styles.emptyTitle}>Nobody fits your filters</Text>
              <Text style={styles.mute}>None of the {all.length} trending tokens pass them right now.</Text>
              <PressScale style={styles.retry} onPress={() => setPrefsOpen(true)}>
                <Text style={styles.retryText}>Loosen filters</Text>
              </PressScale>
            </Centered>
          ) : (
            <Centered>
              <Ionicons name="checkmark-done-circle-outline" size={44} color={C.honey} />
              <Text style={styles.emptyTitle}>You’re all caught up</Text>
              <Text style={styles.mute}>New trending tokens land every few minutes.</Text>
              <PressScale
                style={styles.retry}
                onPress={() => {
                  setSeen([])
                  void deck.refetch()
                }}
              >
                <Text style={styles.retryText}>Refresh the deck</Text>
              </PressScale>
            </Centered>
          )
        ) : (
          <>
            <Deck cards={cards} index={0} onSwipe={onSwipe} onTap={setProfile} register={register} />
            {!coached ? <Coach onDone={markCoached} /> : null}
          </>
        )}
      </View>

      <View style={styles.actions}>
        <RoundButton
          icon="arrow-undo"
          size={48}
          color={C.mute}
          label="Undo"
          disabled={!seen.length}
          onPress={() => setSeen((s) => s.slice(0, -1))}
        />
        <RoundButton icon="close" size={64} color={C.down} label="Skip" disabled={!top} onPress={() => flingRef.current?.('left')} />
        <RoundButton icon="flash" size={72} color={C.up} label="Buy" filled disabled={!top} onPress={() => top && setBuying(top)} />
        <RoundButton icon="star" size={64} color={C.honey} label="Watch" disabled={!top} onPress={() => flingRef.current?.('right')} />
        <View style={styles.counter}>
          <Text style={styles.counterNum}>{cards.length}</Text>
          <Text style={styles.counterLabel}>left</Text>
        </View>
      </View>

      {toast ? (
        <Animated.View
          entering={FadeIn.duration(160).reduceMotion(ReduceMotion.System)}
          exiting={FadeOut.duration(160)}
          style={[styles.toast, { top: insets.top + 64 }]}
          pointerEvents="none"
        >
          <Ionicons name="star" size={14} color={C.honey} />
          <Text style={styles.toastText}>{toast}</Text>
        </Animated.View>
      ) : null}

      <TokenProfile
        card={profile}
        onClose={() => setProfile(null)}
        onBuy={(c) => {
          setProfile(null)
          setBuying(c)
        }}
      />
      <BuySheet card={buying} onClose={() => setBuying(null)} />
      <PrefsSheet open={prefsOpen} onClose={() => setPrefsOpen(false)} matching={matching.length} />
      <MatchModal
        match={match}
        onClose={() => match && markMatched(match.w.mint)}
        onOpen={(m) => {
          markMatched(m.w.mint)
          router.navigate('/watchlist')
        }}
      />
      <ShareHost />
    </View>
  )
}

function findMatch(pending: Watched[], now: Record<string, { price_usd: number }> | undefined): Match | null {
  for (const w of pending) {
    const p = now?.[w.mint]?.price_usd
    if (!p || !w.addedPrice) continue
    const gain = ((p - w.addedPrice) / w.addedPrice) * 100
    if (gain >= MATCH_PCT) return { w, now: p, gain }
  }
  return null
}

function WalletChip() {
  const { account } = useMobileWallet()
  if (!account) return null
  return <WalletLabel address={account.address} />
}

function WalletLabel({ address }: { address: Address }) {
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
  header: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingHorizontal: 20, marginBottom: 14 },
  brand: { color: C.honey, fontSize: 30, fontWeight: '900', letterSpacing: -1 },
  tagline: { color: C.mute, fontSize: 13 },
  filterBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  badge: {
    position: 'absolute',
    top: 2,
    right: 2,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    backgroundColor: C.honey,
    alignItems: 'center',
    justifyContent: 'center',
    paddingHorizontal: 4,
  },
  badgeText: { color: C.bg, fontSize: 11, fontWeight: '900' },
  walletChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 130,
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
  actions: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 14, paddingTop: 10, paddingBottom: 12 },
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
