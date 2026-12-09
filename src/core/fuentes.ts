/** Tipografías para el texto de las páginas. Todas libres (OFL) y guardadas dentro de la app. */
export type FuenteId = 'jost' | 'cormorant' | 'dm-serif' | 'courier' | 'caveat' | 'archivo'

export interface Fuente {
  id: FuenteId
  nombre: string
  /** Cómo se llama en CSS (la carga @fontsource). */
  familia: string
  estilo: 'normal' | 'italic'
  peso: 400 | 500
  /** Archivo dentro de node_modules/@fontsource, para meterlo en el PDF. */
  archivo: string
  /** Métricas verticales en proporción del tamaño (de scripts/metricas-fuentes.mjs). */
  ascent: number
  descent: number
}

export const FUENTES: Fuente[] = [
  { id: 'jost', nombre: 'Jost', familia: 'Jost', estilo: 'normal', peso: 400, archivo: 'jost/files/jost-latin-400-normal.woff', ascent: 1.07, descent: 0.375 },
  {
    id: 'cormorant',
    nombre: 'Cormorant itálica',
    familia: 'Cormorant Garamond',
    estilo: 'italic',
    peso: 500,
    archivo: 'cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff',
    ascent: 0.924,
    descent: 0.287,
  },
  { id: 'dm-serif', nombre: 'DM Serif', familia: 'DM Serif Display', estilo: 'normal', peso: 400, archivo: 'dm-serif-display/files/dm-serif-display-latin-400-normal.woff', ascent: 1.036, descent: 0.335 },
  { id: 'courier', nombre: 'Courier Prime', familia: 'Courier Prime', estilo: 'normal', peso: 400, archivo: 'courier-prime/files/courier-prime-latin-400-normal.woff', ascent: 0.7813, descent: 0.3418 },
  { id: 'caveat', nombre: 'Caveat', familia: 'Caveat', estilo: 'normal', peso: 500, archivo: 'caveat/files/caveat-latin-500-normal.woff', ascent: 0.96, descent: 0.3 },
  { id: 'archivo', nombre: 'Archivo Black', familia: 'Archivo Black', estilo: 'normal', peso: 400, archivo: 'archivo-black/files/archivo-black-latin-400-normal.woff', ascent: 0.878, descent: 0.21 },
]

export const fuentePorId = (id: FuenteId): Fuente => FUENTES.find((f) => f.id === id) ?? FUENTES[0]

/** 1 punto tipográfico en milímetros. */
export const PT_A_MM = 25.4 / 72
