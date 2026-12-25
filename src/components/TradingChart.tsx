import { useCallback, useEffect, useState } from 'react'
import {
  ArrowLeft, ArrowRight, CheckCircle2, Cloud, CloudOff, Grid3X3, Loader2, Magnet, Minus, MousePointer2, Ruler, Trash2, TrendingUp,
  type LucideIcon,
} from 'lucide-react'
import { useAccount } from '../hooks/account'
import { useCandleChart } from '../hooks/useCandleChart'
import { useDrawings, type SyncStatus } from '../hooks/useDrawings'
import { usePriceLines } from '../hooks/usePriceLines'
import { cn } from '../lib/cn'
import { formatCountdown } from '../lib/format'
import { INTERVALS, type Interval } from '../services/klines'
import type { Drawing, DrawingPoint, DrawingType } from '../types'
import { DrawingLayer } from './DrawingLayer'

const TOOLS: { type: DrawingType; label: string; icon: LucideIcon }[] = [
  { type: 'trend', label: 'Trend çizgisi', icon: TrendingUp },
  { type: 'horizontal', label: 'Yatay çizgi', icon: Minus },
  { type: 'fib', label: 'Fibonacci düzeltmesi', icon: Grid3X3 },
  { type: 'measure', label: 'Ölçüm', icon: Ruler },
]

const SYNC: Record<SyncStatus, { label: string; icon: LucideIcon; className: string }> = {
  loading: { label: 'Çizimler yükleniyor', icon: Cloud, className: 'text-text-muted animate-pulse' },
  saving: { label: 'Çizimler kaydediliyor', icon: Cloud, className: 'text-yellow-500 animate-pulse' },
  saved: { label: 'Çizimler kaydedildi', icon: CheckCircle2, className: 'text-success' },
  local: { label: 'Çizimler yalnızca bu tarayıcıda kayıtlı', icon: CloudOff, className: 'text-danger' },
}

const isTypingTarget = (target: EventTarget | null) =>
  target instanceof HTMLElement && (target.isContentEditable || /^(INPUT|TEXTAREA|SELECT)$/.test(target.tagName))

function Countdown({ interval }: { interval: Interval }) {
  const [now, setNow] = useState(Date.now)
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 1000)
    return () => clearInterval(timer)
  }, [])
  const ms = interval.seconds * 1000
  return <span title="Mumun kapanmasına kalan süre" className="font-mono text-xs text-text-muted">{formatCountdown(ms - (now % ms))}</span>
}

function ToolButton({ label, icon: Icon, isActive, onClick, disabled }: { label: string; icon: LucideIcon; isActive?: boolean; onClick: () => void; disabled?: boolean }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      aria-pressed={isActive}
      disabled={disabled}
      onClick={onClick}
      className={cn('rounded p-1.5 transition-colors disabled:opacity-40', isActive ? 'bg-primary text-white' : 'text-text-muted hover:bg-bg-hover hover:text-text')}
    >
      <Icon size={16} />
    </button>
  )
}

/** `key={symbol}` ile kullanın: çizimler ve seçim pariteye aittir */
export function TradingChart({ symbol, interval, onIntervalChange, isDark }: {
  symbol: string
  interval: Interval
  onIntervalChange: (interval: Interval) => void
  isDark: boolean
}) {
  const { positions, orders } = useAccount()
  const { containerRef, candles, handle, status } = useCandleChart(symbol, interval, isDark)
  const { drawings, change, status: syncStatus, isReady } = useDrawings(symbol)
  const [tool, setToolState] = useState<DrawingType | null>(null)
  const [start, setStart] = useState<DrawingPoint | null>(null)
  const [magnet, setMagnet] = useState(false)
  const [selectedId, setSelectedId] = useState<string | null>(null)
  usePriceLines(handle, symbol, positions, orders)

  // Araç değişince ya da Escape ile yarım kalan çizim iptal olur
  const setTool = useCallback((next: DrawingType | null) => {
    setToolState(next)
    setStart(null)
  }, [])

  const selected = drawings.find((d) => d.id === selectedId)
  const replace = (drawing: Drawing) => change(drawings.map((d) => (d.id === drawing.id ? drawing : d)))
  const removeSelected = () => {
    change(drawings.filter((d) => d.id !== selectedId))
    setSelectedId(null)
  }

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (isTypingTarget(e.target)) return
      if (e.key === 'Escape') {
        setTool(null)
        setSelectedId(null)
      } else if ((e.key === 'Delete' || e.key === 'Backspace') && selectedId) {
        change(drawings.filter((d) => d.id !== selectedId))
        setSelectedId(null)
      }
    }
    window.addEventListener('keydown', onKeyDown)
    return () => window.removeEventListener('keydown', onKeyDown)
  }, [selectedId, drawings, change, setTool])

  const sync = SYNC[syncStatus]

  return (
    <section aria-label={`${symbol} grafiği`} className="panel flex h-full min-h-0 flex-col overflow-hidden select-none">
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-border px-2">
        <div className="flex gap-1">
          {INTERVALS.map((item) => (
            <button
              key={item.value}
              type="button"
              aria-pressed={item.value === interval.value}
              onClick={() => onIntervalChange(item)}
              className={cn('rounded px-2 py-1 text-xs font-bold hover:bg-bg-hover', item.value === interval.value ? 'text-primary' : 'text-text-muted')}
            >
              {item.label}
            </button>
          ))}
        </div>
        <div className="flex items-center gap-2">
          <Countdown interval={interval} />
          <span title={sync.label}><sync.icon size={14} className={sync.className} aria-label={sync.label} /></span>
        </div>
      </div>

      <div className="relative min-h-0 flex-1" onPointerDown={() => !tool && setSelectedId(null)}>
        <div ref={containerRef} className="h-full w-full" />
        {handle && status === 'ready' && (
          <DrawingLayer
            handle={handle}
            candles={candles}
            intervalSeconds={interval.seconds}
            tool={tool}
            start={start}
            onStart={setStart}
            magnet={magnet}
            drawings={drawings}
            selectedId={selectedId}
            onSelect={setSelectedId}
            onChange={replace}
            onCreate={(drawing) => {
              change([...drawings, drawing])
              setTool(null)
              setSelectedId(drawing.id)
            }}
          />
        )}

        <div className="absolute top-2 left-2 z-20 flex items-start gap-2" onPointerDown={(e) => e.stopPropagation()}>
          <div className="flex flex-col gap-1 rounded-lg border border-border bg-bg-card p-1 shadow-sm">
            <ToolButton label="İmleç" icon={MousePointer2} isActive={tool === null} onClick={() => setTool(null)} />
            {TOOLS.map(({ type, label, icon }) => (
              <ToolButton key={type} label={label} icon={icon} isActive={tool === type} disabled={!isReady} onClick={() => setTool(tool === type ? null : type)} />
            ))}
            <ToolButton label="Mıknatıs: mumun açılış, kapanış, tepe ve dibine yapış" icon={Magnet} isActive={magnet} onClick={() => setMagnet(!magnet)} />
            <ToolButton
              label="Tüm çizimleri sil"
              icon={Trash2}
              disabled={drawings.length === 0}
              onClick={() => {
                if (window.confirm('Bu paritedeki tüm çizimler silinsin mi?')) change([])
              }}
            />
          </div>
          {selected && (
            <div className="flex gap-1 rounded-lg border border-border bg-bg-card p-1 shadow-sm">
              {selected.type === 'trend' && (
                <>
                  <ToolButton label="Sola uzat" icon={ArrowLeft} isActive={!!selected.extendLeft} onClick={() => replace({ ...selected, extendLeft: !selected.extendLeft })} />
                  <ToolButton label="Sağa uzat" icon={ArrowRight} isActive={!!selected.extendRight} onClick={() => replace({ ...selected, extendRight: !selected.extendRight })} />
                </>
              )}
              <ToolButton label="Çizimi sil" icon={Trash2} onClick={removeSelected} />
            </div>
          )}
        </div>

        {status !== 'ready' && (
          <div className="absolute inset-0 z-10 flex items-center justify-center bg-bg-card/80 text-sm text-text-muted">
            {status === 'loading' ? <Loader2 className="animate-spin text-primary" aria-label="Grafik yükleniyor" /> : 'Bu parite için grafik verisi alınamadı.'}
          </div>
        )}
      </div>
    </section>
  )
}
