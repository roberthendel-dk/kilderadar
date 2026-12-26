import { createRoot } from 'react-dom/client'
import '@fontsource-variable/inter/index.css'
import './app.css'
import { Rod } from './App'

createRoot(document.getElementById('rod')!).render(<Rod />)
