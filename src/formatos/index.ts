import type { Formato } from '../core/tipos'

/**
 * Registro de formatos. Para sumar uno nuevo alcanza con agregar un archivo en esta carpeta
 * que exporte por defecto un Formato (ver fanzine-8.ts).
 */
const modulos = import.meta.glob<{ default: Formato }>(['./*.ts', '!./index.ts', '!./*.test.ts'], { eager: true })

// Orden en el que se muestran; los formatos nuevos que no estén en la lista van al final.
const ORDEN = ['fanzine-8', 'fanzine-85x12', 'fanzine-115x17', 'libro-a5', 'libro-a6']
const lugar = (id: string) => (ORDEN.includes(id) ? ORDEN.indexOf(id) : ORDEN.length)

export const FORMATOS: Formato[] = Object.values(modulos)
  .map((m) => m.default)
  .sort((a, b) => lugar(a.id) - lugar(b.id))

export const existeFormato = (id: string) => FORMATOS.some((f) => f.id === id)

export function buscarFormato(id: string): Formato {
  const f = FORMATOS.find((x) => x.id === id)
  if (!f) throw new Error(`Formato desconocido: ${id}`)
  return f
}

/** Formatos del plan que todavía no están hechos, para mostrarlos como "próximamente". */
export const PROXIMAMENTE: { nombre: string; resumen: string }[] = []
