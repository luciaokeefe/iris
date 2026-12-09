import { degrees, rgb, type PDFDocument, type PDFFont, type PDFPage } from 'pdf-lib'
import type { FuenteId } from '../core/fuentes'
import { MM_A_PT } from '../core/hojas'
import { puntoEnHoja, type PiezaFondo, type PiezaTexto } from './plan'

const pt = (mm: number) => mm * MM_A_PT

export function colorPdf(hex: string) {
  const h = hex.replace('#', '')
  const n = parseInt(h.length === 3 ? [...h].map((c) => c + c).join('') : h, 16)
  return rgb(((n >> 16) & 255) / 255, ((n >> 8) & 255) / 255, (n & 255) / 255)
}

export function dibujarFondo(page: PDFPage, altoHoja: number, f: PiezaFondo) {
  const { x, y, w, h } = f.destino
  page.drawRectangle({ x: pt(x), y: pt(altoHoja - y - h), width: pt(w), height: pt(h), color: colorPdf(f.color) })
}

export function dibujarTexto(page: PDFPage, altoHoja: number, t: PiezaTexto, font: PDFFont) {
  const size = pt(t.tamanoMm)
  for (const linea of t.lineas) {
    if (!linea.texto) continue
    const anchoMm = font.widthOfTextAtSize(linea.texto, size) / MM_A_PT
    const inicio = t.texto.alineacion === 'izq' ? linea.x : t.texto.alineacion === 'der' ? linea.x - anchoMm : linea.x - anchoMm / 2
    const p = puntoEnHoja(t.lugar, inicio, linea.base)
    page.drawText(linea.texto, {
      x: pt(p.x),
      y: pt(altoHoja - p.y),
      size,
      font,
      color: colorPdf(t.texto.color),
      rotate: degrees(t.lugar.rotacion),
    })
  }
}

/** Mete cada tipografía una sola vez en el PDF. `leer` trae los bytes (en el navegador o en los tests). */
export function cargadorDeFuentes(doc: PDFDocument, leer: (id: FuenteId) => Promise<Uint8Array | ArrayBuffer>) {
  const cache = new Map<FuenteId, Promise<PDFFont>>()
  return (id: FuenteId) => {
    let f = cache.get(id)
    if (!f) {
      // Los archivos son WOFF: pdf-lib no puede copiarlos tal cual, así que arma una fuente nueva
      // solo con las letras que se usan (subset). Eso además deja el PDF más liviano.
      f = leer(id).then((bytes) => doc.embedFont(bytes, { subset: true }))
      cache.set(id, f)
    }
    return f
  }
}
