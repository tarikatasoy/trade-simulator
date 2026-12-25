import type { ClosedPosition, Order, OrderType, Position, Side } from '../types'

export const MAX_LEVERAGE = 125

/** Tahmini likidasyon hesabındaki bakım marjı payı */
const MAINTENANCE_MARGIN = 0.005

type PnlInput = Pick<Position, 'side' | 'size' | 'entryPrice'>

export function pnlOf({ side, size, entryPrice }: PnlInput, price: number): number {
  if (entryPrice <= 0) return 0
  const move = (price - entryPrice) / entryPrice
  return size * (side === 'LONG' ? move : -move)
}

/** Teminata göre yüzde getiri */
export const roeOf = (pnl: number, margin: number) => (margin > 0 ? (pnl / margin) * 100 : 0)

export function estimateLiquidation(side: Side, entryPrice: number, leverage: number): number {
  const distance = 1 / leverage - MAINTENANCE_MARGIN
  return Math.max(0, entryPrice * (side === 'LONG' ? 1 - distance : 1 + distance))
}

/** Backend kapanış fiyatını döndürmediği için K/Z'dan geri hesaplanır */
export function closePriceFromPnl({ side, size, entryPrice }: PnlInput, pnl: number): number {
  if (size <= 0 || entryPrice <= 0) return 0
  const move = (pnl * entryPrice) / size
  return side === 'LONG' ? entryPrice + move : entryPrice - move
}

export interface Portfolio {
  /** Kullanılabilir bakiye + kullanılan teminat */
  balance: number
  available: number
  usedMargin: number
  unrealizedPnl: number
  equity: number
}

export function summarizePortfolio(available: number, positions: Position[], priceOf: (symbol: string) => number | undefined): Portfolio {
  let usedMargin = 0
  let unrealizedPnl = 0
  for (const position of positions) {
    usedMargin += position.margin
    unrealizedPnl += pnlOf(position, priceOf(position.symbol) ?? position.entryPrice)
  }
  const balance = available + usedMargin
  return { balance, available, usedMargin, unrealizedPnl, equity: balance + unrealizedPnl }
}

export function summarizeHistory(history: ClosedPosition[]) {
  const wins = history.filter((p) => p.realizedPnl > 0).length
  return {
    count: history.length,
    totalPnl: history.reduce((sum, p) => sum + p.realizedPnl, 0),
    winRate: history.length > 0 ? (wins / history.length) * 100 : 0,
  }
}

/** Alışta fiyat limite inince, satışta limite çıkınca emir gerçekleşir */
export function shouldFill(order: Order, price: number | undefined): boolean {
  if (order.type !== 'LIMIT' || !price) return false
  return order.side === 'LONG' ? price <= order.price : price >= order.price
}

/** Hatalıysa kullanıcıya gösterilecek metni, uygunsa null döndürür. Boş alan geçerlidir. */
export function validateTpSl(side: Side, referencePrice: number, stopLoss?: number, takeProfit?: number): string | null {
  if ([stopLoss, takeProfit].some((v) => v !== undefined && !(v > 0))) return 'TP ve SL sıfırdan büyük olmalı.'
  const isLong = side === 'LONG'
  if (stopLoss !== undefined && (isLong ? stopLoss >= referencePrice : stopLoss <= referencePrice)) {
    return `${side} pozisyonda Stop Loss fiyatın ${isLong ? 'altında' : 'üstünde'} olmalı.`
  }
  if (takeProfit !== undefined && (isLong ? takeProfit <= referencePrice : takeProfit >= referencePrice)) {
    return `${side} pozisyonda Take Profit fiyatın ${isLong ? 'üstünde' : 'altında'} olmalı.`
  }
  return null
}

export interface OrderDraft {
  side: Side
  type: OrderType
  margin: number
  leverage: number
  available: number
  marketPrice: number
  limitPrice?: number
  stopLoss?: number
  takeProfit?: number
}

export function validateOrder(draft: OrderDraft): string | null {
  if (!(draft.marketPrice > 0)) return 'Bu parite için henüz piyasa fiyatı yok.'
  if (!(draft.margin > 0)) return 'Teminat sıfırdan büyük olmalı.'
  if (draft.margin > draft.available) return 'Teminat kullanılabilir bakiyeden büyük.'
  if (draft.type === 'LIMIT' && !(draft.limitPrice! > 0)) return 'Limit fiyatı girin.'
  const entry = draft.type === 'LIMIT' ? draft.limitPrice! : draft.marketPrice
  return validateTpSl(draft.side, entry, draft.stopLoss, draft.takeProfit)
}

/** Form alanını sayıya çevirir; boş ya da geçersizse undefined */
export function parseNumber(text: string): number | undefined {
  if (!text.trim()) return undefined
  const value = Number(text)
  return Number.isFinite(value) ? value : undefined
}
