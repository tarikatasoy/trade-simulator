import { describe, expect, it } from 'vitest'
import type { Order, Position } from '../types'
import {
  closePriceFromPnl, estimateLiquidation, parseNumber, pnlOf, shouldFill, summarizeHistory, summarizePortfolio, validateOrder, validateTpSl, type OrderDraft,
} from './trading'

const long = { side: 'LONG', size: 2000, entryPrice: 100 } as const
const short = { ...long, side: 'SHORT' } as const

it('pnl grows with the move in the direction of the position', () => {
  expect(pnlOf(long, 110)).toBeCloseTo(200)
  expect(pnlOf(short, 110)).toBeCloseTo(-200)
  expect(pnlOf({ ...long, entryPrice: 0 }, 110)).toBe(0)
})

it('close price is recovered from pnl', () => {
  for (const position of [long, short]) {
    expect(closePriceFromPnl(position, pnlOf(position, 93))).toBeCloseTo(93)
  }
})

it('liquidation estimate is below entry for longs, above for shorts', () => {
  expect(estimateLiquidation('LONG', 100, 20)).toBeCloseTo(95.5)
  expect(estimateLiquidation('SHORT', 100, 20)).toBeCloseTo(104.5)
  expect(estimateLiquidation('LONG', 100, 1)).toBeCloseTo(0.5)
})

it('portfolio adds margin back to the balance and uses live prices', () => {
  const position = { ...long, symbol: 'BTCUSDT', margin: 100 } as Position
  expect(summarizePortfolio(900, [position], () => 110)).toEqual({ balance: 1000, available: 900, usedMargin: 100, unrealizedPnl: 200, equity: 1200 })
  // Fiyat gelene kadar K/Z sıfır sayılır
  expect(summarizePortfolio(900, [position], () => undefined).equity).toBe(1000)
})

it('history summary', () => {
  const rows = [30, -10, 0].map((realizedPnl) => ({ realizedPnl })) as Parameters<typeof summarizeHistory>[0]
  expect(summarizeHistory(rows)).toEqual({ count: 3, totalPnl: 20, winRate: expect.closeTo(33.33, 2) })
  expect(summarizeHistory([]).winRate).toBe(0)
})

it('limit orders fill when price reaches the level from the right side', () => {
  const order = { type: 'LIMIT', price: 100 } as Order
  expect(shouldFill({ ...order, side: 'LONG' }, 100)).toBe(true)
  expect(shouldFill({ ...order, side: 'LONG' }, 101)).toBe(false)
  expect(shouldFill({ ...order, side: 'SHORT' }, 101)).toBe(true)
  expect(shouldFill({ ...order, side: 'SHORT' }, 99)).toBe(false)
  expect(shouldFill({ ...order, side: 'LONG' }, undefined)).toBe(false)
})

describe('validation', () => {
  const draft: OrderDraft = { side: 'LONG', type: 'MARKET', margin: 100, leverage: 10, available: 500, marketPrice: 100 }

  it('accepts a plain order and rejects impossible ones', () => {
    expect(validateOrder(draft)).toBeNull()
    expect(validateOrder({ ...draft, marketPrice: 0 })).toMatch(/piyasa fiyatı/)
    expect(validateOrder({ ...draft, margin: 0 })).toMatch(/sıfırdan büyük/)
    expect(validateOrder({ ...draft, margin: 501 })).toMatch(/bakiyeden büyük/)
    expect(validateOrder({ ...draft, type: 'LIMIT' })).toMatch(/Limit fiyatı/)
  })

  it('checks TP/SL against the entry of the order', () => {
    expect(validateOrder({ ...draft, type: 'LIMIT', limitPrice: 90, stopLoss: 95 })).toMatch(/Stop Loss/)
    expect(validateOrder({ ...draft, type: 'LIMIT', limitPrice: 90, stopLoss: 85, takeProfit: 95 })).toBeNull()
    expect(validateTpSl('SHORT', 100, 105, 95)).toBeNull()
    expect(validateTpSl('SHORT', 100, 95)).toMatch(/üstünde/)
    expect(validateTpSl('LONG', 100, -5)).toMatch(/sıfırdan büyük/)
  })
})

it('parseNumber treats empty and invalid text as missing', () => {
  expect(parseNumber(' ')).toBeUndefined()
  expect(parseNumber('abc')).toBeUndefined()
  expect(parseNumber('0.5')).toBe(0.5)
})
