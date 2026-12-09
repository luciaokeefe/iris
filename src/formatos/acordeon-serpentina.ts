import { imponerPlegado, type Celda } from '../core/acordeon'
import type { Formato } from '../core/tipos'

/**
 * Acordeón serpentina de 16 páginas: A4 horizontal, doble faz, 2 filas × 4 columnas (8 paneles por cara,
 * de 7,4 × 10,5 cm). Tres cortes parciales alternados convierten la hoja en una tira en forma de serpiente:
 *   - entre las columnas 1 y 2, desde arriba hasta la mitad
 *   - entre las columnas 2 y 3, desde abajo hasta la mitad
 *   - entre las columnas 3 y 4, desde arriba hasta la mitad
 * La tira queda: arriba-1 (tapa), abajo-1, abajo-2, arriba-2, arriba-3, abajo-3, abajo-4, arriba-4.
 * Se pliega en zigzag y se lee pasando hojas; los dobleces alternan entre horizontales (se abre como un
 * almanaque, una página arriba de la otra) y verticales (como un libro, una al lado de la otra).
 * El orden y el giro de cada panel salen de la simulación del plegado en core/acordeon.ts.
 */
const CAMINO: Celda[] = [
  { col: 0, fila: 0 },
  { col: 0, fila: 1 },
  { col: 1, fila: 1 },
  { col: 1, fila: 0 },
  { col: 2, fila: 0 },
  { col: 2, fila: 1 },
  { col: 3, fila: 1 },
  { col: 3, fila: 0 },
]
const plegado = imponerPlegado(CAMINO, 4, 2, 'corto')

export const acordeonSerpentina: Formato = {
  id: 'acordeon-serpentina',
  nombre: 'Acordeón serpentina',
  resumen: '16 páginas · 3 cortes · doble faz',
  orientacion: 'horizontal',
  columnas: 4,
  filas: 2,
  dobleFaz: true,
  volteo: 'corto',
  totalPaginas: () => 16,
  paginasVariables: false,
  cuadernillos: false,
  imponer: () => [
    { hoja: 0, lado: 'frente', paneles: plegado.frente },
    { hoja: 0, lado: 'dorso', paneles: plegado.dorso },
  ],
  lineas: [
    { x1: 0, y1: 1, x2: 4, y2: 1, tipo: 'doblez' },
    { x1: 1, y1: 0, x2: 1, y2: 1, tipo: 'corte' },
    { x1: 1, y1: 1, x2: 1, y2: 2, tipo: 'doblez' },
    { x1: 2, y1: 0, x2: 2, y2: 1, tipo: 'doblez' },
    { x1: 2, y1: 1, x2: 2, y2: 2, tipo: 'corte' },
    { x1: 3, y1: 0, x2: 3, y2: 1, tipo: 'corte' },
    { x1: 3, y1: 1, x2: 3, y2: 2, tipo: 'doblez' },
  ],
  cortes: 3,
  dobleces: 7,
  armado: '3 cortes hasta la mitad, alternados; plegar en zigzag',
  papel: {
    recomendado: 'Ilustración mate 150 g',
    detalle: 'Para acordeones conviene papel más grueso (150–200 g) para que los pliegues aguanten. Pedí que lo marquen (que hagan el surco) si es de 200 g.',
  },
  nombrePagina: (i, total) => (i === 0 ? 'Tapa' : i === total - 1 ? 'Contratapa' : `Pág. ${i + 1}`),
  vista: 'libro',
  lectura: () => plegado.pliegos,
  enPrueba: 'Formato nuevo: antes de usar fotos, imprimí el PDF de prueba, cortalo, plegalo y fijate que se lea en orden.',
}

export default acordeonSerpentina
