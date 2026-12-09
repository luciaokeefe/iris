import type { Panel } from './tipos'

/**
 * Imposición de una tira plegada en zigzag (acordeón), leída como un librito: se abre la tapa y se
 * van pasando las hojas de a una.
 *
 * Cómo se calcula, sin adivinar nada a mano:
 *
 * 1. La tira es un camino de paneles en la hoja (camino[0] es la tapa). Entre dos paneles seguidos hay
 *    un doblez: horizontal si uno está arriba del otro, vertical si están uno al lado del otro.
 * 2. Plegada, toda la tira queda apilada sobre la tapa. Cada doblez es un espejo: el horizontal da vuelta
 *    arriba/abajo y el vertical, izquierda/derecha. Así se sabe, para cada panel, cómo queda en la pila
 *    (L) y qué cara mira para arriba (la del frente si se espejó un número par de veces).
 * 3. Al leer, en cada pliego k se ve el panel k en su lugar y, del otro lado del doblez, la hoja recién
 *    pasada (panel k − 1), los dos tal como están en la hoja impresa. Lo que se ve está movido por L
 *    (y, si es el dorso, por cómo se voltea la hoja al imprimir doble faz).
 * 4. Para que se lea derecho sin girar el objeto, cada cara se imprime girada lo justo para compensar
 *    eso (siempre 0° o 180°), y en cada pliego la página de la izquierda (o la de arriba) va primero.
 * 5. La contratapa es la cara de abajo del último panel, vista al dar vuelta el acordeón cerrado como
 *    un libro (sobre el eje vertical).
 *
 * Con una tira recta (todos los dobleces verticales) esto da el acordeón de siempre: frente 1, 4-5,
 * 8-9, 12-13, 16, todo derecho. Hay un test que lo comprueba.
 */

export interface Celda {
  col: number
  fila: number
}

export type Disposicion = 'horizontal' | 'vertical'

/** Un pliego al leer: las dos páginas que se ven juntas (desde 0) y si están lado a lado o una arriba de la otra. */
export interface PliegoLectura {
  paginas: [number | null, number | null]
  disposicion: Disposicion
}

export interface Plegado {
  frente: Panel[]
  dorso: Panel[]
  pliegos: PliegoLectura[]
}

type Signos = [1 | -1, 1 | -1]
const por = (a: Signos, b: Signos): Signos => [(a[0] * b[0]) as 1 | -1, (a[1] * b[1]) as 1 | -1]
const ESPEJO_HORIZONTAL: Signos = [1, -1] // doblez horizontal: da vuelta arriba/abajo
const ESPEJO_VERTICAL: Signos = [-1, 1] // doblez vertical: da vuelta izquierda/derecha

export function imponerPlegado(camino: Celda[], columnas: number, filas: number, volteo: 'corto' | 'largo'): Plegado {
  const n = camino.length
  for (let k = 1; k < n; k++) {
    const d = Math.abs(camino[k].col - camino[k - 1].col) + Math.abs(camino[k].fila - camino[k - 1].fila)
    if (d !== 1) throw new Error(`Los paneles ${k - 1} y ${k} no están pegados`)
  }

  // 2. Cómo queda cada panel en la pila.
  const L: Signos[] = [[1, 1]]
  for (let k = 1; k < n; k++) L.push(por(L[k - 1], camino[k].fila !== camino[k - 1].fila ? ESPEJO_HORIZONTAL : ESPEJO_VERTICAL))
  const ladoArriba = (k: number): 'A' | 'B' => (L[k][0] * L[k][1] === 1 ? 'A' : 'B')

  // Cómo se ve el dorso impreso respecto del frente: volteo por el borde corto (hoja acostada) espeja
  // izquierda/derecha; por el borde largo, arriba/abajo.
  const volteoDorso: Signos = volteo === 'corto' ? ESPEJO_VERTICAL : ESPEJO_HORIZONTAL
  const vista = (k: number, lado: 'A' | 'B'): Signos => (lado === 'A' ? L[k] : por(L[k], volteoDorso))
  const giro = (s: Signos): 0 | 180 => {
    if (s[0] !== s[1]) throw new Error('Una cara quedaría espejada: la tira no se puede leer así')
    return s[0] === 1 ? 0 : 180
  }

  const caras = new Map<string, { pagina: number; rotacion: 0 | 180 }>()
  const pliegos: PliegoLectura[] = []
  let pagina = 0

  // Tapa: el primer panel, del frente, derecho.
  caras.set('0-A', { pagina: pagina++, rotacion: 0 })
  pliegos.push({ paginas: [null, 0], disposicion: 'horizontal' })

  // 3 y 4. Cada pliego de lectura.
  for (let k = 1; k < n; k++) {
    const lado = ladoArriba(k)
    const v = vista(k, lado)
    const rotacion = giro(v)
    // Dónde queda la hoja pasada respecto del panel en su lugar, ya movida por la pila.
    const dx = (camino[k - 1].col - camino[k].col) * v[0]
    const dy = (camino[k - 1].fila - camino[k].fila) * v[1]
    const pasadaPrimero = dx < 0 || dy < 0
    const orden = pasadaPrimero ? [k - 1, k] : [k, k - 1]
    const a = pagina++
    const b = pagina++
    caras.set(`${orden[0]}-${lado}`, { pagina: a, rotacion })
    caras.set(`${orden[1]}-${lado}`, { pagina: b, rotacion })
    pliegos.push({ paginas: [a, b], disposicion: camino[k].fila !== camino[k - 1].fila ? 'vertical' : 'horizontal' })
  }

  // 5. Contratapa: la cara de abajo del último panel, dando vuelta el acordeón como un libro.
  const ultimo = n - 1
  const abajo = ladoArriba(ultimo) === 'A' ? 'B' : 'A'
  caras.set(`${ultimo}-${abajo}`, { pagina: pagina++, rotacion: giro(por(ESPEJO_VERTICAL, vista(ultimo, abajo))) })
  pliegos.push({ paginas: [pagina - 1, null], disposicion: 'horizontal' })

  const frente: Panel[] = camino.map((c, k) => ({ col: c.col, fila: c.fila, ...caras.get(`${k}-A`)! }))
  const dorso: Panel[] = camino.map((c, k) => ({
    col: volteo === 'corto' ? columnas - 1 - c.col : c.col,
    fila: volteo === 'largo' ? filas - 1 - c.fila : c.fila,
    ...caras.get(`${k}-B`)!,
  }))
  return { frente, dorso, pliegos }
}
