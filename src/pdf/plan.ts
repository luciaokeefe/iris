import type { Diagrama, Lugar } from '../core/geometria'
import { DPI_EXPORTACION } from '../core/hojas'
import { FONDO_BLANCO, maquetarTexto, paginaVacia, sangradoDeMarco, ubicarMarco, type LineaTexto, type Texto } from '../core/pagina'
import { calcularRecorteConSangrado, dpiEfectivo, type Recorte } from '../core/recorte'
import type { Rect } from '../core/tipos'
import { recorteDeTramo, tramoDe } from '../core/panorama'
import { diagramaDe, type Foto, type Proyecto } from '../estado/proyecto'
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

/** Una página está vacía si no tiene fotos ni textos, ni es parte de una panorámica con foto. */
export function paginaVaciaEn(p: Proyecto, i: number): boolean {
  const pagina = p.paginas[i]
  if (!pagina) return true
  return paginaVacia(pagina) && !tramoDe(p.panoramas, i)?.panorama.fotoId
}

/** En formatos de dorso opcional (acordeón de 6 tiras): el dorso se imprime solo si tiene algo. */
export function imprimeDorso(p: Proyecto): boolean {
  const f = buscarFormato(p.formatoId)
  if (!f.dobleFaz) return false
  if (!f.dorsoOpcional) return true
  const d = diagramaDe(p)
  return d.caras.some((c) => c.lado === 'dorso' && c.lugares.some((l) => !paginaVaciaEn(p, l.pagina)))
}

function pieza(l: Lugar, pagina: number, marcoId: string, foto: Foto, enPagina: Rect, recorte: Recorte): PiezaFoto {
  const destino = rectEnHoja(l, enPagina)
  const ideal = { w: (destino.w / 25.4) * DPI_EXPORTACION, h: (destino.h / 25.4) * DPI_EXPORTACION }
  const factor = Math.min(1, recorte.sw / ideal.w)
  return {
    tipo: 'foto',
    pagina,
    marcoId,
    destino,
    rotacion: l.rotacion,
    foto,
    recorte,
    px: { w: Math.max(1, Math.round(ideal.w * factor)), h: Math.max(1, Math.round(ideal.h * factor)) },
    dpi: dpiEfectivo(recorte, { w: destino.w, h: destino.h }),
  }
}

/** Calcula qué se dibuja en cada hoja, sin tocar el navegador. La parte pesada (las fotos) va en exportar.ts. */
export function planificar(p: Proyecto): Plan {
  const d = diagramaDe(p)
  const pw = d.pagina.ancho
  const ph = d.pagina.alto
  const lugarDe = new Map(d.caras.flatMap((c) => c.lugares.map((l) => [l.pagina, l] as const)))
  const dorso = imprimeDorso(p)
  const caras = d.caras
    .filter((cara) => cara.lado === 'frente' || dorso)
    .map((cara) => {
    const piezas: Pieza[] = []
    const vacias: number[] = []
    for (const l of cara.lugares) {
      const pagina = p.paginas[l.pagina]
      if (paginaVaciaEn(p, l.pagina)) vacias.push(l.pagina)
      if (!pagina) continue
      const s = l.sangrado
      const tramo = tramoDe(p.panoramas, l.pagina)

      if (pagina.fondo.toLowerCase() !== FONDO_BLANCO && !tramo) {
        const conSangrado = { x: -s.izq, y: -s.arriba, w: pw + s.izq + s.der, h: ph + s.arriba + s.abajo }
        piezas.push({ tipo: 'fondo', pagina: l.pagina, destino: rectEnHoja(l, conSangrado), color: pagina.fondo })
      }

      // Página que es parte de una panorámica: en vez de sus marcos, va su parte de la foto, a sangre.
      if (tramo) {
        const foto = tramo.panorama.fotoId ? p.fotos.find((f) => f.id === tramo.panorama.fotoId) : undefined
        if (foto) {
          const { desde, cantidad } = tramo.panorama
          const sTotal = { izq: lugarDe.get(desde)?.sangrado.izq ?? 0, der: lugarDe.get(desde + cantidad - 1)?.sangrado.der ?? 0, arriba: s.arriba, abajo: s.abajo }
          const sx = { izq: tramo.indice === 0 ? sTotal.izq : 0, der: tramo.indice === cantidad - 1 ? sTotal.der : 0 }
          const enPagina = { x: -sx.izq, y: -s.arriba, w: pw + sx.izq + sx.der, h: ph + s.arriba + s.abajo }
          const recorte = recorteDeTramo({ w: foto.ancho, h: foto.alto }, pw, ph, tramo, sTotal)
          piezas.push(pieza(l, l.pagina, `pano:${tramo.panorama.id}`, foto, enPagina, recorte))
        }
      }

      for (const marco of tramo ? [] : pagina.marcos) {
        const foto = marco.fotoId ? p.fotos.find((f) => f.id === marco.fotoId) : undefined
        if (!foto) continue
        const u = ubicarMarco(marco, pw, ph)
        const sm = sangradoDeMarco(u, s)
        const enPagina = { x: u.rect.x - sm.izq, y: u.rect.y - sm.arriba, w: u.rect.w + sm.izq + sm.der, h: u.rect.h + sm.arriba + sm.abajo }
        const recorte = calcularRecorteConSangrado({ w: foto.ancho, h: foto.alto }, { w: u.rect.w, h: u.rect.h }, marco.ajuste, sm)
        piezas.push(pieza(l, l.pagina, marco.id, foto, enPagina, recorte))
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
