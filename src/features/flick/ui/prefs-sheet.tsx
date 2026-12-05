import { useStore } from '@nanostores/react'
import * as Haptics from 'expo-haptics'
import { Modal, Pressable, StyleSheet, Switch, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { $prefs, DEFAULT_PREFS, setPrefs, type Prefs } from '../prefs'
import { C, R } from '../theme'
import { PressScale } from './press-scale'

const LIQ: [string, number][] = [['Any', 0], ['$10K+', 10_000], ['$50K+', 50_000], ['$250K+', 250_000]]
const AGE: [string, number | null][] = [['Any', null], ['< 24h', 24], ['< 7d', 168], ['< 30d', 720]]
const SCORE: [string, number][] = [['Any', 0], ['40+', 40], ['60+', 60], ['80+', 80]]

// "Preferences", dating-app style: who you want to see in the deck.
export function PrefsSheet({ open, onClose, matching }: { open: boolean; onClose: () => void; matching: number }) {
  const insets = useSafeAreaInsets()
  const p = useStore($prefs)
  return (
    <Modal visible={open} transparent animationType="slide" onRequestClose={onClose} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={onClose} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.grabber} />
        <View style={styles.titleRow}>
          <Text style={styles.title}>Show me</Text>
          <PressScale onPress={() => setPrefs(DEFAULT_PREFS)} style={styles.reset}>
            <Text style={styles.resetText}>Reset</Text>
          </PressScale>
        </View>

        <Group label="Liquidity" options={LIQ} value={p.minLiquidity} onPick={(v) => setPrefs({ minLiquidity: v })} />
        <Group label="Token age" options={AGE} value={p.maxAgeHours} onPick={(v) => setPrefs({ maxAgeHours: v })} />
        <Group label="Safety score" options={SCORE} value={p.minScore} onPick={(v) => setPrefs({ minScore: v })} />

        <View style={styles.toggleRow}>
          <View style={{ flex: 1 }}>
            <Text style={styles.label}>Hide red flags</Text>
            <Text style={styles.mute}>Live mint or freeze authority, or top 10 wallets over half</Text>
          </View>
          <Switch
            value={p.hideFlagged}
            onValueChange={(v) => {
              void Haptics.selectionAsync()
              setPrefs({ hideFlagged: v })
            }}
            trackColor={{ true: C.honey, false: C.line }}
            thumbColor={C.text}
          />
        </View>

        <PressScale style={styles.done} onPress={onClose}>
          <Text style={styles.doneText}>{matching ? `Show ${matching} tokens` : 'No tokens match yet'}</Text>
        </PressScale>
      </View>
    </Modal>
  )
}

function Group<T extends number | null>({
  label,
  options,
  value,
  onPick,
}: {
  label: string
  options: [string, T][]
  value: Prefs[keyof Prefs] | T
  onPick: (v: T) => void
}) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.chips}>
        {options.map(([text, v]) => {
          const on = v === value
          return (
            <PressScale
              key={text}
              accessibilityState={{ selected: on }}
              style={[styles.chip, on && styles.chipOn]}
              onPress={() => {
                void Haptics.selectionAsync()
                onPick(v)
              }}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{text}</Text>
            </PressScale>
          )
        })}
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  scrim: { ...StyleSheet.absoluteFill, backgroundColor: 'rgba(0,0,0,0.55)' },
  sheet: {
    position: 'absolute',
    left: 0,
    right: 0,
    bottom: 0,
    backgroundColor: C.card,
    borderTopLeftRadius: R.sheet,
    borderTopRightRadius: R.sheet,
    borderWidth: 1,
    borderColor: C.line,
    paddingHorizontal: 20,
    paddingTop: 10,
    gap: 18,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line },
  titleRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  title: { color: C.text, fontSize: 22, fontWeight: '800' },
  reset: { paddingHorizontal: 12, height: 36, justifyContent: 'center' },
  resetText: { color: C.honey, fontWeight: '700' },
  group: { gap: 8 },
  label: { color: C.text, fontSize: 15, fontWeight: '700' },
  mute: { color: C.mute, fontSize: 12 },
  chips: { flexDirection: 'row', gap: 8 },
  chip: { flex: 1, height: 42, borderRadius: R.chip, borderWidth: 1, borderColor: C.line, alignItems: 'center', justifyContent: 'center' },
  chipOn: { backgroundColor: C.honey, borderColor: C.honey },
  chipText: { color: C.text, fontWeight: '700', fontSize: 13 },
  chipTextOn: { color: C.bg },
  toggleRow: { flexDirection: 'row', alignItems: 'center', gap: 12 },
  done: { height: 56, borderRadius: R.chip, backgroundColor: C.honey, alignItems: 'center', justifyContent: 'center' },
  doneText: { color: C.bg, fontSize: 17, fontWeight: '800' },
})
