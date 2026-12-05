import Ionicons from '@expo/vector-icons/Ionicons'
import { useStore } from '@nanostores/react'
import * as Haptics from 'expo-haptics'
import { useState } from 'react'
import { ActivityIndicator, Image, Linking, Modal, ScrollView, StyleSheet, Text, useWindowDimensions, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { useToken, type Card, type Timeframe } from '../api'
import { age, C, pct, price, R, usd } from '../theme'
import { $watchlist, unwatch, watch } from '../watchlist'
import { PressScale } from './press-scale'
import { shareCard } from './share-card'
import { Sparkline } from './sparkline'

const TFS: Timeframe[] = ['1h', '6h', '24h', '7d']
const SPLIT_LABEL: Record<string, string> = { top_10: 'Top 10', '11_20': '11–20', '21_40': '21–40', rest: 'Everyone else' }
const SPLIT_COLOR: Record<string, string> = { top_10: C.down, '11_20': C.warn, '21_40': C.honey, rest: C.up }

// A token's full profile: what you would read before swiping on someone.
export function TokenProfile({ card, onClose, onBuy }: { card: Card | null; onClose: () => void; onBuy: (c: Card) => void }) {
  const insets = useSafeAreaInsets()
  const { width } = useWindowDimensions()
  const [tf, setTf] = useState<Timeframe>('24h')
  const q = useToken(card?.mint, card?.pool, tf)
  const watched = useStore($watchlist).some((w) => w.mint === card?.mint)
  if (!card) return null

  const series = q.data?.chart.map((b) => b[1]) ?? card.sparkline
  const first = series[0]
  const last = series[series.length - 1]
  const tfChange = first ? ((last - first) / first) * 100 : 0
  const up = tfChange >= 0
  const p = q.data
  const s = p?.safety ?? card.safety

  return (
    <Modal visible animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <View style={[styles.screen, { paddingTop: insets.top + 6 }]}>
        <View style={styles.topBar}>
          <PressScale accessibilityLabel="Close profile" style={styles.iconBtn} onPress={onClose}>
            <Ionicons name="chevron-down" size={22} color={C.text} />
          </PressScale>
          <PressScale accessibilityLabel="Share this token" style={styles.iconBtn} onPress={() => shareCard(card)}>
            <Ionicons name="share-outline" size={20} color={C.text} />
          </PressScale>
        </View>

        <ScrollView contentContainerStyle={[styles.body, { paddingBottom: insets.bottom + 110 }]} showsVerticalScrollIndicator={false}>
          <View style={styles.head}>
            {card.image?.startsWith('http') ? (
              <Image source={{ uri: card.image }} style={styles.logo} />
            ) : (
              <View style={[styles.logo, styles.logoEmpty]}>
                <Text style={styles.logoLetter}>{card.symbol.slice(0, 1)}</Text>
              </View>
            )}
            <View style={{ flex: 1 }}>
              <Text style={styles.symbol}>{card.symbol}</Text>
              <Text style={styles.mute} numberOfLines={1}>
                {card.name} · {age(card.pool_created_at)} old · {card.dex}
              </Text>
            </View>
          </View>

          <Text style={styles.price} adjustsFontSizeToFit numberOfLines={1}>
            {price(card.price_usd)}
          </Text>
          <Text style={[styles.tfChange, { color: up ? C.up : C.down }]}>
            {pct(tfChange)} <Text style={styles.mute}>in {tf}</Text>
          </Text>

          <View style={styles.chart}>
            {series.length > 1 ? (
              <Sparkline data={series} width={width - 40} height={190} color={up ? C.up : C.down} />
            ) : (
              <View style={styles.chartEmpty}>
                <Text style={styles.mute}>No trades in this window</Text>
              </View>
            )}
            {q.isFetching ? <ActivityIndicator style={styles.chartSpin} color={C.mute} size="small" /> : null}
          </View>

          <View style={styles.seg} accessibilityRole="tablist">
            {TFS.map((t) => {
              const on = t === tf
              return (
                <PressScale
                  key={t}
                  accessibilityRole="tab"
                  accessibilityState={{ selected: on }}
                  style={[styles.segItem, on && styles.segOn]}
                  onPress={() => {
                    if (on) return
                    void Haptics.selectionAsync()
                    setTf(t)
                  }}
                >
                  <Text style={[styles.segText, on && styles.segTextOn]}>{t.toUpperCase()}</Text>
                </PressScale>
              )
            })}
          </View>

          <View style={styles.grid}>
            <Stat label="Liquidity" value={usd(card.liquidity_usd)} warn={card.liquidity_usd < 50_000} />
            <Stat label="Volume 24h" value={usd(card.volume_24h_usd)} />
            <Stat label="Market cap" value={usd(card.mcap_usd)} />
            <Stat label="Holders" value={s.holders ? s.holders.toLocaleString('en-US') : '–'} />
          </View>

          <Section title="Safety">
            <View style={styles.safetyRow}>
              <Text style={styles.scoreBig}>{s.gt_score ?? '–'}</Text>
              <Text style={styles.mute}>GeckoTerminal score out of 100</Text>
            </View>
            {s.flags.length ? (
              s.flags.map((f) => (
                <View key={f} style={styles.flag}>
                  <Ionicons name="alert-circle" size={16} color={C.warn} />
                  <Text style={styles.flagText}>{f}</Text>
                </View>
              ))
            ) : (
              <View style={styles.flag}>
                <Ionicons name="shield-checkmark" size={16} color={C.up} />
                <Text style={styles.flagText}>No mint or freeze authority, holders not concentrated</Text>
              </View>
            )}
          </Section>

          {p && Object.keys(p.holders_split).length ? (
            <Section title="Who holds it">
              <View style={styles.bar}>
                {Object.entries(p.holders_split).map(([k, v]) => (
                  <View key={k} style={{ flex: Math.max(v, 0.5), backgroundColor: SPLIT_COLOR[k] ?? C.mute }} />
                ))}
              </View>
              <View style={styles.legend}>
                {Object.entries(p.holders_split).map(([k, v]) => (
                  <View key={k} style={styles.legendItem}>
                    <View style={[styles.legendDot, { backgroundColor: SPLIT_COLOR[k] ?? C.mute }]} />
                    <Text style={styles.legendText}>
                      {SPLIT_LABEL[k] ?? k} {v}%
                    </Text>
                  </View>
                ))}
              </View>
            </Section>
          ) : null}

          {p?.pools.length ? (
            <Section title="Where it trades">
              {p.pools.map((pool) => (
                <PressScale
                  key={pool.address}
                  style={styles.pool}
                  onPress={() => Linking.openURL(`https://www.geckoterminal.com/solana/pools/${pool.address}`)}
                >
                  <View style={{ flex: 1 }}>
                    <Text style={styles.poolName}>{pool.name}</Text>
                    <Text style={styles.mute}>{pool.dex}</Text>
                  </View>
                  <View style={{ alignItems: 'flex-end' }}>
                    <Text style={styles.poolVal}>{usd(pool.liquidity_usd)}</Text>
                    <Text style={styles.mute}>{usd(pool.volume_24h_usd)} vol</Text>
                  </View>
                  <Ionicons name="chevron-forward" size={16} color={C.faint} />
                </PressScale>
              ))}
            </Section>
          ) : null}

          {p?.description ? (
            <Section title="About">
              <Text style={styles.about}>{p.description}</Text>
            </Section>
          ) : null}

          <View style={styles.links}>
            {p?.links.website ? <LinkChip icon="globe-outline" label="Website" url={p.links.website} /> : null}
            {p?.links.x ? <LinkChip icon="logo-twitter" label={`@${p.links.x}`} url={`https://x.com/${p.links.x}`} /> : null}
            {p?.links.telegram ? <LinkChip icon="paper-plane-outline" label="Telegram" url={`https://t.me/${p.links.telegram}`} /> : null}
            <LinkChip icon="search-outline" label="Solscan" url={`https://solscan.io/token/${card.mint}`} />
          </View>
        </ScrollView>

        <View style={[styles.dock, { paddingBottom: insets.bottom + 14 }]}>
          <PressScale
            style={[styles.dockBtn, watched && styles.dockBtnOn]}
            onPress={() => {
              void Haptics.impactAsync(Haptics.ImpactFeedbackStyle.Light)
              if (watched) unwatch(card.mint)
              else watch(card)
            }}
          >
            <Ionicons name={watched ? 'star' : 'star-outline'} size={18} color={watched ? C.bg : C.honey} />
            <Text style={[styles.dockText, { color: watched ? C.bg : C.honey }]}>{watched ? 'Watching' : 'Watch'}</Text>
          </PressScale>
          <PressScale style={[styles.dockBtn, styles.dockBuy]} onPress={() => onBuy(card)}>
            <Ionicons name="flash" size={18} color={C.bg} />
            <Text style={[styles.dockText, { color: C.bg }]}>Buy</Text>
          </PressScale>
        </View>
      </View>
    </Modal>
  )
}

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <View style={styles.section}>
      <Text style={styles.sectionTitle}>{title}</Text>
      {children}
    </View>
  )
}

function Stat({ label, value, warn }: { label: string; value: string; warn?: boolean }) {
  return (
    <View style={styles.stat}>
      <Text style={styles.statLabel}>{label}</Text>
      <Text style={[styles.statValue, warn && { color: C.warn }]}>{value}</Text>
    </View>
  )
}

function LinkChip({ icon, label, url }: { icon: keyof typeof Ionicons.glyphMap; label: string; url: string }) {
  return (
    <PressScale style={styles.linkChip} onPress={() => Linking.openURL(url)}>
      <Ionicons name={icon} size={14} color={C.text} />
      <Text style={styles.linkText} numberOfLines={1}>
        {label}
      </Text>
    </PressScale>
  )
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: C.bg },
  topBar: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 16 },
  iconBtn: { width: 44, height: 44, borderRadius: 22, backgroundColor: C.card, alignItems: 'center', justifyContent: 'center' },
  body: { paddingHorizontal: 20, paddingTop: 8, gap: 14 },
  head: { flexDirection: 'row', alignItems: 'center', gap: 14 },
  logo: { width: 64, height: 64, borderRadius: 20, backgroundColor: C.raised },
  logoEmpty: { alignItems: 'center', justifyContent: 'center' },
  logoLetter: { color: C.honey, fontSize: 26, fontWeight: '800' },
  symbol: { color: C.text, fontSize: 28, fontWeight: '900', letterSpacing: -0.5 },
  mute: { color: C.mute, fontSize: 13 },
  price: { color: C.text, fontSize: 44, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  tfChange: { fontSize: 16, fontWeight: '800', marginTop: -10, fontVariant: ['tabular-nums'] },
  chart: { height: 190, justifyContent: 'center' },
  chartEmpty: { alignItems: 'center' },
  chartSpin: { position: 'absolute', top: 6, right: 6 },
  seg: { flexDirection: 'row', backgroundColor: C.card, borderRadius: R.chip, padding: 4 },
  segItem: { flex: 1, height: 40, borderRadius: R.chip, alignItems: 'center', justifyContent: 'center' },
  segOn: { backgroundColor: C.raised },
  segText: { color: C.mute, fontWeight: '800', fontSize: 13 },
  segTextOn: { color: C.text },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 14, backgroundColor: C.card, borderRadius: 22, padding: 16 },
  stat: { width: '50%' },
  statLabel: { color: C.mute, fontSize: 12, marginBottom: 2 },
  statValue: { color: C.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  section: { backgroundColor: C.card, borderRadius: 22, padding: 16, gap: 10 },
  sectionTitle: { color: C.text, fontSize: 16, fontWeight: '800' },
  safetyRow: { flexDirection: 'row', alignItems: 'baseline', gap: 10 },
  scoreBig: { color: C.text, fontSize: 32, fontWeight: '900', fontVariant: ['tabular-nums'] },
  flag: { flexDirection: 'row', gap: 8, alignItems: 'flex-start' },
  flagText: { color: C.text, fontSize: 14, flex: 1, lineHeight: 19 },
  bar: { flexDirection: 'row', height: 12, borderRadius: 6, overflow: 'hidden', gap: 2 },
  legend: { flexDirection: 'row', flexWrap: 'wrap', gap: 12 },
  legendItem: { flexDirection: 'row', alignItems: 'center', gap: 6 },
  legendDot: { width: 8, height: 8, borderRadius: 4 },
  legendText: { color: C.mute, fontSize: 12, fontVariant: ['tabular-nums'] },
  pool: { flexDirection: 'row', alignItems: 'center', gap: 10, paddingVertical: 8 },
  poolName: { color: C.text, fontSize: 14, fontWeight: '700' },
  poolVal: { color: C.text, fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  about: { color: C.text, fontSize: 14, lineHeight: 20 },
  links: { flexDirection: 'row', flexWrap: 'wrap', gap: 8 },
  linkChip: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 6,
    maxWidth: 200,
    paddingHorizontal: 14,
    height: 40,
    borderRadius: R.chip,
    borderWidth: 1,
    borderColor: C.line,
  },
  linkText: { color: C.text, fontSize: 13, fontWeight: '700' },
  dock: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    flexDirection: 'row',
    gap: 10,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: C.bg,
    borderTopWidth: 1,
    borderTopColor: C.line,
  },
  dockBtn: {
    flex: 1,
    height: 54,
    borderRadius: R.chip,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    borderWidth: 1.5,
    borderColor: C.honey,
  },
  dockBtnOn: { backgroundColor: C.honey },
  dockBuy: { backgroundColor: C.up, borderColor: C.up },
  dockText: { fontSize: 16, fontWeight: '800' },
})
