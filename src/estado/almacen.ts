import { createStore, del, get, set } from 'idb-keyval'

/** Todo queda en el dispositivo, en IndexedDB. Nada se manda a ningún servidor. */
// Se abren recién cuando se usan, así los tests (que corren sin navegador) pueden importar este archivo.
let _proyectos: ReturnType<typeof createStore> | undefined
let _fotos: ReturnType<typeof createStore> | undefined
const proyectos = () => (_proyectos ??= createStore('iris', 'proyectos'))
const fotos = () => (_fotos ??= createStore('iris-fotos', 'fotos'))

export const guardarProyecto = <T>(id: string, datos: T) => set(id, datos, proyectos())
export const leerProyecto = <T>(id: string) => get<T>(id, proyectos())

export const guardarFoto = (id: string, blob: Blob) => set(id, blob, fotos())
export const borrarFoto = (id: string) => del(id, fotos())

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
