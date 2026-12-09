import { imponerLibro, multiploDe4 } from '../core/cuadernillos'
import type { CaraFormato, Formato } from '../core/tipos'

/**
 * Fanzine de 11,5 × 17 cm (páginas verticales), en cuadernillos de hojas dobladas y cosidas o abrochadas.
 * Cada A4 (horizontal, doble faz) lleva un pliego de 23 × 17 cm centrado: se recorta por las marcas,
 * se dobla al medio y se encajan una dentro de la otra.
 * Doble faz volteando por el borde corto, como el Libro A5.
 */
export const fanzine115x17: Formato = {
  id: 'fanzine-115x17',
  nombre: 'Fanzine 11,5 × 17',
  resumen: 'Cuadernillo cosido · doble faz',
  orientacion: 'horizontal',
  columnas: 2,
  filas: 1,
  paginaFija: { ancho: 115, alto: 170 },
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
  armado: 'Recortar cada pliego por las marcas, doblarlo al medio, encajar y coser o abrochar',
  papel: {
    recomendado: 'Obra 90 g o ilustración mate 115 g',
    detalle: 'Interior: obra 90–120 g o ilustración mate 115–150 g (mejor para fotos). Si querés tapa más firme, pedí aparte una cartulina o ilustración 200–300 g.',
  },
  nombrePagina: (i, total) => (i === 0 ? 'Tapa' : i === total - 1 ? 'Contratapa' : `Pág. ${i + 1}`),
}

export default fanzine115x17
