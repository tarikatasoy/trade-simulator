import { expect, it } from 'vitest'
import { extendLine, logicalToTime, snapToCandle, timeToLogical } from './drawings'

const bars = [0, 60, 120, 180].map((time) => ({ time: 1000 + time }))

it('time ↔ bar index works inside, between and outside the data', () => {
  expect(timeToLogical(bars, 60, 1060)).toBe(1)
  expect(timeToLogical(bars, 60, 1090)).toBe(1.5)
  expect(timeToLogical(bars, 60, 1300)).toBe(5)
  expect(timeToLogical(bars, 60, 880)).toBe(-2)
  for (const time of [880, 1000, 1090, 1180, 1300]) {
    expect(logicalToTime(bars, 60, timeToLogical(bars, 60, time)!)).toBe(time)
  }
  expect(timeToLogical([], 60, 1000)).toBeNull()
})

it('extends a line to the chart edges along its slope', () => {
  const [from, to] = extendLine({ x: 20, y: 20 }, { x: 40, y: 40 }, 100, true, true)
  expect(from).toEqual({ x: 0, y: 0 })
  expect(to).toEqual({ x: 100, y: 100 })
})

it('left and right follow the screen, not the drawing order', () => {
  const [from, to] = extendLine({ x: 40, y: 40 }, { x: 20, y: 20 }, 100, true, false)
  expect(from).toEqual({ x: 0, y: 0 })
  expect(to).toEqual({ x: 40, y: 40 })
})

it('vertical lines are left alone', () => {
  expect(extendLine({ x: 5, y: 1 }, { x: 5, y: 9 }, 100, true, true)).toEqual([{ x: 5, y: 1 }, { x: 5, y: 9 }])
})

it('magnet picks the nearest candle value', () => {
  const candle = { open: 10, high: 20, low: 5, close: 15 }
  expect(snapToCandle(18, candle)).toBe(20)
  expect(snapToCandle(11, candle)).toBe(10)
  expect(snapToCandle(11, undefined)).toBe(11)
})
