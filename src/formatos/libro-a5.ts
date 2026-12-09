import { imponerLibro, multiploDe4 } from '../core/cuadernillos'
import type { CaraFormato, Formato } from '../core/tipos'

/**
 * Libro A5 (14,8 × 21 cm): hojas A4 horizontales, doble faz, dobladas al medio.
 * Cada hoja da 4 páginas. Se cose por el lomo (3 o 5 agujeros).
 * Doble faz volteando por el borde corto: así el panel izquierdo del frente queda detrás del derecho del dorso.
 */
export const libroA5: Formato = {
  id: 'libro-a5',
  nombre: 'Libro A5',
  resumen: 'Cuadernillos cosidos · doble faz',
  orientacion: 'horizontal',
  columnas: 2,
  filas: 1,
  dobleFaz: true,
  volteo: 'corto',
  totalPaginas: (pedidas) => multiploDe4(pedidas),
  paginasVariables: true,
  cuadernillos: true,
  imponer: (total, opciones) =>
    imponerLibro(total, opciones?.hojasPorCuadernillo).flatMap((h, i): CaraFormato[] => [
      {
        hoja: i,
        lado: 'frente',
        paneles: [
          { col: 0, fila: 0, pagina: h.frente[0], rotacion: 0, lomo: 'der', profundidad: h.profundidad },
          { col: 1, fila: 0, pagina: h.frente[1], rotacion: 0, lomo: 'izq', profundidad: h.profundidad },
        ],
      },
      {
        hoja: i,
        lado: 'dorso',
        paneles: [
          { col: 0, fila: 0, pagina: h.dorso[0], rotacion: 0, lomo: 'der', profundidad: h.profundidad },
          { col: 1, fila: 0, pagina: h.dorso[1], rotacion: 0, lomo: 'izq', profundidad: h.profundidad },
        ],
      },
    ]),
  lineas: [{ x1: 1, y1: 0, x2: 1, y2: 1, tipo: 'doblez' }],
  cortes: 0,
  dobleces: 1,
  armado: 'Doblar cada hoja al medio y coser por el lomo',
  papel: {
    recomendado: 'Obra 90 g o ilustración mate 115 g',
    detalle: 'Interior: obra 90–120 g o ilustración mate 115–150 g (mejor para fotos). Si querés tapa más firme, pedí aparte una hoja de cartulina o ilustración 200–300 g.',
  },
  nombrePagina: (i, total) => (i === 0 ? 'Tapa' : i === total - 1 ? 'Contratapa' : `Pág. ${i + 1}`),
}

export default libroA5
