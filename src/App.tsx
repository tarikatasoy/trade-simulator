import { useCallback, useEffect, useState } from 'react'
import { ChartCandlestick, CirclePlus, Layers, List, LogOut, Wallet, type LucideIcon } from 'lucide-react'
import { Toaster } from 'sonner'
import { AuthScreen } from './components/AuthScreen'
import { DepositButton, Header, PortfolioStats, StaleBanner, ThemeButton } from './components/Header'
import { MarketList } from './components/MarketList'
import { OrderForm } from './components/OrderForm'
import { PositionsPanel, type PanelTab } from './components/PositionsPanel'
import { TradingChart } from './components/TradingChart'
import { useAccount } from './hooks/account'
import { AccountProvider } from './hooks/AccountProvider'
import { useTicker } from './hooks/useMarket'
import { useMediaQuery } from './hooks/useMediaQuery'
import { useTheme } from './hooks/useTheme'
import { cn } from './lib/cn'
import { formatPercent, formatPrice } from './lib/format'
import { baseAsset } from './lib/pairs'
import { clearSession, getToken, setSessionExpiredHandler } from './services/api'
import { INTERVALS, type Interval } from './services/klines'
import type { OrderType, Side } from './types'

export default function App() {
  const [isAuthenticated, setIsAuthenticated] = useState(() => getToken() !== null)
  const { isDark, toggleTheme } = useTheme()

  const logout = useCallback(() => {
    clearSession()
    setIsAuthenticated(false)
  }, [])
  useEffect(() => setSessionExpiredHandler(logout), [logout])

  return (
    <>
      {isAuthenticated ? (
        <AccountProvider onLogout={logout}>
          <Dashboard isDark={isDark} onToggleTheme={toggleTheme} />
        </AccountProvider>
      ) : (
        <AuthScreen onAuthenticated={() => setIsAuthenticated(true)} />
      )}
      <Toaster richColors position="top-center" theme={isDark ? 'dark' : 'light'} />
    </>
  )
}

type MobileTab = 'markets' | 'chart' | 'trade' | 'positions' | 'wallet'

const MOBILE_TABS: { key: MobileTab; label: string; icon: LucideIcon }[] = [
  { key: 'markets', label: 'Pariteler', icon: List },
  { key: 'chart', label: 'Grafik', icon: ChartCandlestick },
  { key: 'trade', label: 'İşlem', icon: CirclePlus },
  { key: 'positions', label: 'Pozisyon', icon: Layers },
  { key: 'wallet', label: 'Cüzdan', icon: Wallet },
]

function Dashboard({ isDark, onToggleTheme }: { isDark: boolean; onToggleTheme: () => void }) {
  const isDesktop = useMediaQuery('(min-width: 1024px)')
  const [symbol, setSymbol] = useState('BTCUSDT')
  const [interval, setInterval] = useState<Interval>(INTERVALS[2])
  const [side, setSide] = useState<Side>('LONG')
  const [panelTab, setPanelTab] = useState<PanelTab>('positions')
  const [mobileTab, setMobileTab] = useState<MobileTab>('markets')

  const chart = <TradingChart key={symbol} symbol={symbol} interval={interval} onIntervalChange={setInterval} isDark={isDark} />
  const openChart = (next: string) => {
    setSymbol(next)
    setMobileTab('chart')
  }
  const showResult = (type: OrderType) => {
    setPanelTab(type === 'LIMIT' ? 'orders' : 'positions')
    setMobileTab('positions')
  }
  const markets = <MarketList selected={symbol} onSelect={openChart} />
  const orderForm = <OrderForm symbol={symbol} side={side} onSideChange={setSide} onPlaced={showResult} />
  const positions = <PositionsPanel tab={panelTab} onTabChange={setPanelTab} onSelect={openChart} />

  if (isDesktop) {
    return (
      <div className="flex h-dvh flex-col">
        <Header isDark={isDark} onToggleTheme={onToggleTheme} />
        <StaleBanner />
        <main className="grid min-h-0 flex-1 grid-cols-[14rem_minmax(0,1fr)_18rem] gap-3 p-3 xl:grid-cols-[16rem_minmax(0,1fr)_20rem]">
          {markets}
          <div className="grid min-h-0 grid-rows-[minmax(0,3fr)_minmax(0,2fr)] gap-3">
            {chart}
            {positions}
          </div>
          {orderForm}
        </main>
      </div>
    )
  }

  return (
    <div className="flex h-dvh flex-col">
      <StaleBanner />
      <main className="min-h-0 flex-1 p-2">
        {mobileTab === 'markets' && markets}
        {mobileTab === 'chart' && (
          <div className="flex h-full flex-col gap-2">
            <SymbolBar symbol={symbol} />
            <div className="min-h-0 flex-1">{chart}</div>
            <div className="grid grid-cols-2 gap-2">
              {(['LONG', 'SHORT'] as const).map((option) => (
                <button
                  key={option}
                  type="button"
                  onClick={() => {
                    setSide(option)
                    setMobileTab('trade')
                  }}
                  className={cn('btn py-3 text-white', option === 'LONG' ? 'bg-success' : 'bg-danger')}
                >
                  {option}
                </button>
              ))}
            </div>
          </div>
        )}
        {mobileTab === 'trade' && orderForm}
        {mobileTab === 'positions' && positions}
        {mobileTab === 'wallet' && <MobileWallet isDark={isDark} onToggleTheme={onToggleTheme} />}
      </main>
      <nav aria-label="Ana menü" className="grid shrink-0 grid-cols-5 border-t border-border bg-bg-card pb-[env(safe-area-inset-bottom)]">
        {MOBILE_TABS.map(({ key, label, icon: Icon }) => (
          <button
            key={key}
            type="button"
            aria-current={mobileTab === key ? 'page' : undefined}
            onClick={() => setMobileTab(key)}
            className={cn('flex flex-col items-center gap-1 py-2 text-xs', mobileTab === key ? 'text-primary' : 'text-text-muted')}
          >
            <Icon size={20} /> {label}
          </button>
        ))}
      </nav>
    </div>
  )
}

function SymbolBar({ symbol }: { symbol: string }) {
  const ticker = useTicker(symbol)
  return (
    <div className="flex items-baseline justify-between px-2">
      <h1 className="text-lg font-bold">{baseAsset(symbol)}<span className="text-sm font-normal text-text-muted">/USDT</span></h1>
      {ticker && (
        <p className="font-mono">
          {formatPrice(ticker.price)}{' '}
          <span className={cn('text-sm', ticker.change24h >= 0 ? 'text-success' : 'text-danger')}>{formatPercent(ticker.change24h)}</span>
        </p>
      )}
    </div>
  )
}

function MobileWallet({ isDark, onToggleTheme }: { isDark: boolean; onToggleTheme: () => void }) {
  const { username, logout } = useAccount()
  return (
    <section aria-label="Cüzdan" className="panel space-y-6 p-5">
      <div className="flex items-center justify-between">
        <h1 className="min-w-0 truncate text-lg font-bold">{username ?? 'Cüzdan'}</h1>
        <ThemeButton isDark={isDark} onToggle={onToggleTheme} />
      </div>
      <PortfolioStats className="grid grid-cols-2 gap-4" />
      <DepositButton className="w-full" />
      <button type="button" onClick={logout} className="btn w-full border border-danger text-danger"><LogOut size={16} /> Çıkış yap</button>
    </section>
  )
}
