import { useState, type ReactNode } from 'react'
import { Loader2, Pencil } from 'lucide-react'
import { useAccount } from '../hooks/account'
import { usePrice } from '../hooks/useMarket'
import { cn } from '../lib/cn'
import { formatDate, formatPercent, formatPrice, formatSigned, formatUsd } from '../lib/format'
import { baseAsset } from '../lib/pairs'
import { pnlOf, roeOf, summarizeHistory } from '../lib/trading'
import type { ClosedPosition, Order, Position, Side } from '../types'
import { TpSlDialog } from './TpSlDialog'

/** Likidasyona bu orandan yakınsa uyarı rengi */
const LIQUIDATION_WARNING = 0.05

const pnlColor = (value: number) => (value > 0 ? 'text-success' : value < 0 ? 'text-danger' : 'text-text')

function Asset({ symbol, side, leverage, onSelect }: { symbol: string; side: Side; leverage: number; onSelect: (symbol: string) => void }) {
  return (
    <button type="button" title="Grafiği aç" onClick={() => onSelect(symbol)} className="text-left font-bold hover:underline">
      {baseAsset(symbol)}{' '}
      <span className={cn('text-xs', side === 'LONG' ? 'text-success' : 'text-danger')}>{side} {leverage}x</span>
    </button>
  )
}

/** Masaüstünde tablo satırı, telefonda kart: hücreler aynı, düzeni CSS belirler (bkz. index.css .rows) */
function Cell({ label, children, className }: { label: string; children: ReactNode; className?: string }) {
  return <td data-label={label} className={className}>{children}</td>
}

function Table({ headers, children }: { headers: string[]; children: ReactNode }) {
  return (
    <table className="rows">
      <thead><tr>{headers.map((header) => <th key={header} scope="col">{header}</th>)}</tr></thead>
      <tbody>{children}</tbody>
    </table>
  )
}

function AsyncButton({ onClick, children, className }: { onClick: () => Promise<unknown>; children: ReactNode; className?: string }) {
  const [isBusy, setIsBusy] = useState(false)
  return (
    <button
      type="button"
      disabled={isBusy}
      onClick={async () => {
        setIsBusy(true)
        await onClick()
        setIsBusy(false)
      }}
      className={cn('btn-outline px-3 py-1 text-xs', className)}
    >
      {children}
    </button>
  )
}

function PositionRow({ position, onSelect, onEdit }: { position: Position; onSelect: (symbol: string) => void; onEdit: () => void }) {
  const { closePosition } = useAccount()
  const price = usePrice(position.symbol)
  const pnl = pnlOf(position, price ?? position.entryPrice)
  const isNearLiquidation = !!price && position.liquidationPrice > 0 && Math.abs(price - position.liquidationPrice) / price < LIQUIDATION_WARNING
  return (
    <tr>
      <Cell label="Parite"><Asset {...position} onSelect={onSelect} /></Cell>
      <Cell label="Büyüklük">{formatUsd(position.size)}</Cell>
      <Cell label="Giriş">{formatPrice(position.entryPrice)}</Cell>
      <Cell label="Fiyat">{formatPrice(price)}</Cell>
      <Cell label="Likidasyon" className={isNearLiquidation ? 'font-bold text-danger' : 'text-orange-500'}>{formatPrice(position.liquidationPrice)}</Cell>
      <Cell label="TP / SL">
        <button type="button" title="TP/SL düzenle" onClick={onEdit} className="inline-flex items-center gap-2 hover:text-primary">
          <span>{formatPrice(position.takeProfit)} / {formatPrice(position.stopLoss)}</span>
          <Pencil size={12} />
        </button>
      </Cell>
      <Cell label="K/Z (ROE)" className={pnlColor(pnl)}>{formatSigned(pnl)} ({formatPercent(roeOf(pnl, position.margin))})</Cell>
      <Cell label=""><AsyncButton onClick={() => closePosition(position)} className="hover:border-danger hover:text-danger">Kapat</AsyncButton></Cell>
    </tr>
  )
}

function OrderRow({ order, onSelect }: { order: Order; onSelect: (symbol: string) => void }) {
  const { cancelOrder } = useAccount()
  const price = usePrice(order.symbol)
  return (
    <tr>
      <Cell label="Parite"><Asset {...order} onSelect={onSelect} /></Cell>
      <Cell label="Büyüklük">{formatUsd(order.size)}</Cell>
      <Cell label="Teminat">{formatUsd(order.margin)}</Cell>
      <Cell label="Emir fiyatı">{formatPrice(order.price)}</Cell>
      <Cell label="Fiyat">{formatPrice(price)}</Cell>
      <Cell label="Tarih">{formatDate(order.createdAt)}</Cell>
      <Cell label=""><AsyncButton onClick={() => cancelOrder(order)}>İptal et</AsyncButton></Cell>
    </tr>
  )
}

const HistoryRow = ({ item, onSelect }: { item: ClosedPosition; onSelect: (symbol: string) => void }) => (
  <tr>
    <Cell label="Parite"><Asset {...item} onSelect={onSelect} /></Cell>
    <Cell label="Büyüklük">{formatUsd(item.size)}</Cell>
    <Cell label="Giriş">{formatPrice(item.entryPrice)}</Cell>
    <Cell label="Kapanış">{formatPrice(item.closePrice)}</Cell>
    <Cell label="K/Z" className={pnlColor(item.realizedPnl)}>{formatSigned(item.realizedPnl)}</Cell>
    <Cell label="Tarih">{formatDate(item.closedAt)}</Cell>
  </tr>
)

function HistorySummary({ history }: { history: ClosedPosition[] }) {
  const { count, totalPnl, winRate } = summarizeHistory(history)
  return (
    <p className="flex flex-wrap gap-x-6 gap-y-1 border-b border-border px-4 py-2 text-xs text-text-muted">
      <span>İşlem: <b className="text-text">{count}</b></span>
      <span>Toplam K/Z: <b className={cn('font-mono', pnlColor(totalPnl))}>{formatSigned(totalPnl)} USDT</b></span>
      <span>Kazançlı işlem: <b className="text-text">%{winRate.toFixed(0)}</b></span>
    </p>
  )
}

export type PanelTab = 'positions' | 'orders' | 'history'

interface PositionsPanelProps {
  tab: PanelTab
  onTabChange: (tab: PanelTab) => void
  onSelect: (symbol: string) => void
}

export function PositionsPanel({ tab, onTabChange, onSelect }: PositionsPanelProps) {
  const { positions, orders, history, isLoading, isStale } = useAccount()
  const [editingId, setEditingId] = useState<string | null>(null)
  const editing = positions.find((p) => p.id === editingId)

  const tabs: [PanelTab, string][] = [
    ['positions', `Pozisyonlar (${positions.length})`],
    ['orders', `Emirler (${orders.length})`],
    ['history', 'Geçmiş'],
  ]
  const isEmpty = { positions, orders, history }[tab].length === 0
  const emptyText = { positions: 'Açık pozisyon yok.', orders: 'Bekleyen emir yok.', history: 'Henüz kapanmış pozisyon yok.' }[tab]

  return (
    <section aria-label="Pozisyonlar ve emirler" className="panel flex h-full min-h-0 flex-col overflow-hidden">
      {editing && <TpSlDialog position={editing} onClose={() => setEditingId(null)} />}

      <div role="tablist" className="flex shrink-0 gap-6 border-b border-border px-4">
        {tabs.map(([key, label]) => (
          <button
            key={key}
            type="button"
            role="tab"
            aria-selected={tab === key}
            onClick={() => onTabChange(key)}
            className={cn('-mb-px border-b-2 py-3 text-sm font-bold', tab === key ? 'border-primary text-primary' : 'border-transparent text-text-muted hover:text-text')}
          >
            {label}
          </button>
        ))}
      </div>

      <div role="tabpanel" className="min-h-0 flex-1 overflow-auto">
        {isEmpty ? (
          <div className="flex h-full min-h-32 items-center justify-center p-6 text-sm text-text-muted">
            {!isLoading ? emptyText : isStale ? 'Hesap bilgileri yüklenemedi, tekrar deneniyor.' : <Loader2 className="animate-spin" aria-label="Yükleniyor" />}
          </div>
        ) : tab === 'positions' ? (
          <Table headers={['Parite', 'Büyüklük', 'Giriş', 'Fiyat', 'Likidasyon', 'TP / SL', 'K/Z (ROE)', '']}>
            {positions.map((p) => <PositionRow key={p.id} position={p} onSelect={onSelect} onEdit={() => setEditingId(p.id)} />)}
          </Table>
        ) : tab === 'orders' ? (
          <Table headers={['Parite', 'Büyüklük', 'Teminat', 'Emir fiyatı', 'Fiyat', 'Tarih', '']}>
            {orders.map((o) => <OrderRow key={o.id} order={o} onSelect={onSelect} />)}
          </Table>
        ) : (
          <>
            <HistorySummary history={history} />
            <Table headers={['Parite', 'Büyüklük', 'Giriş', 'Kapanış', 'K/Z', 'Tarih']}>
              {history.map((h) => <HistoryRow key={h.id} item={h} onSelect={onSelect} />)}
            </Table>
          </>
        )}
      </div>
    </section>
  )
}
