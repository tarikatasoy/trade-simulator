import { useState } from 'react'
import { Activity, LogOut, Moon, Plus, Sun, WifiOff } from 'lucide-react'
import { useAccount } from '../hooks/account'
import { useTickers } from '../hooks/useMarket'
import { cn } from '../lib/cn'
import { formatPercent, formatSigned, formatUsd } from '../lib/format'
import { summarizePortfolio } from '../lib/trading'
import { DepositDialog } from './DepositDialog'

const signColor = (value: number) => (value > 0 ? 'text-success' : value < 0 ? 'text-danger' : 'text-text')

function usePortfolio() {
  const { available, positions } = useAccount()
  const tickers = useTickers()
  return summarizePortfolio(available, positions, (symbol) => tickers.get(symbol)?.price)
}

export function Logo() {
  return (
    <span className="flex items-center gap-2 font-bold tracking-widest">
      <span className="flex size-8 items-center justify-center rounded-lg bg-primary text-white"><Activity size={18} /></span>
      <span>TRADE<span className="text-primary">SIMULATOR</span></span>
    </span>
  )
}

function Stat({ label, children, className }: { label: string; children: string; className?: string }) {
  return (
    <div>
      <dt className="text-xs text-text-muted">{label}</dt>
      <dd className={cn('font-mono text-sm font-bold', className)}>{children}</dd>
    </div>
  )
}

export function PortfolioStats({ className }: { className: string }) {
  const { balance, available, usedMargin, unrealizedPnl, equity } = usePortfolio()
  return (
    <dl className={className}>
      <Stat label="Toplam varlık">{`${formatUsd(equity)} USDT`}</Stat>
      <Stat label="Açık K/Z" className={signColor(unrealizedPnl)}>
        {`${formatSigned(unrealizedPnl)} (${formatPercent(balance > 0 ? (unrealizedPnl / balance) * 100 : 0)})`}
      </Stat>
      <Stat label="Kullanılabilir">{formatUsd(available)}</Stat>
      <Stat label="Teminat">{`${formatUsd(usedMargin)} (${(equity > 0 ? (usedMargin / equity) * 100 : 0).toFixed(1)}%)`}</Stat>
    </dl>
  )
}

export function DepositButton({ className }: { className?: string }) {
  const [isOpen, setIsOpen] = useState(false)
  return (
    <>
      <button type="button" onClick={() => setIsOpen(true)} className={cn('btn bg-primary/15 text-primary hover:bg-primary/25', className)}>
        <Plus size={16} /> Bakiye ekle
      </button>
      {isOpen && <DepositDialog onClose={() => setIsOpen(false)} />}
    </>
  )
}

export function ThemeButton({ isDark, onToggle }: { isDark: boolean; onToggle: () => void }) {
  const label = isDark ? 'Açık temaya geç' : 'Koyu temaya geç'
  return (
    <button type="button" title={label} aria-label={label} onClick={onToggle} className="icon-btn">
      {isDark ? <Sun size={18} /> : <Moon size={18} />}
    </button>
  )
}

export function StaleBanner() {
  const { isStale } = useAccount()
  if (!isStale) return null
  return (
    <p role="status" className="flex shrink-0 items-center justify-center gap-2 bg-amber-600 px-4 py-1.5 text-sm text-white">
      <WifiOff size={16} /> Hesap bilgileri yenilenemiyor, gösterilenler eski olabilir.
    </p>
  )
}

export function Header({ isDark, onToggleTheme }: { isDark: boolean; onToggleTheme: () => void }) {
  const { username, logout } = useAccount()
  return (
    <header className="flex h-16 shrink-0 items-center justify-between gap-6 border-b border-border bg-bg-card px-4">
      <Logo />
      <PortfolioStats className="flex gap-8" />
      <div className="flex items-center gap-1">
        <DepositButton className="mr-2" />
        {username && <span className="hidden max-w-32 truncate text-sm text-text-muted xl:block">{username}</span>}
        <ThemeButton isDark={isDark} onToggle={onToggleTheme} />
        <button type="button" title="Çıkış yap" aria-label="Çıkış yap" onClick={logout} className="icon-btn"><LogOut size={18} /></button>
      </div>
    </header>
  )
}
