import { useEffect, useState } from 'react'
import { Boton } from './comunes'

interface EventoInstalar extends Event {
  prompt(): Promise<void>
  userChoice: Promise<{ outcome: 'accepted' | 'dismissed' }>
}

// El navegador avisa una sola vez que se puede instalar; se guarda para usarlo cuando se toque el botón.
let pendiente: EventoInstalar | null = null
const escuchas = new Set<() => void>()
if (typeof window !== 'undefined') {
  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault()
    pendiente = e as EventoInstalar
    escuchas.forEach((f) => f())
  })
}

const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
const instalada = () => window.matchMedia?.('(display-mode: standalone)').matches || (navigator as Navigator & { standalone?: boolean }).standalone === true

/** Instalar Punk Sudoku como app: botón en Android/Chrome, explicación en iPhone. Nada si ya está instalada. */
export function Instalar() {
  const [, refrescar] = useState(0)
  useEffect(() => {
    const f = () => refrescar((n) => n + 1)
    escuchas.add(f)
    return () => void escuchas.delete(f)
  }, [])

  if (instalada()) return null
  return (
    <div className="mt-10 border-t border-linea pt-5">
      <h3 className="text-[16px] font-medium">Tené Punk Sudoku como app</h3>
      <p className="mt-1 mb-3 text-[13px] text-tinta-2">Se abre desde el inicio del celu y funciona sin conexión. Tus proyectos siguen guardados en este dispositivo.</p>
      {pendiente ? (
        <Boton
          onClick={async () => {
            await pendiente?.prompt()
            pendiente = null
            refrescar((n) => n + 1)
          }}
        >
          Instalar app
        </Boton>
      ) : esIOS() ? (
        <p className="text-[13px]">En iPhone: tocá el botón de compartir de Safari y elegí «Agregar a inicio».</p>
      ) : (
        <p className="text-[13px]">Buscá «Instalar Punk Sudoku» o «Agregar a la pantalla de inicio» en el menú del navegador.</p>
      )}
    </div>
  )
}
