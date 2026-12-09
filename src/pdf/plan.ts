import { diagramar, type Diagrama } from '../core/geometria'
import { DPI_EXPORTACION } from '../core/hojas'
import { calcularRecorteConSangrado, dpiEfectivo, type Recorte } from '../core/recorte'
import type { Rect } from '../core/tipos'
import type { Foto, Proyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'

export interface Pieza {
  pagina: number
  /** Dónde va la foto en la hoja, en mm, ya con el sangrado. */
  destino: Rect
  rotacion: 0 | 180
  foto: Foto
  recorte: Recorte
  /** Tamaño en píxeles con el que se mete la foto en el PDF: 300 dpi, sin agrandar la original. */
  px: { w: number; h: number }
  dpi: number
}

export interface PlanCara {
  hoja: number
  lado: 'frente' | 'dorso'
  piezas: Pieza[]
  vacias: number[]
}

export interface Plan {
  diagrama: Diagrama
  caras: PlanCara[]
}

/** Calcula qué se dibuja en cada hoja, sin tocar el navegador. La parte pesada (las fotos) va en exportar.ts. */
export function planificar(p: Proyecto): Plan {
  const formato = buscarFormato(p.formatoId)
  const d = diagramar(formato, p.impresion.hoja, p.impresion.donde, p.paginas.length)
  const caras = d.caras.map((cara) => {
    const piezas: Pieza[] = []
    const vacias: number[] = []
    for (const l of cara.lugares) {
      const pagina = p.paginas[l.pagina]
      const foto = pagina?.fotoId ? p.fotos.find((f) => f.id === pagina.fotoId) : undefined
      if (!foto) {
        vacias.push(l.pagina)
        continue
      }
      const s = l.sangrado
      // El sangrado está medido desde la página; en la hoja se da vuelta si la página está girada.
      const enHoja = l.rotacion === 180 ? { izq: s.der, der: s.izq, arriba: s.abajo, abajo: s.arriba } : s
      const destino = {
        x: l.rect.x - enHoja.izq,
        y: l.rect.y - enHoja.arriba,
        w: l.rect.w + enHoja.izq + enHoja.der,
        h: l.rect.h + enHoja.arriba + enHoja.abajo,
      }
      const recorte = calcularRecorteConSangrado({ w: foto.ancho, h: foto.alto }, { w: l.rect.w, h: l.rect.h }, pagina.ajuste, s)
      const ideal = { w: (destino.w / 25.4) * DPI_EXPORTACION, h: (destino.h / 25.4) * DPI_EXPORTACION }
      const factor = Math.min(1, recorte.sw / ideal.w)
      piezas.push({
        pagina: l.pagina,
        destino,
        rotacion: l.rotacion,
        foto,
        recorte,
        px: { w: Math.max(1, Math.round(ideal.w * factor)), h: Math.max(1, Math.round(ideal.h * factor)) },
        dpi: dpiEfectivo(recorte, { w: destino.w, h: destino.h }),
      })
    }
    return { hoja: cara.hoja, lado: cara.lado, piezas, vacias }
  })
  return { diagrama: d, caras }
}

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')

export function nombreArchivo(p: Proyecto): string {
  const nombre = sinAcentos(p.nombre).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'proyecto'
  return `${nombre}_${p.formatoId}_imprimir.pdf`
}
