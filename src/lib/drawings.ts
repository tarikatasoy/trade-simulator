// Çizim geometrisi. Grafik kütüphanesinden bağımsızdır, bu yüzden tek başına test edilebilir.

export interface XY {
  x: number
  y: number
}

interface Bar {
  time: number
}

/**
 * Zamanı grafikteki (kesirli olabilen) mum sırasına çevirir. Çizimler zamanla saklanır ama
 * 15 dakikalıkta çizilen bir nokta 4 saatlikte bir muma denk gelmez; arada kalan değer bu yüzden gerekir.
 * Verinin dışındaki zamanlar için mum aralığıyla ilerlenir.
 */
export function timeToLogical(bars: readonly Bar[], intervalSeconds: number, time: number): number | null {
  if (bars.length === 0) return null
  const first = bars[0].time
  const last = bars[bars.length - 1].time
  if (time <= first) return (time - first) / intervalSeconds
  if (time >= last) return bars.length - 1 + (time - last) / intervalSeconds

  let low = 0
  let high = bars.length - 1
  while (high - low > 1) {
    const middle = (low + high) >> 1
    if (bars[middle].time <= time) low = middle
    else high = middle
  }
  return low + (time - bars[low].time) / (bars[high].time - bars[low].time)
}

export function logicalToTime(bars: readonly Bar[], intervalSeconds: number, logical: number): number | null {
  if (bars.length === 0) return null
  const lastIndex = bars.length - 1
  if (logical <= 0) return Math.round(bars[0].time + logical * intervalSeconds)
  if (logical >= lastIndex) return Math.round(bars[lastIndex].time + (logical - lastIndex) * intervalSeconds)
  const index = Math.floor(logical)
  return Math.round(bars[index].time + (logical - index) * (bars[index + 1].time - bars[index].time))
}

/** Doğruyu istenen tarafta grafik kenarına kadar uzatır. Sol/sağ, çizim sırasına değil ekrana göredir. */
export function extendLine(a: XY, b: XY, width: number, left: boolean, right: boolean): [XY, XY] {
  let [start, end] = a.x <= b.x ? [a, b] : [b, a]
  if (start.x === end.x) return [start, end]
  const slope = (end.y - start.y) / (end.x - start.x)
  const at = (x: number): XY => ({ x, y: start.y + slope * (x - start.x) })
  const newStart = left && start.x > 0 ? at(0) : start
  const newEnd = right && end.x < width ? at(width) : end
  start = newStart
  end = newEnd
  return [start, end]
}

/** Fiyatı mumun en yakın açılış/kapanış/tepe/dip değerine yapıştırır */
export function snapToCandle(price: number, candle: { open: number; high: number; low: number; close: number } | undefined): number {
  if (!candle) return price
  return [candle.high, candle.low, candle.open, candle.close].reduce((best, value) =>
    Math.abs(value - price) < Math.abs(best - price) ? value : best,
  )
}
