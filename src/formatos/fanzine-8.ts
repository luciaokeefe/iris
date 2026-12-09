import type { Formato } from '../core/tipos'

/**
 * Fanzine de 8 páginas: una hoja horizontal, una sola cara, grilla de 4 × 2.
 *
 * Fila de arriba (girada 180°), de izquierda a derecha: 1 (tapa), 8 (contratapa), 7, 6.
 * Fila de abajo, derecha: 2, 3, 4, 5.
 * El corte va por la línea horizontal del medio, atravesando solo las dos columnas centrales.
 *
 * Verificado doblando: queda con el lomo a la izquierda y todas las páginas derechas.
 */
const ARRIBA = [1, 8, 7, 6]
const ABAJO = [2, 3, 4, 5]

export const fanzine8: Formato = {
  id: 'fanzine-8',
  nombre: 'Fanzine de 8 páginas',
  resumen: '1 hoja · 1 corte · 3 dobleces',
  orientacion: 'horizontal',
  columnas: 4,
  filas: 2,
  dobleFaz: false,
  totalPaginas: () => 8,
  paginasVariables: false,
  cuadernillos: false,
  imponer: () => [
    {
      hoja: 0,
      lado: 'frente',
      paneles: [
        ...ARRIBA.map((n, col) => ({ col, fila: 0, pagina: n - 1, rotacion: 180 as const })),
        ...ABAJO.map((n, col) => ({ col, fila: 1, pagina: n - 1, rotacion: 0 as const })),
      ],
    },
  ],
  lineas: [
    { x1: 1, y1: 1, x2: 3, y2: 1, tipo: 'corte' },
    { x1: 0, y1: 1, x2: 1, y2: 1, tipo: 'doblez' },
    { x1: 3, y1: 1, x2: 4, y2: 1, tipo: 'doblez' },
    { x1: 1, y1: 0, x2: 1, y2: 2, tipo: 'doblez' },
    { x1: 2, y1: 0, x2: 2, y2: 2, tipo: 'doblez' },
    { x1: 3, y1: 0, x2: 3, y2: 2, tipo: 'doblez' },
  ],
  cortes: 1,
  dobleces: 3,
  armado: '1 corte, 3 dobleces',
  papel: {
    recomendado: 'Ilustración mate 115 g',
    detalle: 'Para fotos, ilustración mate de 115 a 150 g. Con 115 g dobla fácil; 150 g se siente más firme pero cuesta más doblarlo en el medio. Obra 90–120 g también sirve.',
  },
  nombrePagina: (i, total) => (i === 0 ? 'Tapa' : i === total - 1 ? 'Contratapa' : `Pág. ${i + 1}`),
}

export default fanzine8
