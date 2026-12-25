import { useState, type PointerEvent } from 'react'
import type { Logical } from 'lightweight-charts'
import type { ChartHandle } from '../hooks/useCandleChart'
import { extendLine, logicalToTime, snapToCandle, timeToLogical, type XY } from '../lib/drawings'
import { formatPercent, formatPrice } from '../lib/format'
import type { Candle } from '../services/klines'
import type { Drawing, DrawingPoint, DrawingType } from '../types'

const FIB_LEVELS = [0, 0.236, 0.382, 0.5, 0.618, 0.786, 1]
const YELLOW = '#eab308'
const BLUE = '#3b82f6'

// crypto.randomUUID yalnızca https'te var; yerel ağdan http ile açınca da çalışsın
const newId = () => Math.random().toString(36).slice(2, 11)

interface DrawingLayerProps {
  handle: ChartHandle
  candles: Candle[]
  intervalSeconds: number
  tool: DrawingType | null
  /** İki noktalı çizimin yerleştirilmiş ilk noktası */
  start: DrawingPoint | null
  onStart: (point: DrawingPoint) => void
  magnet: boolean
  drawings: Drawing[]
  selectedId: string | null
  onSelect: (id: string | null) => void
  onCreate: (drawing: Drawing) => void
  onChange: (drawing: Drawing) => void
}

interface Drag {
  original: Drawing
  /** Taşınan noktanın sırası; null ise şeklin tamamı */
  pointIndex: number | null
  startLogical: number
  startPrice: number
}

export function DrawingLayer(props: DrawingLayerProps) {
  const { handle, candles, intervalSeconds, tool, start, onStart, magnet, drawings, selectedId, onSelect, onCreate, onChange } = props
  const [svg, setSvg] = useState<SVGSVGElement | null>(null)
  const [cursor, setCursor] = useState<XY | null>(null)
  const [drag, setDrag] = useState<Drag | null>(null)
  const [dragged, setDragged] = useState<Drawing | null>(null)
  const { chart, series } = handle
  const timeScale = chart.timeScale()

  const toXY = (point: DrawingPoint): XY | null => {
    const logical = timeToLogical(candles, intervalSeconds, point.time)
    if (logical === null) return null
    const x = timeScale.logicalToCoordinate(logical as Logical)
    const y = series.priceToCoordinate(point.price)
    return x === null || y === null ? null : { x, y }
  }

  const locate = (e: PointerEvent) => {
    if (!svg) return null
    const rect = svg.getBoundingClientRect()
    const xy = { x: e.clientX - rect.left, y: e.clientY - rect.top }
    const logical = timeScale.coordinateToLogical(xy.x)
    const price = series.coordinateToPrice(xy.y)
    return logical === null || price === null ? null : { xy, logical: logical as number, price: price as number }
  }

  const toPoint = ({ logical, price }: { logical: number; price: number }): DrawingPoint | null => {
    const nearest = Math.round(logical)
    const time = logicalToTime(candles, intervalSeconds, nearest)
    if (time === null) return null
    return { time, price: magnet ? snapToCandle(price, candles[nearest]) : price }
  }

  // --- Yeni çizim ---
  const handleDrawPointerDown = (e: PointerEvent) => {
    if (!tool || e.button !== 0) return
    const location = locate(e)
    const point = location && toPoint(location)
    if (!point) return
    setCursor(location.xy)
    if (tool === 'horizontal') onCreate({ id: newId(), type: tool, points: [point] })
    else if (!start) onStart(point)
    else onCreate({ id: newId(), type: tool, points: [start, point] })
  }

  // --- Taşıma ---
  const startDrag = (e: PointerEvent, original: Drawing, pointIndex: number | null) => {
    if (tool || e.button !== 0) return
    const location = locate(e)
    if (!location) return
    e.stopPropagation()
    onSelect(original.id)
    svg?.setPointerCapture(e.pointerId)
    setDrag({ original, pointIndex, startLogical: location.logical, startPrice: location.price })
  }

  const handlePointerMove = (e: PointerEvent) => {
    const location = locate(e)
    if (!location) return
    if (tool) setCursor(location.xy)
    if (!drag) return
    const { original, pointIndex, startLogical, startPrice } = drag
    const points = original.points.map((point, index) => {
      if (pointIndex !== null) return index === pointIndex ? (toPoint(location) ?? point) : point
      const logical = timeToLogical(candles, intervalSeconds, point.time)
      if (logical === null) return point
      const time = logicalToTime(candles, intervalSeconds, logical + Math.round(location.logical - startLogical))
      return { time: time ?? point.time, price: point.price + location.price - startPrice }
    })
    setDragged({ ...original, points })
  }

  const endDrag = () => {
    if (dragged) onChange(dragged)
    setDrag(null)
    setDragged(null)
  }

  const width = timeScale.width()
  const visible = drawings.map((d) => (d.id === dragged?.id ? dragged : d))
  const preview: Drawing | null = (() => {
    if (!start || !cursor || !tool) return null
    const logical = timeScale.coordinateToLogical(cursor.x)
    const price = series.coordinateToPrice(cursor.y)
    const end = logical !== null && price !== null ? toPoint({ logical, price }) : null
    return end && { id: 'preview', type: tool, points: [start, end] }
  })()

  const renderShape = (d: Drawing) => {
    const isSelected = d.id === selectedId
    const color = isSelected ? BLUE : YELLOW
    const points = d.points.map(toXY)
    if (points.some((p) => p === null)) return null
    const [a, b] = points as XY[]
    const grab: Grab = { onPointerDown: (e) => startDrag(e, d, null), pointerEvents: tool ? 'none' : 'all' }
    const isPreview = d.id === 'preview'

    return (
      <g key={d.id} className={isPreview ? 'opacity-60' : 'cursor-move'}>
        {d.type === 'horizontal' && <HorizontalShape y={a.y} width={width} price={d.points[0].price} color={color} grab={grab} />}
        {d.type === 'trend' && (() => {
          const [from, to] = extendLine(a, b, width, !!d.extendLeft, !!d.extendRight)
          const line = { x1: from.x, y1: from.y, x2: to.x, y2: to.y }
          return (
            <>
              <line {...line} stroke={color} strokeWidth="2" />
              <line {...line} stroke="transparent" strokeWidth="20" {...grab} />
            </>
          )
        })()}
        {d.type === 'fib' && (
          <>
            <rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)} fill="transparent" {...grab} />
            {FIB_LEVELS.map((level) => {
              const y = a.y + (b.y - a.y) * level
              const price = d.points[0].price + (d.points[1].price - d.points[0].price) * level
              return (
                <g key={level}>
                  <line x1={a.x} x2={b.x} y1={y} y2={y} stroke={color} />
                  <text x={Math.max(a.x, b.x) + 6} y={y + 3} fontSize="10" fill={color}>{level} ({formatPrice(price)})</text>
                </g>
              )
            })}
          </>
        )}
        {d.type === 'measure' && <MeasureShape a={a} b={b} drawing={d} bars={barsBetween(d)} grab={grab} />}
        {isSelected && d.type !== 'horizontal' && points.map((p, index) => (
          <circle key={index} cx={p!.x} cy={p!.y} r="6" fill="white" stroke={color} strokeWidth="2" className="cursor-grab" {...grab} onPointerDown={(e) => startDrag(e, d, index)} />
        ))}
      </g>
    )
  }

  const barsBetween = (d: Drawing) => {
    const [from, to] = d.points.map((p) => timeToLogical(candles, intervalSeconds, p.time) ?? 0)
    return Math.abs(Math.round(to - from))
  }

  return (
    <svg
      ref={setSvg}
      className={`absolute inset-0 z-10 h-full w-full touch-none ${tool ? 'cursor-crosshair' : 'pointer-events-none'}`}
      onPointerDown={handleDrawPointerDown}
      onPointerMove={handlePointerMove}
      onPointerUp={endDrag}
      onPointerCancel={endDrag}
    >
      {visible.map(renderShape)}
      {preview && renderShape(preview)}
      {start && !preview && (() => {
        const xy = toXY(start)
        return xy && <circle cx={xy.x} cy={xy.y} r="3" fill={YELLOW} />
      })()}
    </svg>
  )
}

/** Fareyle/parmakla tutulabilen görünmez alanın özellikleri; diğer her şey tıklamayı grafiğe bırakır */
interface Grab {
  onPointerDown: (e: PointerEvent) => void
  pointerEvents: 'all' | 'none'
}

function HorizontalShape({ y, width, price, color, grab }: { y: number; width: number; price: number; color: string; grab: Grab }) {
  return (
    <>
      <line x1={0} x2={width} y1={y} y2={y} stroke={color} strokeWidth="2" />
      <line x1={0} x2={width} y1={y} y2={y} stroke="transparent" strokeWidth="20" {...grab} />
      <g transform={`translate(${width - 78}, ${y - 10})`}>
        <rect width="78" height="20" rx="4" fill={color} />
        <text x="39" y="14" fontSize="10" fontWeight="bold" fill="white" textAnchor="middle">{formatPrice(price)}</text>
      </g>
    </>
  )
}

function MeasureShape({ a, b, drawing, bars, grab }: { a: XY; b: XY; drawing: Drawing; bars: number; grab: Grab }) {
  const [from, to] = drawing.points
  const difference = to.price - from.price
  const color = difference >= 0 ? '#10b981' : '#ef4444'
  return (
    <>
      <rect x={Math.min(a.x, b.x)} y={Math.min(a.y, b.y)} width={Math.abs(b.x - a.x)} height={Math.abs(b.y - a.y)} fill={color} fillOpacity="0.2" stroke={color} {...grab} />
      <g transform={`translate(${(a.x + b.x) / 2}, ${Math.max(44, Math.min(a.y, b.y) - 6)})`}>
        <rect x="-62" y="-36" width="124" height="34" rx="4" fill="var(--bg-card)" stroke="var(--border-color)" />
        <text y="-22" fontSize="11" fontWeight="bold" fill={color} textAnchor="middle">{formatPercent((difference / from.price) * 100)}</text>
        <text y="-9" fontSize="10" fill="var(--text-muted)" textAnchor="middle">{formatPrice(Math.abs(difference))} · {bars} mum</text>
      </g>
    </>
  )
}
