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
import { cuadernillosRecomendados, GROSOR_HOJA_MM } from '../core/cuadernillos'
import { dobleValida, izquierdaEnfrentada, type Panorama } from '../core/panorama'
import { diagramar, type Diagrama } from '../core/geometria'
import { paginaVacia } from '../core/pagina'
import { AJUSTE_INICIAL, normalizarAjuste, type Ajuste } from '../core/recorte'
import type { Donde, Formato, HojaId } from '../core/tipos'
import type { TipoImpresionId } from '../guia/contenido'
import { buscarFormato, existeFormato } from '../formatos'
import { borrarProyectoGuardado, guardarActivo, guardarProyecto, leerActivo, leerProyecto, limpiarFotosSinUso, listarProyectos } from './almacen'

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
  /** Imprimir la hoja de afuera (tapa y contratapa) en papel más grueso. Solo cuadernillos de uno. */
  tapaGruesa?: boolean
  /** Tipo de impresión que se le pide a la imprenta (opcional). */
  tipo?: TipoImpresionId | null
}

export interface Encuadernacion {
  /** Si es true, la app elige las hojas por cuadernillo según el total (ver cuadernillosRecomendados). */
  automatico?: boolean
  /** Hojas por cuadernillo elegidas a mano. 0 = todas en un solo cuadernillo. */
  hojasPorCuadernillo: number
  /** Compensar el corrimiento de las hojas de adentro (para cuadernillos gruesos que se refilan). */
  corrimiento: boolean
}

export interface Proyecto {
  id: string
  nombre: string
  formatoId: string
  paginas: Pagina[]
  fotos: Foto[]
  impresion: Impresion
  encuadernacion: Encuadernacion
  /** Fotos a doble página: una foto repartida entre las dos páginas que se ven juntas al abrir. */
  panoramas: Panorama[]
  creado: number
  modificado: number
}

export type Paso = 1 | 2 | 3 | 4 | 5
export type Seleccion = { tipo: 'marco' | 'texto'; id: string } | null

export function proyectoNuevo(formatoId = 'fanzine-8'): Proyecto {
  const total = buscarFormato(formatoId).totalPaginas(8)
  const ahora = Date.now()
  return {
    id: crypto.randomUUID(),
    nombre: 'Memory book',
    formatoId,
    paginas: Array.from({ length: total }, nuevaPagina),
    fotos: [],
    impresion: { donde: 'casa', hoja: 'A4', copias: 1, color: true, marcarDobleces: false },
    encuadernacion: { automatico: true, hojasPorCuadernillo: 0, corrimiento: false },
    panoramas: [],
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
  /** Aviso para mostrar una vez, por ejemplo cuando se agregaron páginas en blanco. */
  aviso: string | null
  /** Qué pantalla se ve: el proyecto abierto o la lista de Mis proyectos. */
  vista: 'editor' | 'proyectos'
  verVista(v: 'editor' | 'proyectos'): void
  cerrarAviso(): void
  irA(paso: Paso): void
  activarPagina(i: number): void
  seleccionar(s: Seleccion): void
  renombrar(nombre: string): void
  elegirFormato(id: string): void
  agregarFotos(fotos: Foto[]): void
  asignarFoto(pagina: number, fotoId: string | null, marcoId?: string): void
  /** Saca la foto de la lista de fotos cargadas y deja vacíos los marcos que la usaban. */
  borrarFotoCargada(fotoId: string): void
  /** Une la página con la de enfrente en una foto a doble página. */
  crearDoblePagina(pagina: number): void
  quitarDoblePagina(id: string): void
  ajustarDoblePagina(id: string, cambio: Partial<Ajuste>): void
  fotoDoblePagina(id: string, fotoId: string | null): void
  moverPagina(desde: number, hasta: number): void
  ajustarFoto(pagina: number, marcoId: string, cambio: Partial<Ajuste>): void
  cambiarMarco(pagina: number, marcoId: string, cambio: Partial<Omit<Marco, 'id' | 'ajuste'>>): void
  cambiarFondo(pagina: number, fondo: string): void
  aplicarPlantilla(pagina: number, plantilla: PlantillaId, proporcionPagina: number): void
  agregarTexto(pagina: number): string
  cambiarTexto(pagina: number, textoId: string, cambio: Partial<Omit<Texto, 'id'>>): void
  borrarTexto(pagina: number, textoId: string): void
  configurarImpresion(cambio: Partial<Impresion>): void
  configurarEncuadernacion(cambio: Partial<Encuadernacion>): void
  /** Agrega (o saca, si es negativo) páginas antes de la contratapa. Solo saca páginas vacías. */
  cambiarCantidad(delta: number): void
  borrarPagina(i: number): void
  deshacer(): void
  rehacer(): void
}


/**
 * Deja la cantidad de páginas que pide el formato. Las páginas en blanco que falten van antes de la
 * contratapa (así la contratapa sigue siendo la última).
 */
export function completarPaginas(paginas: Pagina[], formato: Formato): { paginas: Pagina[]; agregadas: number } {
  const total = formato.totalPaginas(paginas.length)
  if (paginas.length === total) return { paginas, agregadas: 0 }
  if (paginas.length > total) return { paginas: paginas.slice(0, total), agregadas: 0 }
  const agregadas = total - paginas.length
  const nuevas = Array.from({ length: agregadas }, nuevaPagina)
  return { paginas: [...paginas.slice(0, -1), ...nuevas, ...paginas.slice(-1)], agregadas }
}

const avisoBlancas = (n: number) =>
  n === 1
    ? 'Agregué 1 página en blanco antes de la contratapa: un libro en cuadernillos necesita un múltiplo de 4.'
    : `Agregué ${n} páginas en blanco antes de la contratapa: un libro en cuadernillos necesita un múltiplo de 4.`

/** Hojas por cuadernillo que se usan de verdad: las elegidas a mano o, en automático, las recomendadas. */
export function hojasPorCuadernilloDe(p: Proyecto): number {
  return p.encuadernacion.automatico ? cuadernillosRecomendados(p.paginas.length / 4) : p.encuadernacion.hojasPorCuadernillo
}

/** El diagrama de la hoja para este proyecto, con sus opciones de encuadernación. */
export function diagramaDe(p: Proyecto): Diagrama {
  const f = buscarFormato(p.formatoId)
  return diagramar(f, p.impresion.hoja, p.impresion.donde, p.paginas.length, {
    hojasPorCuadernillo: hojasPorCuadernilloDe(p),
    corrimientoMm: p.encuadernacion.corrimiento ? GROSOR_HOJA_MM : 0,
  })
}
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
      const nuevo = f(s.proyecto)
      // Las fotos a doble página que ya no caen en un par enfrentado (por ejemplo, al cambiar de formato) se deshacen.
      const panoramas = (nuevo.panoramas ?? []).filter((x) => dobleValida(x, nuevo.paginas.length))
      return { proyecto: { ...nuevo, panoramas, modificado: ahora }, historial, futuro: [] }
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
    aviso: null,
    cerrarAviso: () => set({ aviso: null }),
    vista: 'editor',
    verVista: (vista) => set({ vista }),
    irA: (paso) => set({ paso }),
    activarPagina: (i) => set({ paginaActiva: i, seleccion: null }),
    seleccionar: (seleccion) => set({ seleccion }),
    renombrar: (nombre) => cambiar('nombre', (p) => ({ ...p, nombre })),
    elegirFormato: (id) => {
      let agregadas = 0
      cambiar('formato', (p) => {
        const r = completarPaginas(p.paginas, buscarFormato(id))
        agregadas = r.agregadas
        return { ...p, formatoId: id, paginas: r.paginas }
      })
      if (agregadas && buscarFormato(id).cuadernillos && get().proyecto.paginas.length > 8) set({ aviso: avisoBlancas(agregadas) })
    },
    agregarFotos: (fotos) => {
      let agregadas = 0
      cambiar(`fotos-${Date.now()}`, (p) => {
        const formato = buscarFormato(p.formatoId)
        let paginas = p.paginas
        // En los libros, si no alcanzan las páginas se agregan antes de la contratapa, así las fotos
        // quedan en orden y la contratapa queda libre para elegirla después.
        if (formato.paginasVariables) {
          const libres = paginas.slice(0, -1).reduce((n, pg) => n + pg.marcos.filter((m) => !m.fotoId).length, 0)
          if (fotos.length > libres) {
            const nuevas = Array.from({ length: fotos.length - libres }, nuevaPagina)
            const r = completarPaginas([...paginas.slice(0, -1), ...nuevas, ...paginas.slice(-1)], formato)
            agregadas = r.agregadas
            paginas = r.paginas
          }
        }
        // Las fotos nuevas van a los marcos vacíos, en orden de páginas.
        const cola = fotos.map((f) => f.id)
        const ultima = paginas.length - 1
        const llenar = (pg: Pagina, i: number) =>
          formato.paginasVariables && i === ultima && cola.length === 0
            ? pg
            : { ...pg, marcos: pg.marcos.map((m) => (m.fotoId === null && cola.length ? { ...m, fotoId: cola.shift()! } : m)) }
        paginas = paginas.map(llenar)
        return { ...p, fotos: [...p.fotos, ...fotos], paginas }
      })
      if (agregadas) set({ aviso: avisoBlancas(agregadas) })
    },
    cambiarCantidad: (delta) =>
      cambiar(`cantidad-${Date.now()}`, (p) => {
        const formato = buscarFormato(p.formatoId)
        if (!formato.paginasVariables) return p
        if (delta > 0) {
          const nuevas = Array.from({ length: delta }, nuevaPagina)
          return { ...p, paginas: completarPaginas([...p.paginas.slice(0, -1), ...nuevas, ...p.paginas.slice(-1)], formato).paginas }
        }
        // Sacar solo páginas vacías, empezando por las que están justo antes de la contratapa.
        const paginas = [...p.paginas]
        let sacar = -delta
        for (let i = paginas.length - 2; i > 0 && sacar > 0; i--) {
          if (paginaVacia(paginas[i])) {
            paginas.splice(i, 1)
            sacar--
          }
        }
        if (formato.totalPaginas(paginas.length) !== paginas.length) return p
        return { ...p, paginas }
      }),
    borrarPagina: (i) => {
      let agregadas = 0
      cambiar(`borrar-${Date.now()}`, (p) => {
        const formato = buscarFormato(p.formatoId)
        if (!formato.paginasVariables) return p
        const r = completarPaginas(p.paginas.filter((_, j) => j !== i), formato)
        agregadas = r.agregadas
        return { ...p, paginas: r.paginas, panoramas: p.panoramas.filter((x) => x.desde + 1 < i) }
      })
      set({ seleccion: null, paginaActiva: Math.min(i, get().proyecto.paginas.length - 1) })
      if (agregadas) set({ aviso: 'Agregué una página en blanco antes de la contratapa para mantener un múltiplo de 4.' })
    },
    borrarFotoCargada: (fotoId) =>
      cambiar(`borrar-foto-${fotoId}`, (p) => ({
        ...p,
        fotos: p.fotos.filter((f) => f.id !== fotoId),
        panoramas: p.panoramas.map((x) => (x.fotoId === fotoId ? { ...x, fotoId: null } : x)),
        paginas: p.paginas.map((pg) => ({ ...pg, marcos: pg.marcos.map((m) => (m.fotoId === fotoId ? { ...m, fotoId: null, ajuste: { ...AJUSTE_INICIAL } } : m)) })),
      })),
    crearDoblePagina: (pagina) =>
      cambiar(`doble-${Date.now()}`, (p) => {
        const desde = izquierdaEnfrentada(p.paginas.length, pagina)
        if (desde === null) return p
        // La foto es la primera que haya en cualquiera de las dos páginas.
        const fotoId = p.paginas.slice(desde, desde + 2).flatMap((pg) => pg.marcos.map((m) => m.fotoId)).find((f) => f) ?? null
        const otras = p.panoramas.filter((x) => x.desde !== desde)
        return { ...p, panoramas: [...otras, { id: crypto.randomUUID(), desde, cantidad: 2, fotoId, ajuste: { ...AJUSTE_INICIAL } }] }
      }),
    quitarDoblePagina: (id) => cambiar(`doble-quitar-${id}`, (p) => ({ ...p, panoramas: p.panoramas.filter((x) => x.id !== id) })),
    ajustarDoblePagina: (id, cambio) =>
      cambiar(`doble-ajuste-${id}`, (p) => ({ ...p, panoramas: p.panoramas.map((x) => (x.id === id ? { ...x, ajuste: normalizarAjuste(cambio, x.ajuste) } : x)) })),
    fotoDoblePagina: (id, fotoId) =>
      cambiar(`doble-foto-${Date.now()}`, (p) => ({ ...p, panoramas: p.panoramas.map((x) => (x.id === id ? { ...x, fotoId, ajuste: { ...AJUSTE_INICIAL } } : x)) })),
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
        // Las páginas entre desde y hasta se corren: las fotos a doble página de ese tramo se deshacen.
        const [a, b] = [Math.min(desde, hasta), Math.max(desde, hasta)]
        return { ...p, paginas, panoramas: p.panoramas.filter((x) => x.desde + 1 < a || x.desde > b) }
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
    configurarEncuadernacion: (cambio) =>
      cambiar(`encuadernacion-${Object.keys(cambio).join()}`, (p) => ({ ...p, encuadernacion: { ...p.encuadernacion, ...cambio } })),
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
  // Si el formato ya no existe (por ejemplo, los acordeones que se sacaron), pasa a Libro A5, que acepta
  // cualquier cantidad de páginas: no se pierde ninguna.
  if (!existeFormato(p.formatoId)) {
    const paginas = completarPaginas(p.paginas.map(migrarPagina), buscarFormato('libro-a5')).paginas
    p = { ...p, formatoId: 'libro-a5', paginas }
  }
  return {
    ...p,
    paginas: p.paginas.map(migrarPagina),
    encuadernacion: migrarEncuadernacion(p.encuadernacion),
    panoramas: (p.panoramas ?? []).filter((x) => dobleValida(x, p.paginas.length)),
  }
}

/**
 * Antes no había modo automático y «todas juntas» venía elegido de entrada: esos proyectos pasan a
 * automático. Los que tenían un tamaño elegido a mano lo conservan.
 */
function migrarEncuadernacion(e: Encuadernacion | undefined): Encuadernacion {
  if (!e) return { automatico: true, hojasPorCuadernillo: 0, corrimiento: false }
  if (e.automatico !== undefined) return e
  return { ...e, automatico: e.hojasPorCuadernillo === 0 }
}

/** Versión vieja: un solo proyecto guardado con esta clave. Se pasa a su id al abrir. */
const CLAVE_VIEJA = 'actual'

let esperaGuardado: ReturnType<typeof setTimeout> | undefined

/** Guarda ya el proyecto abierto (por ejemplo, antes de cambiar a otro). */
export async function guardarAhora() {
  clearTimeout(esperaGuardado)
  const p = useProyecto.getState().proyecto
  await guardarProyecto(p.id, p)
}

/** Deja abierto un proyecto: sin historial de deshacer, en el primer paso que tenga sentido. */
export function abrirEnPantalla(p: Proyecto) {
  const proyecto = migrarProyecto(p)
  useProyecto.setState({
    proyecto,
    historial: [],
    futuro: [],
    seleccion: null,
    paginaActiva: 0,
    aviso: null,
    vista: 'editor',
    paso: proyecto.fotos.length ? 3 : 1,
  })
  guardarActivo(proyecto.id)
}

/**
 * Al abrir la app: pasa el proyecto viejo (si hay) a su id, abre el último que se usó y guarda solo
 * cada cambio, sin botón de guardar. También borra del dispositivo las fotos que no usa ningún proyecto.
 */
export async function iniciarGuardado() {
  const viejo = await leerProyecto<Proyecto>(CLAVE_VIEJA)
  if (viejo) {
    await guardarProyecto(viejo.id, viejo)
    await borrarProyectoGuardado(CLAVE_VIEJA)
    guardarActivo(viejo.id)
  }
  const todos = (await listarProyectos<Proyecto>()).filter((p) => p && Array.isArray(p.paginas))
  const activo = leerActivo()
  const elegido = todos.find((p) => p.id === activo) ?? [...todos].sort((a, b) => b.modificado - a.modificado)[0]
  if (elegido) {
    abrirEnPantalla(elegido)
    useProyecto.setState({ paso: 1 })
  } else {
    const nuevo = useProyecto.getState().proyecto
    await guardarProyecto(nuevo.id, nuevo)
    guardarActivo(nuevo.id)
  }
  void limpiarFotosSinUso(new Set(todos.flatMap((p) => p.fotos.map((f) => f.id)))).catch(() => {})
  useProyecto.setState({ cargado: true })

  useProyecto.subscribe((s, antes) => {
    if (s.proyecto === antes.proyecto) return
    clearTimeout(esperaGuardado)
    esperaGuardado = setTimeout(() => {
      const p = useProyecto.getState().proyecto
      void guardarProyecto(p.id, p)
    }, 300)
  })
}

export const fotoPorId = (p: Proyecto, id: string | null) => (id ? p.fotos.find((f) => f.id === id) ?? null : null)
