import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react'
import { beforeEach, expect, it, vi } from 'vitest'
import App from './App'
import { API_URL } from './lib/config'
import { createMockBackend } from './mocks/backend'
import { applyTickers } from './services/market'

// Canvas gerektiren grafik burada yok; çizimler DrawingLayer.test.tsx'te
vi.mock('./hooks/useCandleChart', () => ({
  useCandleChart: () => ({ containerRef: { current: null }, candles: [], handle: null, status: 'loading' }),
}))

let backend: ReturnType<typeof createMockBackend>
const requests: string[] = []
const setPrice = (symbol: string, price: number) => act(async () => applyTickers([{ s: symbol, c: String(price), o: String(price) }]))

beforeEach(() => {
  backend = createMockBackend()
  requests.length = 0
  vi.stubGlobal('fetch', async (url: string, init: RequestInit) => {
    const path = url.slice(API_URL.length)
    requests.push(`${init.method} ${path}`)
    return backend.handle(init.method!, path, init.body ? JSON.parse(String(init.body)) : undefined)
  })
})

async function openDashboard() {
  localStorage.setItem('auth_token', 'token')
  render(<App />)
  await setPrice('BTCUSDT', 100)
  await setPrice('ETHUSDT', 50)
  await screen.findByText('Açık pozisyon yok.')
}
const type = (label: RegExp, value: string) => fireEvent.change(screen.getByLabelText(label), { target: { value } })
const click = (name: RegExp | string) => fireEvent.click(screen.getByRole('button', { name }))

it('shows why login failed and stays on the form', async () => {
  render(<App />)
  type(/Kullanıcı adı/, 'ali')
  type(/Şifre/, 'yanlis')
  click('Giriş yap')
  expect(await screen.findByText('Kullanıcı adı veya şifre hatalı.')).toBeTruthy()
  type(/Şifre/, 'dogru')
  click('Giriş yap')
  expect(await screen.findByText('Açık pozisyon yok.')).toBeTruthy()
  expect(localStorage.getItem('auth_username')).toBe('ali')
})

it('returns to login when the session expires', async () => {
  localStorage.setItem('auth_token', 'old')
  vi.stubGlobal('fetch', async () => Response.json({ message: 'Unauthorized' }, { status: 401 }))
  render(<App />)
  expect(await screen.findByRole('button', { name: 'Giriş yap' })).toBeTruthy()
  expect(localStorage.getItem('auth_token')).toBeNull()
})

it('opens a market position, follows its live pnl and closes it', async () => {
  await openDashboard()
  type(/Teminat \(USDT\)/, '200')
  click('10x')
  click('LONG aç')
  await screen.findByText('Pozisyonlar (1)')
  expect(backend.state.positions[0]).toMatchObject({ symbol: 'BTCUSDT', side: 'LONG', size: 2000, leverage: 10, entry_price: 100 })

  await setPrice('BTCUSDT', 101)
  expect(screen.getByText('+20.00 (+10.00%)')).toBeTruthy()

  click('Kapat')
  await screen.findByText('Pozisyonlar (0)')
  expect(backend.state.balance).toBeCloseTo(10_020)
  fireEvent.click(screen.getByRole('tab', { name: 'Geçmiş' }))
  expect(screen.getByText('+20.00 USDT')).toBeTruthy()
})

it('refuses an order larger than the balance without calling the backend', async () => {
  await openDashboard()
  type(/Teminat \(USDT\)/, '10001')
  click('LONG aç')
  expect(screen.getByRole('alert').textContent).toMatch(/bakiyeden büyük/)
  expect(requests).not.toContain('POST /orders')
})

it('fills a limit order once when the price reaches it', async () => {
  await openDashboard()
  click('Limit')
  type(/Limit fiyatı/, '90')
  click('Limit LONG emri gir')
  await screen.findByText('Emirler (1)')
  await setPrice('BTCUSDT', 95)
  expect(requests).not.toContain('POST /orders/1/fill')
  await setPrice('BTCUSDT', 89)
  await setPrice('BTCUSDT', 88)
  await screen.findByText('Emirler (0)')
  expect(requests.filter((r) => r === 'POST /orders/1/fill')).toHaveLength(1)
  expect(backend.state.positions[0].entry_price).toBe(89)
})

it('does not carry prices typed for one pair over to another', async () => {
  await openDashboard()
  click('Limit')
  type(/Stop Loss/, '80')
  fireEvent.click(within(screen.getByRole('region', { name: 'Pariteler' })).getByText('ETH'))
  expect((screen.getByLabelText(/Stop Loss/) as HTMLInputElement).value).toBe('')
  expect((screen.getByLabelText(/Limit fiyatı/) as HTMLInputElement).value).toBe('')
})

it('clearing TP/SL sends null for the emptied field', async () => {
  await openDashboard()
  type(/Take Profit/, '120')
  type(/Stop Loss/, '90')
  click('LONG aç')
  fireEvent.click(await screen.findByTitle('TP/SL düzenle'))
  const dialog = screen.getByRole('dialog')
  fireEvent.change(within(dialog).getByLabelText('Take Profit'), { target: { value: '' } })
  fireEvent.click(within(dialog).getByRole('button', { name: 'Kaydet' }))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(backend.state.positions[0]).toMatchObject({ take_profit: null, stop_loss: 90 })
})

it('adds virtual balance without reloading the page', async () => {
  await openDashboard()
  click(/Bakiye ekle/)
  click('5,000')
  click('Ekle')
  await waitFor(() => expect(backend.state.balance).toBe(15_000))
  expect(await screen.findByText('15,000.00 USDT')).toBeTruthy()
})

it('undoes a favorite the backend refused', async () => {
  await openDashboard()
  const star = screen.getByRole('button', { name: 'SOL favori' })
  vi.stubGlobal('fetch', async () => Response.json({ message: 'Kaydedilemedi' }, { status: 500 }))
  fireEvent.click(star)
  expect(star.getAttribute('aria-pressed')).toBe('true')
  await waitFor(() => expect(star.getAttribute('aria-pressed')).toBe('false'))
})
