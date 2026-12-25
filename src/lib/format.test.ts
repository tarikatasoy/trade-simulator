import type { UTCTimestamp } from 'lightweight-charts'
import { expect, it } from 'vitest'
import { applyPrice } from '../services/klines'
import { formatCountdown, formatPrice, formatSigned } from './format'

it('prices keep enough decimals for cheap coins', () => {
  expect(formatPrice(88123.456)).toBe('88,123.46')
  expect(formatPrice(0.00000712)).toBe('0.00000712')
  expect(formatPrice(undefined)).toBe('-')
  expect(formatSigned(-3.1)).toBe('-3.10')
})

it('countdown shows hours only when needed', () => {
  expect(formatCountdown(65_000)).toBe('1:05')
  expect(formatCountdown(3 * 3600_000 + 5_000)).toBe('3:00:05')
})

it('live price updates the last candle or opens a new one', () => {
  const last = { time: 600 as UTCTimestamp, open: 10, high: 12, low: 9, close: 11 }
  expect(applyPrice(last, 13, 60, 630)).toEqual({ ...last, high: 13, close: 13 })
  expect(applyPrice(last, 8, 60, 665)).toEqual({ time: 660, open: 11, high: 11, low: 8, close: 8 })
  expect(applyPrice(last, 8, 60, 500)).toBeNull()
})
