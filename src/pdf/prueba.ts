import { PDFDocument, StandardFonts, degrees, rgb } from 'pdf-lib'
import { diagramar } from '../core/geometria'
import { MM_A_PT } from '../core/hojas'
import type { Formato, HojaId } from '../core/tipos'
import { dibujarMarcas } from './marcas'

const pt = (mm: number) => mm * MM_A_PT
const TINTA = rgb(0.137, 0.122, 0.118)
const CORAL = rgb(0.937, 0.392, 0.369)
const ROSA = rgb(0.949, 0.89, 0.882)

/**
 * PDF de prueba: cada panel con su número de página bien grande y una flecha que marca
 * dónde queda la parte de arriba. Sirve para imprimir, doblar y comprobar el orden antes de usar fotos.
 */
export async function pdfDePrueba(formato: Formato, hoja: HojaId = 'A4', paginas = 8, hojasPorCuadernillo = 0): Promise<Uint8Array> {
  const total = formato.totalPaginas(paginas)
  const d = diagramar(formato, hoja, 'casa', total, { hojasPorCuadernillo })
  const doc = await PDFDocument.create()
  doc.setTitle(`Punk Sudoku · prueba · ${formato.nombre}`)
  doc.setCreator('Punk Sudoku')
  const negrita = await doc.embedFont(StandardFonts.HelveticaBold)
  const normal = await doc.embedFont(StandardFonts.Helvetica)

  for (const cara of d.caras) {
    const page = doc.addPage([pt(d.ancho), pt(d.alto)])
    for (const l of cara.lugares) {
      const { x, y: yArriba, w, h } = l.rect
      // Coordenadas PDF: desde abajo a la izquierda.
      const px = pt(x)
      const py = pt(d.alto - yArriba - h)
      const pw = pt(w)
      const ph = pt(h)
      page.drawRectangle({ x: px, y: py, width: pw, height: ph, color: l.pagina === 0 ? ROSA : undefined, borderColor: rgb(0.86, 0.78, 0.77), borderWidth: 0.5 })

      const numero = String(l.pagina + 1)
      const tamano = Math.min(pw, ph) * 0.55
      const anchoNum = negrita.widthOfTextAtSize(numero, tamano)
      const etiqueta = formato.nombrePagina(l.pagina, total).toUpperCase()
      const tamEt = Math.max(7, tamano * 0.13)
      const anchoEt = normal.widthOfTextAtSize(etiqueta, tamEt)

      // Todo se dibuja como si la página estuviera derecha y después se gira 180° alrededor de su centro.
      const cx = px + pw / 2
      const cy = py + ph / 2
      const girar = l.rotacion === 180
      const punto = (dx: number, dy: number) => (girar ? { x: cx - dx, y: cy - dy } : { x: cx + dx, y: cy + dy })
      const rot = degrees(girar ? 180 : 0)

      const pNum = punto(-anchoNum / 2, -tamano * 0.35)
      page.drawText(numero, { x: pNum.x, y: pNum.y, size: tamano, font: negrita, color: TINTA, rotate: rot })
      const pEt = punto(-anchoEt / 2, -tamano * 0.35 - tamEt * 1.8)
      page.drawText(etiqueta, { x: pEt.x, y: pEt.y, size: tamEt, font: normal, color: TINTA, rotate: rot })

      // Flecha hacia arriba de la página.
      const a = Math.min(pw, ph) * 0.06
      const top = ph / 2 - a * 1.2
      const p1 = punto(0, top)
      const p2 = punto(-a, top - a * 1.4)
      const p3 = punto(a, top - a * 1.4)
      page.drawSvgPath(`M ${p1.x} ${-p1.y} L ${p2.x} ${-p2.y} L ${p3.x} ${-p3.y} Z`, { x: 0, y: 0, color: CORAL })
    }
    dibujarMarcas(page, d, { dobleces: true })
    if (formato.dobleFaz) {
      // Etiqueta chica para no mezclar las hojas: "HOJA 2 · DORSO".
      const etiqueta = `HOJA ${cara.hoja + 1} · ${cara.lado === 'frente' ? 'FRENTE' : 'DORSO'}`
      // Arriba a la izquierda; si hay dos pliegos en la hoja, en el espacio libre entre ellos (arriba no
      // entra sin pisar las marcas de corte).
      const [b0, b1] = d.bloques
      const yEtiqueta = b1 ? (b0.y + b0.h + b1.y) / 2 + 1.2 : 10
      const xEtiqueta = b1 ? b0.x : 8
      page.drawText(etiqueta, { x: pt(xEtiqueta), y: pt(d.alto - yEtiqueta), size: 8, font: negrita, color: CORAL })
    }
  }

  return doc.save()
}
