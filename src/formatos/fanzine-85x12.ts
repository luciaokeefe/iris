import { imponerLibro, multiploDe4 } from '../core/cuadernillos'
import type { CaraFormato, Formato, Panel } from '../core/tipos'

/**
 * Fanzine de 8,5 × 12 cm (páginas verticales), en cuadernillos de hojas dobladas y cosidas o abrochadas.
 * Cada A4 (vertical, doble faz) lleva dos pliegos de 17 × 12 cm, uno arriba del otro: el de arriba es una
 * hoja del fanzine y el de abajo la siguiente. Se recorta cada pliego por las marcas, se dobla al medio y
 * se encajan una dentro de la otra.
 * Como la hoja es vertical, el doble faz es volteando por el borde largo.
 */
export const fanzine85x12: Formato = {
  id: 'fanzine-85x12',
  nombre: 'Fanzine 8,5 × 12',
  resumen: 'Cuadernillo cosido · doble faz',
  orientacion: 'vertical',
  columnas: 2,
  filas: 2,
  paginaFija: { ancho: 85, alto: 120 },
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
    { x1: 1, y1: 0, x2: 1, y2: 1, tipo: 'doblez' },
    { x1: 1, y1: 1, x2: 1, y2: 2, tipo: 'doblez' },
  ],
  cortes: 0,
  dobleces: 1,
  armado: 'Recortar cada pliego por las marcas, doblarlo al medio, encajar y coser o abrochar',
  papel: {
    recomendado: 'Obra 90 g o ilustración mate 115 g',
    detalle: 'Interior: obra 90–120 g o ilustración mate 115–150 g (mejor para fotos). En tamaño chico conviene no pasar de 120 g para que doble bien.',
  },
  nombrePagina: (i, total) => (i === 0 ? 'Tapa' : i === total - 1 ? 'Contratapa' : `Pág. ${i + 1}`),
}

export default fanzine85x12
