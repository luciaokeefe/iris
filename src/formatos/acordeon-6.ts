import type { Formato } from '../core/tipos'

/**
 * Acordeón de 6 tiras: A4 horizontal, 6 paneles verticales (4,95 × 21 cm), sin cortes, 5 dobleces en
 * zigzag. Se lee desplegado, como un panorama continuo. El dorso es opcional: si tiene algo, se imprime
 * doble faz volteando por el borde corto; si no, sale a una sola cara.
 * Las páginas 1 a 6 son el frente de izquierda a derecha; 7 a 12, el dorso de izquierda a derecha
 * mirándolo dado vuelta (por eso en la hoja impresa del dorso van en el mismo orden).
 */
export const acordeon6: Formato = {
  id: 'acordeon-6',
  nombre: 'Acordeón de 6 tiras',
  resumen: 'Panorama · 5 dobleces · sin cortes',
  orientacion: 'horizontal',
  columnas: 6,
  filas: 1,
  dobleFaz: true,
  volteo: 'corto',
  totalPaginas: () => 12,
  paginasVariables: false,
  cuadernillos: false,
  imponer: () => [
    { hoja: 0, lado: 'frente', paneles: Array.from({ length: 6 }, (_, col) => ({ col, fila: 0, pagina: col, rotacion: 0 as const })) },
    { hoja: 0, lado: 'dorso', paneles: Array.from({ length: 6 }, (_, col) => ({ col, fila: 0, pagina: 6 + col, rotacion: 0 as const })) },
  ],
  lineas: Array.from({ length: 5 }, (_, i) => ({ x1: i + 1, y1: 0, x2: i + 1, y2: 1, tipo: 'doblez' as const })),
  cortes: 0,
  dobleces: 5,
  armado: '5 dobleces en zigzag, sin cortes',
  papel: {
    recomendado: 'Ilustración mate 170 g',
    detalle: 'Para acordeones conviene papel más grueso (150–200 g) para que los pliegues aguanten. Si es de 200 g, pedí que lo marquen (que hagan el surco) antes de plegar.',
  },
  nombrePagina: (i) => (i < 6 ? `Panel ${i + 1}` : `Dorso ${i - 5}`),
  vista: 'tira',
  dorsoOpcional: true,
  panoramica: true,
}

export default acordeon6
