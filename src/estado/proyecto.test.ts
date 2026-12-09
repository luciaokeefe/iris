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
