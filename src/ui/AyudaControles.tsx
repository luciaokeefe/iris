import { useState } from 'react'
import { Boton } from './comunes'

type Pestana = 'pagina' | 'foto' | 'marco' | 'texto'

const CLAVE = 'iris.ayuda-controles'

export function ayudaVista(): boolean {
  try {
    return localStorage.getItem(CLAVE) === 'vista'
  } catch {
    return false
  }
}

function marcarVista() {
  try {
    localStorage.setItem(CLAVE, 'vista')
  } catch {
    // Sin almacenamiento: puede volver a aparecer la próxima vez.
  }
}

const PASOS: { titulo: string; texto: string; pestana: Pestana }[] = [
  { titulo: 'Mové la foto', texto: 'Arrastrá la foto con el dedo dentro del marco para elegir qué parte se ve.', pestana: 'foto' },
  { titulo: 'Acercala o alejala', texto: 'Pellizcá con dos dedos, o usá el control Zoom de abajo. Horizontal y Vertical la mueven con precisión.', pestana: 'foto' },
  { titulo: 'Botones rápidos', texto: 'Centro, Izq, Der, Arriba y Abajo la acomodan de una. Reset la deja como al principio.', pestana: 'foto' },
  { titulo: 'El marco', texto: 'En Marco elegís la forma (horizontal, vertical, cuadrado), el margen o «a sangre», y dónde va el marco en la página.', pestana: 'marco' },
  { titulo: 'Sacar o cambiar la foto', texto: 'La X coral saca la foto del marco. Para poner otra, arrastrala desde «Tus fotos». Si te equivocás, Deshacer.', pestana: 'foto' },
  { titulo: 'La página y el texto', texto: 'En Página elegís cuántas fotos lleva y la foto a doble página. En Texto, «T+» agrega un texto.', pestana: 'pagina' },
]

/**
 * La primera vez que hay una foto en el marco: "Ya elegiste tu foto. ¿Te muestro qué hace cada control?".
 * Con "Ver controles" pasa por los pasos de arriba (y abre la pestaña de cada uno).
 */
export function AyudaControles({ forzada, alCerrar, alMostrarPestana }: { forzada: boolean; alCerrar: () => void; alMostrarPestana: (p: Pestana) => void }) {
  const [paso, setPaso] = useState<number | null>(forzada ? 0 : null)

  function cerrar() {
    marcarVista()
    alCerrar()
  }

  function ir(i: number) {
    setPaso(i)
    alMostrarPestana(PASOS[i].pestana)
  }

  if (paso === null) {
    return (
      <div role="dialog" aria-label="Ayuda de los controles" className="mt-4 rounded-sm bg-rosa p-4 text-rosa-texto">
        <p className="text-[17px] font-medium">Ya elegiste tu foto</p>
        <p className="mt-1 text-[14px]">¿Te muestro qué hace cada control para acomodarla?</p>
        <div className="mt-3 grid grid-cols-2 gap-2">
          <button type="button" onClick={() => ir(0)} className="versalitas rounded-sm bg-rosa-texto px-3 py-2.5 text-[12px] text-rosa">
            Ver controles
          </button>
          <button type="button" onClick={cerrar} className="versalitas rounded-sm border border-rosa-texto px-3 py-2.5 text-[12px]">
            Ahora no
          </button>
        </div>
      </div>
    )
  }

  const p = PASOS[paso]
  const ultimo = paso === PASOS.length - 1
  return (
    <div role="dialog" aria-label="Ayuda de los controles" className="mt-4 rounded-sm bg-rosa p-4 text-rosa-texto">
      <div className="flex items-baseline justify-between gap-2">
        <p className="text-[16px] font-medium">{p.titulo}</p>
        <span className="text-[12px] tabular-nums">
          {paso + 1} de {PASOS.length}
        </span>
      </div>
      <p className="mt-1 text-[14px]">{p.texto}</p>
      <div className="mt-3 flex gap-2">
        <Boton variante="chico" className="border-rosa-texto" disabled={paso === 0} onClick={() => ir(paso - 1)}>
          ← Anterior
        </Boton>
        <span className="flex-1" />
        <button type="button" onClick={cerrar} className="versalitas px-2 text-[11px] underline">
          Cerrar
        </button>
        <button type="button" onClick={() => (ultimo ? cerrar() : ir(paso + 1))} className="versalitas rounded-sm bg-rosa-texto px-3 py-2 text-[11px] whitespace-nowrap text-rosa">
          {ultimo ? 'Listo' : 'Siguiente →'}
        </button>
      </div>
    </div>
  )
}
