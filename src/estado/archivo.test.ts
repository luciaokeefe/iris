import { zipSync, strToU8 } from 'fflate'
import { describe, expect, it } from 'vitest'
import { proyectoNuevo } from './proyecto'
import { ArchivoInvalido, desempaquetar, empaquetar } from './archivo'

describe('exportar e importar un proyecto', () => {
  it('ida y vuelta: el proyecto y sus fotos llegan iguales, con un id nuevo', async () => {
    const p = proyectoNuevo()
    p.nombre = 'Ñandú'
    p.fotos = [
      { id: 'f1', nombre: 'a.jpg', ancho: 10, alto: 10 },
      { id: 'f2', nombre: 'b.jpg', ancho: 10, alto: 10 },
    ]
    p.paginas[0].marcos[0].fotoId = 'f1'
    const blobs: Record<string, Blob> = { f1: new Blob([new Uint8Array([1, 2, 3])]), f2: new Blob([new Uint8Array([4, 5])]) }
    const zip = await empaquetar(p, async (id) => blobs[id])

    const r = desempaquetar(zip, () => 'nuevo')
    expect(r.proyecto.id).toBe('nuevo')
    expect(r.proyecto.nombre).toBe('Ñandú')
    expect(r.proyecto.paginas[0].marcos[0].fotoId).toBe('f1')
    expect(r.fotos.map((f) => f.id)).toEqual(['f1', 'f2'])
    expect(new Uint8Array(await r.fotos[0].blob.arrayBuffer())).toEqual(new Uint8Array([1, 2, 3]))
  })

  it('si falta una foto en el dispositivo, igual exporta el proyecto', async () => {
    const p = proyectoNuevo()
    p.fotos = [{ id: 'f1', nombre: 'a.jpg', ancho: 10, alto: 10 }]
    const zip = await empaquetar(p, async () => {
      throw new Error('no está')
    })
    expect(desempaquetar(zip, () => 'x').fotos).toHaveLength(0)
  })

  it('acepta los archivos de cuando la app se llamaba Iris', () => {
    const p = proyectoNuevo()
    const viejo = zipSync({ 'proyecto.json': strToU8(JSON.stringify({ app: 'iris', version: 1, proyecto: p })) })
    expect(desempaquetar(viejo, () => 'x').proyecto.id).toBe('x')
  })

  it('rechaza archivos que no son de Punk Sudoku', () => {
    expect(() => desempaquetar(new Uint8Array([1, 2, 3]), () => 'x')).toThrow(ArchivoInvalido)
    expect(() => desempaquetar(zipSync({ 'otra.txt': strToU8('hola') }), () => 'x')).toThrow(ArchivoInvalido)
    expect(() => desempaquetar(zipSync({ 'proyecto.json': strToU8('{"app":"otra"}') }), () => 'x')).toThrow(ArchivoInvalido)
  })
})
