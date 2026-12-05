import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import type { Card } from './api'

export type Watched = Pick<Card, 'mint' | 'symbol' | 'name' | 'image'> & { addedPrice: number; addedAt: number; pool?: string; matchedAt?: number }

const storage = createMMKV({ id: 'flick-watchlist' })
const KEY = 'items'

function load(): Watched[] {
  try {
    return JSON.parse(storage.getString(KEY) ?? '[]') as Watched[]
  } catch {
    return []
  }
}

export const $watchlist = atom<Watched[]>(load())

$watchlist.listen((v) => storage.set(KEY, JSON.stringify(v)))

export function watch(card: Card) {
  const list = $watchlist.get()
  if (list.some((w) => w.mint === card.mint)) return
  $watchlist.set([
    { mint: card.mint, symbol: card.symbol, name: card.name, image: card.image, addedPrice: card.price_usd, addedAt: Date.now(), pool: card.pool },
    ...list,
  ])
}

export function unwatch(mint: string) {
  $watchlist.set($watchlist.get().filter((w) => w.mint !== mint))
}

// A watched token "matches" once it is up MATCH_PCT since it was saved. Each token matches once.
export const MATCH_PCT = 20

export function markMatched(mint: string) {
  $watchlist.set($watchlist.get().map((w) => (w.mint === mint ? { ...w, matchedAt: Date.now() } : w)))
}
