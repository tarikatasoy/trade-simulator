import { useEffect, useRef } from 'react'
import { toast } from 'sonner'
import { formatPrice } from '../lib/format'
import { baseAsset } from '../lib/pairs'
import { shouldFill } from '../lib/trading'
import { fillOrder } from '../services/api'
import { getPrice, subscribe } from '../services/market'
import type { Order } from '../types'

/**
 * Limit emirleri tarayıcı eşleştirir: fiyat tetik seviyesine gelince backend'e "gerçekleşti" bildirilir.
 * Yani emirler yalnızca uygulama açıkken gerçekleşir.
 */
export function useLimitOrderMatcher(orders: Order[] | undefined, onFilled: () => void) {
  // Aynı emir arka arkaya gelen fiyatlarda birden çok kez gönderilmesin
  const sent = useRef(new Set<string>())

  useEffect(() => {
    if (!orders || orders.length === 0) return

    const check = () => {
      for (const order of orders) {
        const price = getPrice(order.symbol)
        if (sent.current.has(order.id) || !shouldFill(order, price)) continue
        sent.current.add(order.id)
        fillOrder(order.id, price!)
          .then(() => {
            toast.success(`${baseAsset(order.symbol)} ${order.side} limit emri gerçekleşti: ${formatPrice(price)}`)
            onFilled()
          })
          .catch((error) => {
            console.error('Limit emir gerçekleştirilemedi', error)
            // Hemen değil, biraz sonra yeniden dene; yoksa her fiyat değişiminde istek gider
            setTimeout(() => sent.current.delete(order.id), 5_000)
          })
      }
    }

    check()
    return subscribe(check)
  }, [orders, onFilled])
}
