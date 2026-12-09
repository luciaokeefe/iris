import { beforeEach, describe, expect, it, vi } from 'vitest'
import { proyectoNuevo, useProyecto } from './proyecto'

const estado = () => useProyecto.getState()

beforeEach(() => {
  vi.useFakeTimers()
  useProyecto.setState({ proyecto: proyectoNuevo(), historial: [], futuro: [], seleccion: null, paginaActiva: 0 })
})

describe('deshacer y rehacer', () => {
  it('deshace y rehace un cambio', () => {
    estado().cambiarFondo(0, '#ef645e')
    expect(estado().proyecto.paginas[0].fondo).toBe('#ef645e')
    estado().deshacer()
    expect(estado().proyecto.paginas[0].fondo).toBe('#ffffff')
    estado().rehacer()
    expect(estado().proyecto.paginas[0].fondo).toBe('#ef645e')
  })

  it('mover un slider muchas veces seguidas se deshace de una sola vez', () => {
    const id = estado().proyecto.paginas[0].marcos[0].id
    for (let z = 1.1; z < 2; z += 0.1) {
      estado().ajustarFoto(0, id, { zoom: z })
      vi.advanceTimersByTime(50)
    }
    expect(estado().historial).toHaveLength(1)
    estado().deshacer()
    expect(estado().proyecto.paginas[0].marcos[0].ajuste.zoom).toBe(1)
  })

  it('dos cambios separados en el tiempo se deshacen por separado', () => {
    estado().cambiarFondo(0, '#ef645e')
    vi.advanceTimersByTime(2000)
    estado().cambiarFondo(0, '#231f1e')
    estado().deshacer()
    expect(estado().proyecto.paginas[0].fondo).toBe('#ef645e')
  })

  it('un cambio nuevo borra lo que se podía rehacer', () => {
    estado().cambiarFondo(0, '#ef645e')
    estado().deshacer()
    expect(estado().futuro).toHaveLength(1)
    vi.advanceTimersByTime(2000)
    estado().renombrar('Otro')
    expect(estado().futuro).toHaveLength(0)
  })
})

describe('fotos', () => {
  it('las fotos nuevas llenan los marcos vacíos en orden', () => {
    estado().agregarFotos([
      { id: 'a', nombre: 'a', ancho: 10, alto: 10 },
      { id: 'b', nombre: 'b', ancho: 10, alto: 10 },
    ])
    const fotos = estado().proyecto.paginas.map((p) => p.marcos[0]?.fotoId)
    expect(fotos.slice(0, 3)).toEqual(['a', 'b', null])
  })

  it('poner una foto en una página de solo texto le agrega un marco', () => {
    estado().aplicarPlantilla(2, 'solo-texto', 0.7)
    estado().asignarFoto(2, 'a')
    const p = estado().proyecto.paginas[2]
    expect(p.marcos).toHaveLength(1)
    expect(p.marcos[0].fotoId).toBe('a')
  })
})

describe('libros: cantidad de páginas', () => {
  const fotos = (n: number) => Array.from({ length: n }, (_, i) => ({ id: `f${i}`, nombre: `f${i}`, ancho: 10, alto: 10 }))

  it('si sobran fotos en un libro, las pone en orden, agrega páginas antes de la contratapa y completa a múltiplo de 4', () => {
    estado().elegirFormato('libro-a5')
    estado().agregarFotos(fotos(22))
    const paginas = estado().proyecto.paginas
    expect(paginas).toHaveLength(24)
    // Páginas 1 a 22 con las fotos en orden, la 23 en blanco y la contratapa libre.
    expect(paginas.slice(0, 22).map((p) => p.marcos[0].fotoId)).toEqual(fotos(22).map((f) => f.id))
    expect(paginas[22].marcos[0].fotoId).toBeNull()
    expect(paginas[23].marcos[0].fotoId).toBeNull()
    expect(estado().aviso).toContain('1 página en blanco')
  })

  it('en el fanzine de 8 no agrega páginas', () => {
    estado().agregarFotos(fotos(12))
    expect(estado().proyecto.paginas).toHaveLength(8)
  })

  it('agregar y sacar páginas de a 4; solo saca páginas vacías', () => {
    estado().elegirFormato('libro-a6')
    estado().cambiarCantidad(4)
    expect(estado().proyecto.paginas).toHaveLength(12)
    vi.advanceTimersByTime(2000)
    estado().cambiarCantidad(-4)
    expect(estado().proyecto.paginas).toHaveLength(8)
    estado().agregarFotos(fotos(7))
    estado().cambiarCantidad(-4)
    expect(estado().proyecto.paginas).toHaveLength(8)
  })

  it('borrar una página agrega una en blanco antes de la contratapa', () => {
    estado().elegirFormato('libro-a5')
    estado().agregarFotos(fotos(7))
    estado().borrarPagina(2)
    const p = estado().proyecto.paginas
    expect(p).toHaveLength(8)
    expect(p.map((x) => x.marcos[0]?.fotoId ?? null)).toEqual(['f0', 'f1', 'f3', 'f4', 'f5', 'f6', null, null])
    expect(estado().aviso).toContain('página en blanco')
  })
})

describe('borrar fotos cargadas', () => {
  it('saca la foto de la lista y deja vacíos los marcos que la usaban; deshacer la devuelve', () => {
    estado().agregarFotos([
      { id: 'a', nombre: 'a', ancho: 10, alto: 10 },
      { id: 'b', nombre: 'b', ancho: 10, alto: 10 },
    ])
    estado().asignarFoto(3, 'a')
    vi.advanceTimersByTime(2000)
    estado().borrarFotoCargada('a')
    const p = estado().proyecto
    expect(p.fotos.map((f) => f.id)).toEqual(['b'])
    expect(p.paginas.some((pg) => pg.marcos.some((m) => m.fotoId === 'a'))).toBe(false)
    expect(p.paginas[1].marcos[0].fotoId).toBe('b')
    estado().deshacer()
    expect(estado().proyecto.paginas[0].marcos[0].fotoId).toBe('a')
    expect(estado().proyecto.paginas[3].marcos[0].fotoId).toBe('a')
  })
})

describe('foto a doble página', () => {
  const foto = { id: 'a', nombre: 'a', ancho: 4000, alto: 2000 }

  it('une la página con la de enfrente y toma la foto que ya había', () => {
    estado().agregarFotos([foto])
    estado().asignarFoto(3, 'a')
    estado().crearDoblePagina(4)
    const d = estado().proyecto.panoramas[0]
    expect(d).toMatchObject({ desde: 3, cantidad: 2, fotoId: 'a' })
  })

  it('la tapa y la contratapa no tienen página enfrentada', () => {
    estado().crearDoblePagina(0)
    estado().crearDoblePagina(7)
    expect(estado().proyecto.panoramas).toHaveLength(0)
  })

  it('si se mueve una página del medio, la doble página se deshace', () => {
    estado().crearDoblePagina(3)
    vi.advanceTimersByTime(2000)
    estado().moverPagina(4, 1)
    expect(estado().proyecto.panoramas).toHaveLength(0)
  })

  it('al pasar a un libro con más páginas se mantiene; al borrar la foto cargada queda vacía', () => {
    estado().agregarFotos([foto])
    estado().crearDoblePagina(1)
    estado().elegirFormato('libro-a5')
    estado().cambiarCantidad(4)
    expect(estado().proyecto.panoramas).toHaveLength(1)
    vi.advanceTimersByTime(2000)
    estado().borrarFotoCargada('a')
    expect(estado().proyecto.panoramas[0].fotoId).toBeNull()
  })
})
