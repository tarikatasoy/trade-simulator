import { API_URL, KLINES_URL } from '../lib/config'
import { PAIRS } from '../lib/pairs'
import { createMockBackend } from './backend'

const START_PRICES: Record<string, number> = { BTCUSDT: 88_000, ETHUSDT: 3_000, SOLUSDT: 125, BNBUSDT: 850, SHIBUSDT: 0.0000072, PEPEUSDT: 0.0000041 }
const prices = new Map(PAIRS.map((symbol, i) => [symbol, START_PRICES[symbol] ?? 0.2 + (i % 9) * 1.7]))
const wobble = (price: number, size: number) => price * (1 + (Math.random() - 0.5) * size)

function fakeCandles(symbol: string, stepMs: number) {
  const now = Math.floor(Date.now() / stepMs) * stepMs
  let close = prices.get(symbol) ?? 1
  // Bugünkü fiyattan geriye doğru rastgele yürüyüş
  return Array.from({ length: 500 }, (_, i) => {
    const open = wobble(close, 0.01)
    const row = [now - i * stepMs, open, Math.max(open, close) * 1.002, Math.min(open, close) * 0.998, close].map((v, j) => (j ? String(v) : v))
    close = open
    return row
  }).reverse()
}

const UNIT_MS: Record<string, number> = { m: 60_000, h: 3_600_000, d: 86_400_000 }

class MockTickerSocket extends EventTarget {
  onopen: (() => void) | null = null
  onmessage: ((event: { data: string }) => void) | null = null
  onclose: (() => void) | null = null
  private timer = setInterval(() => {
    const data = [...prices].map(([symbol, price]) => {
      const next = wobble(price, 0.001)
      prices.set(symbol, next)
      return { s: symbol, c: String(next), o: String(next * 0.98) }
    })
    this.onmessage?.({ data: JSON.stringify(data) })
  }, 1_000)

  close() {
    clearInterval(this.timer)
  }
}

/** Ağ isteklerini sahte backend'e ve rastgele fiyatlara yönlendirir */
export function installMocks() {
  const backend = createMockBackend()
  window.WebSocket = MockTickerSocket as unknown as typeof WebSocket
  window.fetch = async (input, init) => {
    const url = String(input)
    if (url.startsWith(KLINES_URL)) {
      const params = new URL(url).searchParams
      const interval = params.get('interval')!
      return Response.json(fakeCandles(params.get('symbol')!, parseInt(interval) * UNIT_MS[interval.at(-1)!]))
    }
    const body = init?.body ? JSON.parse(String(init.body)) : undefined
    return backend.handle(init?.method ?? 'GET', url.slice(API_URL.length), body)
  }
  console.info('Sahte veri modu açık: gerçek backend ve borsa kullanılmıyor.')
}
