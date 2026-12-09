import { calcularRecorteConSangrado, type Ajuste, type Recorte } from './recorte'
import type { Bordes } from './tipos'

/**
 * Foto panorámica: una sola foto que sigue en varias páginas seguidas (por ejemplo, 3 paneles del
 * acordeón). Se acomoda como si las páginas fueran un único marco ancho, a sangre, y cada página
 * muestra su parte.
 */
export interface Panorama {
  id: string
  /** Primera página (desde 0). */
  desde: number
  cantidad: number
  fotoId: string | null
  ajuste: Ajuste
}

export interface Tramo {
  panorama: Panorama
  /** Qué parte es esta página: 0 = la primera. */
  indice: number
}

export function tramoDe(panoramas: Panorama[] | undefined, pagina: number): Tramo | null {
  const p = panoramas?.find((x) => pagina >= x.desde && pagina < x.desde + x.cantidad)
  return p ? { panorama: p, indice: pagina - p.desde } : null
}

/**
 * Qué parte de la foto va en una página de la panorámica. `sangrado` es el de la panorámica entera:
 * izq solo cuenta para la primera página, der para la última, arriba y abajo para todas.
 */
export function recorteDeTramo(foto: { w: number; h: number }, pw: number, ph: number, tramo: Tramo, sangrado: Bordes = { izq: 0, der: 0, arriba: 0, abajo: 0 }): Recorte {
  const { cantidad, ajuste } = tramo.panorama
  const j = tramo.indice
  const ancho = cantidad * pw
  const ext = calcularRecorteConSangrado(foto, { w: ancho, h: ph }, ajuste, sangrado)
  const pxPorMm = ext.sw / (ancho + sangrado.izq + sangrado.der)
  const x0 = j * pw - (j === 0 ? sangrado.izq : 0)
  const x1 = (j + 1) * pw + (j === cantidad - 1 ? sangrado.der : 0)
  return { sx: ext.sx + (x0 + sangrado.izq) * pxPorMm, sy: ext.sy, sw: (x1 - x0) * pxPorMm, sh: ext.sh }
}
