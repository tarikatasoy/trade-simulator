// Backend adresi: VITE_API_URL ile değiştirilebilir (bkz. .env.example)
export const API_URL = (import.meta.env.VITE_API_URL || 'https://trade.tarikatasoy.com/api').replace(/\/+$/, '')

export const TICKER_STREAM_URL = 'wss://stream.binance.com:9443/ws/!miniTicker@arr'
export const KLINES_URL = 'https://api.binance.com/api/v3/klines'
