// Sayılar borsalardaki gibi noktalı ondalıkla yazılır; giriş kutuları da bu biçimi kullanıyor.
const usd = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const dateTime = new Intl.DateTimeFormat('tr-TR', { dateStyle: 'short', timeStyle: 'short' })

export const formatUsd = (value: number) => usd.format(value)
export const formatSigned = (value: number) => `${value > 0 ? '+' : ''}${usd.format(value)}`
export const formatPercent = (value: number) => `${value > 0 ? '+' : ''}${value.toFixed(2)}%`
export const formatDate = (timestamp: number) => dateTime.format(timestamp)

/** Fiyatın büyüklüğüne göre ondalık basamak sayısı: BTC için 2, SHIB için 8 */
export function priceDecimals(price: number): number {
  const abs = Math.abs(price)
  if (abs >= 1000) return 2
  if (abs >= 1) return 4
  if (abs >= 0.01) return 5
  return 8
}

export function formatPrice(price: number | undefined): string {
  if (!price || !Number.isFinite(price)) return '-'
  return price.toLocaleString('en-US', {
    minimumFractionDigits: 2,
    maximumFractionDigits: priceDecimals(price),
  })
}

/** Milisaniyeyi "4:05" ya da "3:04:05" biçiminde yazar */
export function formatCountdown(ms: number): string {
  const total = Math.max(0, Math.floor(ms / 1000))
  const hours = Math.floor(total / 3600)
  const minutes = Math.floor((total % 3600) / 60)
  const seconds = String(total % 60).padStart(2, '0')
  return hours > 0 ? `${hours}:${String(minutes).padStart(2, '0')}:${seconds}` : `${minutes}:${seconds}`
}
