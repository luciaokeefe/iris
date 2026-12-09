import { borrarProyectoGuardado, guardarActivo, guardarFoto, guardarProyecto, leerFoto, leerProyecto, listarProyectos } from './almacen'
import { desempaquetar, empaquetar } from './archivo'
import { abrirEnPantalla, guardarAhora, proyectoNuevo, useProyecto, type Proyecto } from './proyecto'

/** Acciones de la pantalla Mis proyectos. Todo queda en el dispositivo. */

export async function todosLosProyectos(): Promise<Proyecto[]> {
  await guardarAhora()
  const todos = (await listarProyectos<Proyecto>()).filter((p) => p && Array.isArray(p.paginas))
  return todos.sort((a, b) => b.modificado - a.modificado)
}

export async function abrirProyecto(id: string) {
  await guardarAhora()
  const p = await leerProyecto<Proyecto>(id)
  if (p) abrirEnPantalla(p)
}

export async function crearProyecto() {
  await guardarAhora()
  const p = proyectoNuevo()
  await guardarProyecto(p.id, p)
  abrirEnPantalla(p)
  useProyecto.setState({ paso: 1 })
}

export async function duplicarProyecto(id: string) {
  await guardarAhora()
  const p = await leerProyecto<Proyecto>(id)
  if (!p) return
  const ahora = Date.now()
  // Las fotos se comparten: el duplicado usa las mismas, no ocupa más lugar.
  const copia: Proyecto = { ...structuredClone(p), id: crypto.randomUUID(), nombre: `${p.nombre} (copia)`, creado: ahora, modificado: ahora }
  await guardarProyecto(copia.id, copia)
}

export async function renombrarProyecto(id: string, nombre: string) {
  const abierto = useProyecto.getState().proyecto
  if (abierto.id === id) {
    useProyecto.getState().renombrar(nombre)
    await guardarAhora()
    return
  }
  const p = await leerProyecto<Proyecto>(id)
  if (p) await guardarProyecto(id, { ...p, nombre, modificado: Date.now() })
}

/** Borra el proyecto. Si era el abierto, abre otro (o uno nuevo). Las fotos se limpian la próxima vez que se abre la app. */
export async function borrarProyecto(id: string) {
  await borrarProyectoGuardado(id)
  if (useProyecto.getState().proyecto.id !== id) return
  const otros = (await listarProyectos<Proyecto>()).filter((p) => p && Array.isArray(p.paginas)).sort((a, b) => b.modificado - a.modificado)
  if (otros[0]) {
    abrirEnPantalla(otros[0])
  } else {
    const nuevo = proyectoNuevo()
    await guardarProyecto(nuevo.id, nuevo)
    abrirEnPantalla(nuevo)
  }
  useProyecto.setState({ vista: 'proyectos' })
}

export async function exportarProyecto(id: string): Promise<{ bytes: Uint8Array; nombre: string }> {
  await guardarAhora()
  const p = await leerProyecto<Proyecto>(id)
  if (!p) throw new Error('No encontré el proyecto')
  const slug =
    p.nombre
      .normalize('NFD')
      .replace(/[̀-ͯ]/g, '')
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-|-$/g, '') || 'proyecto'
  return { bytes: await empaquetar(p, leerFoto), nombre: `${slug}.punk-sudoku.zip` }
}

/** Importa un .punk-sudoku.zip (o un .iris.zip viejo) como proyecto nuevo y lo abre. */
export async function importarProyecto(archivo: File): Promise<Proyecto> {
  const { proyecto, fotos } = desempaquetar(new Uint8Array(await archivo.arrayBuffer()), () => crypto.randomUUID())
  for (const f of fotos) await guardarFoto(f.id, f.blob)
  await guardarAhora()
  await guardarProyecto(proyecto.id, proyecto)
  guardarActivo(proyecto.id)
  abrirEnPantalla(proyecto)
  return proyecto
}
