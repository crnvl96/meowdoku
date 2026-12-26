import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'

import App from './App.tsx'

import './styles/tokens.css'
import './styles/global.css'

const rootElement = document.getElementById('root')
if (rootElement === null) {
  throw new Error('Root element #root not found')
}

if (import.meta.env.PROD && 'serviceWorker' in navigator) {
  window.addEventListener('load', () => {
    void navigator.serviceWorker.register('/sw.js', { updateViaCache: 'none' }).catch(() => {
      // Offline caching is an enhancement; the game remains playable without it.
    })
  })
}

createRoot(rootElement).render(
  <StrictMode>
    <App />
  </StrictMode>,
)

if ('storage' in navigator && typeof navigator.storage.persist === 'function') {
  try {
    await navigator.storage.persist()
  } catch {
    // Persistent storage is best effort and can be refused.
  }
}
