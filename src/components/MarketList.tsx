import { memo, useState } from 'react'
import { Search, Star } from 'lucide-react'
import { useAccount } from '../hooks/account'
import { useTicker } from '../hooks/useMarket'
import { cn } from '../lib/cn'
import { formatPercent, formatPrice } from '../lib/format'
import { baseAsset, PAIRS } from '../lib/pairs'

interface MarketRowProps {
  symbol: string
  isSelected: boolean
  isFavorite: boolean
  onSelect: (symbol: string) => void
  onToggleFavorite: (symbol: string) => void
}

// memo + parite başına abonelik: her fiyatta yalnızca değişen satır çizilir
const MarketRow = memo(function MarketRow({ symbol, isSelected, isFavorite, onSelect, onToggleFavorite }: MarketRowProps) {
  const ticker = useTicker(symbol)
  const name = baseAsset(symbol)
  return (
    <li className={cn('flex items-center border-l-2', isSelected ? 'border-primary bg-primary/10' : 'border-transparent hover:bg-bg-hover')}>
      <button
        type="button"
        aria-pressed={isFavorite}
        aria-label={`${name} favori`}
        onClick={() => onToggleFavorite(symbol)}
        className={cn('p-3 hover:text-yellow-500', isFavorite ? 'text-yellow-500' : 'text-text-muted')}
      >
        <Star size={14} fill={isFavorite ? 'currentColor' : 'none'} />
      </button>
      <button type="button" aria-current={isSelected} onClick={() => onSelect(symbol)} className="flex min-w-0 flex-1 items-center justify-between gap-2 py-2.5 pr-3 text-left">
        <span className="text-sm font-bold">{name}<span className="text-xs font-normal text-text-muted">/USDT</span></span>
        {ticker ? (
          <span className="text-right">
            <span className="block font-mono text-xs">{formatPrice(ticker.price)}</span>
            <span className={cn('block text-xs', ticker.change24h >= 0 ? 'text-success' : 'text-danger')}>{formatPercent(ticker.change24h)}</span>
          </span>
        ) : (
          <span title="Binance bu parite için fiyat göndermedi" className="text-xs text-text-muted">veri yok</span>
        )}
      </button>
    </li>
  )
})

export function MarketList({ selected, onSelect }: { selected: string; onSelect: (symbol: string) => void }) {
  const { favorites, toggleFavorite } = useAccount()
  const [query, setQuery] = useState('')
  const [onlyFavorites, setOnlyFavorites] = useState(false)
  const search = query.trim().toUpperCase()
  const pairs = PAIRS.filter((p) => p.includes(search) && (!onlyFavorites || favorites.has(p)))

  return (
    <section aria-label="Pariteler" className="panel flex h-full min-h-0 flex-col overflow-hidden">
      <div className="flex gap-2 border-b border-border p-3">
        <div className="relative flex-1">
          <Search size={14} className="absolute top-1/2 left-3 -translate-y-1/2 text-text-muted" />
          <input type="search" aria-label="Parite ara" placeholder="Parite ara..." value={query} onChange={(e) => setQuery(e.target.value)} className="field pl-9" />
        </div>
        <button
          type="button"
          title="Yalnızca favoriler"
          aria-label="Yalnızca favoriler"
          aria-pressed={onlyFavorites}
          onClick={() => setOnlyFavorites(!onlyFavorites)}
          className={cn('rounded-lg border px-3', onlyFavorites ? 'border-yellow-500 bg-yellow-500/20 text-yellow-500' : 'border-border text-text-muted hover:text-text')}
        >
          <Star size={14} fill={onlyFavorites ? 'currentColor' : 'none'} />
        </button>
      </div>
      <ul className="min-h-0 flex-1 divide-y divide-border overflow-y-auto">
        {pairs.map((symbol) => (
          <MarketRow
            key={symbol}
            symbol={symbol}
            isSelected={symbol === selected}
            isFavorite={favorites.has(symbol)}
            onSelect={onSelect}
            onToggleFavorite={toggleFavorite}
          />
        ))}
        {pairs.length === 0 && (
          <li className="p-6 text-center text-sm text-text-muted">{onlyFavorites && !search ? 'Henüz favorin yok.' : 'Eşleşen parite yok.'}</li>
        )}
      </ul>
    </section>
  )
}
