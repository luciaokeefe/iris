/**
 * Imposición de cuadernillo (saddle stitch / costura): hojas dobladas al medio y encajadas una dentro
 * de la otra. Cada hoja lleva 4 páginas: 2 en el frente y 2 en el dorso.
 *
 * Para un cuadernillo de P páginas, la hoja i (desde 0, la de afuera) lleva:
 *   frente: [P − 2i | 1 + 2i]     dorso: [2 + 2i | P − 1 − 2i]
 * (números desde 1, izquierda | derecha). El dorso está pensado para imprimir doble faz
 * volteando de modo que el panel izquierdo del frente quede detrás del derecho del dorso.
 */

export interface HojaDeLibro {
  cuadernillo: number
  /** Posición dentro del cuadernillo: 0 = la de afuera. */
  profundidad: number
  /** Páginas desde 0, [izquierda, derecha]. */
  frente: [number, number]
  dorso: [number, number]
}

/** Cuántas hojas va a tener cada cuadernillo. 0 = todas juntas. El último puede quedar más chico. */
export function repartirCuadernillos(totalHojas: number, hojasPorCuadernillo = 0): number[] {
  if (!hojasPorCuadernillo || hojasPorCuadernillo >= totalHojas) return [totalHojas]
  const tamanos: number[] = []
  for (let resto = totalHojas; resto > 0; resto -= hojasPorCuadernillo) tamanos.push(Math.min(hojasPorCuadernillo, resto))
  return tamanos
}

export function imponerLibro(totalPaginas: number, hojasPorCuadernillo = 0): HojaDeLibro[] {
  if (totalPaginas % 4 !== 0) throw new Error('Un libro en cuadernillos necesita un múltiplo de 4 páginas')
  const hojas: HojaDeLibro[] = []
  let desde = 0
  repartirCuadernillos(totalPaginas / 4, hojasPorCuadernillo).forEach((cantidad, c) => {
    const P = cantidad * 4
    for (let i = 0; i < cantidad; i++) {
      hojas.push({
        cuadernillo: c,
        profundidad: i,
        frente: [desde + P - 2 * i - 1, desde + 2 * i],
        dorso: [desde + 1 + 2 * i, desde + P - 2 - 2 * i],
      })
    }
    desde += P
  })
  return hojas
}

/** Redondea al múltiplo de 4 de arriba, con un mínimo. */
export const multiploDe4 = (n: number, minimo = 8) => Math.max(minimo, Math.ceil(n / 4) * 4)

/** Grosor aproximado de una hoja de papel de 90–120 g, para compensar el corrimiento. */
export const GROSOR_HOJA_MM = 0.1
