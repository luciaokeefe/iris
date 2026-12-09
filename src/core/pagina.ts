import { fuentePorId, PT_A_MM, type FuenteId } from './fuentes'
import { AJUSTE_INICIAL, type Ajuste } from './recorte'
import type { Bordes, Rect } from './tipos'

/**
 * Contenido de una página: un fondo, marcos con fotos y textos.
 * Todo en proporciones (0 a 100 o 0 a 1) para que sirva para cualquier tamaño de hoja.
 */

export type Forma = 'llena' | 'horizontal' | 'vertical' | 'cuadrado' | 'libre'
export type PlantillaId = 'una-foto' | 'dos-fotos' | 'foto-texto' | 'solo-texto'
export type Alineacion = 'izq' | 'centro' | 'der'

export interface Marco {
  id: string
  fotoId: string | null
  /** Cómo está acomodada la foto dentro del marco. */
  ajuste: Ajuste
  /** Lugar que la plantilla le da al marco, en fracciones de la página (0 a 1). */
  celda: { x: number; y: number; w: number; h: number }
  forma: Forma
  /** Ancho / alto cuando la forma es libre. */
  proporcion: number
  /** Margen en % del lado más corto de la página. 0 = a sangre. */
  margen: number
  /** Dónde queda el marco dentro del espacio que le sobra, 0 a 100. */
  posicion: { x: number; y: number }
}

export interface Texto {
  id: string
  contenido: string
  fuente: FuenteId
  /** Tamaño en puntos tipográficos (a escala real). */
  tamano: number
  color: string
  alineacion: Alineacion
  /** Punto de anclaje en % de la página: x según la alineación, y al centro del bloque. */
  x: number
  y: number
}

export interface Pagina {
  id: string
  fondo: string
  plantilla: PlantillaId
  marcos: Marco[]
  textos: Texto[]
}

export const MARGEN_MAX = 30
export const FONDO_BLANCO = '#ffffff'

export const PROPORCIONES: Record<Exclude<Forma, 'llena' | 'libre'>, number> = {
  horizontal: 3 / 2,
  vertical: 2 / 3,
  cuadrado: 1,
}

const nuevoId = () => (typeof crypto !== 'undefined' && 'randomUUID' in crypto ? crypto.randomUUID() : Math.random().toString(36).slice(2))

export function nuevoMarco(celda: Marco['celda'] = { x: 0, y: 0, w: 1, h: 1 }, margen = 0): Marco {
  return { id: nuevoId(), fotoId: null, ajuste: { ...AJUSTE_INICIAL }, celda, forma: 'llena', proporcion: 1, margen, posicion: { x: 50, y: 50 } }
}

export function nuevoTexto(cambios: Partial<Texto> = {}): Texto {
  return { id: nuevoId(), contenido: 'Escribí acá', fuente: 'jost', tamano: 14, color: '#231f1e', alineacion: 'centro', x: 50, y: 50, ...cambios }
}

export function nuevaPagina(): Pagina {
  return { id: nuevoId(), fondo: FONDO_BLANCO, plantilla: 'una-foto', marcos: [nuevoMarco()], textos: [] }
}

export const PLANTILLAS: { id: PlantillaId; nombre: string }[] = [
  { id: 'una-foto', nombre: 'Una foto' },
  { id: 'dos-fotos', nombre: 'Dos fotos' },
  { id: 'foto-texto', nombre: 'Foto y texto' },
  { id: 'solo-texto', nombre: 'Solo texto' },
]

/**
 * Cambia la plantilla de una página. Las fotos que ya tenía pasan a los marcos nuevos en orden;
 * los textos se conservan (y si la plantilla pide uno y no hay, se agrega).
 */
export function aplicarPlantilla(p: Pagina, plantilla: PlantillaId, proporcionPagina: number): Pagina {
  const fotos = p.marcos.map((m) => m.fotoId).filter((f): f is string => !!f)
  const vertical = proporcionPagina <= 1
  let marcos: Marco[] = []
  let textos = p.textos
  switch (plantilla) {
    case 'una-foto':
      marcos = [nuevoMarco()]
      break
    case 'dos-fotos':
      marcos = vertical
        ? [nuevoMarco({ x: 0, y: 0, w: 1, h: 0.5 }, 6), nuevoMarco({ x: 0, y: 0.5, w: 1, h: 0.5 }, 6)]
        : [nuevoMarco({ x: 0, y: 0, w: 0.5, h: 1 }, 6), nuevoMarco({ x: 0.5, y: 0, w: 0.5, h: 1 }, 6)]
      break
    case 'foto-texto':
      marcos = [nuevoMarco({ x: 0, y: 0, w: 1, h: 0.74 }, 6)]
      if (!textos.length) textos = [nuevoTexto({ y: 87 })]
      break
    case 'solo-texto':
      if (!textos.length) textos = [nuevoTexto({ tamano: 20 })]
      break
  }
  marcos.forEach((m, i) => (m.fotoId = fotos[i] ?? null))
  return { ...p, plantilla, marcos, textos }
}

export interface MarcoUbicado {
  marco: Marco
  /** En mm, dentro de la página (origen arriba a la izquierda de la página). */
  rect: Rect
  /** Qué lados del marco tocan el borde de la página. */
  toca: { izq: boolean; der: boolean; arriba: boolean; abajo: boolean }
}

/** Calcula dónde queda cada marco en la página, en milímetros. */
export function ubicarMarco(m: Marco, pw: number, ph: number): MarcoUbicado {
  const margen = (m.margen / 100) * Math.min(pw, ph)
  const c = { x: m.celda.x * pw, y: m.celda.y * ph, w: m.celda.w * pw, h: m.celda.h * ph }
  const e = 1e-6
  // Hacia los bordes de la página va el margen entero; entre dos marcos, la mitad de cada lado.
  const izq = c.x <= e ? margen : margen / 2
  const arriba = c.y <= e ? margen : margen / 2
  const der = c.x + c.w >= pw - e ? margen : margen / 2
  const abajo = c.y + c.h >= ph - e ? margen : margen / 2
  const libre = { x: c.x + izq, y: c.y + arriba, w: Math.max(1, c.w - izq - der), h: Math.max(1, c.h - arriba - abajo) }

  const prop = m.forma === 'llena' ? libre.w / libre.h : m.forma === 'libre' ? m.proporcion : PROPORCIONES[m.forma]
  let w = libre.w
  let h = w / prop
  if (h > libre.h) {
    h = libre.h
    w = h * prop
  }
  const x = libre.x + ((libre.w - w) * m.posicion.x) / 100
  const y = libre.y + ((libre.h - h) * m.posicion.y) / 100
  const rect = { x, y, w, h }
  return {
    marco: m,
    rect,
    toca: { izq: x <= e, arriba: y <= e, der: x + w >= pw - e, abajo: y + h >= ph - e },
  }
}

/** El sangrado de la página (hacia afuera de la hoja) solo se aplica a los lados del marco que tocan el borde. */
export function sangradoDeMarco(u: MarcoUbicado, sangradoPagina: Bordes): Bordes {
  return {
    izq: u.toca.izq ? sangradoPagina.izq : 0,
    der: u.toca.der ? sangradoPagina.der : 0,
    arriba: u.toca.arriba ? sangradoPagina.arriba : 0,
    abajo: u.toca.abajo ? sangradoPagina.abajo : 0,
  }
}

export interface LineaTexto {
  texto: string
  /** Punto de anclaje horizontal en mm (izquierda, centro o derecha según la alineación). */
  x: number
  /** Línea de base en mm. */
  base: number
}

export interface TextoMaquetado {
  texto: Texto
  tamanoMm: number
  lineas: LineaTexto[]
}

export const INTERLINEA = 1.2

/**
 * Ubica cada renglón del texto en mm. Los renglones son los que escribió la persona (no se cortan solos),
 * así el texto queda exactamente igual en la pantalla y en el PDF.
 */
export function maquetarTexto(t: Texto, pw: number, ph: number): TextoMaquetado {
  const f = fuentePorId(t.fuente)
  const tamanoMm = t.tamano * PT_A_MM
  const renglones = t.contenido.split('\n')
  const alto = tamanoMm * INTERLINEA
  const total = renglones.length * alto
  const arriba = (t.y / 100) * ph - total / 2
  // Centrar la parte visible de la letra dentro del alto de cada renglón.
  const visible = (f.ascent + f.descent) * tamanoMm
  const x = (t.x / 100) * pw
  return {
    texto: t,
    tamanoMm,
    lineas: renglones.map((texto, i) => ({ texto, x, base: arriba + i * alto + (alto - visible) / 2 + f.ascent * tamanoMm })),
  }
}

/** Para proyectos guardados con la versión anterior (una foto por página, sin fondo ni textos). */
export function migrarPagina(p: unknown): Pagina {
  const vieja = p as { id: string; fotoId?: string | null; ajuste?: Ajuste; marcos?: Marco[] }
  if (Array.isArray(vieja.marcos)) return p as Pagina
  const marco = nuevoMarco()
  marco.fotoId = vieja.fotoId ?? null
  marco.ajuste = vieja.ajuste ?? { ...AJUSTE_INICIAL }
  return { id: vieja.id, fondo: FONDO_BLANCO, plantilla: 'una-foto', marcos: [marco], textos: [] }
}

export const paginaVacia = (p: Pagina) => p.marcos.every((m) => !m.fotoId) && p.textos.every((t) => !t.contenido.trim())
