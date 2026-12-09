import archivo from '@fontsource/archivo-black/files/archivo-black-latin-400-normal.woff?url'
import caveat from '@fontsource/caveat/files/caveat-latin-500-normal.woff?url'
import cormorant from '@fontsource/cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff?url'
import courier from '@fontsource/courier-prime/files/courier-prime-latin-400-normal.woff?url'
import dmSerif from '@fontsource/dm-serif-display/files/dm-serif-display-latin-400-normal.woff?url'
import jost from '@fontsource/jost/files/jost-latin-400-normal.woff?url'
import jost500 from '@fontsource/jost/files/jost-latin-500-normal.woff?url'
import type { FuenteId } from '../core/fuentes'

const URLS: Record<FuenteId, string> = { jost, cormorant, 'dm-serif': dmSerif, courier, caveat, archivo }

/** Trae el archivo de la tipografía desde la app (funciona sin conexión una vez cargada). */
export async function leerFuenteWeb(id: FuenteId): Promise<ArrayBuffer> {
  const r = await fetch(URLS[id])
  if (!r.ok) throw new Error(`No pude cargar la tipografía ${id}`)
  return r.arrayBuffer()
}

/** Jost normal (400) y medium (500), para el instructivo. */
export async function leerJostWeb(peso: 400 | 500): Promise<ArrayBuffer> {
  const r = await fetch(peso === 500 ? jost500 : jost)
  if (!r.ok) throw new Error('No pude cargar la tipografía Jost')
  return r.arrayBuffer()
}
