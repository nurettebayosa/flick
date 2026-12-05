import Ionicons from '@expo/vector-icons/Ionicons'
import { getBase58Decoder, getBase64Encoder, getTransactionDecoder } from '@solana/kit'
import { useMobileWallet } from '@wallet-ui/react-native-kit'
import * as Haptics from 'expo-haptics'
import { useQuery } from '@tanstack/react-query'
import { useState } from 'react'
import { ActivityIndicator, Linking, Modal, Pressable, StyleSheet, Text, View } from 'react-native'
import { useSafeAreaInsets } from 'react-native-safe-area-context'

import { mainnetRpc } from '@/features/wallet/data-access/mainnet-rpc'
import { fetchBuyCheck, type BuyCheck, type Card } from '../api'
import { C, R, usd } from '../theme'
import { PressScale } from './press-scale'

const AMOUNTS = [0.05, 0.1, 0.25, 0.5]

const LEVEL = {
  allow: { color: C.up, icon: 'shield-checkmark', title: 'Looks fair' },
  warn: { color: C.warn, icon: 'alert-circle', title: 'Check before you buy' },
  block: { color: C.down, icon: 'close-circle', title: 'Blocked for your safety' },
} as const

type Phase = { kind: 'check' } | { kind: 'signing' } | { kind: 'done'; sig: string } | { kind: 'error'; msg: string }

// Buy flow: pick an amount, see Swap Guard's verdict on the exact quote, then sign in the wallet.
export function BuySheet({ card, onClose }: { card: Card | null; onClose: () => void }) {
  const insets = useSafeAreaInsets()
  const { account, connect, signAndSendTransaction } = useMobileWallet()
  const [sol, setSol] = useState(0.1)
  const [phase, setPhase] = useState<Phase>({ kind: 'check' })
  const user = account?.address
  const quote = useQuery({
    queryKey: ['buy-check', card?.mint, sol, user],
    queryFn: () => fetchBuyCheck(card!.mint, sol, user),
    enabled: !!card,
    staleTime: 15_000,
  })
  const check: BuyCheck | undefined = quote.data
  const loading = quote.isFetching

  function close() {
    setPhase({ kind: 'check' })
    onClose()
  }

  async function buy() {
    if (!card) return
    if (!user) {
      try {
        await connect()
      } catch {
        /* the user closed the wallet; stay on the sheet */
      }
      return
    }
    if (!check?.transaction) return
    setPhase({ kind: 'signing' })
    try {
      const tx = getTransactionDecoder().decode(getBase64Encoder().encode(check.transaction))
      const slot = await mainnetRpc.getSlot({ commitment: 'confirmed' }).send()
      const sigBytes = await signAndSendTransaction(tx, slot)
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Success)
      setPhase({ kind: 'done', sig: getBase58Decoder().decode(sigBytes) })
    } catch (e) {
      void Haptics.notificationAsync(Haptics.NotificationFeedbackType.Error)
      setPhase({ kind: 'error', msg: walletError(e) })
    }
  }

  const lvl = check ? LEVEL[check.decision] : null
  const blocked = check?.decision === 'block'
  const cta = !user ? 'Connect wallet' : blocked ? 'Buying is blocked' : `Buy with ${sol} SOL`

  return (
    <Modal visible={!!card} transparent animationType="slide" onRequestClose={close} statusBarTranslucent>
      <Pressable style={styles.scrim} onPress={close} accessibilityLabel="Close" />
      <View style={[styles.sheet, { paddingBottom: insets.bottom + 20 }]}>
        <View style={styles.grabber} />
        <Text style={styles.title}>Buy {card?.symbol}</Text>

        {phase.kind === 'done' ? (
          <View style={styles.done}>
            <View style={[styles.doneRing, { borderColor: C.up }]}>
              <Ionicons name="checkmark" size={38} color={C.up} />
            </View>
            <Text style={styles.doneTitle}>Sent to Solana</Text>
            <Text style={styles.mute}>Your wallet signed and submitted the swap.</Text>
            <PressScale style={styles.ghost} onPress={() => Linking.openURL(`https://solscan.io/tx/${phase.sig}`)}>
              <Text style={styles.ghostText}>View on Solscan</Text>
              <Ionicons name="open-outline" size={16} color={C.text} />
            </PressScale>
            <PressScale style={styles.cta} onPress={close}>
              <Text style={styles.ctaText}>Back to the deck</Text>
            </PressScale>
          </View>
        ) : (
          <>
            <View style={styles.chips}>
              {AMOUNTS.map((a) => {
                const on = a === sol
                return (
                  <PressScale
                    key={a}
                    onPress={() => {
                      void Haptics.selectionAsync()
                      setSol(a)
                      setPhase({ kind: 'check' })
                    }}
                    style={[styles.chip, on && styles.chipOn]}
                    accessibilityState={{ selected: on }}
                  >
                    <Text style={[styles.chipText, on && styles.chipTextOn]}>{a} SOL</Text>
                  </PressScale>
                )
              })}
            </View>

            <View style={styles.quote}>
              {loading || !check ? (
                <View style={styles.quoteLoading}>
                  <ActivityIndicator color={C.honey} />
                  <Text style={styles.mute}>Checking the route and the token…</Text>
                </View>
              ) : (
                <>
                  <View style={styles.row}>
                    <Text style={styles.mute}>You get about</Text>
                    <Text style={styles.big}>
                      {check.out_amount != null ? compact(check.out_amount) : '–'} {card?.symbol}
                    </Text>
                  </View>
                  <View style={styles.row}>
                    <Text style={styles.mute}>Worth</Text>
                    <Text style={styles.val}>
                      {check.out_usd != null ? usd(check.out_usd) : '–'}
                      <Text style={styles.mute}> for {check.in_usd != null ? usd(check.in_usd) : '–'}</Text>
                    </Text>
                  </View>
                  <View style={styles.row}>
                    <Text style={styles.mute}>Price impact</Text>
                    <Text style={styles.val}>{check.price_impact_pct != null ? `${check.price_impact_pct.toFixed(2)}%` : '–'}</Text>
                  </View>
                </>
              )}
            </View>

            {lvl && check ? (
              <View style={[styles.verdict, { borderColor: lvl.color }]}>
                <View style={styles.verdictHead}>
                  <Ionicons name={lvl.icon} size={20} color={lvl.color} />
                  <Text style={[styles.verdictTitle, { color: lvl.color }]}>{lvl.title}</Text>
                </View>
                {check.reasons.slice(0, 4).map((r, i) => (
                  <Text key={i} style={styles.reason}>
                    · {r.reason}
                  </Text>
                ))}
              </View>
            ) : null}

            {phase.kind === 'error' ? <Text style={styles.error}>{phase.msg}</Text> : null}
            {quote.isError ? <Text style={styles.error}>Couldn’t get a quote: {quote.error.message}</Text> : null}

            <PressScale
              style={[styles.cta, (blocked || loading || phase.kind === 'signing') && styles.ctaOff]}
              disabled={blocked || loading || phase.kind === 'signing'}
              onPress={buy}
            >
              {phase.kind === 'signing' ? <ActivityIndicator color={C.bg} /> : <Text style={styles.ctaText}>{cta}</Text>}
            </PressScale>
            <Text style={styles.fine}>Routed by Jupiter. Your wallet shows the final amounts before you sign.</Text>
          </>
        )}
      </View>
    </Modal>
  )
}

function compact(n: number) {
  if (n >= 1e9) return `${(n / 1e9).toFixed(2)}B`
  if (n >= 1e6) return `${(n / 1e6).toFixed(2)}M`
  if (n >= 1e3) return `${(n / 1e3).toFixed(2)}K`
  return n.toPrecision(4)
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
    gap: 16,
  },
  grabber: { alignSelf: 'center', width: 40, height: 5, borderRadius: 3, backgroundColor: C.line },
  title: { color: C.text, fontSize: 22, fontWeight: '800' },
  chips: { flexDirection: 'row', gap: 8 },
  chip: {
    flex: 1,
    alignItems: 'center',
    paddingVertical: 12,
    borderRadius: R.chip,
    borderWidth: 1,
    borderColor: C.line,
  },
  chipOn: { backgroundColor: C.honey, borderColor: C.honey },
  chipText: { color: C.text, fontWeight: '700', fontVariant: ['tabular-nums'] },
  chipTextOn: { color: C.bg },
  quote: { backgroundColor: C.raised, borderRadius: 20, padding: 16, gap: 10, minHeight: 112, justifyContent: 'center' },
  quoteLoading: { alignItems: 'center', gap: 8 },
  row: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'baseline' },
  big: { color: C.text, fontSize: 20, fontWeight: '800', fontVariant: ['tabular-nums'] },
  val: { color: C.text, fontSize: 15, fontWeight: '700', fontVariant: ['tabular-nums'] },
  mute: { color: C.mute, fontSize: 14 },
  verdict: { borderWidth: 1.5, borderRadius: 20, padding: 14, gap: 6 },
  verdictHead: { flexDirection: 'row', alignItems: 'center', gap: 8 },
  verdictTitle: { fontSize: 16, fontWeight: '800' },
  reason: { color: C.text, fontSize: 13, lineHeight: 18 },
  error: { color: C.down, fontSize: 13 },
  cta: {
    height: 56,
    borderRadius: R.chip,
    backgroundColor: C.honey,
    alignItems: 'center',
    justifyContent: 'center',
  },
  ctaOff: { opacity: 0.4 },
  ctaText: { color: C.bg, fontSize: 17, fontWeight: '800' },
  fine: { color: C.faint, fontSize: 12, textAlign: 'center' },
  done: { alignItems: 'center', gap: 10, paddingVertical: 8 },
  doneRing: { width: 76, height: 76, borderRadius: 38, borderWidth: 3, alignItems: 'center', justifyContent: 'center' },
  doneTitle: { color: C.text, fontSize: 20, fontWeight: '800' },
  ghost: {
    flexDirection: 'row',
    gap: 6,
    alignItems: 'center',
    paddingHorizontal: 16,
    paddingVertical: 10,
    borderRadius: R.chip,
    borderWidth: 1,
    borderColor: C.line,
  },
  ghostText: { color: C.text, fontWeight: '700' },
})

// Mobile Wallet Adapter errors arrive as "<code>/<text>"; say what happened and whether anything was spent.
function walletError(e: unknown): string {
  const raw = e instanceof Error ? e.message : String(e ?? '')
  if (/^-3|declin|reject|not signed/i.test(raw)) return 'You declined in the wallet. Nothing was sent.'
  if (/^-4|not submitted/i.test(raw))
    return 'The network refused the trade, so nothing was spent. Usually the wallet is short of SOL for the amount plus fees.'
  if (/^-1|authoriz/i.test(raw)) return 'The wallet session ended. Connect again, then buy.'
  if (/blockhash|expired/i.test(raw)) return 'The quote expired. Close the sheet and swipe up for a fresh one.'
  return 'The wallet could not finish the trade. Check the wallet before trying again.'
}
