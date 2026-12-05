import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { startThemeSync } from './lib/theme'

// Settings > Appearance: keep data-theme in step with the saved choice and the device (index.html set it first).
startThemeSync()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
