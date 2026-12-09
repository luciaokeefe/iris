import { describe, expect, it } from 'vitest'
import { AJUSTE_INICIAL, calcularRecorte, calcularRecorteConSangrado, dpiEfectivo, moverAjuste } from './recorte'

const horizontal = { w: 4000, h: 3000 }
const marcoVertical = { w: 74.25, h: 105 }

describe('recorte', () => {
  it('centrada y sin zoom, una foto horizontal en un marco vertical usa todo el alto', () => {
    const r = calcularRecorte(horizontal, marcoVertical, AJUSTE_INICIAL)
    expect(r.sh).toBeCloseTo(3000)
    expect(r.sw).toBeCloseTo((3000 * 74.25) / 105)
    expect(r.sx).toBeCloseTo((4000 - r.sw) / 2)
    expect(r.sy).toBeCloseTo(0)
  })

  it('x = 0 muestra el borde izquierdo y x = 100 el derecho', () => {
    expect(calcularRecorte(horizontal, marcoVertical, { x: 0, y: 50, zoom: 1 }).sx).toBeCloseTo(0)
    const r = calcularRecorte(horizontal, marcoVertical, { x: 100, y: 50, zoom: 1 })
    expect(r.sx + r.sw).toBeCloseTo(4000)
  })

  it('zoom 2 muestra la mitad de la foto', () => {
    const r1 = calcularRecorte(horizontal, marcoVertical, AJUSTE_INICIAL)
    const r2 = calcularRecorte(horizontal, marcoVertical, { x: 50, y: 50, zoom: 2 })
    expect(r2.sw).toBeCloseTo(r1.sw / 2)
  })

  it('el sangrado agrega foto hacia afuera sin mover lo que se ve adentro', () => {
    const ajuste = { x: 50, y: 50, zoom: 1.5 }
    const sin = calcularRecorte(horizontal, marcoVertical, ajuste)
    const con = calcularRecorteConSangrado(horizontal, marcoVertical, ajuste, { izq: 3, der: 0, arriba: 3, abajo: 0 })
    const pxPorMm = sin.sw / marcoVertical.w
    expect(con.sx).toBeCloseTo(sin.sx - 3 * pxPorMm)
    expect(con.sy).toBeCloseTo(sin.sy - 3 * pxPorMm)
    expect(con.sw).toBeCloseTo(sin.sw + 3 * pxPorMm)
  })

  it('si la foto no alcanza para el sangrado, nunca se sale de la foto', () => {
    const con = calcularRecorteConSangrado(horizontal, marcoVertical, AJUSTE_INICIAL, { izq: 3, der: 3, arriba: 3, abajo: 3 })
    expect(con.sx).toBeGreaterThanOrEqual(0)
    expect(con.sy).toBeGreaterThanOrEqual(0)
    expect(con.sx + con.sw).toBeLessThanOrEqual(4000 + 1e-6)
    expect(con.sy + con.sh).toBeLessThanOrEqual(3000 + 1e-6)
  })

  it('calcula los dpi reales', () => {
    const r = calcularRecorte(horizontal, marcoVertical, AJUSTE_INICIAL)
    // 3000 px en 105 mm (4,13 pulgadas) ≈ 726 dpi
    expect(dpiEfectivo(r, marcoVertical)).toBe(726)
    const conZoom = calcularRecorte(horizontal, marcoVertical, { x: 50, y: 50, zoom: 4 })
    expect(dpiEfectivo(conZoom, marcoVertical)).toBe(181)
  })

  it('arrastrar a la derecha muestra más de la izquierda de la foto', () => {
    const a = moverAjuste(horizontal, { w: 300, h: 424 }, AJUSTE_INICIAL, 40, 0)
    expect(a.x).toBeLessThan(50)
    expect(a.y).toBe(50)
  })
})
