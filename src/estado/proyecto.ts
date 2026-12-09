import { create } from 'zustand'
import {
  aplicarPlantilla as aplicar,
  migrarPagina,
  nuevaPagina,
  nuevoMarco,
  nuevoTexto,
  type Marco,
  type Pagina,
  type PlantillaId,
  type Texto,
} from '../core/pagina'
import { AJUSTE_INICIAL, normalizarAjuste, type Ajuste } from '../core/recorte'
import type { Donde, HojaId } from '../core/tipos'
import { buscarFormato } from '../formatos'
import { guardarProyecto, leerProyecto } from './almacen'

export type { Pagina } from '../core/pagina'

export interface Foto {
  id: string
  nombre: string
  ancho: number
  alto: number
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
export type Seleccion = { tipo: 'marco' | 'texto'; id: string } | null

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
  seleccion: Seleccion
  historial: Proyecto[]
  futuro: Proyecto[]
  irA(paso: Paso): void
  activarPagina(i: number): void
  seleccionar(s: Seleccion): void
  renombrar(nombre: string): void
  elegirFormato(id: string): void
  agregarFotos(fotos: Foto[]): void
  asignarFoto(pagina: number, fotoId: string | null, marcoId?: string): void
  moverPagina(desde: number, hasta: number): void
  ajustarFoto(pagina: number, marcoId: string, cambio: Partial<Ajuste>): void
  cambiarMarco(pagina: number, marcoId: string, cambio: Partial<Omit<Marco, 'id' | 'ajuste'>>): void
  cambiarFondo(pagina: number, fondo: string): void
  aplicarPlantilla(pagina: number, plantilla: PlantillaId, proporcionPagina: number): void
  agregarTexto(pagina: number): string
  cambiarTexto(pagina: number, textoId: string, cambio: Partial<Omit<Texto, 'id'>>): void
  borrarTexto(pagina: number, textoId: string): void
  configurarImpresion(cambio: Partial<Impresion>): void
  deshacer(): void
  rehacer(): void
}

const CLAVE_ACTUAL = 'actual'
const LIMITE_HISTORIAL = 100
/** Cambios seguidos del mismo tipo (por ejemplo, mover un slider) cuentan como uno solo para deshacer. */
const AGRUPAR_MS = 700

export const useProyecto = create<Estado>((set, get) => {
  let ultimo = { clave: '', cuando: 0 }

  const cambiar = (clave: string, f: (p: Proyecto) => Proyecto) =>
    set((s) => {
      const ahora = Date.now()
      const agrupar = clave === ultimo.clave && ahora - ultimo.cuando < AGRUPAR_MS
      ultimo = { clave, cuando: ahora }
      const historial = agrupar ? s.historial : [...s.historial, s.proyecto].slice(-LIMITE_HISTORIAL)
      return { proyecto: { ...f(s.proyecto), modificado: ahora }, historial, futuro: [] }
    })

  const enPagina = (i: number, f: (p: Pagina) => Pagina) => (p: Proyecto) => ({
    ...p,
    paginas: p.paginas.map((pg, j) => (j === i ? f(pg) : pg)),
  })

  const enMarco = (id: string, f: (m: Marco) => Marco) => (pg: Pagina) => ({ ...pg, marcos: pg.marcos.map((m) => (m.id === id ? f(m) : m)) })

  return {
    proyecto: proyectoNuevo(),
    cargado: false,
    paso: 1,
    paginaActiva: 0,
    seleccion: null,
    historial: [],
    futuro: [],
    irA: (paso) => set({ paso }),
    activarPagina: (i) => set({ paginaActiva: i, seleccion: null }),
    seleccionar: (seleccion) => set({ seleccion }),
    renombrar: (nombre) => cambiar('nombre', (p) => ({ ...p, nombre })),
    elegirFormato: (id) =>
      cambiar('formato', (p) => {
        const total = buscarFormato(id).totalPaginas(p.paginas.length)
        const paginas = p.paginas.slice(0, total)
        while (paginas.length < total) paginas.push(nuevaPagina())
        return { ...p, formatoId: id, paginas }
      }),
    agregarFotos: (fotos) =>
      cambiar(`fotos-${Date.now()}`, (p) => {
        // Las fotos nuevas van a los marcos vacíos, en orden de páginas.
        const cola = fotos.map((f) => f.id)
        const paginas = p.paginas.map((pg) => ({
          ...pg,
          marcos: pg.marcos.map((m) => (m.fotoId === null && cola.length ? { ...m, fotoId: cola.shift()! } : m)),
        }))
        return { ...p, fotos: [...p.fotos, ...fotos], paginas }
      }),
    asignarFoto: (i, fotoId, marcoId) =>
      cambiar(`asignar-${Date.now()}`, (p) =>
        enPagina(i, (pg) => {
          if (!pg.marcos.length) return { ...pg, plantilla: 'una-foto', marcos: [{ ...nuevoMarco(), fotoId }] }
          const destino = marcoId ?? pg.marcos.find((m) => !m.fotoId)?.id ?? pg.marcos[0].id
          return enMarco(destino, (m) => ({ ...m, fotoId, ajuste: { ...AJUSTE_INICIAL } }))(pg)
        })(p),
      ),
    moverPagina: (desde, hasta) => {
      cambiar(`mover-${Date.now()}`, (p) => {
        const paginas = [...p.paginas]
        const [movida] = paginas.splice(desde, 1)
        paginas.splice(hasta, 0, movida)
        return { ...p, paginas }
      })
      if (get().paginaActiva === desde) set({ paginaActiva: hasta })
    },
    ajustarFoto: (i, marcoId, cambio) =>
      cambiar(`foto-${i}-${marcoId}`, enPagina(i, enMarco(marcoId, (m) => ({ ...m, ajuste: normalizarAjuste(cambio, m.ajuste) })))),
    cambiarMarco: (i, marcoId, cambio) => cambiar(`marco-${i}-${marcoId}-${Object.keys(cambio).join()}`, enPagina(i, enMarco(marcoId, (m) => ({ ...m, ...cambio })))),
    cambiarFondo: (i, fondo) => cambiar(`fondo-${i}`, enPagina(i, (pg) => ({ ...pg, fondo }))),
    aplicarPlantilla: (i, plantilla, proporcion) => {
      cambiar(`plantilla-${Date.now()}`, enPagina(i, (pg) => aplicar(pg, plantilla, proporcion)))
      set({ seleccion: null })
    },
    agregarTexto: (i) => {
      const t = nuevoTexto()
      cambiar(`texto-nuevo-${t.id}`, enPagina(i, (pg) => ({ ...pg, textos: [...pg.textos, t] })))
      set({ seleccion: { tipo: 'texto', id: t.id } })
      return t.id
    },
    cambiarTexto: (i, id, cambio) =>
      cambiar(`texto-${id}-${Object.keys(cambio).join()}`, enPagina(i, (pg) => ({ ...pg, textos: pg.textos.map((t) => (t.id === id ? { ...t, ...cambio } : t)) }))),
    borrarTexto: (i, id) => {
      cambiar(`texto-borrar-${id}`, enPagina(i, (pg) => ({ ...pg, textos: pg.textos.filter((t) => t.id !== id) })))
      set({ seleccion: null })
    },
    configurarImpresion: (cambio) => cambiar(`impresion-${Object.keys(cambio).join()}`, (p) => ({ ...p, impresion: { ...p.impresion, ...cambio } })),
    deshacer: () =>
      set((s) => {
        const previo = s.historial.at(-1)
        if (!previo) return s
        ultimo = { clave: '', cuando: 0 }
        return { proyecto: previo, historial: s.historial.slice(0, -1), futuro: [s.proyecto, ...s.futuro], seleccion: null }
      }),
    rehacer: () =>
      set((s) => {
        const siguiente = s.futuro[0]
        if (!siguiente) return s
        ultimo = { clave: '', cuando: 0 }
        return { proyecto: siguiente, historial: [...s.historial, s.proyecto], futuro: s.futuro.slice(1), seleccion: null }
      }),
  }
})

export function migrarProyecto(p: Proyecto): Proyecto {
  return { ...p, paginas: p.paginas.map(migrarPagina) }
}

/** Carga el último proyecto guardado y guarda solo cada cambio, sin botón de guardar. */
export async function iniciarGuardado() {
  const guardado = await leerProyecto<Proyecto>(CLAVE_ACTUAL)
  if (guardado) useProyecto.setState({ proyecto: migrarProyecto(guardado) })
  useProyecto.setState({ cargado: true })

  let espera: ReturnType<typeof setTimeout> | undefined
  useProyecto.subscribe((s, antes) => {
    if (s.proyecto === antes.proyecto) return
    clearTimeout(espera)
    espera = setTimeout(() => void guardarProyecto(CLAVE_ACTUAL, useProyecto.getState().proyecto), 300)
  })
}

export const fotoPorId = (p: Proyecto, id: string | null) => (id ? p.fotos.find((f) => f.id === id) ?? null : null)
