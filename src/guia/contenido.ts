import { repartirCuadernillos } from '../core/cuadernillos'
import { medidaCm } from '../core/geometria'
import { diagramaDe, type Proyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'

/**
 * Instructivo de armado y guía para la imprenta, armados según el formato y el proyecto.
 * Se usa igual en la pantalla (paso Imprimir) y en el PDF del instructivo.
 */

/** Esquemas simples de cada paso (se dibujan en guia/dibujos.ts). */
export type Dibujo =
  | { tipo: 'volteo'; borde: 'corto' | 'largo' | 'ninguno'; horizontal: boolean }
  | { tipo: 'z8-doblez-largo' }
  | { tipo: 'z8-dobleces-ancho' }
  | { tipo: 'z8-corte' }
  | { tipo: 'z8-empujar' }
  | { tipo: 'z8-cerrar' }
  | { tipo: 'cortar-mitad' }
  | { tipo: 'recortar'; pliegos: number; horizontal: boolean }
  | { tipo: 'doblar' }
  | { tipo: 'encajar' }
  | { tipo: 'agujeros'; n: 3 | 5 }
  | { tipo: 'costura'; n: 3 | 5 }
  | { tipo: 'abrochar' }

export interface Paso {
  titulo: string
  texto: string
  dibujo?: Dibujo
}

export type TipoImpresionId = 'laser' | 'inkjet' | 'digital' | 'riso'

export interface TipoImpresion {
  id: TipoImpresionId
  nombre: string
  pros: string
  contras: string
}

export const TIPOS_IMPRESION: TipoImpresion[] = [
  { id: 'digital', nombre: 'Digital', pros: 'Buena calidad para tiradas cortas, colores parejos, la tienen casi todas las imprentas.', contras: 'Un poco más cara que la láser común.' },
  { id: 'inkjet', nombre: 'Inkjet o plotter fotográfico', pros: 'La mejor para fotos: mucho detalle y colores profundos.', contras: 'Más cara y más lenta; la tinta se puede correr con humedad.' },
  { id: 'laser', nombre: 'Láser color', pros: 'Barata y rápida, buena para texto y tiradas grandes.', contras: 'Las fotos salen más planas y con algo de brillo.' },
  { id: 'riso', nombre: 'Risografía', pros: 'Estética de fanzine: colores vivos por capas, textura linda.', contras: 'No reproduce fotos color tal cual; hay que separar los colores (Punk Sudoku todavía no lo hace).' },
]

export interface Paso2Costura {
  agujero: number
  accion: 'sale' | 'entra'
}

export interface Costura {
  agujeros: 3 | 5
  /** Distancia de cada agujero al borde de arriba, en cm. */
  posicionesCm: number[]
  recorrido: Paso2Costura[]
  hiloCm: number
}

export interface Guia {
  pasos: Paso[]
  materiales: string[]
  medidaFinal: string
  papel: { interior: string; tapa?: string; detalle: string }
  recomendacion: string
  costura?: Costura
}

/**
 * Recorrido de la costura de cuadernillo (pamphlet stitch). Se empieza adentro, en el agujero del medio,
 * y se termina ahí mismo: las dos puntas del hilo se atan sobre la puntada larga de adentro.
 */
export function recorridoCostura(n: 3 | 5): Paso2Costura[] {
  return n === 3
    ? [
        { agujero: 2, accion: 'sale' },
        { agujero: 1, accion: 'entra' },
        { agujero: 3, accion: 'sale' },
        { agujero: 2, accion: 'entra' },
      ]
    : [
        { agujero: 3, accion: 'sale' },
        { agujero: 4, accion: 'entra' },
        { agujero: 5, accion: 'sale' },
        { agujero: 4, accion: 'entra' },
        { agujero: 2, accion: 'sale' },
        { agujero: 1, accion: 'entra' },
        { agujero: 2, accion: 'sale' },
        { agujero: 3, accion: 'entra' },
      ]
}

/** 3 agujeros hasta 15 cm de alto; 5 si es más alto. Los de las puntas, a 1,5 cm del borde. */
export function costuraPara(altoMm: number): Costura {
  const agujeros: 3 | 5 = altoMm <= 150 ? 3 : 5
  const alto = altoMm / 10
  const borde = alto < 10 ? 1 : 1.5
  const posicionesCm = Array.from({ length: agujeros }, (_, i) => Math.round((borde + ((alto - 2 * borde) * i) / (agujeros - 1)) * 10) / 10)
  return { agujeros, posicionesCm, recorrido: recorridoCostura(agujeros), hiloCm: Math.round(alto * (agujeros === 3 ? 3 : 4)) }
}

const cm = (n: number) => n.toLocaleString('es-AR', { maximumFractionDigits: 1 })

function textoRecorrido(c: Costura): string {
  const partes = c.recorrido.map((r, i) => {
    const donde = r.agujero === (c.agujeros + 1) / 2 ? 'el del medio' : `el ${r.agujero}`
    if (i === 0) return `Empezá adentro del cuadernillo y sacá la aguja por ${donde} (dejá 8 cm de cola adentro)`
    return r.accion === 'entra' ? `entrá por ${donde}` : `salí por ${donde}`
  })
  return `${partes.join(', ')}. Atá las dos puntas adentro, con un nudo doble que abrace la puntada larga del medio, y cortá lo que sobre.`
}

/** Hojas del libro en orden de encaje, con nombres que se pueden encontrar en la hoja impresa. */
function ordenDeEncaje(p: Proyecto, dosPorHoja: boolean): string {
  const hojasLibro = p.paginas.length / 4
  const tamanos = repartirCuadernillos(hojasLibro, p.encuadernacion.hojasPorCuadernillo)
  const nombre = (k: number) => (dosPorHoja ? `hoja ${Math.floor(k / 2) + 1} ${k % 2 === 0 ? 'arriba' : 'abajo'}` : `hoja ${k + 1}`)
  let desde = 0
  const grupos = tamanos.map((n) => {
    const lista = Array.from({ length: n }, (_, i) => nombre(desde + i))
    desde += n
    return lista
  })
  if (grupos.length === 1) {
    const l = grupos[0]
    if (l.length === 1) return `Es un solo pliego: ${l[0]}.`
    return `De afuera hacia adentro: ${l.join(', ')}. Cada una va adentro de la anterior.`
  }
  return grupos.map((l, i) => `Cuadernillo ${i + 1}: ${l.join(', ')} (de afuera hacia adentro)`).join('. ') + '.'
}

export function guia(p: Proyecto): Guia {
  const f = buscarFormato(p.formatoId)
  const d = diagramaDe(p)
  const pw = d.pagina.ancho
  const ph = d.pagina.alto
  const horizontal = f.orientacion === 'horizontal'
  const tieneFotos = p.fotos.length > 0
  const medidaFinal = medidaCm(pw, ph)
  const imprimir: Paso = {
    titulo: 'Imprimí',
    texto: f.dobleFaz
      ? `Imprimí el PDF al 100% (sin "ajustar a la página"), doble faz, volteando por el borde ${f.volteo}. Si tu impresora pregunta, elegí "voltear por el borde ${f.volteo}".`
      : 'Imprimí el PDF al 100% (sin "ajustar a la página"), de un solo lado.',
    dibujo: { tipo: 'volteo', borde: f.dobleFaz ? (f.volteo ?? 'corto') : 'ninguno', horizontal },
  }
  const recomendacion = tieneFotos
    ? p.impresion.color
      ? 'Como tiene fotos, conviene digital o inkjet fotográfico.'
      : 'En blanco y negro con fotos: digital o láser andan bien.'
    : 'Sin fotos: láser o risografía son las más económicas.'

  if (!f.cuadernillos) {
    // Fanzine de 8 páginas: una hoja, un corte, tres dobleces.
    return {
      medidaFinal,
      recomendacion,
      papel: { interior: f.papel.recomendado, detalle: f.papel.detalle },
      materiales: ['Tijera o cúter', 'Regla', 'Plegadera (o el lomo de una cuchara) para marcar bien los dobleces'],
      pasos: [
        imprimir,
        { titulo: 'Doblá a lo largo', texto: 'Doblá la hoja por la mitad a lo largo, con lo impreso para afuera. Marcá bien el pliegue y abrila.', dibujo: { tipo: 'z8-doblez-largo' } },
        {
          titulo: 'Marcá los dobleces a lo ancho',
          texto: 'Doblala por la mitad a lo ancho y cada mitad otra vez por la mitad, para marcar las tres líneas verticales. Abrila.',
          dibujo: { tipo: 'z8-dobleces-ancho' },
        },
        {
          titulo: 'Cortá el medio',
          texto: 'Doblala a lo ancho por la mitad y cortá desde el doblez, por la línea del medio, hasta la primera línea vertical. Abierta, el corte queda solo en las dos columnas del centro (la línea coral).',
          dibujo: { tipo: 'z8-corte' },
        },
        {
          titulo: 'Empujá hacia el centro',
          texto: 'Doblala otra vez a lo largo y empujá las dos puntas hacia el centro: el corte se abre como un rombo. Seguí empujando hasta que se junten las cuatro hojas.',
          dibujo: { tipo: 'z8-empujar' },
        },
        { titulo: 'Cerralo', texto: 'Doblalo como un librito con la tapa (la página 1) adelante. Pasá la plegadera por todos los bordes doblados.', dibujo: { tipo: 'z8-cerrar' } },
      ],
    }
  }

  // Libros y fanzines en cuadernillos.
  const dosPorHoja = f.filas === 2
  const costura = costuraPara(ph)
  const cuadernillos = repartirCuadernillos(p.paginas.length / 4, p.encuadernacion.hojasPorCuadernillo).length
  const pasos: Paso[] = [imprimir]
  if (f.paginaFija) {
    pasos.push({
      titulo: 'Recortá los pliegos',
      texto: `Con regla y cúter, recortá cada pliego por las marcas de las esquinas (no por el borde de la foto: el sangrado sobra a propósito). Cada pliego queda de ${medidaCm(d.bloques[0].w, d.bloques[0].h)}.`,
      dibujo: { tipo: 'recortar', pliegos: d.bloques.length, horizontal },
    })
  } else if (dosPorHoja) {
    pasos.push({ titulo: 'Cortá cada hoja al medio', texto: 'Cortá cada hoja por la línea coral del medio: de cada A4 salen dos pliegos.', dibujo: { tipo: 'cortar-mitad' } })
  }
  pasos.push(
    {
      titulo: 'Doblá cada pliego',
      texto: 'Doblá cada pliego por la mitad, por la línea punteada del medio, con lo impreso para afuera. Marcá bien el pliegue con la plegadera.',
      dibujo: { tipo: 'doblar' },
    },
    { titulo: 'Encajalos en orden', texto: `${ordenDeEncaje(p, dosPorHoja)} Fijate que la tapa quede afuera y las páginas vayan en orden.`, dibujo: { tipo: 'encajar' } },
    {
      titulo: `Marcá ${costura.agujeros} agujeros`,
      texto: `Abrí el cuadernillo por el medio y sostenelo con clips. Sobre el doblez, marcá ${costura.agujeros} puntos a ${costura.posicionesCm.map(cm).join(', ')} cm del borde de arriba. Perforá cada uno con el punzón, desde adentro, atravesando todas las hojas.`,
      dibujo: { tipo: 'agujeros', n: costura.agujeros },
    },
    { titulo: 'Cosé', texto: `Usá unos ${costura.hiloCm} cm de hilo encerado. ${textoRecorrido(costura)}`, dibujo: { tipo: 'costura', n: costura.agujeros } },
    {
      titulo: 'Si preferís abrochar',
      texto: 'En vez de coser podés abrochar: dos grampas sobre el doblez, a unos 2 cm de cada borde, con una abrochadora de brazo largo (o apoyando el cuadernillo abierto sobre una goma y doblando las patitas a mano).',
      dibujo: { tipo: 'abrochar' },
    },
  )
  if (cuadernillos > 1) {
    pasos.push({
      titulo: 'Uní los cuadernillos',
      texto: `Cosé cada uno de los ${cuadernillos} cuadernillos por separado. Después apilalos en orden, pegá los lomos entre sí con cola vinílica y envolvelos con una tapa de cartulina doblada.`,
    })
  }
  if (p.encuadernacion.corrimiento || p.paginas.length / 4 / cuadernillos > 5) {
    pasos.push({
      titulo: 'Emparejá el borde (opcional)',
      texto: 'Con muchas hojas, las de adentro sobresalen un poco del lado de afuera. Si querés el borde parejo, apretá el cuadernillo cerrado y recortalo con regla y cúter (o pedí que lo refilen en la imprenta).',
    })
  }

  return {
    medidaFinal,
    recomendacion,
    costura,
    papel: { interior: f.papel.recomendado, tapa: 'Ilustración o cartulina 200–300 g', detalle: f.papel.detalle },
    materiales: [
      'Cúter y regla de metal (o tijera)',
      ...(d.recorte ? ['Base de corte (o un cartón grueso)'] : []),
      'Plegadera (o el lomo de una cuchara)',
      'Punzón (o una aguja gruesa)',
      `Aguja e hilo encerado (unos ${costura.hiloCm} cm por cuadernillo)`,
      'Clips o broches para sostener las hojas',
      'Si preferís abrochar: una abrochadora de brazo largo',
    ],
    pasos,
  }
}
