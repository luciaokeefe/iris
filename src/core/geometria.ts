import { HOJAS, SANGRADO, ZONA_MARCAS } from './hojas'
import type { Bordes, Donde, Formato, HojaId, Lado, Rect } from './tipos'

export interface Lugar {
  /** Página en orden de lectura, desde 0. */
  pagina: number
  /** Área final de la página (lo que queda después de cortar). */
  rect: Rect
  rotacion: 0 | 180
  /** Cuánto se extiende la foto más allá del área final, medido desde la página (no desde la hoja). */
  sangrado: Bordes
}

export interface CaraDiagramada {
  hoja: number
  lado: Lado
  lugares: Lugar[]
}

export interface LineaMm {
  x1: number
  y1: number
  x2: number
  y2: number
  tipo: 'corte' | 'doblez'
}

export interface Diagrama {
  ancho: number
  alto: number
  /** Área que ocupa la grilla de páginas dentro de la hoja. */
  area: Rect
  pagina: { ancho: number; alto: number }
  caras: CaraDiagramada[]
  lineas: LineaMm[]
  donde: Donde
  sangrado: number
  hojas: number
}

const SIN_SANGRADO: Bordes = { izq: 0, der: 0, arriba: 0, abajo: 0 }

/**
 * Ubica cada página del formato en la hoja elegida, en milímetros.
 * En casa la grilla ocupa la hoja entera. En imprenta se achica para dejar
 * sangrado y lugar para las marcas de corte alrededor.
 */
export function diagramar(formato: Formato, hojaId: HojaId, donde: Donde, totalPaginas: number): Diagrama {
  const base = HOJAS[hojaId]
  const horizontal = formato.orientacion === 'horizontal'
  const ancho = horizontal ? base.alto : base.ancho
  const alto = horizontal ? base.ancho : base.alto

  let area: Rect = { x: 0, y: 0, w: ancho, h: alto }
  const sangrado = donde === 'imprenta' ? SANGRADO : 0
  if (donde === 'imprenta') {
    const margen = SANGRADO + ZONA_MARCAS
    const disponibleW = ancho - 2 * margen
    const disponibleH = alto - 2 * margen
    // Mantener la proporción de la hoja para que las páginas no se deformen.
    const escala = Math.min(disponibleW / ancho, disponibleH / alto)
    const w = ancho * escala
    const h = alto * escala
    area = { x: (ancho - w) / 2, y: (alto - h) / 2, w, h }
  }

  const pw = area.w / formato.columnas
  const ph = area.h / formato.filas
  const ultimaCol = formato.columnas - 1
  const ultimaFila = formato.filas - 1

  const caras = formato.imponer(totalPaginas).map((cara) => ({
    hoja: cara.hoja,
    lado: cara.lado,
    lugares: cara.paneles.map((p) => {
      const rect = { x: area.x + p.col * pw, y: area.y + p.fila * ph, w: pw, h: ph }
      // En el dorso la hoja está dada vuelta, pero los bordes exteriores siguen siendo exteriores.
      const enHoja: Bordes = sangrado
        ? {
            izq: p.col === 0 ? sangrado : 0,
            der: p.col === ultimaCol ? sangrado : 0,
            arriba: p.fila === 0 ? sangrado : 0,
            abajo: p.fila === ultimaFila ? sangrado : 0,
          }
        : SIN_SANGRADO
      const enPagina: Bordes =
        p.rotacion === 180
          ? { izq: enHoja.der, der: enHoja.izq, arriba: enHoja.abajo, abajo: enHoja.arriba }
          : enHoja
      return { pagina: p.pagina, rect, rotacion: p.rotacion, sangrado: enPagina }
    }),
  }))

  const lineas = formato.lineas.map((l) => ({
    x1: area.x + l.x1 * pw,
    y1: area.y + l.y1 * ph,
    x2: area.x + l.x2 * pw,
    y2: area.y + l.y2 * ph,
    tipo: l.tipo,
  }))

  const hojas = new Set(caras.map((c) => c.hoja)).size
  return { ancho, alto, area, pagina: { ancho: pw, alto: ph }, caras, lineas, donde, sangrado, hojas }
}

/** "7,4 × 10,5 cm" */
export function medidaCm(ancho: number, alto: number): string {
  const f = (mm: number) => (Math.round(mm) / 10).toLocaleString('es-AR', { maximumFractionDigits: 1 })
  return `${f(ancho)} × ${f(alto)} cm`
}
