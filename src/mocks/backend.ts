// Backend'in bellek içi taklidi. Uçlar ve alan adları services/api.ts'in beklediği gibidir;
// gerçek backend'in iş kuralları (komisyon, TP/SL ve likidasyon takibi vb.) burada YOKTUR.
import { estimateLiquidation, pnlOf } from '../lib/trading'
import type { Drawing, Side } from '../types'

interface Row {
  id: string
  symbol: string
  side: Side
  size: number
  leverage: number
  margin: number
  status: string
  created_at: string
  stop_loss: number | null
  take_profit: number | null
}
interface PositionRow extends Row {
  entry_price: number
  liquidation_price: number
  pnl: number
  closed_at: string | null
}
interface OrderRow extends Row {
  type: 'MARKET' | 'LIMIT'
  price: number | null
}

class MockError extends Error {
  status: number
  constructor(status: number, message: string) {
    super(message)
    this.status = status
  }
}

export function createMockBackend() {
  let nextId = 1
  const state = {
    balance: 10_000,
    positions: [] as PositionRow[],
    orders: [] as OrderRow[],
    favorites: ['BTCUSDT', 'ETHUSDT'],
    drawings: {} as Record<string, Drawing[]>,
  }
  const base = () => ({ id: String(nextId++), created_at: new Date().toISOString() })

  const openPosition = (order: Omit<Row, 'id' | 'created_at' | 'status'>, entry: number) => {
    const { symbol, side, size, leverage, margin, stop_loss, take_profit } = order
    state.positions.push({
      ...base(), symbol, side, size, leverage, margin, stop_loss, take_profit,
      entry_price: entry, liquidation_price: estimateLiquidation(side, entry, leverage), pnl: 0, status: 'OPEN', closed_at: null,
    })
  }
  const find = <T extends { id: string }>(rows: T[], id: string) => {
    const row = rows.find((r) => r.id === id)
    if (!row) throw new MockError(404, 'Kayıt bulunamadı')
    return row
  }

  // eslint-disable-next-line @typescript-eslint/no-explicit-any
  type Body = any
  const routes: [string, RegExp, (params: string[], body: Body) => unknown][] = [
    ['POST', /^\/auth\/login$/, (_, { username, password }) => {
      if (password === 'yanlis') throw new MockError(401, 'Invalid credentials')
      return { token: 'mock-token', user: { id: '1', username } }
    }],
    ['POST', /^\/auth\/register$/, (_, { username }) => ({ token: 'mock-token', user: { id: '1', username } })],
    ['GET', /^\/wallet$/, () => ({ wallet: { balance: String(state.balance) } })],
    ['POST', /^\/wallet\/deposit$/, (_, { amount }) => {
      state.balance += amount
      return { wallet: { balance: String(state.balance) } }
    }],
    ['GET', /^\/positions$/, () => ({ positions: state.positions.filter((p) => p.status === 'OPEN') })],
    ['GET', /^\/positions\/history$/, () => ({ positions: state.positions })],
    ['POST', /^\/positions\/(\w+)\/close$/, ([id], { close_price }) => {
      const position = find(state.positions, id)
      position.pnl = pnlOf({ side: position.side, size: position.size, entryPrice: position.entry_price }, close_price)
      position.status = 'CLOSED'
      position.closed_at = new Date().toISOString()
      state.balance += position.margin + position.pnl
      return { position }
    }],
    ['PATCH', /^\/positions\/(\w+)$/, ([id], body) => ({ position: Object.assign(find(state.positions, id), body) })],
    ['GET', /^\/orders$/, () => ({ orders: state.orders })],
    ['POST', /^\/orders$/, (_, body) => {
      const margin = body.size / body.leverage
      if (margin > state.balance) throw new MockError(400, 'Yetersiz bakiye')
      state.balance -= margin
      const row = { stop_loss: null, take_profit: null, ...body, margin }
      if (body.type === 'LIMIT') state.orders.push({ ...base(), ...row, status: 'PENDING' })
      else openPosition(row, body.current_price)
      return { ok: true }
    }],
    ['POST', /^\/orders\/(\w+)\/fill$/, ([id], { fill_price }) => {
      const order = find(state.orders, id)
      if (order.status !== 'PENDING') throw new MockError(409, 'Emir zaten kapanmış')
      order.status = 'FILLED'
      openPosition(order, fill_price)
      return { ok: true }
    }],
    ['DELETE', /^\/orders\/(\w+)$/, ([id]) => {
      const order = find(state.orders, id)
      if (order.status === 'PENDING') state.balance += order.margin
      order.status = 'CANCELLED'
      return { ok: true }
    }],
    ['GET', /^\/favorites$/, () => ({ favorites: state.favorites })],
    ['POST', /^\/favorites$/, (_, { symbol }) => {
      state.favorites = [...state.favorites, symbol]
      return { ok: true }
    }],
    ['DELETE', /^\/favorites\/(\w+)$/, ([symbol]) => {
      state.favorites = state.favorites.filter((s) => s !== symbol)
      return { ok: true }
    }],
    ['GET', /^\/drawings\/(\w+)$/, ([symbol]) => ({ drawings: state.drawings[symbol] ?? [] })],
    ['POST', /^\/drawings$/, (_, { symbol, drawings }) => {
      state.drawings[symbol] = drawings
      return { ok: true }
    }],
  ]

  const handle = async (method: string, path: string, body: unknown): Promise<Response> => {
    for (const [routeMethod, pattern, handler] of routes) {
      const match = method === routeMethod ? path.match(pattern) : null
      if (!match) continue
      try {
        return Response.json(handler(match.slice(1), body))
      } catch (error) {
        if (error instanceof MockError) return Response.json({ message: error.message }, { status: error.status })
        throw error
      }
    }
    return Response.json({ message: 'Not found' }, { status: 404 })
  }

  return { state, handle }
}
