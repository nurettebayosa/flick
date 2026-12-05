import type React from 'react'
import * as Sharing from 'expo-sharing'
import { useStore } from '@nanostores/react'
import { atom } from 'nanostores'
import { useEffect, useRef } from 'react'
import { StyleSheet, Text, View } from 'react-native'
import { captureRef } from 'react-native-view-shot'

import type { Card } from '../api'
import { C } from '../theme'
import { TokenCard } from './token-card'

const $sharing = atom<Card | null>(null)

export function shareCard(card: Card) {
  $sharing.set(card)
}

const W = 360

// Renders the card off screen with a Flick footer, snapshots it and opens the share sheet.
export function ShareHost() {
  const card = useStore($sharing)
  const ref = useRef<View | null>(null) as unknown as React.RefObject<any>

  useEffect(() => {
    if (!card) return
    const t = setTimeout(async () => {
      try {
        const uri = await captureRef(ref, { format: 'png', quality: 1 })
        if (await Sharing.isAvailableAsync()) {
          await Sharing.shareAsync(uri, { mimeType: 'image/png', dialogTitle: `Share ${card.symbol}` })
        }
      } catch {
        /* share sheet dismissed or capture failed: nothing to undo */
      } finally {
        $sharing.set(null)
      }
    }, 350) // give the logo image a moment to paint
    return () => clearTimeout(t)
  }, [card])

  if (!card) return null
  return (
    <View style={styles.offscreen} pointerEvents="none">
      <View ref={ref} collapsable={false} style={styles.frame}>
        <TokenCard card={card} width={W} />
        <View style={styles.footer}>
          <Text style={styles.brand}>Flick</Text>
          <Text style={styles.note}>Trending Solana tokens, one swipe at a time · data: CoinGecko</Text>
        </View>
      </View>
    </View>
  )
}

const styles = StyleSheet.create({
  offscreen: { position: 'absolute', left: -2000, top: 0 },
  frame: { width: W + 32, padding: 16, backgroundColor: C.bg, gap: 12 },
  footer: { flexDirection: 'row', alignItems: 'baseline', gap: 8, paddingHorizontal: 4 },
  brand: { color: C.honey, fontSize: 20, fontWeight: '900' },
  note: { color: C.mute, fontSize: 11, flex: 1 },
})
