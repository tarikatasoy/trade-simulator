import { useState, type FormEvent } from 'react'
import { useAccount } from '../hooks/account'
import { parseNumber } from '../lib/trading'
import { Modal } from './Modal'
import { NumberField } from './NumberField'

const PRESETS = [1_000, 5_000, 10_000]

export function DepositDialog({ onClose }: { onClose: () => void }) {
  const { deposit } = useAccount()
  const [text, setText] = useState('10000')
  const [isBusy, setIsBusy] = useState(false)
  const amount = parseNumber(text) ?? 0

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setIsBusy(true)
    if (await deposit(amount)) onClose()
    else setIsBusy(false)
  }

  return (
    <Modal title="Sanal bakiye ekle" onClose={onClose}>
      <form onSubmit={handleSubmit} className="space-y-4">
        <NumberField autoFocus label="Tutar (USDT)" value={text} onValueChange={setText} />
        <div className="grid grid-cols-3 gap-2">
          {PRESETS.map((preset) => (
            <button key={preset} type="button" onClick={() => setText(String(preset))} className="btn-outline font-mono text-xs">
              {preset.toLocaleString('en-US')}
            </button>
          ))}
        </div>
        <button type="submit" disabled={isBusy || amount <= 0} className="btn w-full bg-primary text-white">Ekle</button>
        <p className="text-xs text-text-muted">Bu bir simülasyondur, gerçek para kullanılmaz.</p>
      </form>
    </Modal>
  )
}
