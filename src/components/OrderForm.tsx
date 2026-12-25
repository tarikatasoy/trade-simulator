import { useState, type FormEvent } from 'react'
import { Loader2 } from 'lucide-react'
import { useAccount } from '../hooks/account'
import { usePrice } from '../hooks/useMarket'
import { cn } from '../lib/cn'
import { formatPrice, formatUsd } from '../lib/format'
import { baseAsset } from '../lib/pairs'
import { estimateLiquidation, MAX_LEVERAGE, parseNumber, validateOrder } from '../lib/trading'
import type { OrderType, Side } from '../types'
import { NumberField } from './NumberField'

const LEVERAGE_PRESETS = [1, 10, 20, 50, 100, 125]
const MARGIN_PERCENTS = [25, 50, 75, 100]
const NO_PRICES = { limit: '', stopLoss: '', takeProfit: '' }

interface OrderFormProps {
  symbol: string
  side: Side
  onSideChange: (side: Side) => void
  onPlaced?: (type: OrderType) => void
}

export function OrderForm({ symbol, side, onSideChange, onPlaced }: OrderFormProps) {
  const { available, placeOrder } = useAccount()
  const marketPrice = usePrice(symbol) ?? 0
  const [type, setType] = useState<OrderType>('MARKET')
  const [leverage, setLeverage] = useState(20)
  const [marginText, setMarginText] = useState('100')
  // Fiyatlar pariteye aittir: BTC için yazılan limit, ETH'ye geçince kalmamalı
  const [pricesFor, setPricesFor] = useState({ symbol, ...NO_PRICES })
  const prices = pricesFor.symbol === symbol ? pricesFor : { symbol, ...NO_PRICES }
  const setPrice = (key: keyof typeof NO_PRICES) => (value: string) => setPricesFor({ ...prices, [key]: value })
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const isLong = side === 'LONG'
  const margin = parseNumber(marginText) ?? 0
  const limitPrice = type === 'LIMIT' ? parseNumber(prices.limit) : undefined
  const entryPrice = (type === 'LIMIT' ? limitPrice : marketPrice) ?? 0
  const size = margin * leverage

  const chooseType = (next: OrderType) => {
    setType(next)
    setError(null)
    if (next === 'LIMIT' && !prices.limit && marketPrice) setPrice('limit')(String(marketPrice))
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    const stopLoss = parseNumber(prices.stopLoss)
    const takeProfit = parseNumber(prices.takeProfit)
    const problem = validateOrder({ side, type, margin, leverage, available, marketPrice, limitPrice, stopLoss, takeProfit })
    setError(problem)
    if (problem) return

    setIsSubmitting(true)
    const ok = await placeOrder({ symbol, side, type, size, leverage, price: limitPrice, currentPrice: marketPrice, stopLoss, takeProfit })
    setIsSubmitting(false)
    if (!ok) return
    setPricesFor({ symbol, ...NO_PRICES, limit: prices.limit })
    onPlaced?.(type)
  }

  const summary = [
    ['Pozisyon büyüklüğü', `${formatUsd(size)} USDT`],
    ['Miktar', entryPrice > 0 ? `≈ ${(size / entryPrice).toLocaleString('en-US', { maximumSignificantDigits: 6 })} ${baseAsset(symbol)}` : '-'],
    ['Tahmini likidasyon', formatPrice(estimateLiquidation(side, entryPrice, leverage))],
  ]

  return (
    <form onSubmit={handleSubmit} noValidate aria-label="Emir formu" className="panel flex h-full min-h-0 flex-col gap-4 overflow-y-auto p-4">
      <div className="flex items-center justify-between">
        <h2 className="font-bold">{baseAsset(symbol)}<span className="font-normal text-text-muted">/USDT</span></h2>
        <span className="font-mono text-sm">{formatPrice(marketPrice)}</span>
      </div>

      <div role="group" aria-label="Yön" className="grid grid-cols-2 gap-1 rounded-lg bg-bg-hover p-1">
        {(['LONG', 'SHORT'] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={side === option}
            onClick={() => {
              onSideChange(option)
              setError(null)
            }}
            className={cn('rounded py-2 text-sm font-bold', side !== option ? 'text-text-muted hover:text-text' : option === 'LONG' ? 'bg-success text-white' : 'bg-danger text-white')}
          >
            {option}
          </button>
        ))}
      </div>

      <div role="group" aria-label="Emir tipi" className="flex gap-4 border-b border-border text-sm">
        {(['MARKET', 'LIMIT'] as const).map((option) => (
          <button
            key={option}
            type="button"
            aria-pressed={type === option}
            onClick={() => chooseType(option)}
            className={cn('-mb-px border-b-2 pb-2 font-bold', type === option ? 'border-primary text-primary' : 'border-transparent text-text-muted hover:text-text')}
          >
            {option === 'MARKET' ? 'Market' : 'Limit'}
          </button>
        ))}
      </div>

      {type === 'LIMIT' && (
        <div>
          <NumberField label="Limit fiyatı" value={prices.limit} onValueChange={setPrice('limit')} />
          <p className="mt-1 text-xs text-text-muted">Limit emirler yalnızca uygulama bir sekmede açıkken gerçekleşir.</p>
        </div>
      )}

      <div>
        <NumberField
          label="Teminat (USDT)"
          aside={<span>Kullanılabilir: <span className="font-mono">{formatUsd(available)}</span></span>}
          value={marginText}
          onValueChange={setMarginText}
        />
        <div className="mt-2 grid grid-cols-4 gap-1">
          {MARGIN_PERCENTS.map((percent) => (
            // Aşağı yuvarla ki %100 kullanılabilir bakiyeyi kuruş farkıyla aşmasın
            <button key={percent} type="button" onClick={() => setMarginText(String(Math.floor(available * percent) / 100))} className="btn-outline px-0 py-1 text-xs">
              %{percent}
            </button>
          ))}
        </div>
      </div>

      <div>
        <label className="block">
          <span className="mb-1 flex justify-between text-xs text-text-muted">
            Kaldıraç <b className="font-mono text-primary">{leverage}x</b>
          </span>
          <input type="range" min="1" max={MAX_LEVERAGE} value={leverage} onChange={(e) => setLeverage(Number(e.target.value))} className="w-full accent-primary" />
        </label>
        <div className="mt-1 grid grid-cols-6 gap-1">
          {LEVERAGE_PRESETS.map((preset) => (
            <button key={preset} type="button" aria-pressed={leverage === preset} onClick={() => setLeverage(preset)} className={cn('btn-outline px-0 py-1 text-xs', leverage === preset && 'border-primary text-primary')}>
              {preset}x
            </button>
          ))}
        </div>
      </div>

      <div className="grid grid-cols-2 gap-3">
        <NumberField label="Take Profit" placeholder="İsteğe bağlı" value={prices.takeProfit} onValueChange={setPrice('takeProfit')} />
        <NumberField label="Stop Loss" placeholder="İsteğe bağlı" value={prices.stopLoss} onValueChange={setPrice('stopLoss')} />
      </div>

      <dl className="space-y-1 rounded-lg bg-bg-hover p-3 text-xs">
        {summary.map(([label, value]) => (
          <div key={label} className="flex justify-between gap-2">
            <dt className="text-text-muted">{label}</dt>
            <dd className="font-mono">{value}</dd>
          </div>
        ))}
      </dl>

      {error && <p role="alert" className="text-sm text-danger">{error}</p>}

      <button type="submit" disabled={isSubmitting} className={cn('btn mt-auto w-full shrink-0 py-3 text-base text-white', isLong ? 'bg-success' : 'bg-danger')}>
        {isSubmitting && <Loader2 size={18} className="animate-spin" />}
        {type === 'LIMIT' ? `Limit ${side} emri gir` : `${side} aç`}
      </button>
    </form>
  )
}
