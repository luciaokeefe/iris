import { repartirCuadernillos } from '../core/cuadernillos'
import { medidaCm } from '../core/geometria'
import { HOJAS } from '../core/hojas'
import { diagramaDe, type Proyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'
import { nombreArchivo } from './plan'

export interface Credito {
  etiqueta: string
  valor: string
}

/** Los datos de impresión en formato "créditos": etiqueta a la izquierda, valor a la derecha. */
export function creditos(p: Proyecto): Credito[] {
  const f = buscarFormato(p.formatoId)
  const d = diagramaDe(p)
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
    ...(f.cuadernillos ? [{ etiqueta: 'Cuadernillos', valor: textoCuadernillos(p) }] : []),
    { etiqueta: 'Armado', valor: p.impresion.donde === 'imprenta' ? 'Cortar por las marcas; el armado lo hago yo' : f.armado },
  ]
}

/** "1 cuadernillo de 6 hojas" o "3 cuadernillos: 4 + 4 + 2 hojas". */
export function textoCuadernillos(p: Proyecto): string {
  const tamanos = repartirCuadernillos(p.paginas.length / 4, p.encuadernacion.hojasPorCuadernillo)
  if (tamanos.length === 1) return `1 cuadernillo de ${tamanos[0]} ${tamanos[0] === 1 ? 'hoja' : 'hojas'}`
  return `${tamanos.length} cuadernillos: ${tamanos.join(' + ')} hojas`
}

/** Mensaje listo para mandar por WhatsApp a la imprenta. */
export function notaParaImprenta(p: Proyecto): string {
  const f = buscarFormato(p.formatoId)
  const d = diagramaDe(p)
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
  if (f.dobleFaz) lineas.push('• Las páginas del PDF van de a pares: frente y dorso de cada hoja, en orden')
  if (d.recorte) {
    const b = d.bloques[0]
    const cuantos = d.bloques.length > 1 ? `cada pliego queda de ${medidaCm(b.w, b.h)}` : `queda de ${medidaCm(b.w, b.h)}`
    lineas.push(`• Tiene marcas de corte: cortar por las marcas (${cuantos}). El armado lo hago yo.`)
  }
  lineas.push('', '¡Gracias!')
  return lineas.join('\n')
}
