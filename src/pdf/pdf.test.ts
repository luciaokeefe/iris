import fontkit from '@pdf-lib/fontkit'
import { readFileSync } from 'node:fs'
import { PDFDocument } from 'pdf-lib'
import { describe, expect, it } from 'vitest'
import { FUENTES, fuentePorId } from '../core/fuentes'
import { MM_A_PT } from '../core/hojas'
import { aplicarPlantilla, nuevaPagina, nuevoTexto, type Pagina } from '../core/pagina'
import type { Proyecto } from '../estado/proyecto'
import fanzine8 from '../formatos/fanzine-8'
import { cargadorDeFuentes, dibujarFondo, dibujarTexto } from './dibujar'
import { creditos, notaParaImprenta } from './nota'
import { fotosDelPlan, nombreArchivo, planificar, puntoEnHoja, rectEnHoja, type PiezaTexto } from './plan'
import { pdfDePrueba } from './prueba'

const foto = { id: 'f1', nombre: 'a.jpg', ancho: 4000, alto: 3000 }
const conFoto = (): Pagina => {
  const p = nuevaPagina()
  p.marcos[0].fotoId = 'f1'
  return p
}
const proyecto = (cambios: Partial<Proyecto['impresion']> = {}, paginas?: Pagina[]): Proyecto => ({
  id: 'p',
  nombre: 'Mi fanzine de Ñandú',
  formatoId: 'fanzine-8',
  paginas: paginas ?? Array.from({ length: 8 }, (_, i) => (i < 6 ? conFoto() : nuevaPagina())),
  fotos: [foto],
  impresion: { donde: 'casa', hoja: 'A4', copias: 10, color: true, marcarDobleces: false, ...cambios },
  encuadernacion: { hojasPorCuadernillo: 0, corrimiento: false },
  panoramas: [],
  creado: 0,
  modificado: 0,
})

describe('PDF de prueba', () => {
  it('es una hoja A4 horizontal a escala real', async () => {
    const doc = await PDFDocument.load(await pdfDePrueba(fanzine8))
    expect(doc.getPageCount()).toBe(1)
    const { width, height } = doc.getPage(0).getSize()
    expect(width / MM_A_PT).toBeCloseTo(297, 1)
    expect(height / MM_A_PT).toBeCloseTo(210, 1)
  })
})

describe('PDF de prueba de un libro', () => {
  it('un libro A5 de 16 páginas son 8 caras A4 (4 hojas, frente y dorso)', async () => {
    const { default: libroA5 } = await import('../formatos/libro-a5')
    const doc = await PDFDocument.load(await pdfDePrueba(libroA5, 'A4', 16))
    expect(doc.getPageCount()).toBe(8)
  })

  it('un libro A6 de 16 páginas son 4 caras A4 verticales', async () => {
    const { default: libroA6 } = await import('../formatos/libro-a6')
    const doc = await PDFDocument.load(await pdfDePrueba(libroA6, 'A4', 16))
    expect(doc.getPageCount()).toBe(4)
    const { width, height } = doc.getPage(0).getSize()
    expect(width).toBeLessThan(height)
  })
})

describe('plan de impresión', () => {
  it('ubica las fotos y avisa qué páginas quedan vacías', () => {
    const plan = planificar(proyecto())
    expect(fotosDelPlan(plan)).toHaveLength(6)
    expect(plan.caras[0].vacias.sort()).toEqual([6, 7])
  })

  it('una página con solo texto o solo fondo no cuenta como vacía', () => {
    const paginas = Array.from({ length: 8 }, () => nuevaPagina())
    paginas[0] = aplicarPlantilla(paginas[0], 'solo-texto', 0.7)
    const plan = planificar(proyecto({}, paginas))
    expect(plan.caras[0].vacias).not.toContain(0)
  })

  it('mete las fotos a 300 dpi como máximo', () => {
    for (const p of fotosDelPlan(planificar(proyecto()))) {
      expect(p.px.w).toBe(Math.round((p.destino.w / 25.4) * 300))
    }
  })

  it('en imprenta la foto de la tapa se extiende 3 mm hacia los bordes de afuera', () => {
    const plan = planificar(proyecto({ donde: 'imprenta' }))
    const tapa = fotosDelPlan(plan).find((p) => p.pagina === 0)!
    const lugar = plan.diagrama.caras[0].lugares.find((l) => l.pagina === 0)!
    // La tapa está arriba a la izquierda de la hoja.
    expect(tapa.destino.x).toBeCloseTo(lugar.rect.x - 3)
    expect(tapa.destino.y).toBeCloseTo(lugar.rect.y - 3)
    expect(tapa.destino.w).toBeCloseTo(lugar.rect.w + 3)
    expect(tapa.destino.h).toBeCloseTo(lugar.rect.h + 3)
  })

  it('con margen, la foto no se extiende aunque la página esté en el borde', () => {
    const paginas = Array.from({ length: 8 }, conFoto)
    paginas[0].marcos[0].margen = 10
    const plan = planificar(proyecto({ donde: 'imprenta' }, paginas))
    const tapa = fotosDelPlan(plan).find((p) => p.pagina === 0)!
    const lugar = plan.diagrama.caras[0].lugares.find((l) => l.pagina === 0)!
    expect(tapa.destino.x).toBeGreaterThan(lugar.rect.x)
  })

  it('en una página girada, lo que está arriba a la izquierda de la página queda abajo a la derecha en la hoja', () => {
    const lugar = planificar(proyecto()).diagrama.caras[0].lugares.find((l) => l.pagina === 0)!
    expect(lugar.rotacion).toBe(180)
    const r = rectEnHoja(lugar, { x: 0, y: 0, w: 10, h: 20 })
    expect(r.x + r.w).toBeCloseTo(lugar.rect.x + lugar.rect.w)
    expect(r.y + r.h).toBeCloseTo(lugar.rect.y + lugar.rect.h)
    const p = puntoEnHoja(lugar, 0, 0)
    expect(p).toEqual({ x: lugar.rect.x + lugar.rect.w, y: lugar.rect.y + lugar.rect.h })
  })

  it('arma un nombre de archivo sin acentos ni espacios', () => {
    expect(nombreArchivo(proyecto())).toBe('mi-fanzine-de-nandu_fanzine-8_imprimir.pdf')
  })
})

describe('textos y fondos en el PDF', () => {
  it('las 6 tipografías entran en el PDF con acentos y eñes', async () => {
    const doc = await PDFDocument.create()
    doc.registerFontkit(fontkit)
    const fuente = cargadorDeFuentes(doc, async (id) => readFileSync(`node_modules/@fontsource/${fuentePorId(id).archivo}`))
    const paginas = Array.from({ length: 8 }, () => nuevaPagina())
    FUENTES.forEach((f, i) => paginas[i].textos.push(nuevoTexto({ fuente: f.id, contenido: `Ñandú ¿qué? ¡sí!\nAcción ${f.nombre}` })))
    paginas[0].fondo = '#ef645e'
    const plan = planificar(proyecto({}, paginas))
    const page = doc.addPage([plan.diagrama.ancho * MM_A_PT, plan.diagrama.alto * MM_A_PT])
    for (const p of plan.caras[0].piezas) {
      if (p.tipo === 'fondo') dibujarFondo(page, plan.diagrama.alto, p)
      if (p.tipo === 'texto') dibujarTexto(page, plan.diagrama.alto, p, await fuente(p.texto.fuente))
    }
    const textos = plan.caras[0].piezas.filter((p): p is PiezaTexto => p.tipo === 'texto')
    expect(textos).toHaveLength(6)
    expect(plan.caras[0].piezas.filter((p) => p.tipo === 'fondo')).toHaveLength(1)
    const bytes = await doc.save()
    expect(bytes.length).toBeGreaterThan(10_000)
    expect((await PDFDocument.load(bytes)).getPageCount()).toBe(1)
  })
})

describe('libros en el PDF', () => {
  const libro = (total: number, hojasPorCuadernillo = 0): Proyecto => ({
    ...proyecto({}, Array.from({ length: total }, conFoto)),
    formatoId: 'libro-a5',
    encuadernacion: { hojasPorCuadernillo, corrimiento: false },
  })

  it('un libro A5 de 24 páginas son 6 hojas: 12 caras en orden frente, dorso, frente, dorso…', () => {
    const plan = planificar(libro(24))
    expect(plan.caras).toHaveLength(12)
    expect(plan.caras.map((c) => c.lado).slice(0, 4)).toEqual(['frente', 'dorso', 'frente', 'dorso'])
    expect(fotosDelPlan(plan)).toHaveLength(24)
  })

  it('la nota dice doble faz, volteo por borde corto y cuántos cuadernillos', () => {
    const nota = notaParaImprenta(libro(40, 4))
    expect(nota).toContain('doble faz, volteando por el borde corto')
    expect(nota).toContain('(10 hojas)')
    const c = creditos(libro(40, 4)).find((x) => x.etiqueta === 'Cuadernillos')!
    expect(c.valor).toBe('3 cuadernillos: 4 + 4 + 2 hojas')
  })
})

describe('acordeones en el PDF', () => {
  it('serpentina: una hoja doble faz (2 caras)', () => {
    const p = { ...proyecto({}, Array.from({ length: 16 }, conFoto)), formatoId: 'acordeon-serpentina' }
    expect(planificar(p).caras.map((c) => c.lado)).toEqual(['frente', 'dorso'])
    expect(notaParaImprenta(p)).toContain('doble faz, volteando por el borde corto')
  })

  it('6 tiras: sin nada en el dorso sale a una sola cara; con algo, doble faz', () => {
    const paginas = Array.from({ length: 12 }, (_, i) => (i < 6 ? conFoto() : nuevaPagina()))
    const sinDorso = { ...proyecto({}, paginas), formatoId: 'acordeon-6' }
    expect(planificar(sinDorso).caras).toHaveLength(1)
    expect(notaParaImprenta(sinDorso)).toContain('de un solo lado')
    const conDorso = { ...sinDorso, paginas: paginas.map((pg, i) => (i === 8 ? conFoto() : pg)) }
    expect(planificar(conDorso).caras).toHaveLength(2)
    expect(notaParaImprenta(conDorso)).toContain('doble faz')
  })

  it('panorámica: cada panel lleva su parte de la foto, en orden y a sangre en imprenta', () => {
    const paginas = Array.from({ length: 12 }, () => nuevaPagina())
    const p: Proyecto = {
      ...proyecto({ donde: 'imprenta' }, paginas),
      formatoId: 'acordeon-6',
      fotos: [{ id: 'pan', nombre: 'p.jpg', ancho: 9000, alto: 3000 }],
      panoramas: [{ id: 'x', desde: 1, cantidad: 3, fotoId: 'pan', ajuste: { x: 50, y: 50, zoom: 1 } }],
    }
    const partes = fotosDelPlan(planificar(p)).filter((f) => f.marcoId === 'pano:x').sort((a, b) => a.pagina - b.pagina)
    expect(partes.map((f) => f.pagina)).toEqual([1, 2, 3])
    // Pegadas en la hoja y en la foto.
    expect(partes[1].destino.x).toBeCloseTo(partes[0].destino.x + partes[0].destino.w)
    expect(partes[1].recorte.sx).toBeCloseTo(partes[0].recorte.sx + partes[0].recorte.sw)
    // Arriba y abajo llevan sangrado (los paneles tocan los bordes de la hoja).
    const lugar = planificar(p).diagrama.caras[0].lugares.find((l) => l.pagina === 2)!
    expect(partes[1].destino.y).toBeCloseTo(lugar.rect.y - 3)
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
