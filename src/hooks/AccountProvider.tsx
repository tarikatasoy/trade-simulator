import { useCallback, useEffect, useMemo, useRef, useState, type ReactNode } from 'react'
import { toast } from 'sonner'
import { baseAsset } from '../lib/pairs'
import { formatPrice, formatUsd } from '../lib/format'
import * as api from '../services/api'
import { getPrice } from '../services/market'
import type { ClosedPosition, Order, Position } from '../types'
import { AccountContext, type Account } from './account'
import { useLimitOrderMatcher } from './useLimitOrderMatcher'

const POLL_MS = 6_000

const messageOf = (error: unknown, fallback: string) => (error instanceof Error && error.message ? error.message : fallback)

interface Snapshot {
  available: number
  positions: Position[]
  orders: Order[]
  history: ClosedPosition[]
}

export function AccountProvider({ onLogout, children }: { onLogout: () => void; children: ReactNode }) {
  const [snapshot, setSnapshot] = useState<Snapshot | null>(null)
  const [isStale, setIsStale] = useState(false)
  const [favorites, setFavorites] = useState<ReadonlySet<string>>(new Set())
  const latestRequest = useRef(0)

  const refresh = useCallback(async () => {
    const id = ++latestRequest.current
    try {
      const [available, positions, orders, history] = await Promise.all([
        api.getBalance(),
        api.getPositions(),
        api.getOpenOrders(),
        api.getHistory(),
      ])
      // Yavaş kalan eski bir yanıt, yenisinin üzerine yazmasın
      if (id !== latestRequest.current) return
      setSnapshot({ available, positions, orders, history })
      setIsStale(false)
    } catch (error) {
      if (id !== latestRequest.current) return
      console.error('Hesap yenilenemedi', error)
      setIsStale(true)
    }
  }, [])

  useEffect(() => {
    const refreshIfVisible = () => {
      if (!document.hidden) void refresh()
    }
    refreshIfVisible()
    const timer = setInterval(refreshIfVisible, POLL_MS)
    document.addEventListener('visibilitychange', refreshIfVisible)
    return () => {
      clearInterval(timer)
      document.removeEventListener('visibilitychange', refreshIfVisible)
    }
  }, [refresh])

  useEffect(() => {
    api.getFavorites()
      .then((symbols) => setFavorites(new Set(symbols)))
      .catch((error) => console.warn('Favoriler yüklenemedi', error))
  }, [])

  const orders = snapshot?.orders
  useLimitOrderMatcher(orders, refresh)

  const actions = useMemo(() => {
    const run = async (action: () => Promise<unknown>, success: string, failure: string) => {
      try {
        await action()
        toast.success(success)
        return true
      } catch (error) {
        toast.error(messageOf(error, failure))
        return false
      } finally {
        void refresh()
      }
    }

    return {
      placeOrder: (order) =>
        run(
          () => api.createOrder(order),
          order.type === 'LIMIT'
            ? `${baseAsset(order.symbol)} limit emri girildi: ${formatPrice(order.price)}`
            : `${baseAsset(order.symbol)} ${order.side} pozisyon açıldı`,
          'Emir gönderilemedi.',
        ),
      cancelOrder: (order) => run(() => api.cancelOrder(order.id), 'Emir iptal edildi', 'Emir iptal edilemedi.'),
      closePosition: async (position) => {
        const price = getPrice(position.symbol)
        if (!price) {
          toast.error(`${baseAsset(position.symbol)} için piyasa fiyatı yok, pozisyon şu an kapatılamaz.`)
          return false
        }
        return run(() => api.closePosition(position.id, price), `${baseAsset(position.symbol)} pozisyonu kapatıldı`, 'Pozisyon kapatılamadı.')
      },
      updateTpSl: (position, stopLoss, takeProfit) =>
        run(() => api.updateTpSl(position.id, stopLoss, takeProfit), 'TP/SL güncellendi', 'TP/SL güncellenemedi.'),
      deposit: (amount) => run(() => api.deposit(amount), `${formatUsd(amount)} USDT sanal bakiye eklendi`, 'Bakiye eklenemedi.'),
      logout: onLogout,
    } satisfies Partial<Account>
  }, [refresh, onLogout])

  const toggleFavorite = useCallback(
    (symbol: string) => {
      const isAdding = !favorites.has(symbol)
      const apply = (add: boolean) =>
        setFavorites((current) => {
          const next = new Set(current)
          if (add) next.add(symbol)
          else next.delete(symbol)
          return next
        })
      apply(isAdding) // beklemeden göster, hata olursa geri al
      const save = isAdding ? api.addFavorite(symbol) : api.removeFavorite(symbol)
      save.catch((error) => {
        apply(!isAdding)
        toast.error(messageOf(error, 'Favori kaydedilemedi.'))
      })
    },
    [favorites],
  )

  const account = useMemo<Account>(
    () => ({
      username: api.getUsername(),
      isLoading: snapshot === null,
      isStale,
      available: snapshot?.available ?? 0,
      positions: snapshot?.positions ?? [],
      orders: snapshot?.orders ?? [],
      history: snapshot?.history ?? [],
      favorites,
      toggleFavorite,
      ...actions,
    }),
    [snapshot, isStale, favorites, toggleFavorite, actions],
  )

  return <AccountContext.Provider value={account}>{children}</AccountContext.Provider>
}
