import { describe, expect, it } from 'vitest'
import { aplicarPlantilla, maquetarTexto, migrarPagina, nuevaPagina, nuevoMarco, nuevoTexto, sangradoDeMarco, ubicarMarco } from './pagina'

// Página A7 vertical, como la del fanzine de 8 en A4.
const PW = 74.25
const PH = 105

describe('marcos', () => {
  it('lleno y a sangre ocupa toda la página y toca los cuatro bordes', () => {
    const u = ubicarMarco(nuevoMarco(), PW, PH)
    expect(u.rect).toEqual({ x: 0, y: 0, w: PW, h: PH })
    expect(u.toca).toEqual({ izq: true, der: true, arriba: true, abajo: true })
  })

  it('con margen deja el mismo espacio en los cuatro lados y ya no toca los bordes', () => {
    const m = { ...nuevoMarco(), margen: 10 }
    const u = ubicarMarco(m, PW, PH)
    const margen = PW * 0.1
    expect(u.rect.x).toBeCloseTo(margen)
    expect(u.rect.y).toBeCloseTo(margen)
    expect(u.rect.w).toBeCloseTo(PW - 2 * margen)
    expect(u.toca).toEqual({ izq: false, der: false, arriba: false, abajo: false })
  })

  it('horizontal a sangre en una página vertical toca solo los costados, y se mueve con la posición', () => {
    const m = { ...nuevoMarco(), forma: 'horizontal' as const }
    const centro = ubicarMarco(m, PW, PH)
    expect(centro.rect.w).toBeCloseTo(PW)
    expect(centro.rect.h).toBeCloseTo((PW * 2) / 3)
    expect(centro.rect.y).toBeCloseTo((PH - centro.rect.h) / 2)
    expect(centro.toca).toEqual({ izq: true, der: true, arriba: false, abajo: false })
    const arriba = ubicarMarco({ ...m, posicion: { x: 50, y: 0 } }, PW, PH)
    expect(arriba.rect.y).toBe(0)
    expect(arriba.toca.arriba).toBe(true)
  })

  it('cuadrado y libre respetan la proporción', () => {
    const c = ubicarMarco({ ...nuevoMarco(), forma: 'cuadrado' }, PW, PH).rect
    expect(c.w).toBeCloseTo(c.h)
    const l = ubicarMarco({ ...nuevoMarco(), forma: 'libre', proporcion: 2 }, PW, PH).rect
    expect(l.w / l.h).toBeCloseTo(2)
  })

  it('el sangrado de la página solo pasa a los lados del marco que tocan el borde', () => {
    const u = ubicarMarco({ ...nuevoMarco(), forma: 'horizontal' }, PW, PH)
    expect(sangradoDeMarco(u, { izq: 3, der: 3, arriba: 3, abajo: 0 })).toEqual({ izq: 3, der: 3, arriba: 0, abajo: 0 })
  })
})

describe('plantillas', () => {
  it('dos fotos en página vertical: una arriba de la otra, con el mismo espacio en el medio que en los bordes', () => {
    const p = aplicarPlantilla(nuevaPagina(), 'dos-fotos', PW / PH)
    const [a, b] = p.marcos.map((m) => ubicarMarco(m, PW, PH).rect)
    expect(a.y).toBeLessThan(b.y)
    const margen = PW * 0.06
    expect(b.y - (a.y + a.h)).toBeCloseTo(margen)
    expect(a.y).toBeCloseTo(margen)
  })

  it('las fotos que ya estaban pasan a la plantilla nueva', () => {
    const p = nuevaPagina()
    p.marcos[0].fotoId = 'f1'
    const dos = aplicarPlantilla(p, 'dos-fotos', PW / PH)
    expect(dos.marcos.map((m) => m.fotoId)).toEqual(['f1', null])
    const solo = aplicarPlantilla(dos, 'solo-texto', PW / PH)
    expect(solo.marcos).toHaveLength(0)
    expect(solo.textos).toHaveLength(1)
    expect(aplicarPlantilla(solo, 'foto-texto', PW / PH).textos).toHaveLength(1)
  })
})

describe('texto', () => {
  it('cada renglón escrito es un renglón, centrado alrededor de y', () => {
    const t = nuevoTexto({ contenido: 'uno\ndos\ntres', tamano: 12, y: 50 })
    const m = maquetarTexto(t, PW, PH)
    expect(m.lineas.map((l) => l.texto)).toEqual(['uno', 'dos', 'tres'])
    const interlinea = m.lineas[1].base - m.lineas[0].base
    expect(interlinea).toBeCloseTo(m.tamanoMm * 1.2)
    // El renglón del medio queda a la altura del centro.
    expect(m.lineas[1].base).toBeGreaterThan(PH / 2 - m.tamanoMm)
    expect(m.lineas[1].base).toBeLessThan(PH / 2 + m.tamanoMm)
  })

  it('12 pt son 4,23 mm a escala real', () => {
    expect(maquetarTexto(nuevoTexto({ tamano: 12 }), PW, PH).tamanoMm).toBeCloseTo(4.233, 2)
  })
})

describe('proyectos de la versión anterior', () => {
  it('una página con fotoId pasa a tener un marco con esa foto y su ajuste', () => {
    const p = migrarPagina({ id: 'x', fotoId: 'f9', ajuste: { x: 10, y: 20, zoom: 2 } })
    expect(p.marcos).toHaveLength(1)
    expect(p.marcos[0].fotoId).toBe('f9')
    expect(p.marcos[0].ajuste).toEqual({ x: 10, y: 20, zoom: 2 })
    expect(p.fondo).toBe('#ffffff')
    expect(migrarPagina(p)).toBe(p)
  })
})
