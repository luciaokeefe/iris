import fontkit from '@pdf-lib/fontkit'
import { PDFDocument, rgb, type PDFFont, type PDFPage } from 'pdf-lib'
import { MM_A_PT } from '../core/hojas'
import type { Proyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'
import { guia, TIPOS_IMPRESION, type Dibujo } from '../guia/contenido'
import { ALTO, ANCHO, COLORES, formasDe, type Estilo } from '../guia/dibujos'
import { colorPdf } from './dibujar'
import { creditos, notaParaImprenta } from './nota'

const pt = (mm: number) => mm * MM_A_PT
const A4 = { w: 210, h: 297 }
const MARGEN = 16
const ANCHO_UTIL = A4.w - 2 * MARGEN

const TINTA = colorPdf(COLORES.tinta)
const SUAVE = colorPdf(COLORES.suave)
const CORAL = colorPdf(COLORES.coral)
const LINEA = rgb(0.86, 0.78, 0.77)

/** Corta un texto en renglones que entren en `ancho` (mm). Respeta los saltos de línea que ya tiene. */
export function renglones(texto: string, font: PDFFont, tam: number, ancho: number): string[] {
  const max = pt(ancho)
  const salida: string[] = []
  for (const parrafo of texto.split('\n')) {
    if (!parrafo.trim()) {
      salida.push('')
      continue
    }
    let actual = ''
    for (const palabra of parrafo.split(' ')) {
      const prueba = actual ? `${actual} ${palabra}` : palabra
      if (font.widthOfTextAtSize(prueba, tam) > max && actual) {
        salida.push(actual)
        actual = palabra
      } else actual = prueba
    }
    salida.push(actual)
  }
  return salida
}

/** Escribe con salto de página automático. y va en mm desde arriba. */
class Hoja {
  page!: PDFPage
  y = 0
  numero = 0
  constructor(
    private doc: PDFDocument,
    private normal: PDFFont,
    private pie: string,
  ) {
    this.nueva()
  }

  nueva() {
    this.page = this.doc.addPage([pt(A4.w), pt(A4.h)])
    this.numero++
    this.y = MARGEN
    this.page.drawText(`${this.pie} · ${this.numero}`, { x: pt(MARGEN), y: pt(8), size: 7, font: this.normal, color: SUAVE })
  }

  /** Asegura `alto` mm libres; si no hay, pasa a una hoja nueva. */
  lugar(alto: number) {
    if (this.y + alto > A4.h - MARGEN) this.nueva()
  }

  texto(t: string, font: PDFFont, tam: number, opciones: { x?: number; ancho?: number; color?: ReturnType<typeof rgb>; interlinea?: number } = {}) {
    const x = opciones.x ?? MARGEN
    const lineas = renglones(t, font, tam, opciones.ancho ?? ANCHO_UTIL)
    const alto = (tam / MM_A_PT) * (opciones.interlinea ?? 1.35)
    for (const l of lineas) {
      this.lugar(alto)
      this.y += alto
      if (l) this.page.drawText(l, { x: pt(x), y: pt(A4.h - this.y + alto * 0.25), size: tam, font, color: opciones.color ?? TINTA })
    }
  }

  espacio(mm: number) {
    this.y += mm
  }
}

/** Dibuja un esquema del instructivo en (x, y) mm desde arriba a la izquierda, con `ancho` mm. */
export function dibujarEsquema(page: PDFPage, dibujo: Dibujo, x: number, y: number, ancho: number, font: PDFFont) {
  const k = ancho / ANCHO
  const alto = ALTO * k
  page.drawRectangle({ x: pt(x), y: pt(A4.h - y - alto), width: pt(ancho), height: pt(alto), color: rgb(1, 1, 1), borderColor: LINEA, borderWidth: 0.5 })
  const X = (v: number) => pt(x + v * k)
  const Y = (v: number) => pt(A4.h - y - v * k)
  const trazo = (e: Estilo) => {
    switch (e) {
      case 'corte':
        return { color: CORAL, ancho: 1.2 }
      case 'flecha':
        return { color: CORAL, ancho: 0.6 }
      case 'hilo':
      case 'hilo-adentro':
        return { color: CORAL, ancho: 0.8, dash: e === 'hilo-adentro' ? [1.6, 1] : undefined }
      case 'doblez':
        return { color: colorPdf(COLORES.doblez), ancho: 0.4, dash: [1.5, 1.2] }
      default:
        return { color: TINTA, ancho: e === 'tinta' ? 0.5 : 0.4 }
    }
  }
  for (const f of formasDe(dibujo)) {
    const s = trazo(f.estilo)
    if (f.t === 'rect') {
      const relleno = f.estilo === 'papel' ? rgb(1, 1, 1) : f.estilo === 'papel-rosa' ? colorPdf(COLORES.rosa) : f.estilo === 'agujero' ? TINTA : undefined
      const borde = f.estilo === 'agujero' ? undefined : s.color
      page.drawRectangle({ x: X(f.x), y: Y(f.y + f.h), width: pt(f.w * k), height: pt(f.h * k), color: relleno, borderColor: borde, borderWidth: borde ? pt(s.ancho * k) : 0 })
    } else if (f.t === 'linea') {
      page.drawLine({ start: { x: X(f.x1), y: Y(f.y1) }, end: { x: X(f.x2), y: Y(f.y2) }, thickness: pt(s.ancho * k), color: s.color, dashArray: s.dash?.map((v) => pt(v * k)) })
    } else if (f.t === 'circulo') {
      page.drawCircle({ x: X(f.cx), y: Y(f.cy), size: pt(f.r * k), color: TINTA })
    } else if (f.t === 'path') {
      const cerrado = f.d.trim().endsWith('Z')
      const relleno = cerrado && f.estilo === 'flecha' ? CORAL : f.estilo === 'papel' ? rgb(1, 1, 1) : undefined
      page.drawSvgPath(f.d, {
        x: pt(x),
        y: pt(A4.h - y),
        scale: k * MM_A_PT,
        color: relleno,
        borderColor: s.color,
        borderWidth: s.ancho,
        borderDashArray: s.dash,
      })
    } else if (f.t === 'texto') {
      const tam = pt(f.tam * k)
      const w = font.widthOfTextAtSize(f.texto, tam)
      const dx = f.anchor === 'middle' ? -w / 2 : f.anchor === 'end' ? -w : 0
      page.drawText(f.texto, { x: X(f.x) + dx, y: Y(f.y), size: tam, font, color: f.estilo === 'texto' ? TINTA : SUAVE })
    }
  }
}

/**
 * PDF del instructivo: qué pedirle a la imprenta (con el mensaje listo), materiales y cómo armarlo
 * paso a paso con sus esquemas. `leer` trae la tipografía (en el navegador o en los tests).
 */
export async function pdfInstructivo(p: Proyecto, leer?: (peso: 400 | 500) => Promise<ArrayBuffer | Uint8Array>): Promise<Uint8Array> {
  const lector = leer ?? (await import('./fuentes-web')).leerJostWeb
  const f = buscarFormato(p.formatoId)
  const g = guia(p)
  const doc = await PDFDocument.create()
  doc.registerFontkit(fontkit)
  doc.setTitle(`${p.nombre} · Instructivo`)
  doc.setCreator('Punk Sudoku')
  const normal = await doc.embedFont(await lector(400), { subset: true })
  const media = await doc.embedFont(await lector(500), { subset: true })
  const h = new Hoja(doc, normal, `Punk Sudoku · ${p.nombre}`)

  // Encabezado
  h.texto('PUNK SUDOKU', normal, 9, { color: CORAL })
  h.espacio(2)
  h.texto(p.nombre, media, 20)
  h.texto(`${f.nombre} · páginas de ${g.medidaFinal}`, normal, 11, { color: SUAVE })
  h.espacio(8)

  // 1. Imprenta
  h.texto('1. Qué pedirle a la imprenta', media, 13)
  h.espacio(2)
  for (const c of creditos(p)) {
    const antes = h.y
    h.texto(c.etiqueta, normal, 9.5, { color: SUAVE, ancho: 28 })
    const y1 = h.y
    h.y = antes
    h.texto(c.valor, normal, 9.5, { x: MARGEN + 30, ancho: ANCHO_UTIL - 30 })
    h.y = Math.max(h.y, y1)
  }
  h.espacio(5)
  h.texto('Mensaje listo para mandar (por ejemplo, por WhatsApp):', media, 10)
  h.espacio(1.5)
  h.texto(notaParaImprenta(p), normal, 9.5, { x: MARGEN + 4, ancho: ANCHO_UTIL - 8, interlinea: 1.4 })
  h.espacio(5)
  h.texto('Tipo de impresión', media, 10)
  h.texto(g.recomendacion, normal, 9.5, { color: SUAVE })
  h.espacio(1)
  for (const t of TIPOS_IMPRESION) {
    h.texto(`${t.nombre}${p.impresion.tipo === t.id ? ' (la elegida)' : ''}`, media, 9.5)
    h.texto(`A favor: ${t.pros} En contra: ${t.contras}`, normal, 9, { color: SUAVE, x: MARGEN + 4, ancho: ANCHO_UTIL - 4 })
    h.espacio(1)
  }
  h.espacio(4)
  h.texto('Papel', media, 10)
  h.texto(`${g.papel.detalle}${g.papel.tapa ? ` Tapa: ${g.papel.tapa.toLowerCase()}.` : ''}`, normal, 9.5)

  // 2. Materiales y 3. Armado, en hoja nueva
  h.nueva()
  h.texto('2. Vas a necesitar', media, 13)
  h.espacio(2)
  for (const m of g.materiales) h.texto(`•  ${m}`, normal, 10, { x: MARGEN + 2, ancho: ANCHO_UTIL - 2 })
  h.espacio(8)
  h.texto('3. Cómo armarlo', media, 13)
  h.espacio(3)

  const anchoDibujo = 58
  const altoDibujo = (ALTO / ANCHO) * anchoDibujo
  const anchoTexto = ANCHO_UTIL - anchoDibujo - 6
  g.pasos.forEach((paso, i) => {
    // Calcular el alto del paso para no partirlo entre dos hojas.
    const lineas = renglones(paso.texto, normal, 9.5, anchoTexto).length
    const altoTexto = 6 + lineas * (9.5 / MM_A_PT) * 1.35
    h.lugar(Math.max(altoTexto, paso.dibujo ? altoDibujo : 0) + 6)
    const inicio = h.y
    h.texto(`${i + 1}. ${paso.titulo}`, media, 11, { ancho: anchoTexto })
    h.espacio(1)
    h.texto(paso.texto, normal, 9.5, { ancho: anchoTexto, color: SUAVE })
    if (paso.dibujo) dibujarEsquema(h.page, paso.dibujo, MARGEN + anchoTexto + 6, inicio + 1, anchoDibujo, normal)
    h.y = Math.max(h.y, paso.dibujo ? inicio + altoDibujo + 1 : h.y) + 6
  })

  return doc.save({ useObjectStreams: true })
}
