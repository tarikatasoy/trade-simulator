import { API_URL } from '../lib/config'
import { closePriceFromPnl } from '../lib/trading'
import type { ClosedPosition, Drawing, NewOrder, Order, Position } from '../types'

const TOKEN_KEY = 'auth_token'
const USERNAME_KEY = 'auth_username'

export class ApiError extends Error {
  /** Yanıt hiç gelmediyse 0 */
  status: number
  constructor(message: string, status: number) {
    super(message)
    this.status = status
  }
}

export const getToken = () => localStorage.getItem(TOKEN_KEY)
export const getUsername = () => localStorage.getItem(USERNAME_KEY)

export function clearSession() {
  localStorage.removeItem(TOKEN_KEY)
  localStorage.removeItem(USERNAME_KEY)
}

let onSessionExpired = () => {}
export const setSessionExpiredHandler = (handler: () => void) => {
  onSessionExpired = handler
}

type Json = Record<string, unknown>

async function request<T = Json>(path: string, method = 'GET', body?: unknown): Promise<T> {
  const token = getToken()
  let response: Response
  try {
    response = await fetch(API_URL + path, {
      method,
      headers: {
        'Content-Type': 'application/json',
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body === undefined ? undefined : JSON.stringify(body),
    })
  } catch {
    throw new ApiError('Sunucuya ulaşılamıyor.', 0)
  }

  const data = await response.json().catch(() => null)
  if (response.ok) return data as T

  // Giriş formundaki 401 "yanlış şifre" demektir, oturumun bittiği anlamına gelmez
  if (response.status === 401 && !path.startsWith('/auth/')) onSessionExpired()
  throw new ApiError(data?.message || data?.error || 'İstek başarısız oldu.', response.status)
}

/** Backend listeyi ya doğrudan ya da `{ key: [...] }` içinde döndürüyor */
function listOf(data: unknown, ...keys: string[]): Json[] {
  if (Array.isArray(data)) return data
  for (const key of keys) {
    const value = (data as Json | null)?.[key]
    if (Array.isArray(value)) return value
  }
  return []
}

const optionalNumber = (value: unknown) => (value ? Number(value) : undefined)
const timestamp = (value: unknown) => new Date(value as string).getTime()

// --- Oturum ---
async function authenticate(path: string, username: string, password: string) {
  const { token } = await request<{ token?: string }>(path, 'POST', { username, password })
  if (!token) throw new ApiError('Sunucu oturum bilgisi döndürmedi.', 200)
  localStorage.setItem(TOKEN_KEY, token)
  localStorage.setItem(USERNAME_KEY, username)
}
export const login = (username: string, password: string) => authenticate('/auth/login', username, password)
export const register = (username: string, password: string) => authenticate('/auth/register', username, password)

// --- Cüzdan --- (dönen bakiye, pozisyonlarda kullanılan teminat düşülmüş hâlidir)
const balanceOf = (data: Json) => Number((data.wallet as Json | undefined)?.balance ?? data.balance)
export const getBalance = async () => balanceOf(await request('/wallet'))
export const deposit = async (amount: number) => balanceOf(await request('/wallet/deposit', 'POST', { amount }))

// --- Pozisyonlar ---
export async function getPositions(): Promise<Position[]> {
  const list = listOf(await request('/positions'), 'positions')
  return list
    .filter((p) => p.status !== 'CLOSED')
    .map((p) => ({
      id: p.id as string,
      symbol: p.symbol as string,
      side: p.side as Position['side'],
      entryPrice: Number(p.entry_price),
      size: Number(p.size),
      leverage: Number(p.leverage),
      margin: Number(p.margin),
      liquidationPrice: Number(p.liquidation_price),
      stopLoss: optionalNumber(p.stop_loss),
      takeProfit: optionalNumber(p.take_profit),
      createdAt: timestamp(p.created_at),
    }))
}

export async function getHistory(): Promise<ClosedPosition[]> {
  const list = listOf(await request('/positions/history'), 'positions', 'history')
  return list
    .filter((p) => p.status !== 'OPEN')
    .map((p) => {
      const base = { side: p.side as Position['side'], size: Number(p.size), entryPrice: Number(p.entry_price) }
      const realizedPnl = Number(p.pnl || 0)
      return {
        ...base,
        id: p.id as string,
        symbol: p.symbol as string,
        leverage: Number(p.leverage),
        realizedPnl,
        closePrice: closePriceFromPnl(base, realizedPnl),
        closedAt: timestamp(p.closed_at ?? p.updated_at ?? p.created_at),
      }
    })
    .sort((a, b) => b.closedAt - a.closedAt)
}

export const closePosition = (id: string, price: number) =>
  request(`/positions/${id}/close`, 'POST', { close_price: price })

/** Boş bırakılan değer `null` gider; alan hiç gönderilmezse backend bunu "değiştirme" sayabilir */
export const updateTpSl = (id: string, stopLoss?: number, takeProfit?: number) =>
  request(`/positions/${id}`, 'PATCH', { stop_loss: stopLoss ?? null, take_profit: takeProfit ?? null })

// --- Emirler ---
const FINISHED = ['FILLED', 'CANCELLED', 'CANCELED']

export async function getOpenOrders(): Promise<Order[]> {
  const list = listOf(await request('/orders'), 'orders')
  return list
    .filter((o) => !FINISHED.includes(o.status as string))
    .map((o) => ({
      id: o.id as string,
      symbol: o.symbol as string,
      side: o.side as Order['side'],
      type: o.type as Order['type'],
      price: Number(o.price || 0),
      size: Number(o.size),
      leverage: Number(o.leverage),
      margin: Number(o.size) / Number(o.leverage),
      createdAt: timestamp(o.created_at),
    }))
}

export const createOrder = (order: NewOrder) =>
  request('/orders', 'POST', {
    symbol: order.symbol,
    side: order.side,
    type: order.type,
    size: order.size,
    leverage: order.leverage,
    price: order.price,
    current_price: order.currentPrice,
    stop_loss: order.stopLoss,
    take_profit: order.takeProfit,
  })

export const fillOrder = (id: string, price: number) => request(`/orders/${id}/fill`, 'POST', { fill_price: price })
export const cancelOrder = (id: string) => request(`/orders/${id}`, 'DELETE')

// --- Favoriler ---
export async function getFavorites(): Promise<string[]> {
  const data = await request<unknown>('/favorites')
  const list = listOf(data, 'favorites') as unknown[]
  return list.map((f) => (typeof f === 'string' ? f : String((f as Json).symbol)))
}
export const addFavorite = (symbol: string) => request('/favorites', 'POST', { symbol })
export const removeFavorite = (symbol: string) => request(`/favorites/${symbol}`, 'DELETE')

// --- Çizimler ---
const isDrawing = (d: unknown): d is Drawing => {
  const { id, type, points } = (d ?? {}) as Partial<Drawing>
  return !!id && !!type && Array.isArray(points) && points.length >= (type === 'horizontal' ? 1 : 2)
}
export const getDrawings = async (symbol: string): Promise<Drawing[]> =>
  (listOf(await request<unknown>(`/drawings/${symbol}`), 'drawings') as unknown[]).filter(isDrawing)
export const saveDrawings = (symbol: string, drawings: Drawing[]) =>
  request('/drawings', 'POST', { symbol, drawings })
