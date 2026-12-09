import { create } from 'zustand'
import { AJUSTE_INICIAL, normalizarAjuste, type Ajuste } from '../core/recorte'
import type { Donde, HojaId } from '../core/tipos'
import { buscarFormato } from '../formatos'
import { guardarProyecto, leerProyecto } from './almacen'

export interface Foto {
  id: string
  nombre: string
  ancho: number
  alto: number
}

export interface Pagina {
  id: string
  fotoId: string | null
  ajuste: Ajuste
}

export interface Impresion {
  donde: Donde
  hoja: HojaId
  copias: number
  color: boolean
  marcarDobleces: boolean
}

export interface Proyecto {
  id: string
  nombre: string
  formatoId: string
  paginas: Pagina[]
  fotos: Foto[]
  impresion: Impresion
  creado: number
  modificado: number
}

export type Paso = 1 | 2 | 3 | 4

const nuevaPagina = (): Pagina => ({ id: crypto.randomUUID(), fotoId: null, ajuste: { ...AJUSTE_INICIAL } })

export function proyectoNuevo(formatoId = 'fanzine-8'): Proyecto {
  const total = buscarFormato(formatoId).totalPaginas(8)
  const ahora = Date.now()
  return {
    id: crypto.randomUUID(),
    nombre: 'Mi fanzine',
    formatoId,
    paginas: Array.from({ length: total }, nuevaPagina),
    fotos: [],
    impresion: { donde: 'casa', hoja: 'A4', copias: 1, color: true, marcarDobleces: false },
    creado: ahora,
    modificado: ahora,
  }
}

interface Estado {
  proyecto: Proyecto
  cargado: boolean
  paso: Paso
  paginaActiva: number
  irA(paso: Paso): void
  activarPagina(i: number): void
  renombrar(nombre: string): void
  elegirFormato(id: string): void
  agregarFotos(fotos: Foto[]): void
  asignarFoto(pagina: number, fotoId: string | null): void
  moverPagina(desde: number, hasta: number): void
  ajustar(pagina: number, cambio: Partial<Ajuste>): void
  configurarImpresion(cambio: Partial<Impresion>): void
}

const CLAVE_ACTUAL = 'actual'

export const useProyecto = create<Estado>((set, get) => {
  const cambiar = (f: (p: Proyecto) => Proyecto) =>
    set((s) => ({ proyecto: { ...f(s.proyecto), modificado: Date.now() } }))

  return {
    proyecto: proyectoNuevo(),
    cargado: false,
    paso: 1,
    paginaActiva: 0,
    irA: (paso) => set({ paso }),
    activarPagina: (i) => set({ paginaActiva: i }),
    renombrar: (nombre) => cambiar((p) => ({ ...p, nombre })),
    elegirFormato: (id) =>
      cambiar((p) => {
        const total = buscarFormato(id).totalPaginas(p.paginas.length)
        const paginas = p.paginas.slice(0, total)
        while (paginas.length < total) paginas.push(nuevaPagina())
        return { ...p, formatoId: id, paginas }
      }),
    agregarFotos: (fotos) =>
      cambiar((p) => {
        // Las fotos nuevas van a las páginas vacías, en orden.
        const cola = fotos.map((f) => f.id)
        const paginas = p.paginas.map((pg) => (pg.fotoId === null && cola.length ? { ...pg, fotoId: cola.shift()! } : pg))
        return { ...p, fotos: [...p.fotos, ...fotos], paginas }
      }),
    asignarFoto: (i, fotoId) =>
      cambiar((p) => ({
        ...p,
        paginas: p.paginas.map((pg, j) => (j === i ? { ...pg, fotoId, ajuste: { ...AJUSTE_INICIAL } } : pg)),
      })),
    moverPagina: (desde, hasta) => {
      cambiar((p) => {
        const paginas = [...p.paginas]
        const [movida] = paginas.splice(desde, 1)
        paginas.splice(hasta, 0, movida)
        return { ...p, paginas }
      })
      if (get().paginaActiva === desde) set({ paginaActiva: hasta })
    },
    ajustar: (i, cambio) =>
      cambiar((p) => ({
        ...p,
        paginas: p.paginas.map((pg, j) => (j === i ? { ...pg, ajuste: normalizarAjuste(cambio, pg.ajuste) } : pg)),
      })),
    configurarImpresion: (cambio) => cambiar((p) => ({ ...p, impresion: { ...p.impresion, ...cambio } })),
  }
})

/** Carga el último proyecto guardado y guarda solo cada cambio, sin botón de guardar. */
export async function iniciarGuardado() {
  const guardado = await leerProyecto<Proyecto>(CLAVE_ACTUAL)
  if (guardado) useProyecto.setState({ proyecto: guardado })
  useProyecto.setState({ cargado: true })

  let espera: ReturnType<typeof setTimeout> | undefined
  useProyecto.subscribe((s, antes) => {
    if (s.proyecto === antes.proyecto) return
    clearTimeout(espera)
    espera = setTimeout(() => void guardarProyecto(CLAVE_ACTUAL, useProyecto.getState().proyecto), 300)
  })
}

export const fotoPorId = (p: Proyecto, id: string | null) => (id ? p.fotos.find((f) => f.id === id) ?? null : null)
