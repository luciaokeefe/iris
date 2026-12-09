import type { Formato } from '../core/tipos'

/**
 * Registro de formatos. Para sumar uno nuevo alcanza con agregar un archivo en esta carpeta
 * que exporte por defecto un Formato (ver fanzine-8.ts).
 */
const modulos = import.meta.glob<{ default: Formato }>(['./*.ts', '!./index.ts', '!./*.test.ts'], { eager: true })

export const FORMATOS: Formato[] = Object.values(modulos).map((m) => m.default)

export function buscarFormato(id: string): Formato {
  const f = FORMATOS.find((x) => x.id === id)
  if (!f) throw new Error(`Formato desconocido: ${id}`)
  return f
}

/** Formatos del plan que todavía no están hechos, para mostrarlos como "próximamente". */
export const PROXIMAMENTE = [
  { nombre: 'Libro A5', resumen: 'Cuadernillos cosidos · doble faz' },
  { nombre: 'Libro A6', resumen: 'Mitad de A5 · doble faz' },
  { nombre: 'Acordeón serpentina', resumen: '16 páginas · 3 cortes' },
  { nombre: 'Acordeón de 6 tiras', resumen: 'Panorama · 5 dobleces' },
]
