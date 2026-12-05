// One palette for the whole app: warm charcoal, cream type, honey accent.
export const C = {
  bg: '#0E0E11',
  card: '#17171C',
  raised: '#1F1F26',
  line: '#2A2A33',
  text: '#F4F1EA',
  mute: '#8E8C96',
  faint: '#5B5963',
  honey: '#FFC94D',
  up: '#3DDC97',
  down: '#FF6B6B',
  warn: '#FFB547',
}

export const R = { card: 28, chip: 999, sheet: 32 }

export function usd(v: number | null | undefined): string {
  if (v == null || !isFinite(v)) return '–'
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`
  if (v >= 1e3) return `$${(v / 1e3).toFixed(1)}K`
  if (v >= 100) return `$${v.toFixed(0)}`
  if (v > 0 && v < 0.01) return '<$0.01'
  return `$${v.toFixed(2)}`
}

export function price(v: number | null | undefined): string {
  if (v == null || !isFinite(v) || v === 0) return '–'
  if (v >= 1) return `$${v.toLocaleString('en-US', { maximumFractionDigits: 2, minimumFractionDigits: 2 })}`
  // small prices: keep about 4 significant digits, e.g. $0.0001707
  const digits = Math.min(10, Math.max(2, 3 - Math.floor(Math.log10(v))))
  return `$${v.toFixed(digits)}`
}

export function pct(v: number | null | undefined): string {
  if (v == null || !isFinite(v)) return '–'
  return `${v > 0 ? '+' : ''}${v.toFixed(Math.abs(v) >= 100 ? 0 : 1)}%`
}

export function age(iso: string | null | undefined): string {
  if (!iso) return '–'
  const h = (Date.now() - new Date(iso).getTime()) / 36e5
  if (h < 1) return `${Math.max(1, Math.round(h * 60))}m`
  if (h < 48) return `${Math.round(h)}h`
  if (h < 24 * 60) return `${Math.round(h / 24)}d`
  return `${Math.round(h / 24 / 30)}mo`
}
