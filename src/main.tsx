import '@fontsource/jost/400.css'
import '@fontsource/jost/500.css'
// Tipografías para el texto de las páginas (ver src/core/fuentes.ts).
import '@fontsource/cormorant-garamond/500-italic.css'
import '@fontsource/dm-serif-display/400.css'
import '@fontsource/courier-prime/400.css'
import '@fontsource/caveat/500.css'
import '@fontsource/archivo-black/400.css'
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
