import { diagramar, medidaCm } from '../core/geometria'
import { HOJAS } from '../core/hojas'
import type { Proyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'
import { nombreArchivo } from './plan'

export interface Credito {
  etiqueta: string
  valor: string
}

/** Los datos de impresión en formato "créditos": etiqueta a la izquierda, valor a la derecha. */
export function creditos(p: Proyecto): Credito[] {
  const f = buscarFormato(p.formatoId)
  const d = diagramar(f, p.impresion.hoja, p.impresion.donde, p.paginas.length)
  const hoja = HOJAS[p.impresion.hoja].nombre
  const faz = f.dobleFaz ? `Doble faz, volteo por borde ${f.volteo ?? 'corto'}` : 'Simple faz (una sola cara)'
  return [
    { etiqueta: 'Hoja', valor: `${hoja}${d.hojas > 1 ? ` · ${d.hojas} hojas` : ''}` },
    { etiqueta: 'Páginas', valor: `${p.paginas.length} de ${medidaCm(d.pagina.ancho, d.pagina.alto)}` },
    { etiqueta: 'Faz', valor: faz },
    { etiqueta: 'Escala', valor: 'Al 100%, sin ajustar a la página' },
    { etiqueta: 'Tinta', valor: p.impresion.color ? 'Color' : 'Blanco y negro' },
    { etiqueta: 'Papel', valor: f.papel.recomendado },
    { etiqueta: 'Copias', valor: String(p.impresion.copias) },
    {
      etiqueta: 'Armado',
      valor: p.impresion.donde === 'imprenta' ? 'Cortar por las marcas; el resto lo hago yo' : `${f.cortes} corte, ${f.dobleces} dobleces`,
    },
  ]
}

/** Mensaje listo para mandar por WhatsApp a la imprenta. */
export function notaParaImprenta(p: Proyecto): string {
  const f = buscarFormato(p.formatoId)
  const d = diagramar(f, p.impresion.hoja, p.impresion.donde, p.paginas.length)
  const hoja = HOJAS[p.impresion.hoja].nombre
  const lineas = [
    '¡Hola! Quiero imprimir esto:',
    '',
    `• Archivo: ${nombreArchivo(p)}`,
    `• Hoja ${hoja}${d.hojas > 1 ? ` (${d.hojas} hojas)` : ''}, ${f.dobleFaz ? `doble faz, volteando por el borde ${f.volteo ?? 'corto'}` : 'de un solo lado'}`,
    '• Imprimir al 100%, sin ajustar a la página',
    `• ${p.impresion.color ? 'Color' : 'Blanco y negro'}`,
    `• Papel: ${f.papel.recomendado.toLowerCase()}`,
    `• Copias: ${p.impresion.copias}`,
  ]
  if (p.impresion.donde === 'imprenta') {
    lineas.push(`• Tiene marcas de corte: cortar por las marcas (queda de ${medidaCm(d.area.w, d.area.h)}). Los dobleces los hago yo.`)
  }
  lineas.push('', '¡Gracias!')
  return lineas.join('\n')
}
