import { describe, expect, it } from 'vitest'
import { pliegoDePagina, pliegosDeLectura } from './lectura'

describe('ojear la revista', () => {
  it('fanzine de 8: tapa sola, 2-3, 4-5, 6-7 y contratapa sola', () => {
    const uno = (p: number | null) => (p === null ? null : p + 1)
    expect(pliegosDeLectura(8).map(([a, b]) => [uno(a), uno(b)])).toEqual([
      [null, 1],
      [2, 3],
      [4, 5],
      [6, 7],
      [8, null],
    ])
  })

  it('cada página aparece una sola vez', () => {
    for (const total of [8, 12, 24, 40]) {
      const todas = pliegosDeLectura(total)
        .flat()
        .filter((p): p is number => p !== null)
      expect(todas).toEqual(Array.from({ length: total }, (_, i) => i))
    }
  })

  it('encuentra el pliego de una página', () => {
    expect(pliegoDePagina(8, 0)).toBe(0)
    expect(pliegoDePagina(8, 2)).toBe(1)
    expect(pliegoDePagina(8, 7)).toBe(4)
  })
})
