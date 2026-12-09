import { describe, expect, it } from 'vitest'
import { nuevaPagina } from '../core/pagina'
import type { Proyecto } from '../estado/proyecto'
import { costuraPara, guia, recorridoCostura } from './contenido'

const proyecto = (formatoId: string, paginas = 8, cambios: Partial<Proyecto> = {}): Proyecto => ({
  id: 'p',
  nombre: 'Prueba',
  formatoId,
  paginas: Array.from({ length: paginas }, nuevaPagina),
  fotos: [],
  impresion: { donde: 'casa', hoja: 'A4', copias: 1, color: true, marcarDobleces: false },
  encuadernacion: { hojasPorCuadernillo: 0, corrimiento: false },
  panoramas: [],
  creado: 0,
  modificado: 0,
  ...cambios,
})

describe('costura', () => {
  it.each([3, 5] as const)('con %i agujeros empieza y termina en el del medio, alternando salir y entrar', (n) => {
    const r = recorridoCostura(n)
    const medio = (n + 1) / 2
    expect(r[0]).toEqual({ agujero: medio, accion: 'sale' })
    expect(r.at(-1)).toEqual({ agujero: medio, accion: 'entra' })
    r.forEach((paso, i) => expect(paso.accion).toBe(i % 2 === 0 ? 'sale' : 'entra'))
  })

  it.each([3, 5] as const)('con %i agujeros, por afuera queda cosido todo el lomo, sin huecos', (n) => {
    const r = recorridoCostura(n)
    // Por afuera el hilo va de cada "sale" al "entra" siguiente.
    const cubiertos = new Set<number>()
    for (let i = 0; i < r.length; i += 2) {
      const [a, b] = [r[i].agujero, r[i + 1].agujero].sort((x, y) => x - y)
      for (let k = a; k < b; k++) cubiertos.add(k)
    }
    expect([...cubiertos].sort()).toEqual(Array.from({ length: n - 1 }, (_, k) => k + 1))
  })

  it('3 agujeros hasta 15 cm de alto, 5 si es más alto; las puntas a 1,5 cm', () => {
    expect(costuraPara(120).agujeros).toBe(3)
    expect(costuraPara(148.5).agujeros).toBe(3)
    expect(costuraPara(210).agujeros).toBe(5)
    expect(costuraPara(210).posicionesCm).toEqual([1.5, 6, 10.5, 15, 19.5])
    expect(costuraPara(120).posicionesCm).toEqual([1.5, 6, 10.5])
  })
})

describe('instructivo según el formato', () => {
  it('fanzine de 8: un corte en el medio y sin costura', () => {
    const g = guia(proyecto('fanzine-8'))
    expect(g.pasos.map((p) => p.titulo)).toContain('Cortá el medio')
    expect(g.costura).toBeUndefined()
    expect(g.materiales.join(' ')).not.toContain('Aguja')
  })

  it('libro A5: dobla, encaja y cose con 5 agujeros (21 cm de alto)', () => {
    const g = guia(proyecto('libro-a5', 16))
    const titulos = g.pasos.map((p) => p.titulo)
    expect(titulos).toEqual(expect.arrayContaining(['Doblá cada pliego', 'Encajalos en orden', 'Marcá 5 agujeros', 'Cosé']))
    expect(titulos).not.toContain('Cortá cada hoja al medio')
    expect(g.pasos.find((p) => p.titulo === 'Encajalos en orden')!.texto).toContain('hoja 1, hoja 2, hoja 3, hoja 4')
  })

  it('libro A6: corta cada A4 al medio y encaja arriba antes que abajo', () => {
    const g = guia(proyecto('libro-a6', 16))
    expect(g.pasos.map((p) => p.titulo)).toContain('Cortá cada hoja al medio')
    expect(g.pasos.find((p) => p.titulo === 'Encajalos en orden')!.texto).toContain('hoja 1 arriba, hoja 1 abajo, hoja 2 arriba, hoja 2 abajo')
    expect(g.costura!.agujeros).toBe(3)
  })

  it('fanzines de medida fija: recortar por las marcas, con la medida del pliego', () => {
    const g = guia(proyecto('fanzine-85x12', 8))
    const recorte = g.pasos.find((p) => p.titulo === 'Recortá los pliegos')!
    expect(recorte.texto).toContain('17 × 12 cm')
    expect(g.medidaFinal).toBe('8,5 × 12 cm')
    expect(g.materiales.join(' ')).toContain('Base de corte')
  })

  it('con varios cuadernillos agrega cómo unirlos', () => {
    const g = guia(proyecto('libro-a5', 40, { encuadernacion: { hojasPorCuadernillo: 4, corrimiento: false } }))
    expect(g.pasos.map((p) => p.titulo)).toContain('Uní los cuadernillos')
    expect(g.pasos.find((p) => p.titulo === 'Encajalos en orden')!.texto).toContain('Cuadernillo 3: hoja 9, hoja 10')
  })
})
