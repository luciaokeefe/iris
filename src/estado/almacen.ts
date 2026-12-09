import { createStore, del, get, keys, set } from 'idb-keyval'

/**
 * Todo queda en el dispositivo, en IndexedDB. Nada se manda a ningún servidor.
 * Las bases se llaman "iris" porque así se llamaba la app al principio: no cambiarlas, o se pierde lo guardado.
 */
// Se abren recién cuando se usan, así los tests (que corren sin navegador) pueden importar este archivo.
let _proyectos: ReturnType<typeof createStore> | undefined
let _fotos: ReturnType<typeof createStore> | undefined
const proyectos = () => (_proyectos ??= createStore('iris', 'proyectos'))
const fotos = () => (_fotos ??= createStore('iris-fotos', 'fotos'))

export const guardarProyecto = <T>(id: string, datos: T) => set(id, datos, proyectos())
export const leerProyecto = <T>(id: string) => get<T>(id, proyectos())
export const borrarProyectoGuardado = (id: string) => del(id, proyectos())

/** Todos los proyectos guardados en el dispositivo. */
export async function listarProyectos<T>(): Promise<T[]> {
  const ids = (await keys(proyectos())) as string[]
  const todos = await Promise.all(ids.map((id) => get<T>(id, proyectos())))
  return todos.filter((x): x is Awaited<T> => !!x) as T[]
}

/** El proyecto abierto la última vez (solo una preferencia de este navegador). */
export function leerActivo(): string | null {
  try {
    return localStorage.getItem('iris.activo')
  } catch {
    return null
  }
}
export function guardarActivo(id: string) {
  try {
    localStorage.setItem('iris.activo', id)
  } catch {
    // Sin almacenamiento local: la próxima vez se abre el último que se modificó.
  }
}

export const guardarFoto = (id: string, blob: Blob) => set(id, blob, fotos())
export const borrarFoto = (id: string) => del(id, fotos())

/**
 * Borra del dispositivo las fotos que ya no usa ningún proyecto. Se corre al abrir la app y no al
 * borrar, así "deshacer" puede devolver una foto recién borrada mientras la app sigue abierta.
 * `enUso` tiene que traer las fotos de TODOS los proyectos guardados.
 */
export async function limpiarFotosSinUso(enUso: Set<string>): Promise<number> {
  const guardadas = (await keys(fotos())) as string[]
  const sobran = guardadas.filter((id) => !enUso.has(id))
  await Promise.all(sobran.map((id) => del(id, fotos())))
  return sobran.length
}

const urls = new Map<string, Promise<string>>()

export async function leerFoto(id: string): Promise<Blob> {
  const blob = await get<Blob>(id, fotos())
  if (!blob) throw new Error('No encontré la foto en este dispositivo')
  return blob
}

/** URL para mostrar la foto en pantalla. Se crea una sola vez por foto. */
export function urlFoto(id: string): Promise<string> {
  let u = urls.get(id)
  if (!u) {
    u = leerFoto(id).then((b) => URL.createObjectURL(b))
    urls.set(id, u)
  }
  return u
}
