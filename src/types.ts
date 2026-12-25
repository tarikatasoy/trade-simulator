export type Side = 'LONG' | 'SHORT'
export type OrderType = 'MARKET' | 'LIMIT'

export interface Order {
  id: string
  symbol: string
  side: Side
  type: OrderType
  /** Limit emrin tetik fiyatı */
  price: number
  /** Kaldıraçlı toplam büyüklük (USDT) */
  size: number
  leverage: number
  margin: number
  createdAt: number
}

export interface Position {
  id: string
  symbol: string
  side: Side
  entryPrice: number
  /** Kaldıraçlı toplam büyüklük (USDT) */
  size: number
  leverage: number
  margin: number
  liquidationPrice: number
  stopLoss?: number
  takeProfit?: number
  createdAt: number
}

export interface ClosedPosition {
  id: string
  symbol: string
  side: Side
  entryPrice: number
  closePrice: number
  size: number
  leverage: number
  realizedPnl: number
  closedAt: number
}

export interface Ticker {
  price: number
  /** Son 24 saatteki yüzde değişim */
  change24h: number
}

export interface NewOrder {
  symbol: string
  side: Side
  type: OrderType
  size: number
  leverage: number
  /** Yalnızca limit emirde */
  price?: number
  currentPrice: number
  stopLoss?: number
  takeProfit?: number
}

export type DrawingType = 'trend' | 'horizontal' | 'fib' | 'measure'

export interface DrawingPoint {
  /** Unix saniye */
  time: number
  price: number
}

export interface Drawing {
  id: string
  type: DrawingType
  /** Yatay çizgide bir, diğerlerinde iki nokta */
  points: DrawingPoint[]
  extendLeft?: boolean
  extendRight?: boolean
}
