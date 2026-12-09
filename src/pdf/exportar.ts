import { PDFDocument } from 'pdf-lib'
import { MM_A_PT } from '../core/hojas'
import { leerFoto } from '../estado/almacen'
import type { Proyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'
import { dibujarMarcas } from './marcas'
import { planificar, type Pieza } from './plan'

const pt = (mm: number) => mm * MM_A_PT

async function recortarFoto(pieza: Pieza, cache: Map<string, ImageBitmap>): Promise<Uint8Array> {
  let bmp = cache.get(pieza.foto.id)
  if (!bmp) {
    bmp = await createImageBitmap(await leerFoto(pieza.foto.id))
    cache.set(pieza.foto.id, bmp)
  }
  const { w, h } = pieza.px
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.imageSmoothingQuality = 'high'
  if (pieza.rotacion === 180) {
    ctx.translate(w, h)
    ctx.rotate(Math.PI)
  }
  const r = pieza.recorte
  ctx.drawImage(bmp, r.sx, r.sy, r.sw, r.sh, 0, 0, w, h)
  const blob = await new Promise<Blob>((ok, mal) =>
    canvas.toBlob((b) => (b ? ok(b) : mal(new Error('No se pudo preparar una foto'))), 'image/jpeg', 0.9),
  )
  canvas.width = canvas.height = 0
  return new Uint8Array(await blob.arrayBuffer())
}

/** Arma el PDF listo para imprimir, a escala real, con cada foto a 300 dpi. */
export async function exportarPdf(p: Proyecto, alAvanzar?: (hechas: number, total: number) => void): Promise<Uint8Array> {
  const plan = planificar(p)
  const d = plan.diagrama
  const formato = buscarFormato(p.formatoId)
  const doc = await PDFDocument.create()
  doc.setTitle(`${p.nombre} · ${formato.nombre}`)
  doc.setCreator('Iris')
  doc.setProducer('Iris')

  const total = plan.caras.reduce((n, c) => n + c.piezas.length, 0)
  let hechas = 0
  const cache = new Map<string, ImageBitmap>()

  for (const cara of plan.caras) {
    const page = doc.addPage([pt(d.ancho), pt(d.alto)])
    for (const pieza of cara.piezas) {
      const jpg = await doc.embedJpg(await recortarFoto(pieza, cache))
      const { x, y, w, h } = pieza.destino
      page.drawImage(jpg, { x: pt(x), y: pt(d.alto - y - h), width: pt(w), height: pt(h) })
      alAvanzar?.(++hechas, total)
    }
    dibujarMarcas(page, d, { dobleces: p.impresion.marcarDobleces })
  }
  cache.forEach((b) => b.close())
  return doc.save({ useObjectStreams: true })
}
