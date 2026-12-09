import { describe, expect, it } from 'vitest'
import libroA5 from '../formatos/libro-a5'
import libroA6 from '../formatos/libro-a6'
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
