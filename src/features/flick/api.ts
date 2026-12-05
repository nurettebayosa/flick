import { useInfiniteQuery, useQuery } from '@tanstack/react-query'

export const API = 'https://flick-api-one.vercel.app'

export type Safety = {
  gt_score: number | null
  holders: number | null
  top10_pct: number | null
  flags: string[]
}

export type Card = {
  mint: string
  symbol: string
  name: string
  image: string | null
  price_usd: number
  change_1h: number
  change_24h: number
  volume_24h_usd: number
  liquidity_usd: number
  mcap_usd: number
  pool_created_at: string | null
  dex: string
  pool: string
  sparkline: number[]
  safety: Safety
}

export type BuyCheck = {
  decision: 'allow' | 'warn' | 'block'
  gap_pct: number | null
  reasons: { level: string; reason: string }[]
  out_amount?: number
  symbol?: string
  in_usd?: number
  out_usd?: number
  price_impact_pct?: number
  route?: string[]
  transaction?: string
}

async function getJson<T>(path: string): Promise<T> {
  const r = await fetch(API + path)
  const body = await r.json()
  if (!r.ok && !body?.decision) throw new Error(body?.error ?? `HTTP ${r.status}`)
  return body as T
}

export function useDeck() {
  return useInfiniteQuery({
    queryKey: ['deck'],
    queryFn: ({ pageParam }) => getJson<{ page: number; cards: Card[] }>(`/api/discover?page=${pageParam}`),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.page < 5 && last.cards.length ? last.page + 1 : undefined),
    staleTime: 3 * 60 * 1000,
  })
}

export function usePrices(mints: string[]) {
  return useQuery({
    queryKey: ['prices', mints.join(',')],
    queryFn: () =>
      getJson<Record<string, { price_usd: number; symbol: string; image: string | null }>>(
        `/api/prices?mints=${mints.join(',')}`,
      ),
    enabled: mints.length > 0,
    refetchInterval: 30_000,
  })
}

export function fetchBuyCheck(mint: string, sol: number, user?: string) {
  const q = new URLSearchParams({ mint, sol: String(sol) })
  if (user) q.set('user', user)
  return getJson<BuyCheck>(`/api/buy?${q}`)
}

export type Timeframe = '1h' | '6h' | '24h' | '7d'

export type TokenProfile = {
  mint: string
  tf: Timeframe
  chart: [number, number, number][]
  pools: { address: string; name: string; dex: string; liquidity_usd: number; volume_24h_usd: number }[]
  safety: Safety
  holders_split: Record<string, number>
  description: string
  links: { website: string | null; x: string | null; telegram: string | null }
}

export function useToken(mint: string | undefined, pool: string | undefined, tf: Timeframe) {
  return useQuery({
    queryKey: ['token', mint, pool, tf],
    queryFn: () => getJson<TokenProfile>(`/api/token?mint=${mint}&pool=${pool}&tf=${tf}`),
    enabled: !!mint && !!pool,
    staleTime: 30_000,
    placeholderData: (prev) => prev,
  })
}
