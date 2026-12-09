import { imponerLibro, multiploDe4 } from '../core/cuadernillos'
import type { CaraFormato, Formato, Panel } from '../core/tipos'

/**
 * Libro A6 (10,5 × 14,8 cm): el mismo método que el A5 a la mitad de tamaño.
 * Cada A4 (vertical, doble faz) lleva dos hojas A5 una arriba de la otra: la de arriba es una hoja
 * del libro y la de abajo es la siguiente. Se corta al medio y cada mitad se dobla como el A5.
 * Como la hoja es vertical, el doble faz es volteando por el borde largo: el panel izquierdo del frente
 * queda detrás del derecho del dorso, en la misma fila.
 */
export const libroA6: Formato = {
  id: 'libro-a6',
  nombre: 'Libro A6',
  resumen: 'Mitad de A5 · doble faz',
  orientacion: 'vertical',
  columnas: 2,
  filas: 2,
  dobleFaz: true,
  volteo: 'largo',
  totalPaginas: (pedidas) => multiploDe4(pedidas),
  paginasVariables: true,
  cuadernillos: true,
  imponer: (total, opciones) => {
    const hojas = imponerLibro(total, opciones?.hojasPorCuadernillo)
    const caras: CaraFormato[] = []
    for (let a4 = 0; a4 * 2 < hojas.length; a4++) {
      const mitades = [hojas[a4 * 2], hojas[a4 * 2 + 1]].map((h, fila) => ({ h, fila })).filter((m) => m.h)
      const paneles = (lado: 'frente' | 'dorso'): Panel[] =>
        mitades.flatMap(({ h, fila }) => [
          { col: 0, fila, pagina: h[lado][0], rotacion: 0 as const, lomo: 'der' as const, profundidad: h.profundidad },
          { col: 1, fila, pagina: h[lado][1], rotacion: 0 as const, lomo: 'izq' as const, profundidad: h.profundidad },
        ])
      caras.push({ hoja: a4, lado: 'frente', paneles: paneles('frente') }, { hoja: a4, lado: 'dorso', paneles: paneles('dorso') })
    }
    return caras
  },
  lineas: [
    { x1: 0, y1: 1, x2: 2, y2: 1, tipo: 'corte' },
    { x1: 1, y1: 0, x2: 1, y2: 1, tipo: 'doblez' },
    { x1: 1, y1: 1, x2: 1, y2: 2, tipo: 'doblez' },
  ],
  cortes: 1,
  dobleces: 1,
  armado: 'Cortar cada hoja al medio, doblar cada mitad y coser por el lomo',
  papel: {
    recomendado: 'Obra 90 g o ilustración mate 115 g',
    detalle: 'Interior: obra 90–120 g o ilustración mate 115–150 g (mejor para fotos). En tamaño chico conviene no pasar de 120 g para que doble bien.',
  },
  nombrePagina: (i, total) => (i === 0 ? 'Tapa' : i === total - 1 ? 'Contratapa' : `Pág. ${i + 1}`),
}

export default libroA6
