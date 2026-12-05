import { atom } from 'nanostores'
import { createMMKV } from 'react-native-mmkv'

import type { Card } from './api'

export type Prefs = {
  minLiquidity: number
  maxAgeHours: number | null
  minScore: number
  hideFlagged: boolean
}

export const DEFAULT_PREFS: Prefs = { minLiquidity: 0, maxAgeHours: null, minScore: 0, hideFlagged: false }

const storage = createMMKV({ id: 'flick-prefs' })

function read<T>(key: string, fallback: T): T {
  try {
    const raw = storage.getString(key)
    return raw ? { ...fallback, ...(JSON.parse(raw) as T) } : fallback
  } catch {
    return fallback
  }
}

export const $prefs = atom<Prefs>(read('prefs', DEFAULT_PREFS))
$prefs.listen((v) => storage.set('prefs', JSON.stringify(v)))

export function setPrefs(patch: Partial<Prefs>) {
  $prefs.set({ ...$prefs.get(), ...patch })
}

export function activeFilterCount(p: Prefs) {
  return (p.minLiquidity > 0 ? 1 : 0) + (p.maxAgeHours ? 1 : 0) + (p.minScore > 0 ? 1 : 0) + (p.hideFlagged ? 1 : 0)
}

export function passes(card: Card, p: Prefs) {
  if (card.liquidity_usd < p.minLiquidity) return false
  if (p.minScore > 0 && (card.safety.gt_score ?? 0) < p.minScore) return false
  if (p.hideFlagged && card.safety.flags.length > 0) return false
  if (p.maxAgeHours && card.pool_created_at) {
    const hours = (Date.now() - new Date(card.pool_created_at).getTime()) / 3_600_000
    if (hours > p.maxAgeHours) return false
  }
  return true
}

// First-run coach marks: shown until the user completes one swipe.
export const $coached = atom<boolean>(storage.getBoolean('coached') ?? false)
export function markCoached() {
  storage.set('coached', true)
  $coached.set(true)
}
