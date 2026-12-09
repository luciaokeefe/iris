import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { MM_A_PT } from '../core/hojas'
import type { Proyecto } from '../estado/proyecto'
import fanzine8 from '../formatos/fanzine-8'
import { creditos, notaParaImprenta } from './nota'
import { nombreArchivo, planificar } from './plan'
import { pdfDePrueba } from './prueba'

const foto = { id: 'f1', nombre: 'a.jpg', ancho: 4000, alto: 3000 }
const proyecto = (cambios: Partial<Proyecto['impresion']> = {}): Proyecto => ({
  id: 'p',
  nombre: 'Mi fanzine de Ñandú',
  formatoId: 'fanzine-8',
  paginas: Array.from({ length: 8 }, (_, i) => ({ id: `pg${i}`, fotoId: i < 6 ? 'f1' : null, ajuste: { x: 50, y: 50, zoom: 1 } })),
  fotos: [foto],
  impresion: { donde: 'casa', hoja: 'A4', copias: 10, color: true, marcarDobleces: false, ...cambios },
  creado: 0,
  modificado: 0,
})

describe('PDF de prueba', () => {
  it('es una hoja A4 horizontal a escala real', async () => {
    const bytes = await pdfDePrueba(fanzine8)
    const doc = await PDFDocument.load(bytes)
    expect(doc.getPageCount()).toBe(1)
    const { width, height } = doc.getPage(0).getSize()
    expect(width / MM_A_PT).toBeCloseTo(297, 1)
    expect(height / MM_A_PT).toBeCloseTo(210, 1)
  })
})

describe('plan de impresión', () => {
  it('ubica las fotos y avisa qué páginas quedan vacías', () => {
    const plan = planificar(proyecto())
    expect(plan.caras).toHaveLength(1)
    expect(plan.caras[0].piezas).toHaveLength(6)
    expect(plan.caras[0].vacias.sort()).toEqual([6, 7])
  })

  it('mete las fotos a 300 dpi como máximo', () => {
    const plan = planificar(proyecto())
    for (const p of plan.caras[0].piezas) {
      expect(p.px.w).toBe(Math.round((p.destino.w / 25.4) * 300))
    }
  })

  it('en imprenta la foto de la tapa se extiende 3 mm hacia los bordes de afuera', () => {
    const plan = planificar(proyecto({ donde: 'imprenta' }))
    const tapa = plan.caras[0].piezas.find((p) => p.pagina === 0)!
    const lugar = plan.diagrama.caras[0].lugares.find((l) => l.pagina === 0)!
    // La tapa está arriba a la izquierda de la hoja.
    expect(tapa.destino.x).toBeCloseTo(lugar.rect.x - 3)
    expect(tapa.destino.y).toBeCloseTo(lugar.rect.y - 3)
    expect(tapa.destino.w).toBeCloseTo(lugar.rect.w + 3)
    expect(tapa.destino.h).toBeCloseTo(lugar.rect.h + 3)
  })

  it('arma un nombre de archivo sin acentos ni espacios', () => {
    expect(nombreArchivo(proyecto())).toBe('mi-fanzine-de-nandu_fanzine-8_imprimir.pdf')
  })
})

describe('nota para la imprenta', () => {
  it('trae los datos del proyecto', () => {
    const nota = notaParaImprenta(proyecto())
    expect(nota).toContain('Hoja A4')
    expect(nota).toContain('100%')
    expect(nota).toContain('Copias: 10')
    expect(nota).not.toContain('marcas de corte')
    expect(notaParaImprenta(proyecto({ donde: 'imprenta' }))).toContain('marcas de corte')
  })

  it('los créditos dicen la medida real de las páginas', () => {
    const paginas = creditos(proyecto()).find((c) => c.etiqueta === 'Páginas')!
    expect(paginas.valor).toBe('8 de 7,4 × 10,5 cm')
  })
})
