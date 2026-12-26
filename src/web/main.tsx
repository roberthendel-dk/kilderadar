import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import './app.css'
import { Rod } from './App'

// Demoen og udvikling klarer sig uden
if (!__KUN_DEMO__ && import.meta.env.PROD && 'serviceWorker' in navigator) addEventListener('load', () => { navigator.serviceWorker.register('/sw.js').catch(() => {}) })

createRoot(document.getElementById('rod')!).render(<Rod />)
