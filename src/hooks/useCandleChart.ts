import { useCallback, useEffect, useRef, useState } from 'react'
import {
  CandlestickSeries,
  ColorType,
  createChart,
  CrosshairMode,
  type IChartApi,
  type ISeriesApi,
} from 'lightweight-charts'
import { priceDecimals } from '../lib/format'
import { applyPrice, fetchCandles, type Candle, type Interval } from '../services/klines'
import { getPrice, subscribe } from '../services/market'

export interface ChartHandle {
  chart: IChartApi
  series: ISeriesApi<'Candlestick'>
  /** Grafik kaldırıldı mı? Kaldırılmış grafiğe yapılan her çağrı sonradan hata fırlatır. */
  isRemoved: () => boolean
}

const themeOptions = (isDark: boolean) => ({
  layout: {
    background: { type: ColorType.Solid, color: 'transparent' },
    textColor: isDark ? '#9ca3af' : '#64748b',
  },
  grid: {
    vertLines: { color: isDark ? 'rgba(31, 41, 55, 0.4)' : '#e2e8f0' },
    horzLines: { color: isDark ? 'rgba(31, 41, 55, 0.4)' : '#e2e8f0' },
  },
  timeScale: { borderColor: isDark ? '#374151' : '#cbd5e1' },
  rightPriceScale: { borderColor: isDark ? '#374151' : '#cbd5e1' },
})

/** Mum grafiğini kurar, geçmişi yükler ve anlık fiyatla günceller */
export function useCandleChart(symbol: string, interval: Interval, isDark: boolean) {
  const containerRef = useRef<HTMLDivElement>(null)
  const [handle, setHandle] = useState<ChartHandle | null>(null)
  const [loaded, setLoaded] = useState<{ key: string; candles: Candle[]; failed: boolean }>({ key: '', candles: [], failed: false })
  /** Grafik kaydığında/ölçeklendiğinde artar; üstteki çizimler buna göre yeniden konumlanır */
  const [, setViewVersion] = useState(0)
  const frame = useRef(0)
  const key = `${symbol}:${interval.value}`

  const markViewChanged = useCallback(() => {
    cancelAnimationFrame(frame.current)
    frame.current = requestAnimationFrame(() => setViewVersion((v) => v + 1))
  }, [])

  // Grafik bir kez kurulur; tema ve veri değişince yeniden oluşturulmaz
  useEffect(() => {
    const container = containerRef.current
    if (!container) return
    const chart = createChart(container, {
      autoSize: true,
      crosshair: { mode: CrosshairMode.Normal },
      timeScale: { timeVisible: true, secondsVisible: false },
    })
    const series = chart.addSeries(CandlestickSeries, {
      upColor: '#10b981',
      downColor: '#ef4444',
      borderVisible: false,
      wickUpColor: '#10b981',
      wickDownColor: '#ef4444',
    })
    let removed = false
    setHandle({ chart, series, isRemoved: () => removed })

    chart.timeScale().subscribeVisibleLogicalRangeChange(markViewChanged)
    chart.timeScale().subscribeSizeChange(markViewChanged)
    // Fiyat ekseninin değiştiğini bildiren bir olay yok; onu değiştirebilen hareketleri izle
    const events = ['pointermove', 'pointerup', 'wheel', 'dblclick'] as const
    events.forEach((name) => container.addEventListener(name, markViewChanged, { passive: true }))

    return () => {
      events.forEach((name) => container.removeEventListener(name, markViewChanged))
      cancelAnimationFrame(frame.current)
      setHandle(null)
      removed = true
      chart.remove()
    }
  }, [markViewChanged])

  useEffect(() => {
    handle?.chart.applyOptions(themeOptions(isDark))
  }, [handle, isDark])

  // Geçmiş mumlar, ardından anlık fiyat
  useEffect(() => {
    if (!handle) return
    const { chart, series } = handle
    const controller = new AbortController()
    let candles: Candle[] = []
    let unsubscribe = () => {}
    series.setData([])

    const applyLatestPrice = () => {
      const price = getPrice(symbol)
      const last = candles.at(-1)
      if (!price || !last || last.close === price) return
      const next = applyPrice(last, price, interval.seconds, Date.now() / 1000)
      if (!next) return
      series.update(next)
      candles = next.time === last.time ? [...candles.slice(0, -1), next] : [...candles, next]
      setLoaded({ key, candles, failed: false })
    }

    fetchCandles(symbol, interval.value, controller.signal)
      .then((history) => {
        if (controller.signal.aborted) return
        candles = history
        const precision = priceDecimals(candles.at(-1)?.close ?? 0)
        series.applyOptions({ priceFormat: { type: 'price', precision, minMove: 1 / 10 ** precision } })
        series.setData(candles)
        series.priceScale().applyOptions({ autoScale: true })
        chart.timeScale().scrollToRealTime()
        setLoaded({ key, candles, failed: candles.length === 0 })
        markViewChanged()
        applyLatestPrice()
        unsubscribe = subscribe(applyLatestPrice)
      })
      .catch((error) => {
        if (controller.signal.aborted) return
        console.error('Mum verisi alınamadı', error)
        setLoaded({ key, candles: [], failed: true })
      })

    return () => {
      controller.abort()
      unsubscribe()
    }
  }, [handle, symbol, interval, key, markViewChanged])

  const isCurrent = loaded.key === key
  const status = !isCurrent ? 'loading' : loaded.failed ? 'failed' : 'ready'
  return { containerRef, candles: loaded.candles, handle, status } as const
}
