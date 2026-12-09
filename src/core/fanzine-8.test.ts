import { describe, expect, it } from 'vitest'
import fanzine8 from '../formatos/fanzine-8'
import { diagramar } from './geometria'
import { SANGRADO, ZONA_MARCAS } from './hojas'

const paneles = fanzine8.imponer(8)[0].paneles
const dondeEsta = (n: number) => {
  const p = paneles.find((x) => x.pagina === n - 1)
  if (!p) throw new Error(`falta la página ${n}`)
  return p
}

describe('fanzine de 8: imposición', () => {
  it('pone las 8 páginas una sola vez en una sola cara', () => {
    expect(fanzine8.imponer(8)).toHaveLength(1)
    expect(paneles.map((p) => p.pagina).sort()).toEqual([0, 1, 2, 3, 4, 5, 6, 7])
  })

  it('respeta el orden pedido: arriba 1 8 7 6 girada, abajo 2 3 4 5 derecha', () => {
    const fila = (f: number) => paneles.filter((p) => p.fila === f).sort((a, b) => a.col - b.col)
    expect(fila(0).map((p) => p.pagina + 1)).toEqual([1, 8, 7, 6])
    expect(fila(1).map((p) => p.pagina + 1)).toEqual([2, 3, 4, 5])
    expect(fila(0).every((p) => p.rotacion === 180)).toBe(true)
    expect(fila(1).every((p) => p.rotacion === 0)).toBe(true)
  })

  // Al doblar, cada hoja del librito tiene dos caras (1-2, 3-4, 5-6, 7-8).
  // En las columnas de los extremos esas caras quedan una arriba de la otra; en el medio, una al lado de la otra.
  it('las dos caras de cada hoja del librito quedan pegadas en la hoja A4', () => {
    for (const [a, b] of [[1, 2], [3, 4], [5, 6], [7, 8]]) {
      const pa = dondeEsta(a)
      const pb = dondeEsta(b)
      const mismaColumnaDeExtremo = pa.col === pb.col && (pa.col === 0 || pa.col === 3)
      const mismaFilaEnElMedio = pa.fila === pb.fila && Math.abs(pa.col - pb.col) === 1 && Math.min(pa.col, pb.col) === 1
      expect(mismaColumnaDeExtremo || mismaFilaEnElMedio, `${a} y ${b}`).toBe(true)
    }
  })

  // Las páginas que se ven juntas al abrir el librito (2-3, 4-5, 6-7 y la tapa con la contratapa)
  // comparten un doblez exterior: misma fila, columnas 0-1 o 2-3.
  it('las páginas enfrentadas comparten un doblez', () => {
    for (const [a, b] of [[2, 3], [4, 5], [6, 7], [8, 1]]) {
      const pa = dondeEsta(a)
      const pb = dondeEsta(b)
      const izquierda = Math.min(pa.col, pb.col)
      expect(pa.fila, `${a} y ${b}`).toBe(pb.fila)
      expect(Math.abs(pa.col - pb.col), `${a} y ${b}`).toBe(1)
      expect([0, 2], `${a} y ${b}`).toContain(izquierda)
    }
  })

  it('el corte atraviesa solo las dos columnas del medio', () => {
    const cortes = fanzine8.lineas.filter((l) => l.tipo === 'corte')
    expect(cortes).toEqual([{ x1: 1, y1: 1, x2: 3, y2: 1, tipo: 'corte' }])
  })
})

describe('fanzine de 8: medidas', () => {
  it('en A4 en casa cada página mide 74,25 × 105 mm (A7)', () => {
    const d = diagramar(fanzine8, 'A4', 'casa', 8)
    expect(d.ancho).toBe(297)
    expect(d.alto).toBe(210)
    expect(d.pagina.ancho).toBeCloseTo(74.25)
    expect(d.pagina.alto).toBeCloseTo(105)
    expect(d.caras[0].lugares.every((l) => l.sangrado.izq + l.sangrado.der + l.sangrado.arriba + l.sangrado.abajo === 0)).toBe(true)
  })

  it('en A3 en casa cada página mide el doble (A6)', () => {
    const d = diagramar(fanzine8, 'A3', 'casa', 8)
    expect(d.pagina.ancho).toBeCloseTo(105)
    expect(d.pagina.alto).toBeCloseTo(148.5)
  })

  it('en imprenta deja lugar para sangrado y marcas, sin deformar las páginas', () => {
    const d = diagramar(fanzine8, 'A4', 'imprenta', 8)
    const margen = SANGRADO + ZONA_MARCAS
    expect(d.area.x).toBeGreaterThanOrEqual(margen - 1e-9)
    expect(d.area.y).toBeGreaterThanOrEqual(margen - 1e-9)
    expect(d.area.x + d.area.w).toBeLessThanOrEqual(d.ancho - margen + 1e-9)
    expect(d.area.y + d.area.h).toBeLessThanOrEqual(d.alto - margen + 1e-9)
    expect(d.pagina.ancho / d.pagina.alto).toBeCloseTo(74.25 / 105)
  })

  it('el sangrado va solo hacia los bordes de afuera y se da vuelta en las páginas giradas', () => {
    const d = diagramar(fanzine8, 'A4', 'imprenta', 8)
    const tapa = d.caras[0].lugares.find((l) => l.pagina === 0)!
    // La tapa está arriba a la izquierda y girada: su borde superior y su borde izquierdo
    // en la hoja son, en la página, el de abajo y el de la derecha.
    expect(tapa.sangrado).toEqual({ izq: 0, der: SANGRADO, arriba: 0, abajo: SANGRADO })
    const pag3 = d.caras[0].lugares.find((l) => l.pagina === 2)!
    expect(pag3.sangrado).toEqual({ izq: 0, der: 0, arriba: 0, abajo: SANGRADO })
  })
})
