import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import * as Haptics from 'expo-haptics'
import { useMemo, useState } from 'react'
import { FlatList, Image, RefreshControl, StyleSheet, Text, TextInput, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { usePrices } from './api'
import { age, C, pct, price, R } from './theme'
import { PressScale } from './ui/press-scale'
import { $watchlist, unwatch, type Watched } from './watchlist'

const PAGE = 20

export function WatchlistScreen() {
  const insets = useSafeAreaInsets()
  const list = useStore($watchlist)
  const [q, setQ] = useState('')
  const [shown, setShown] = useState(PAGE)

  const filtered = useMemo(() => {
    const s = q.trim().toLowerCase()
    return s ? list.filter((w) => w.symbol.toLowerCase().includes(s) || w.name.toLowerCase().includes(s)) : list
  }, [list, q])
  const page = filtered.slice(0, shown)
  // Prices only for the rows on screen; the API takes up to 30 mints per call.
  const prices = usePrices(page.slice(0, 30).map((w) => w.mint))

  return (
    <View style={[styles.screen, { paddingTop: insets.top + 8 }]}>
      <View style={styles.header}>
        <Text style={styles.title}>Watchlist</Text>
        <Text style={styles.count}>{list.length}</Text>
      </View>

      {list.length > 6 ? (
        <View style={styles.search}>
          <Ionicons name="search" size={16} color={C.mute} />
          <TextInput
            value={q}
            onChangeText={(t) => {
              setQ(t)
              setShown(PAGE)
            }}
            placeholder="Search by symbol or name"
            placeholderTextColor={C.faint}
            style={styles.searchInput}
            autoCorrect={false}
            autoCapitalize="none"
          />
        </View>
      ) : null}

      <FlatList
        data={page}
        keyExtractor={(w) => w.mint}
        contentContainerStyle={[styles.listPad, !page.length && { flex: 1 }]}
        onEndReached={() => shown < filtered.length && setShown((n) => n + PAGE)}
        onEndReachedThreshold={0.4}
        refreshControl={<RefreshControl refreshing={prices.isRefetching} onRefresh={() => void prices.refetch()} tintColor={C.honey} colors={[C.honey]} />}
        ItemSeparatorComponent={() => <View style={{ height: 10 }} />}
        ListEmptyComponent={
          <View style={styles.empty}>
            <Ionicons name="star-outline" size={44} color={C.honey} />
            <Text style={styles.emptyTitle}>{q ? 'No match' : 'Nothing here yet'}</Text>
            <Text style={styles.mute}>{q ? 'Try another symbol.' : 'Swipe a card right on Discover to keep an eye on it.'}</Text>
          </View>
        }
        renderItem={({ item }) => <Row w={item} now={prices.data?.[item.mint]?.price_usd} />}
      />
    </View>
  )
}

function Row({ w, now }: { w: Watched; now?: number }) {
  const change = now && w.addedPrice ? ((now - w.addedPrice) / w.addedPrice) * 100 : null
  const up = (change ?? 0) >= 0
  return (
    <View style={styles.row}>
      {w.image?.startsWith('http') ? (
        <Image source={{ uri: w.image }} style={styles.logo} />
      ) : (
        <View style={[styles.logo, styles.logoEmpty]}>
          <Text style={styles.logoLetter}>{w.symbol.slice(0, 1)}</Text>
        </View>
      )}
      <View style={{ flex: 1 }}>
        <View style={styles.symRow}>
          <Text style={styles.symbol} numberOfLines={1}>
            {w.symbol}
          </Text>
          {w.matchedAt ? (
            <View style={styles.matchTag}>
              <Ionicons name="heart" size={10} color={C.bg} />
              <Text style={styles.matchText}>MATCH</Text>
            </View>
          ) : null}
        </View>
        <Text style={styles.sub} numberOfLines={1}>
          Added {age(new Date(w.addedAt).toISOString())} ago at {price(w.addedPrice)}
        </Text>
      </View>
      <View style={styles.right}>
        <Text style={styles.price}>{now ? price(now) : '…'}</Text>
        {change != null ? (
          <Text style={[styles.change, { color: up ? C.up : C.down }]}>{pct(change)}</Text>
        ) : (
          <Text style={styles.sub}>since added</Text>
        )}
      </View>
      <PressScale
        accessibilityLabel={`Remove ${w.symbol}`}
        style={styles.remove}
        onPress={() => {
          void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
          unwatch(w.mint)
        }}
      >
        <Ionicons name="close" size={16} color={C.mute} />
      </PressScale>
    </View>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  header: { flexDirection: 'row', alignItems: 'baseline', gap: 10, paddingHorizontal: 20, marginBottom: 12 },
  title: { color: C.text, fontSize: 30, fontWeight: '900', letterSpacing: -1 },
  count: { color: C.honey, fontSize: 18, fontWeight: '800', fontVariant: ['tabular-nums'] },
  search: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    marginHorizontal: 16,
    marginBottom: 12,
    paddingHorizontal: 14,
    height: 44,
    borderRadius: R.chip,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  searchInput: { flex: 1, color: C.text, fontSize: 15 },
  listPad: { paddingHorizontal: 16, paddingBottom: 24 },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    padding: 14,
    borderRadius: 22,
    backgroundColor: C.card,
    borderWidth: 1,
    borderColor: C.line,
  },
  logo: { width: 42, height: 42, borderRadius: 13, backgroundColor: C.raised },
  logoEmpty: { alignItems: 'center', justifyContent: 'center' },
  logoLetter: { color: C.honey, fontSize: 18, fontWeight: '700' },
  symbol: { color: C.text, fontSize: 17, fontWeight: '800', flexShrink: 1 },
  symRow: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  matchTag: { flexDirection: 'row', alignItems: 'center', gap: 3, backgroundColor: C.honey, borderRadius: 999, paddingHorizontal: 6, paddingVertical: 2 },
  matchText: { color: C.bg, fontSize: 10, fontWeight: '900', letterSpacing: 0.5 },
  sub: { color: C.mute, fontSize: 12 },
  right: { alignItems: 'flex-end' },
  price: { color: C.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  change: { fontSize: 13, fontWeight: '800', fontVariant: ['tabular-nums'] },
  remove: { width: 30, height: 30, borderRadius: 15, alignItems: 'center', justifyContent: 'center', backgroundColor: C.raised },
  empty: { flex: 1, alignItems: 'center', justifyContent: 'center', gap: 10, paddingHorizontal: 32 },
  emptyTitle: { color: C.text, fontSize: 20, fontWeight: '800' },
  mute: { color: C.mute, fontSize: 14, textAlign: 'center' },
})
