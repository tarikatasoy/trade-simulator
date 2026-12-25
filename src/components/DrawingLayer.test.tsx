import { fireEvent, render } from '@testing-library/react'
import type { UTCTimestamp } from 'lightweight-charts'
import { beforeAll, expect, it, vi } from 'vitest'
import type { ChartHandle } from '../hooks/useCandleChart'
import type { Drawing, DrawingPoint } from '../types'
import { DrawingLayer } from './DrawingLayer'

// Bir mum 10 piksel, bir fiyat birimi 1 piksel (yukarıdan aşağı azalır)
const handle = {
  chart: {
    timeScale: () => ({
      width: () => 200,
      logicalToCoordinate: (l: number) => l * 10,
      coordinateToLogical: (x: number) => x / 10,
    }),
  },
  series: { priceToCoordinate: (p: number) => 100 - p, coordinateToPrice: (y: number) => 100 - y },
} as unknown as ChartHandle
const candles = Array.from({ length: 20 }, (_, i) => ({ time: (i * 60) as UTCTimestamp, open: 50, high: 60, low: 40, close: 55 }))

beforeAll(() => {
  // Sahte olaylarda gerçek bir işaretçi olmadığı için jsdom hata veriyor
  Element.prototype.setPointerCapture = () => {}
})

function setup(overrides: Partial<Parameters<typeof DrawingLayer>[0]> = {}) {
  const spies = {
    onStart: vi.fn<(p: DrawingPoint) => void>(),
    onSelect: vi.fn<(id: string | null) => void>(),
    onCreate: vi.fn<(d: Drawing) => void>(),
    onChange: vi.fn<(d: Drawing) => void>(),
  }
  const props = {
    handle, candles, intervalSeconds: 60, tool: null, start: null, magnet: false, drawings: [], selectedId: null,
    ...spies, ...overrides,
  }
  const { container } = render(<DrawingLayer {...props} />)
  return { ...spies, svg: container.querySelector('svg')! }
}
const at = (x: number, price: number) => ({ clientX: x, clientY: 100 - price, button: 0 })

it('horizontal line needs a single click', () => {
  const { svg, onCreate } = setup({ tool: 'horizontal' })
  fireEvent.pointerDown(svg, at(52, 70))
  expect(onCreate.mock.calls[0][0]).toMatchObject({ type: 'horizontal', points: [{ time: 300, price: 70 }] })
})

it('trend line is created from two clicks, magnet snaps to the candle', () => {
  const first = setup({ tool: 'trend', magnet: true })
  fireEvent.pointerDown(first.svg, at(50, 58))
  expect(first.onStart).toHaveBeenCalledWith({ time: 300, price: 60 })
  const second = setup({ tool: 'trend', start: { time: 300, price: 60 } })
  fireEvent.pointerDown(second.svg, at(100, 80))
  expect(second.onCreate.mock.calls[0][0].points).toEqual([{ time: 300, price: 60 }, { time: 600, price: 80 }])
})

it('dragging a shape moves both points in time and price', () => {
  const line: Drawing = { id: 'a', type: 'trend', points: [{ time: 300, price: 60 }, { time: 600, price: 80 }] }
  const { svg, onChange, onSelect } = setup({ drawings: [line] })
  const grab = svg.querySelector('line[stroke="transparent"]')!
  fireEvent.pointerDown(grab, at(70, 70))
  fireEvent.pointerMove(svg, at(90, 75))
  fireEvent.pointerUp(svg)
  expect(onSelect).toHaveBeenCalledWith('a')
  expect(onChange.mock.calls[0][0].points).toEqual([{ time: 420, price: 65 }, { time: 720, price: 85 }])
})
