import { describe, expect, it } from 'vitest'
import { cuadernillosRecomendados, repartirCuadernillos } from './cuadernillos'

describe('cuadernillos recomendados', () => {
  it('hasta 5 hojas, todas juntas', () => {
    for (const hojas of [1, 2, 3, 4, 5]) expect(cuadernillosRecomendados(hojas)).toBe(0)
  })

  it('80 páginas (20 hojas): cuadernillos de 4 o 5, todos iguales', () => {
    const tamanos = repartirCuadernillos(20, cuadernillosRecomendados(20))
    expect(new Set(tamanos).size).toBe(1)
    expect(tamanos[0]).toBeGreaterThanOrEqual(4)
  })

  it('con más de 5 hojas nunca deja un cuadernillo de más de 5 ni uno de una sola hoja (hasta 240 páginas)', () => {
    for (let hojas = 6; hojas <= 60; hojas++) {
      const tamanos = repartirCuadernillos(hojas, cuadernillosRecomendados(hojas))
      expect(Math.max(...tamanos)).toBeLessThanOrEqual(5)
      expect(Math.min(...tamanos)).toBeGreaterThanOrEqual(2)
      expect(tamanos.reduce((a, b) => a + b)).toBe(hojas)
    }
  })
})
