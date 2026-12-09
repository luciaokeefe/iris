import { strFromU8, strToU8, unzipSync, zipSync } from 'fflate'
import type { Proyecto } from './proyecto'

/** Marca que va adentro del archivo. Se aceptan también los archivos de cuando la app se llamaba Iris. */
const APP = 'punk-sudoku'
const APPS_ACEPTADAS = ['punk-sudoku', 'iris']

/**
 * Archivo para pasar un proyecto a otro dispositivo: un .zip con `proyecto.json` y las fotos en
 * `fotos/<id>.jpg`. Funciona igual en el navegador y en los tests (no usa nada del navegador).
 */
const VERSION = 1

export async function empaquetar(p: Proyecto, leerFoto: (id: string) => Promise<Blob>): Promise<Uint8Array> {
  const archivos: Record<string, Uint8Array> = {
    'proyecto.json': strToU8(JSON.stringify({ app: APP, version: VERSION, proyecto: p }, null, 2)),
  }
  for (const f of p.fotos) {
    try {
      archivos[`fotos/${f.id}.jpg`] = new Uint8Array(await (await leerFoto(f.id)).arrayBuffer())
    } catch {
      // Si una foto no está en el dispositivo, el proyecto igual se exporta (ese marco va a quedar vacío).
    }
  }
  // Las fotos ya vienen comprimidas (JPEG): se guardan tal cual, sin perder tiempo comprimiéndolas.
  return zipSync(archivos, { level: 0 })
}

export interface Desempaquetado {
  proyecto: Proyecto
  fotos: { id: string; blob: Blob }[]
}

export class ArchivoInvalido extends Error {}

export function desempaquetar(bytes: Uint8Array, nuevoId: () => string): Desempaquetado {
  let archivos: Record<string, Uint8Array>
  try {
    archivos = unzipSync(bytes)
  } catch {
    throw new ArchivoInvalido('No es un archivo de Punk Sudoku (no se pudo abrir el zip).')
  }
  const json = archivos['proyecto.json']
  if (!json) throw new ArchivoInvalido('No es un archivo de Punk Sudoku (falta proyecto.json).')
  let datos: { app?: string; proyecto?: Proyecto }
  try {
    datos = JSON.parse(strFromU8(json))
  } catch {
    throw new ArchivoInvalido('El archivo está dañado.')
  }
  if (!APPS_ACEPTADAS.includes(datos.app ?? '') || !datos.proyecto || !Array.isArray(datos.proyecto.paginas)) throw new ArchivoInvalido('No es un archivo de Punk Sudoku.')
  const fotos = datos.proyecto.fotos
    .map((f) => ({ id: f.id, datos: archivos[`fotos/${f.id}.jpg`] }))
    .filter((f) => f.datos)
    .map((f) => ({ id: f.id, blob: new Blob([f.datos as BlobPart], { type: 'image/jpeg' }) }))
  // Un id nuevo, así importar dos veces el mismo archivo no pisa el proyecto que ya está.
  const ahora = Date.now()
  return { proyecto: { ...datos.proyecto, id: nuevoId(), modificado: ahora }, fotos }
}
