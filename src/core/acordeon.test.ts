import { describe, expect, it } from 'vitest'
import { imponerPlegado, type Celda } from './acordeon'

const uno = (p: number | null) => (p === null ? null : p + 1)
const fila = (paneles: { col: number; fila: number; pagina: number; rotacion: number }[], f: number) =>
  paneles
    .filter((p) => p.fila === f)
    .sort((a, b) => a.col - b.col)
    .map((p) => `${p.pagina + 1}${p.rotacion === 180 ? '↓' : ''}`)

describe('acordeón recto (comprobación del método con un caso conocido)', () => {
  const recto: Celda[] = Array.from({ length: 8 }, (_, col) => ({ col, fila: 0 }))
  const r = imponerPlegado(recto, 8, 1, 'corto')

  it('da la imposición de siempre: frente 1, 4-5, 8-9, 12-13, 16, todo derecho', () => {
    expect(fila(r.frente, 0)).toEqual(['1', '4', '5', '8', '9', '12', '13', '16'])
    expect(r.frente.every((p) => p.rotacion === 0)).toBe(true)
  })

  it('dorso (visto de atrás): 15-14, 11-10, 7-6, 3-2, todo derecho', () => {
    expect(fila(r.dorso, 0)).toEqual(['15', '14', '11', '10', '7', '6', '3', '2'])
    expect(r.dorso.every((p) => p.rotacion === 0)).toBe(true)
  })

  it('se lee como un libro: la hoja pasada siempre a la izquierda', () => {
    expect(r.pliegos.map((p) => p.paginas.map(uno))).toEqual([
      [null, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [8, 9],
      [10, 11],
      [12, 13],
      [14, 15],
      [16, null],
    ])
  })
})

describe('serpentina de 16 páginas (2 filas × 4 columnas)', () => {
  // Cortes: desde arriba entre las columnas 1-2, desde abajo entre 2-3, desde arriba entre 3-4.
  // La tira queda: arriba-1, abajo-1, abajo-2, arriba-2, arriba-3, abajo-3, abajo-4, arriba-4.
  const camino: Celda[] = [
    { col: 0, fila: 0 },
    { col: 0, fila: 1 },
    { col: 1, fila: 1 },
    { col: 1, fila: 0 },
    { col: 2, fila: 0 },
    { col: 2, fila: 1 },
    { col: 3, fila: 1 },
    { col: 3, fila: 0 },
  ]
  const r = imponerPlegado(camino, 4, 2, 'corto')

  it('coincide con la cuenta hecha a mano: frente', () => {
    expect(fila(r.frente, 0)).toEqual(['1', '8', '9', '16'])
    expect(fila(r.frente, 1)).toEqual(['5↓', '4↓', '13↓', '12↓'])
  })

  it('coincide con la cuenta hecha a mano: dorso (visto de atrás)', () => {
    expect(fila(r.dorso, 0)).toEqual(['14', '11↓', '6', '3↓'])
    expect(fila(r.dorso, 1)).toEqual(['15', '10↓', '7', '2↓'])
  })

  it('las 16 páginas aparecen una sola vez', () => {
    const todas = [...r.frente, ...r.dorso].map((p) => p.pagina).sort((a, b) => a - b)
    expect(todas).toEqual(Array.from({ length: 16 }, (_, i) => i))
  })

  it('al leer, los pliegos alternan: uno arriba del otro y uno al lado del otro', () => {
    expect(r.pliegos.map((p) => p.disposicion)).toEqual(['horizontal', 'vertical', 'horizontal', 'vertical', 'horizontal', 'vertical', 'horizontal', 'vertical', 'horizontal'])
  })

  it('las dos caras de cada panel se ven en pliegos seguidos (se pasa la hoja y aparece su otra cara)', () => {
    const pliegoDe = (pagina: number) => r.pliegos.findIndex((x) => x.paginas.includes(pagina))
    for (const f of r.frente) {
      // Con volteo por el borde corto, detrás del panel (col, fila) del frente está (3 − col, fila) del dorso.
      const d = r.dorso.find((x) => x.col === 3 - f.col && x.fila === f.fila)!
      expect(Math.abs(pliegoDe(f.pagina) - pliegoDe(d.pagina)), `páginas ${f.pagina + 1} y ${d.pagina + 1}`).toBe(1)
    }
  })
})
