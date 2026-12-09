import { describe, expect, it } from 'vitest'
import { dobleValida, izquierdaEnfrentada, recorteDeTramo, tramoDe, type Panorama } from './panorama'
import { calcularRecorte } from './recorte'

const pano: Panorama = { id: 'p', desde: 1, cantidad: 3, fotoId: 'f', ajuste: { x: 50, y: 50, zoom: 1 } }
const foto = { w: 6000, h: 2000 }
const PW = 49.5
const PH = 210

describe('foto panorámica', () => {
  it('sabe qué páginas forman parte', () => {
    expect(tramoDe([pano], 0)).toBeNull()
    expect(tramoDe([pano], 1)?.indice).toBe(0)
    expect(tramoDe([pano], 3)?.indice).toBe(2)
    expect(tramoDe([pano], 4)).toBeNull()
  })

  it('las partes van una al lado de la otra y juntas son la foto acomodada en un marco ancho', () => {
    const partes = [0, 1, 2].map((indice) => recorteDeTramo(foto, PW, PH, { panorama: pano, indice }))
    const entero = calcularRecorte(foto, { w: 3 * PW, h: PH }, pano.ajuste)
    expect(partes[0].sx).toBeCloseTo(entero.sx)
    expect(partes[1].sx).toBeCloseTo(partes[0].sx + partes[0].sw)
    expect(partes[2].sx + partes[2].sw).toBeCloseTo(entero.sx + entero.sw)
    for (const p of partes) expect(p.sw).toBeCloseTo(entero.sw / 3)
  })

  it('con sangrado, la primera parte se estira hacia la izquierda y la última hacia la derecha', () => {
    const s = { izq: 3, der: 3, arriba: 3, abajo: 3 }
    const [a, b, c] = [0, 1, 2].map((indice) => recorteDeTramo(foto, PW, PH, { panorama: pano, indice }, s))
    // La del medio no se estira a los costados, así que es más angosta que las de las puntas.
    expect(a.sw).toBeGreaterThan(b.sw)
    expect(c.sw).toBeGreaterThan(b.sw)
    // Siguen pegadas.
    expect(b.sx).toBeCloseTo(a.sx + a.sw)
    expect(c.sx).toBeCloseTo(b.sx + b.sw)
    expect(c.sx + c.sw).toBeLessThanOrEqual(foto.w + 1e-6)
  })
})

describe('foto a doble página', () => {
  it('sabe cuál es el par enfrentado de cada página', () => {
    // 8 páginas: tapa (0), 1-2, 3-4, 5-6, contratapa (7).
    expect(izquierdaEnfrentada(8, 0)).toBeNull()
    expect(izquierdaEnfrentada(8, 1)).toBe(1)
    expect(izquierdaEnfrentada(8, 2)).toBe(1)
    expect(izquierdaEnfrentada(8, 6)).toBe(5)
    expect(izquierdaEnfrentada(8, 7)).toBeNull()
  })

  it('una doble página deja de valer si ya no son páginas enfrentadas', () => {
    const d = { id: 'd', desde: 3, cantidad: 2, fotoId: null, ajuste: { x: 50, y: 50, zoom: 1 } }
    expect(dobleValida(d, 8)).toBe(true)
    expect(dobleValida({ ...d, desde: 2 }, 8)).toBe(false)
    expect(dobleValida({ ...d, desde: 5 }, 6)).toBe(false)
  })
})
