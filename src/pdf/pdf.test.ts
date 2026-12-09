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

describe('foto a doble página en el PDF', () => {
  const conDoble = (formatoId: string, total: number, desde: number, donde: 'casa' | 'imprenta' = 'casa'): Proyecto => ({
    ...proyecto({ donde }, Array.from({ length: total }, () => nuevaPagina())),
    formatoId,
    fotos: [{ id: 'd', nombre: 'd.jpg', ancho: 6000, alto: 3000 }],
    panoramas: [{ id: 'x', desde, cantidad: 2, fotoId: 'd', ajuste: { x: 50, y: 50, zoom: 1 } }],
  })
  const mitades = (p: Proyecto) =>
    fotosDelPlan(planificar(p))
      .filter((f) => f.marcoId === 'pano:x')
      .sort((a, b) => a.pagina - b.pagina)

  it('fanzine de 8, páginas 6 y 7: van en la fila de arriba (dadas vuelta) y las mitades siguen pegadas en la foto', () => {
    const [izq, der] = mitades(conDoble('fanzine-8', 8, 5))
    expect([izq.pagina, der.pagina]).toEqual([5, 6])
    expect(izq.rotacion).toBe(180)
    expect(der.rotacion).toBe(180)
    // En la foto: la mitad derecha empieza donde termina la izquierda.
    expect(der.recorte.sx).toBeCloseTo(izq.recorte.sx + izq.recorte.sw)
    // En la hoja (dadas vuelta): la página 6 queda a la derecha de la 7.
    expect(izq.destino.x).toBeGreaterThan(der.destino.x)
  })

  it('libro A5 de 16 páginas, páginas 4 y 5: quedan en hojas distintas, cada mitad en la suya', () => {
    const p = conDoble('libro-a5', 16, 3)
    const plan = planificar(p)
    const hojaDe = (pagina: number) => plan.caras.findIndex((c) => c.piezas.some((x) => x.tipo === 'foto' && x.pagina === pagina))
    expect(hojaDe(3)).not.toBe(hojaDe(4))
    const [izq, der] = mitades(p)
    expect(der.recorte.sx).toBeCloseTo(izq.recorte.sx + izq.recorte.sw)
  })

  it('en un formato de medida fija, el lomo no lleva sangrado y el borde de afuera sí', () => {
    const [izq, der] = mitades(conDoble('fanzine-115x17', 8, 1))
    // Mitad izquierda (página 2): sangrado a la izquierda, arriba y abajo; nada del lado del lomo.
    expect(izq.destino.w).toBeCloseTo(115 + 3)
    expect(der.destino.w).toBeCloseTo(115 + 3)
    expect(izq.destino.h).toBeCloseTo(170 + 6)
  })

  it('las páginas de una doble página con foto no cuentan como vacías', () => {
    const plan = planificar(conDoble('fanzine-8', 8, 1))
    const vacias = plan.caras.flatMap((c) => c.vacias)
    expect(vacias).not.toContain(1)
    expect(vacias).not.toContain(2)
  })
})

describe('nota para la imprenta: más datos', () => {
  const libro = (cambios: Partial<Proyecto['impresion']> = {}): Proyecto => ({
    ...proyecto(cambios, Array.from({ length: 24 }, () => nuevaPagina())),
    formatoId: 'libro-a5',
  })

  it('dice las hojas por ejemplar y en total, y la medida final', () => {
    const nota = notaParaImprenta(libro({ copias: 10 }))
    expect(nota).toContain('Copias: 10 (6 hojas por ejemplar, 60 en total)')
    expect(nota).toContain('Medida final de cada página: 14,8 × 21 cm')
  })

  it('con tapa gruesa pide la hoja 1 en 250 g', () => {
    expect(notaParaImprenta(libro({ tapaGruesa: true }))).toContain('la hoja 1 (frente y dorso: tapa y contratapa) en ilustración 250 g')
  })

  it('incluye el tipo de impresión elegido', () => {
    expect(notaParaImprenta(libro({ tipo: 'digital' }))).toContain('impresión digital')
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

describe('instructivo en PDF', () => {
  const leer = async (peso: 400 | 500) => readFileSync(`node_modules/@fontsource/jost/files/jost-latin-${peso}-normal.woff`)

  it.each(['fanzine-8', 'libro-a5', 'libro-a6', 'fanzine-85x12', 'fanzine-115x17'])('%s: se arma con al menos 2 hojas A4', async (formatoId) => {
    const { pdfInstructivo } = await import('./instructivo')
    const total = formatoId === 'fanzine-8' ? 8 : 24
    const p: Proyecto = { ...proyecto({}, Array.from({ length: total }, () => nuevaPagina())), formatoId }
    const doc = await PDFDocument.load(await pdfInstructivo(p, leer))
    expect(doc.getPageCount()).toBeGreaterThanOrEqual(2)
    const { width, height } = doc.getPage(0).getSize()
    expect(Math.round(width / MM_A_PT)).toBe(210)
    expect(Math.round(height / MM_A_PT)).toBe(297)
  })
})
