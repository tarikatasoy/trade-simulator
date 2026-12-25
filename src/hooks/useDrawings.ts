import { useCallback, useEffect, useRef, useState } from 'react'
import { getDrawings, saveDrawings } from '../services/api'
import type { Drawing } from '../types'

const SAVE_DELAY_MS = 1_500

/** loading: yükleniyor · saving: kaydediliyor · saved: sunucuda · local: yalnızca bu tarayıcıda */
export type SyncStatus = 'loading' | 'saving' | 'saved' | 'local'

const localKey = (symbol: string) => `drawings_${symbol}`

function readLocal(symbol: string): Drawing[] {
  try {
    const value = JSON.parse(localStorage.getItem(localKey(symbol)) ?? '[]')
    return Array.isArray(value) ? value : []
  } catch {
    return []
  }
}
const writeLocal = (symbol: string, drawings: Drawing[]) => localStorage.setItem(localKey(symbol), JSON.stringify(drawings))

/**
 * Bir paritenin çizimlerini yükler ve değişince kaydeder.
 * Bileşen parite başına `key` ile yeniden kurulmalı; böylece bir paritenin çizimi diğerine yazılamaz.
 */
export function useDrawings(symbol: string) {
  const [drawings, setDrawings] = useState<Drawing[]>([])
  const [status, setStatus] = useState<SyncStatus>('loading')
  /** Sunucudaki çizimler okunamadıysa üzerlerine yazılmaz, yalnızca yerel kopya tutulur */
  const serverReadable = useRef(false)
  const pending = useRef<{ timer: ReturnType<typeof setTimeout>; save: () => void } | null>(null)

  useEffect(() => {
    let cancelled = false
    getDrawings(symbol)
      .then((loaded) => {
        if (cancelled) return
        serverReadable.current = true
        setDrawings(loaded)
        setStatus('saved')
      })
      .catch(() => {
        if (cancelled) return
        setDrawings(readLocal(symbol))
        setStatus('local')
      })
    return () => {
      cancelled = true
      // Parite değişirken bekleyen kayıt kaybolmasın
      if (pending.current) {
        clearTimeout(pending.current.timer)
        pending.current.save()
        pending.current = null
      }
    }
  }, [symbol])

  /** Kullanıcının yaptığı değişiklik: ekrana yansıtır ve kaydeder */
  const change = useCallback(
    (next: Drawing[]) => {
      setDrawings(next)
      const persistent = next.filter((d) => d.type !== 'measure') // ölçüm aracı kaydedilmez
      if (!serverReadable.current) {
        writeLocal(symbol, persistent)
        return
      }
      if (pending.current) clearTimeout(pending.current.timer)
      setStatus('saving')
      const save = () => {
        pending.current = null
        saveDrawings(symbol, persistent)
          .then(() => {
            // Bu arada yeni bir değişiklik olduysa durum hâlâ "kaydediliyor"dur
            if (!pending.current) setStatus('saved')
          })
          .catch(() => {
            writeLocal(symbol, persistent)
            setStatus('local')
          })
      }
      pending.current = { timer: setTimeout(save, SAVE_DELAY_MS), save }
    },
    [symbol],
  )

  return { drawings, change, status, isReady: status !== 'loading' }
}
