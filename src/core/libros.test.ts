import { describe, expect, it } from 'vitest'
import libroA5 from '../formatos/libro-a5'
import libroA6 from '../formatos/libro-a6'
import fanzine85x12 from '../formatos/fanzine-85x12'
import fanzine115x17 from '../formatos/fanzine-115x17'
import { SANGRADO } from './hojas'
import { imponerLibro, multiploDe4, repartirCuadernillos } from './cuadernillos'
import { diagramar } from './geometria'
import type { CaraFormato, Formato } from './tipos'

describe('cuadernillos', () => {
  it('la fórmula del pedido: con 8 páginas, hoja 0 = 8|1 y 2|7; hoja 1 = 6|3 y 4|5', () => {
    const uno = (n: number) => n + 1
    const [h0, h1] = imponerLibro(8)
    expect(h0.frente.map(uno)).toEqual([8, 1])
    expect(h0.dorso.map(uno)).toEqual([2, 7])
    expect(h1.frente.map(uno)).toEqual([6, 3])
    expect(h1.dorso.map(uno)).toEqual([4, 5])
  })

  it('reparte las hojas en cuadernillos; el último puede quedar más chico', () => {
    expect(repartirCuadernillos(10, 4)).toEqual([4, 4, 2])
    expect(repartirCuadernillos(10, 5)).toEqual([5, 5])
    expect(repartirCuadernillos(3, 4)).toEqual([3])
    expect(repartirCuadernillos(6, 0)).toEqual([6])
  })

  it('redondea al múltiplo de 4 de arriba', () => {
    expect(multiploDe4(22)).toBe(24)
    expect(multiploDe4(24)).toBe(24)
    expect(multiploDe4(3)).toBe(8)
  })
})

/**
 * Comprobación física para cualquier libro: al imprimir doble faz, detrás del panel (col, fila) del frente
 * queda el panel (1 − col, fila) del dorso. Ese par es una misma hoja del libro, así que tiene que tener
 * dos páginas seguidas, con la impar (la de la derecha al leer) del lado derecho del lomo.
 */
function verificarLibro(f: Formato, total: number, hojasPorCuadernillo: number) {
  const caras = f.imponer(total, { hojasPorCuadernillo })
  const todas = caras.flatMap((c) => c.paneles.map((p) => p.pagina)).sort((a, b) => a - b)
  expect(todas).toEqual(Array.from({ length: total }, (_, i) => i))

  const porHoja = new Map<number, { frente?: CaraFormato; dorso?: CaraFormato }>()
  for (const c of caras) porHoja.set(c.hoja, { ...porHoja.get(c.hoja), [c.lado]: c })
  for (const { frente, dorso } of porHoja.values()) {
    expect(frente && dorso).toBeTruthy()
    for (const p of frente!.paneles) {
      const detras = dorso!.paneles.find((q) => q.col === 1 - p.col && q.fila === p.fila)!
      const [recto, verso] = p.col === 1 ? [p.pagina, detras.pagina] : [detras.pagina, p.pagina]
      // recto: página impar (1, 3, 5…) en números desde 1 = índice par desde 0.
      expect(recto % 2, `hoja ${frente!.hoja}: ${recto + 1} debería ser impar`).toBe(0)
      expect(verso, `detrás de la ${recto + 1} va la ${recto + 2}`).toBe(recto + 1)
    }
  }

  // Leer en orden: cada cuadernillo tiene páginas seguidas y el siguiente arranca donde termina el anterior.
  const tamanos = repartirCuadernillos(total / 4, hojasPorCuadernillo)
  let desde = 0
  const hojas = imponerLibro(total, hojasPorCuadernillo)
  tamanos.forEach((n, c) => {
    const paginas = hojas.filter((h) => h.cuadernillo === c).flatMap((h) => [...h.frente, ...h.dorso])
    expect(Math.min(...paginas)).toBe(desde)
    expect(Math.max(...paginas)).toBe(desde + n * 4 - 1)
    desde += n * 4
  })
}

describe('libro A5', () => {
  it.each([
    [8, 0],
    [24, 0],
    [40, 4],
    [40, 5],
    [36, 4],
  ])('%i páginas, %i hojas por cuadernillo: cada hoja tiene páginas seguidas y en orden', (total, hpc) => verificarLibro(libroA5, total, hpc))

  it('en A4 cada página mide 14,85 × 21 cm y hay una hoja (frente y dorso) cada 4 páginas', () => {
    const d = diagramar(libroA5, 'A4', 'casa', 24)
    expect(d.pagina.ancho).toBeCloseTo(148.5)
    expect(d.pagina.alto).toBeCloseTo(210)
    expect(d.hojas).toBe(6)
    expect(d.caras).toHaveLength(12)
  })

  it('el lomo no lleva sangrado; el borde de afuera sí', () => {
    const d = diagramar(libroA5, 'A4', 'imprenta', 8)
    const [izq, der] = d.caras[0].lugares
    expect(izq.sangrado.der).toBe(0)
    expect(izq.sangrado.izq).toBe(3)
    expect(der.sangrado.izq).toBe(0)
    expect(der.sangrado.der).toBe(3)
  })

  it('la compensación de corrimiento acerca al lomo las páginas de las hojas de adentro', () => {
    const sin = diagramar(libroA5, 'A4', 'casa', 16)
    const con = diagramar(libroA5, 'A4', 'casa', 16, { corrimientoMm: 0.1 })
    // Hoja 3 (la de más adentro): página izquierda se corre a la derecha, la derecha a la izquierda.
    const caraSin = sin.caras[6].lugares
    const caraCon = con.caras[6].lugares
    expect(caraCon[0].rect.x - caraSin[0].rect.x).toBeCloseTo(0.3)
    expect(caraCon[1].rect.x - caraSin[1].rect.x).toBeCloseTo(-0.3)
    // La hoja de afuera no se mueve.
    expect(con.caras[0].lugares[0].rect.x).toBeCloseTo(sin.caras[0].lugares[0].rect.x)
  })
})

describe('libro A6', () => {
  it.each([
    [8, 0],
    [16, 0],
    [24, 0],
    [40, 4],
    [28, 3],
  ])('%i páginas, %i hojas por cuadernillo: cada hoja tiene páginas seguidas y en orden', (total, hpc) => verificarLibro(libroA6, total, hpc))

  it('cada A4 lleva dos hojas del libro: la de arriba y la siguiente abajo', () => {
    const caras = libroA6.imponer(16)
    expect(caras).toHaveLength(4)
    const frente = caras[0].paneles
    expect(frente.filter((p) => p.fila === 0).map((p) => p.pagina + 1)).toEqual([16, 1])
    expect(frente.filter((p) => p.fila === 1).map((p) => p.pagina + 1)).toEqual([14, 3])
  })

  it('con 12 páginas (3 hojas), la segunda A4 lleva una sola mitad', () => {
    const caras = libroA6.imponer(12)
    expect(caras).toHaveLength(4)
    expect(caras[2].paneles).toHaveLength(2)
  })

  it('en A4 cada página mide 10,5 × 14,85 cm', () => {
    const d = diagramar(libroA6, 'A4', 'casa', 16)
    expect(d.pagina.ancho).toBeCloseTo(105)
    expect(d.pagina.alto).toBeCloseTo(148.5)
    expect(d.hojas).toBe(2)
  })
})

describe('fanzines de medida fija', () => {
  it.each([
    [8, 0],
    [24, 0],
    [40, 4],
  ])('8,5 × 12 con %i páginas, %i hojas por cuadernillo: cada hoja en orden', (t, h) => verificarLibro(fanzine85x12, t, h))
  it.each([
    [8, 0],
    [24, 0],
    [40, 5],
  ])('11,5 × 17 con %i páginas, %i hojas por cuadernillo: cada hoja en orden', (t, h) => verificarLibro(fanzine115x17, t, h))

  it('8,5 × 12: páginas exactas, dos pliegos de 17 × 12 centrados en cada mitad de la A4', () => {
    const d = diagramar(fanzine85x12, 'A4', 'casa', 16)
    expect(d.pagina).toEqual({ ancho: 85, alto: 120 })
    expect(d.bloques).toHaveLength(2)
    for (const [i, b] of d.bloques.entries()) {
      expect(b.w).toBe(170)
      expect(b.h).toBe(120)
      expect(b.x).toBeCloseTo((210 - 170) / 2)
      expect(b.y).toBeCloseTo(i * 148.5 + (148.5 - 120) / 2)
    }
    expect(d.hojas).toBe(2)
    expect(d.recorte).toBe(true)
  })

  it('11,5 × 17: un pliego de 23 × 17 centrado en la A4 horizontal', () => {
    const d = diagramar(fanzine115x17, 'A4', 'casa', 8)
    expect(d.pagina).toEqual({ ancho: 115, alto: 170 })
    expect(d.ancho).toBe(297)
    expect(d.bloques).toEqual([{ x: (297 - 230) / 2, y: (210 - 170) / 2, w: 230, h: 170 }])
  })

  it('siempre llevan sangrado afuera, también en casa, pero nunca en el lomo', () => {
    const d = diagramar(fanzine115x17, 'A4', 'casa', 8)
    const [izq, der] = d.caras[0].lugares
    expect(izq.sangrado).toEqual({ izq: SANGRADO, der: 0, arriba: SANGRADO, abajo: SANGRADO })
    expect(der.sangrado).toEqual({ izq: 0, der: SANGRADO, arriba: SANGRADO, abajo: SANGRADO })
  })

  it('el sangrado y las marcas entran entre los dos pliegos de la A4', () => {
    const d = diagramar(fanzine85x12, 'A4', 'imprenta', 8)
    const [a, b] = d.bloques
    expect(b.y - (a.y + a.h)).toBeGreaterThan(2 * SANGRADO)
  })

  it('también entran en Carta y A3', () => {
    for (const f of [fanzine85x12, fanzine115x17]) {
      expect(() => diagramar(f, 'Carta', 'casa', 8)).not.toThrow()
      expect(() => diagramar(f, 'A3', 'casa', 8)).not.toThrow()
    }
  })
})
