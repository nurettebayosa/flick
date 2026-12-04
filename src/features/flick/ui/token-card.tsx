import Ionicons from '@expo/vector-icons/Ionicons'
import { memo } from 'react'
import { Image, StyleSheet, Text, View } from 'react-native'

import type { Card } from '../api'
import { age, C, pct, price, R, usd } from '../theme'
import { Sparkline } from './sparkline'

function scoreColor(s: number | null) {
  if (s == null) return C.mute
  if (s >= 70) return C.up
  if (s >= 45) return C.warn
  return C.down
}

export const TokenCard = memo(function TokenCard({ card, width }: { card: Card; width: number }) {
  const up = card.change_24h >= 0
  const trend = up ? C.up : C.down
  const s = card.safety
  const flag = s.flags[0]
  return (
    <View style={[styles.card, { width }]}>
      <View style={styles.head}>
        {card.image?.startsWith('http') ? (
          <Image source={{ uri: card.image }} style={styles.logo} />
        ) : (
          <View style={[styles.logo, styles.logoEmpty]}>
            <Text style={styles.logoLetter}>{card.symbol?.slice(0, 1) ?? '?'}</Text>
          </View>
        )}
        <View style={{ flex: 1 }}>
          <Text style={styles.symbol} numberOfLines={1}>
            {card.symbol}
          </Text>
          <Text style={styles.name} numberOfLines={1}>
            {card.name}
          </Text>
        </View>
        <View style={styles.agePill}>
          <Ionicons name="time-outline" size={12} color={C.mute} />
          <Text style={styles.ageText}>{age(card.pool_created_at)}</Text>
        </View>
      </View>

      <Text style={styles.price} adjustsFontSizeToFit numberOfLines={1}>
        {price(card.price_usd)}
      </Text>
      <View style={styles.changes}>
        <Change label="1h" value={card.change_1h} />
        <Change label="24h" value={card.change_24h} />
      </View>

      <View style={styles.chart}>
        <Sparkline data={card.sparkline} width={width - 40} height={104} color={trend} />
      </View>

      <View style={styles.grid}>
        <Stat label="Liquidity" value={usd(card.liquidity_usd)} warn={card.liquidity_usd < 50_000} />
        <Stat label="Volume 24h" value={usd(card.volume_24h_usd)} />
        <Stat label="Market cap" value={usd(card.mcap_usd)} />
        <Stat label="Holders" value={s.holders ? s.holders.toLocaleString('en-US') : '–'} />
      </View>

      <View style={styles.safety}>
        <View style={[styles.score, { borderColor: scoreColor(s.gt_score) }]}>
          <Text style={[styles.scoreText, { color: scoreColor(s.gt_score) }]}>{s.gt_score ?? '–'}</Text>
        </View>
        <View style={{ flex: 1 }}>
          <Text style={styles.safetyTitle}>Safety score</Text>
          <Text style={styles.safetyLine} numberOfLines={2}>
            {flag ?? 'No red flags in mint, freeze or holder data'}
          </Text>
        </View>
      </View>
    </View>
  )
})

function Change({ label, value }: { label: string; value: number }) {
  const up = value >= 0
  return (
    <View style={[styles.changePill, { backgroundColor: up ? 'rgba(61,220,151,0.12)' : 'rgba(255,107,107,0.12)' }]}>
      <Text style={[styles.changeText, { color: up ? C.up : C.down }]}>{pct(value)}</Text>
      <Text style={styles.changeLabel}>{label}</Text>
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

const styles = StyleSheet.create({
  card: {
    backgroundColor: C.card,
    borderRadius: R.card,
    borderWidth: 1,
    borderColor: C.line,
    padding: 20,
    gap: 14,
  },
  head: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  logo: { width: 52, height: 52, borderRadius: 16, backgroundColor: C.raised },
  logoEmpty: { alignItems: 'center', justifyContent: 'center' },
  logoLetter: { color: C.honey, fontSize: 22, fontWeight: '700' },
  symbol: { color: C.text, fontSize: 24, fontWeight: '800', letterSpacing: -0.3 },
  name: { color: C.mute, fontSize: 14 },
  agePill: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    borderRadius: R.chip,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 10,
    paddingVertical: 5,
  },
  ageText: { color: C.mute, fontSize: 12, fontVariant: ['tabular-nums'] },
  price: { color: C.text, fontSize: 40, fontWeight: '800', letterSpacing: -1, fontVariant: ['tabular-nums'] },
  changes: { flexDirection: 'row', gap: 8, marginTop: -6 },
  changePill: { flexDirection: 'row', alignItems: 'baseline', gap: 5, borderRadius: R.chip, paddingHorizontal: 10, paddingVertical: 5 },
  changeText: { fontSize: 14, fontWeight: '700', fontVariant: ['tabular-nums'] },
  changeLabel: { color: C.mute, fontSize: 12 },
  chart: { marginHorizontal: -2 },
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: 12 },
  stat: { width: '50%' },
  statLabel: { color: C.mute, fontSize: 12, marginBottom: 2 },
  statValue: { color: C.text, fontSize: 17, fontWeight: '700', fontVariant: ['tabular-nums'] },
  safety: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 12,
    backgroundColor: C.raised,
    borderRadius: 18,
    padding: 12,
  },
  score: { width: 46, height: 46, borderRadius: 23, borderWidth: 2.5, alignItems: 'center', justifyContent: 'center' },
  scoreText: { fontSize: 16, fontWeight: '800', fontVariant: ['tabular-nums'] },
  safetyTitle: { color: C.text, fontSize: 14, fontWeight: '700' },
  safetyLine: { color: C.mute, fontSize: 13 },
})
