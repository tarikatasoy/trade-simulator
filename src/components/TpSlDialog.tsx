import { useState, type FormEvent } from 'react'
import { useAccount } from '../hooks/account'
import { usePrice } from '../hooks/useMarket'
import { formatPrice } from '../lib/format'
import { baseAsset } from '../lib/pairs'
import { parseNumber, validateTpSl } from '../lib/trading'
import type { Position } from '../types'
import { Modal } from './Modal'
import { NumberField } from './NumberField'

export function TpSlDialog({ position, onClose }: { position: Position; onClose: () => void }) {
  const { updateTpSl } = useAccount()
  const price = usePrice(position.symbol) ?? position.entryPrice
  const [takeProfit, setTakeProfit] = useState(position.takeProfit?.toString() ?? '')
  const [stopLoss, setStopLoss] = useState(position.stopLoss?.toString() ?? '')
  const [isBusy, setIsBusy] = useState(false)
  const tp = parseNumber(takeProfit)
  const sl = parseNumber(stopLoss)
  const error = validateTpSl(position.side, price, sl, tp)

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setIsBusy(true)
    if (await updateTpSl(position, sl, tp)) onClose()
    else setIsBusy(false)
  }

  return (
    <Modal title={`${baseAsset(position.symbol)} ${position.side} · TP/SL`} onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <p className="flex justify-between text-xs text-text-muted">
          <span>Giriş <b className="font-mono text-text">{formatPrice(position.entryPrice)}</b></span>
          <span>Şu an <b className="font-mono text-text">{formatPrice(price)}</b></span>
        </p>
        <NumberField autoFocus label="Take Profit" placeholder="Yok" value={takeProfit} onValueChange={setTakeProfit} />
        <NumberField label="Stop Loss" placeholder="Yok" value={stopLoss} onValueChange={setStopLoss} />
        {error && <p role="alert" className="text-xs text-danger">{error}</p>}
        <button type="submit" disabled={isBusy || !!error} className="btn w-full bg-primary text-white">Kaydet</button>
      </form>
    </Modal>
  )
}
