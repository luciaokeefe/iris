import type { Bordes } from './tipos'

/** Cómo está acomodada la foto dentro del marco. x e y van de 0 a 100, zoom de 1 a 4. */
export interface Ajuste {
  x: number
  y: number
  zoom: number
}

export const AJUSTE_INICIAL: Ajuste = { x: 50, y: 50, zoom: 1 }
export const ZOOM_MAX = 4

export interface Recorte {
  /** Parte de la foto que se ve, en píxeles de la foto. */
  sx: number
  sy: number
  sw: number
  sh: number
}

interface Medida {
  w: number
  h: number
}

const limitar = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v))

export function normalizarAjuste(a: Partial<Ajuste>, base: Ajuste = AJUSTE_INICIAL): Ajuste {
  return {
    x: limitar(a.x ?? base.x, 0, 100),
    y: limitar(a.y ?? base.y, 0, 100),
    zoom: limitar(a.zoom ?? base.zoom, 1, ZOOM_MAX),
  }
}

/**
 * La foto cubre el marco entero (como object-fit: cover) y después se le aplica el zoom.
 * x/y dicen qué parte de la foto queda a la vista: 0 = borde izquierdo/superior, 100 = derecho/inferior.
 */
export function calcularRecorte(foto: Medida, marco: Medida, ajuste: Ajuste): Recorte {
  const a = normalizarAjuste(ajuste)
  const escala = Math.max(marco.w / foto.w, marco.h / foto.h) * a.zoom
  const sw = marco.w / escala
  const sh = marco.h / escala
  return {
    sx: ((foto.w - sw) * a.x) / 100,
    sy: ((foto.h - sh) * a.y) / 100,
    sw,
    sh,
  }
}

/**
 * Igual que calcularRecorte, pero extendiendo la foto hacia afuera del marco para el sangrado,
 * sin cambiar lo que se ve dentro del área final. Si la foto no alcanza, se reencuadra lo mínimo.
 */
export function calcularRecorteConSangrado(foto: Medida, marco: Medida, ajuste: Ajuste, sangrado: Bordes): Recorte {
  const base = calcularRecorte(foto, marco, ajuste)
  const pxPorMm = base.sw / marco.w
  const izq = sangrado.izq * pxPorMm
  const der = sangrado.der * pxPorMm
  const arriba = sangrado.arriba * pxPorMm
  const abajo = sangrado.abajo * pxPorMm
  const sw = base.sw + izq + der
  const sh = base.sh + arriba + abajo
  if (sw > foto.w + 1e-6 || sh > foto.h + 1e-6) {
    const extendido = { w: marco.w + sangrado.izq + sangrado.der, h: marco.h + sangrado.arriba + sangrado.abajo }
    return calcularRecorte(foto, extendido, ajuste)
  }
  return {
    sx: limitar(base.sx - izq, 0, foto.w - sw),
    sy: limitar(base.sy - arriba, 0, foto.h - sh),
    sw,
    sh,
  }
}

/** Resolución real con la que va a salir la foto impresa. */
export function dpiEfectivo(recorte: Recorte, marcoMm: Medida): number {
  const porAncho = recorte.sw / (marcoMm.w / 25.4)
  const porAlto = recorte.sh / (marcoMm.h / 25.4)
  return Math.round(Math.min(porAncho, porAlto))
}

/** Mover la foto arrastrando: convierte píxeles de pantalla en cambio de x/y. */
export function moverAjuste(foto: Medida, marcoPx: Medida, ajuste: Ajuste, dxPx: number, dyPx: number): Ajuste {
  const r = calcularRecorte(foto, marcoPx, ajuste)
  const fotoPxPorPantallaPx = r.sw / marcoPx.w
  const libreX = foto.w - r.sw
  const libreY = foto.h - r.sh
  const x = libreX > 0 ? ajuste.x - ((dxPx * fotoPxPorPantallaPx) / libreX) * 100 : ajuste.x
  const y = libreY > 0 ? ajuste.y - ((dyPx * fotoPxPorPantallaPx) / libreY) * 100 : ajuste.y
  return normalizarAjuste({ x, y, zoom: ajuste.zoom })
}
