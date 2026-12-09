import { diagramar, type Diagrama, type Lugar } from '../core/geometria'
import { DPI_EXPORTACION } from '../core/hojas'
import { FONDO_BLANCO, maquetarTexto, paginaVacia, sangradoDeMarco, ubicarMarco, type LineaTexto, type Texto } from '../core/pagina'
import { calcularRecorteConSangrado, dpiEfectivo, type Recorte } from '../core/recorte'
import type { Rect } from '../core/tipos'
import type { Foto, Proyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'

export interface PiezaFondo {
  tipo: 'fondo'
  pagina: number
  destino: Rect
  color: string
}

export interface PiezaFoto {
  tipo: 'foto'
  pagina: number
  marcoId: string
  /** Dónde va la foto en la hoja, en mm, ya con el sangrado. */
  destino: Rect
  rotacion: 0 | 180
  foto: Foto
  recorte: Recorte
  /** Tamaño en píxeles con el que se mete la foto en el PDF: 300 dpi, sin agrandar la original. */
  px: { w: number; h: number }
  dpi: number
}

export interface PiezaTexto {
  tipo: 'texto'
  pagina: number
  texto: Texto
  tamanoMm: number
  /** Renglones en mm dentro de la página (sin girar). Usar puntoEnHoja para pasarlos a la hoja. */
  lineas: LineaTexto[]
  lugar: Lugar
}

export type Pieza = PiezaFondo | PiezaFoto | PiezaTexto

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

/** Pasa un rectángulo de la página a la hoja, teniendo en cuenta si la página va girada. */
export function rectEnHoja(l: Lugar, r: Rect): Rect {
  if (l.rotacion === 0) return { x: l.rect.x + r.x, y: l.rect.y + r.y, w: r.w, h: r.h }
  return { x: l.rect.x + l.rect.w - r.x - r.w, y: l.rect.y + l.rect.h - r.y - r.h, w: r.w, h: r.h }
}

export function puntoEnHoja(l: Lugar, x: number, y: number): { x: number; y: number } {
  return l.rotacion === 0 ? { x: l.rect.x + x, y: l.rect.y + y } : { x: l.rect.x + l.rect.w - x, y: l.rect.y + l.rect.h - y }
}

/** Calcula qué se dibuja en cada hoja, sin tocar el navegador. La parte pesada (las fotos) va en exportar.ts. */
export function planificar(p: Proyecto): Plan {
  const formato = buscarFormato(p.formatoId)
  const d = diagramar(formato, p.impresion.hoja, p.impresion.donde, p.paginas.length)
  const pw = d.pagina.ancho
  const ph = d.pagina.alto
  const caras = d.caras.map((cara) => {
    const piezas: Pieza[] = []
    const vacias: number[] = []
    for (const l of cara.lugares) {
      const pagina = p.paginas[l.pagina]
      if (!pagina || paginaVacia(pagina)) vacias.push(l.pagina)
      if (!pagina) continue
      const s = l.sangrado

      if (pagina.fondo.toLowerCase() !== FONDO_BLANCO) {
        const conSangrado = { x: -s.izq, y: -s.arriba, w: pw + s.izq + s.der, h: ph + s.arriba + s.abajo }
        piezas.push({ tipo: 'fondo', pagina: l.pagina, destino: rectEnHoja(l, conSangrado), color: pagina.fondo })
      }

      for (const marco of pagina.marcos) {
        const foto = marco.fotoId ? p.fotos.find((f) => f.id === marco.fotoId) : undefined
        if (!foto) continue
        const u = ubicarMarco(marco, pw, ph)
        const sm = sangradoDeMarco(u, s)
        const enPagina = { x: u.rect.x - sm.izq, y: u.rect.y - sm.arriba, w: u.rect.w + sm.izq + sm.der, h: u.rect.h + sm.arriba + sm.abajo }
        const destino = rectEnHoja(l, enPagina)
        const recorte = calcularRecorteConSangrado({ w: foto.ancho, h: foto.alto }, { w: u.rect.w, h: u.rect.h }, marco.ajuste, sm)
        const ideal = { w: (destino.w / 25.4) * DPI_EXPORTACION, h: (destino.h / 25.4) * DPI_EXPORTACION }
        const factor = Math.min(1, recorte.sw / ideal.w)
        piezas.push({
          tipo: 'foto',
          pagina: l.pagina,
          marcoId: marco.id,
          destino,
          rotacion: l.rotacion,
          foto,
          recorte,
          px: { w: Math.max(1, Math.round(ideal.w * factor)), h: Math.max(1, Math.round(ideal.h * factor)) },
          dpi: dpiEfectivo(recorte, { w: destino.w, h: destino.h }),
        })
      }

      for (const t of pagina.textos) {
        if (!t.contenido.trim()) continue
        const m = maquetarTexto(t, pw, ph)
        piezas.push({ tipo: 'texto', pagina: l.pagina, texto: t, tamanoMm: m.tamanoMm, lineas: m.lineas, lugar: l })
      }
    }
    return { hoja: cara.hoja, lado: cara.lado, piezas, vacias }
  })
  return { diagrama: d, caras }
}

export const fotosDelPlan = (plan: Plan) => plan.caras.flatMap((c) => c.piezas).filter((x): x is PiezaFoto => x.tipo === 'foto')

const sinAcentos = (s: string) => s.normalize('NFD').replace(/[̀-ͯ]/g, '')

export function nombreArchivo(p: Proyecto): string {
  const nombre = sinAcentos(p.nombre).toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '') || 'proyecto'
  return `${nombre}_${p.formatoId}_imprimir.pdf`
}
