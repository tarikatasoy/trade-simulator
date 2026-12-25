import type { UTCTimestamp } from 'lightweight-charts'
import { KLINES_URL } from '../lib/config'

export interface Candle {
  time: UTCTimestamp
  open: number
  high: number
  low: number
  close: number
}

export const INTERVALS = [
  { label: '1dk', value: '1m', seconds: 60 },
  { label: '5dk', value: '5m', seconds: 300 },
  { label: '15dk', value: '15m', seconds: 900 },
  { label: '1sa', value: '1h', seconds: 3600 },
  { label: '4sa', value: '4h', seconds: 14400 },
  { label: '1g', value: '1d', seconds: 86400 },
] as const

export type Interval = (typeof INTERVALS)[number]

export async function fetchCandles(symbol: string, interval: string, signal: AbortSignal): Promise<Candle[]> {
  const response = await fetch(`${KLINES_URL}?symbol=${symbol}&interval=${interval}&limit=500`, { signal })
  if (!response.ok) throw new Error(`Klines ${response.status}`)
  const rows: [number, string, string, string, string][] = await response.json()
  return rows.map(([time, open, high, low, close]) => ({
    time: (time / 1000) as UTCTimestamp,
    open: Number(open),
    high: Number(high),
    low: Number(low),
    close: Number(close),
  }))
}

/** Anlık fiyatı son muma işler; yeni mum dönemi başladıysa yeni mum açar */
export function applyPrice(last: Candle, price: number, intervalSeconds: number, nowSeconds: number): Candle | null {
  const period = Math.floor(nowSeconds / intervalSeconds) * intervalSeconds
  if (period === last.time) {
    return { ...last, high: Math.max(last.high, price), low: Math.min(last.low, price), close: price }
  }
  if (period > last.time) {
    const open = last.close
    return { time: period as UTCTimestamp, open, high: Math.max(open, price), low: Math.min(open, price), close: price }
  }
  return null
}
