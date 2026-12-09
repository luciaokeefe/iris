import '@fontsource/jost/400.css'
import '@fontsource/jost/500.css'
import './index.css'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { iniciarGuardado } from './estado/proyecto'

void iniciarGuardado()

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
