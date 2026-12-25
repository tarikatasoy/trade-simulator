import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'

// jsdom'da olmayan tarayıcı özellikleri
window.matchMedia ??= ((query: string) => ({
  matches: query.includes('min-width'), // masaüstü düzeni
  media: query,
  addEventListener: () => {},
  removeEventListener: () => {},
})) as unknown as typeof window.matchMedia
HTMLDialogElement.prototype.showModal ??= function (this: HTMLDialogElement) { this.open = true }
HTMLDialogElement.prototype.close ??= function (this: HTMLDialogElement) { this.open = false }

// Testler asla gerçek fiyat akışına bağlanmaz
vi.stubGlobal('WebSocket', class { close() {} })

afterEach(() => {
  cleanup()
  localStorage.clear()
})
