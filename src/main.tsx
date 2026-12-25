import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'

// VITE_MOCK=true: backend ve Binance yerine sahte veriyle çalışır (npm run dev:mock)
if (import.meta.env.VITE_MOCK === 'true') {
  const { installMocks } = await import('./mocks/browser')
  installMocks()
}

const { default: App } = await import('./App')

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
