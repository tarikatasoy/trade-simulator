import { createContext, useContext } from 'react'
import type { ClosedPosition, NewOrder, Order, Position } from '../types'

export interface Account {
  username: string | null
  /** İlk veri gelene kadar true */
  isLoading: boolean
  /** Son yenileme başarısızsa true; ekrandaki veriler eski olabilir */
  isStale: boolean
  available: number
  positions: Position[]
  orders: Order[]
  history: ClosedPosition[]
  favorites: ReadonlySet<string>
  // İşlemler hatayı kendileri bildirir; başarılıysa true döner
  placeOrder: (order: NewOrder) => Promise<boolean>
  cancelOrder: (order: Order) => Promise<boolean>
  closePosition: (position: Position) => Promise<boolean>
  updateTpSl: (position: Position, stopLoss?: number, takeProfit?: number) => Promise<boolean>
  deposit: (amount: number) => Promise<boolean>
  toggleFavorite: (symbol: string) => void
  logout: () => void
}

export const AccountContext = createContext<Account | null>(null)

export function useAccount(): Account {
  const account = useContext(AccountContext)
  if (!account) throw new Error('useAccount must be used inside <AccountProvider>')
  return account
}
