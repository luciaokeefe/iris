import { describe, expect, it } from 'vitest'
import { hojasPorCuadernilloDe, migrarProyecto, proyectoNuevo, type Proyecto } from './proyecto'

const conPaginas = (p: Proyecto, n: number): Proyecto => ({ ...p, formatoId: 'libro-a5', paginas: Array.from({ length: n }, () => structuredClone(p.paginas[0])) })

describe('encuadernación automática', () => {
  it('un proyecto nuevo arranca en automático', () => {
    expect(proyectoNuevo().encuadernacion.automatico).toBe(true)
  })

  it('en automático, 80 páginas no quedan en un solo cuadernillo', () => {
    expect(hojasPorCuadernilloDe(conPaginas(proyectoNuevo(), 80))).toBeGreaterThan(0)
    expect(hojasPorCuadernilloDe(conPaginas(proyectoNuevo(), 16))).toBe(0)
  })

  it('si se eligió a mano, se respeta', () => {
    const p = conPaginas(proyectoNuevo(), 80)
    expect(hojasPorCuadernilloDe({ ...p, encuadernacion: { automatico: false, hojasPorCuadernillo: 0, corrimiento: false } })).toBe(0)
  })

  it('los proyectos de antes con «todas juntas» pasan a automático; los elegidos a mano se quedan', () => {
    const viejo = conPaginas(proyectoNuevo(), 80)
    const juntas = migrarProyecto({ ...viejo, encuadernacion: { hojasPorCuadernillo: 0, corrimiento: false } })
    expect(juntas.encuadernacion.automatico).toBe(true)
    const deA3 = migrarProyecto({ ...viejo, encuadernacion: { hojasPorCuadernillo: 3, corrimiento: true } })
    expect(deA3.encuadernacion).toEqual({ automatico: false, hojasPorCuadernillo: 3, corrimiento: true })
  })
})
