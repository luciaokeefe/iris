import { rgb, type PDFPage } from 'pdf-lib'
import type { Diagrama } from '../core/geometria'
import { MM_A_PT, SANGRADO } from '../core/hojas'

const pt = (mm: number) => mm * MM_A_PT
const CORAL = rgb(0.937, 0.392, 0.369)
const GRIS = rgb(0.55, 0.5, 0.49)
const NEGRO = rgb(0.137, 0.122, 0.118)

/** Convierte una coordenada y en mm (desde arriba) a puntos PDF (desde abajo). */
const y = (d: Diagrama, mm: number) => pt(d.alto - mm)

interface OpcionesMarcas {
  /** En casa: dibujar también las líneas de doblez sobre las páginas. */
  dobleces: boolean
}

/**
 * En casa no hay margen, así que las líneas van finitas encima de las páginas: el corte siempre
 * y los dobleces si se piden. En imprenta van afuera de la grilla, como marcas clásicas.
 */
export function dibujarMarcas(page: PDFPage, d: Diagrama, op: OpcionesMarcas) {
  if (d.donde === 'casa') {
    for (const l of d.lineas) {
      if (l.tipo === 'doblez' && !op.dobleces) continue
      page.drawLine({
        start: { x: pt(l.x1), y: y(d, l.y1) },
        end: { x: pt(l.x2), y: y(d, l.y2) },
        thickness: l.tipo === 'corte' ? 0.5 : 0.3,
        color: l.tipo === 'corte' ? CORAL : GRIS,
        dashArray: l.tipo === 'doblez' ? [3, 3] : undefined,
      })
    }
    return
  }

  const { area } = d
  const lejos = SANGRADO + 1.5
  const largo = 5
  const linea = (x1: number, y1: number, x2: number, y2: number, color = NEGRO, dash?: number[]) =>
    page.drawLine({ start: { x: pt(x1), y: y(d, y1) }, end: { x: pt(x2), y: y(d, y2) }, thickness: 0.25, color, dashArray: dash })

  // Marcas de corte en las cuatro esquinas, separadas del sangrado.
  const xs = [area.x, area.x + area.w]
  const ys = [area.y, area.y + area.h]
  for (const cx of xs) {
    const hacia = cx === area.x ? -1 : 1
    for (const cy of ys) {
      linea(cx + hacia * lejos, cy, cx + hacia * (lejos + largo), cy)
    }
  }
  for (const cy of ys) {
    const hacia = cy === area.y ? -1 : 1
    for (const cx of xs) {
      linea(cx, cy + hacia * lejos, cx, cy + hacia * (lejos + largo))
    }
  }

  // Cada corte y doblez interior se marca con una rayita afuera de la grilla, donde la línea toca el borde.
  for (const l of d.lineas) {
    const color = l.tipo === 'corte' ? CORAL : GRIS
    const dash = l.tipo === 'doblez' ? [1.5, 1.5] : undefined
    const vertical = Math.abs(l.x1 - l.x2) < 1e-6
    if (vertical) {
      if (Math.min(l.y1, l.y2) <= area.y + 1e-6) linea(l.x1, area.y - lejos, l.x1, area.y - lejos - largo, color, dash)
      if (Math.max(l.y1, l.y2) >= area.y + area.h - 1e-6)
        linea(l.x1, area.y + area.h + lejos, l.x1, area.y + area.h + lejos + largo, color, dash)
    } else {
      if (Math.min(l.x1, l.x2) <= area.x + 1e-6) linea(area.x - lejos, l.y1, area.x - lejos - largo, l.y1, color, dash)
      if (Math.max(l.x1, l.x2) >= area.x + area.w - 1e-6)
        linea(area.x + area.w + lejos, l.y1, area.x + area.w + lejos + largo, l.y1, color, dash)
      // Un corte que no llega a ningún borde (como el del fanzine de 8) se marca encima, finito.
      if (l.tipo === 'corte' && Math.min(l.x1, l.x2) > area.x + 1e-6 && Math.max(l.x1, l.x2) < area.x + area.w - 1e-6)
        linea(l.x1, l.y1, l.x2, l.y2, CORAL)
    }
  }
}
