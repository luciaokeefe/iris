import { useState } from 'react'

type Tema = 'auto' | 'claro' | 'oscuro'
const ORDEN: Tema[] = ['auto', 'claro', 'oscuro']
const NOMBRE: Record<Tema, string> = { auto: 'Automático', claro: 'Claro', oscuro: 'Oscuro' }

function leer(): Tema {
  try {
    const t = localStorage.getItem('iris.tema')
    return t === 'claro' || t === 'oscuro' ? t : 'auto'
  } catch {
    return 'auto'
  }
}

/** Botón que pasa entre Automático (sigue al sistema), Claro y Oscuro. Se recuerda en este navegador. */
export function BotonTema() {
  const [tema, setTema] = useState<Tema>(leer)
  function cambiar() {
    const siguiente = ORDEN[(ORDEN.indexOf(tema) + 1) % ORDEN.length]
    setTema(siguiente)
    if (siguiente === 'auto') delete document.documentElement.dataset.tema
    else document.documentElement.dataset.tema = siguiente
    try {
      if (siguiente === 'auto') localStorage.removeItem('iris.tema')
      else localStorage.setItem('iris.tema', siguiente)
    } catch {
      // Sin almacenamiento: el tema vale hasta que se cierre la página.
    }
  }
  return (
    <button type="button" onClick={cambiar} className="versalitas rounded-sm border border-linea px-2 py-1 text-[11px] text-tinta-2" aria-label={`Tema: ${NOMBRE[tema]}. Tocá para cambiarlo.`}>
      {tema === 'oscuro' ? '◐' : tema === 'claro' ? '○' : '◑'} {NOMBRE[tema]}
    </button>
  )
}
