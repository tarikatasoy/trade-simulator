import { useEffect } from 'react'
import { LineStyle, type IPriceLine } from 'lightweight-charts'
import { formatSigned } from '../lib/format'
import { pnlOf } from '../lib/trading'
import type { Order, Position } from '../types'
import type { ChartHandle } from './useCandleChart'
import { usePrice } from './useMarket'

const GREEN = '#10b981'
const RED = '#ef4444'
const ORANGE = '#f97316'
const BLUE = '#3b82f6'

/** Paritedeki açık pozisyon ve limit emirlerini grafikte yatay çizgi olarak gösterir */
export function usePriceLines(handle: ChartHandle | null, symbol: string, positions: Position[], orders: Order[]) {
  const price = usePrice(symbol)

  useEffect(() => {
    if (!handle) return
    const { series } = handle
    const lines: IPriceLine[] = []
    const add = (value: number | undefined, title: string, color: string, solid = false) => {
      if (!value) return
      lines.push(series.createPriceLine({
        price: value, title, color, lineWidth: solid ? 2 : 1, lineStyle: solid ? LineStyle.Solid : LineStyle.Dashed,
      }))
    }

    for (const position of positions) {
      if (position.symbol !== symbol) continue
      const pnl = price ? pnlOf(position, price) : 0
      add(position.entryPrice, `${position.side} ${formatSigned(pnl)}`, pnl >= 0 ? GREEN : RED, true)
      add(position.takeProfit, 'TP', GREEN)
      add(position.stopLoss, 'SL', RED)
      add(position.liquidationPrice, 'LİK', ORANGE)
    }
    for (const order of orders) {
      if (order.symbol === symbol) add(order.price, `LİMİT ${order.side}`, BLUE)
    }

    return () => {
      if (!handle.isRemoved()) lines.forEach((line) => series.removePriceLine(line))
    }
  }, [handle, symbol, positions, orders, price])
}
