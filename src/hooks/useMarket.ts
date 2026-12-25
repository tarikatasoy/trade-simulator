import { useCallback, useSyncExternalStore } from 'react'
import { getPrice, getTickers, subscribe } from '../services/market'

export const useTickers = () => useSyncExternalStore(subscribe, getTickers)

/** Yalnızca verilen paritenin fiyatı değişince yeniden çizdirir */
export const usePrice = (symbol: string) =>
  useSyncExternalStore(subscribe, useCallback(() => getPrice(symbol), [symbol]))

export const useTicker = (symbol: string) =>
  useSyncExternalStore(subscribe, useCallback(() => getTickers().get(symbol), [symbol]))
