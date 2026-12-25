import { TICKER_STREAM_URL } from '../lib/config'
import { PAIRS } from '../lib/pairs'
import type { Ticker } from '../types'

// Binance'in herkese açık fiyat akışı. Bileşenler buraya useSyncExternalStore ile bağlanır
// (bkz. hooks/useMarket.ts); böylece yalnızca fiyatını gösterdikleri parite değişince çizilirler.

const RECONNECT_MIN_MS = 1_000
const RECONNECT_MAX_MS = 30_000

const known = new Set(PAIRS)
const listeners = new Set<() => void>()
let tickers: ReadonlyMap<string, Ticker> = new Map()
let socket: WebSocket | null = null
let retryDelay = RECONNECT_MIN_MS
let retryTimer: ReturnType<typeof setTimeout> | undefined

export const getTickers = () => tickers
export const getPrice = (symbol: string): number | undefined => tickers.get(symbol)?.price

export function subscribe(listener: () => void) {
  listeners.add(listener)
  if (listeners.size === 1) connect()
  return () => {
    listeners.delete(listener)
    if (listeners.size === 0) disconnect()
  }
}

interface MiniTicker {
  s: string // parite
  c: string // son fiyat
  o: string // 24 saat önceki fiyat
}

export function applyTickers(data: MiniTicker[]) {
  let next: Map<string, Ticker> | null = null
  for (const { s: symbol, c, o } of data) {
    if (!known.has(symbol)) continue
    const price = Number(c)
    const open = Number(o)
    if (!(price > 0)) continue
    next ??= new Map(tickers)
    next.set(symbol, { price, change24h: open > 0 ? ((price - open) / open) * 100 : 0 })
  }
  if (!next) return
  tickers = next
  listeners.forEach((listener) => listener())
}

function connect() {
  if (socket) return
  const current = new WebSocket(TICKER_STREAM_URL)
  socket = current
  current.onopen = () => {
    retryDelay = RECONNECT_MIN_MS
  }
  current.onmessage = (event) => {
    try {
      const data = JSON.parse(event.data)
      if (Array.isArray(data)) applyTickers(data)
    } catch (error) {
      console.error('Fiyat verisi okunamadı', error)
    }
  }
  current.onclose = () => {
    if (socket !== current) return
    socket = null
    retryTimer = setTimeout(connect, retryDelay)
    retryDelay = Math.min(retryDelay * 2, RECONNECT_MAX_MS)
  }
}

function disconnect() {
  clearTimeout(retryTimer)
  const current = socket
  socket = null
  current?.close()
}
