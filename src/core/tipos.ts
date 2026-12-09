/** Todas las medidas en milímetros, con origen arriba a la izquierda de la hoja. */
export interface Rect {
  x: number
  y: number
  w: number
  h: number
}

export interface Bordes {
  izq: number
  der: number
  arriba: number
  abajo: number
}

export type HojaId = 'A4' | 'Carta' | 'A3'

export interface Hoja {
  id: HojaId
  nombre: string
  /** Medidas con la hoja parada (vertical). */
  ancho: number
  alto: number
}

export type Lado = 'frente' | 'dorso'
export type Donde = 'casa' | 'imprenta'

/** Un panel de la grilla de un formato, en unidades de grilla (col y fila desde 0). */
export interface Panel {
  col: number
  fila: number
  /** Página en orden de lectura, desde 0 (0 = tapa). */
  pagina: number
  rotacion: 0 | 180
  /** En libros: de qué lado del panel queda el lomo (el doblez), para la compensación de corrimiento. */
  lomo?: 'izq' | 'der'
  /** En libros: cuántas hojas tiene por fuera dentro de su cuadernillo (0 = la de afuera). */
  profundidad?: number
}

/** Opciones de armado que cambian la imposición (solo las usan los libros). */
export interface OpcionesImposicion {
  /** Hojas por cuadernillo. 0 = todas en un solo cuadernillo. */
  hojasPorCuadernillo?: number
}

/** Una cara de una hoja ya impuesta: qué página va en cada panel. */
export interface CaraFormato {
  hoja: number
  lado: Lado
  paneles: Panel[]
}

/** Línea de corte o doblez, en unidades de grilla. */
export interface LineaGrilla {
  x1: number
  y1: number
  x2: number
  y2: number
  tipo: 'corte' | 'doblez'
}

export interface Formato {
  id: string
  nombre: string
  /** Resumen corto para la tarjeta: "1 hoja · 1 corte · 3 dobleces". */
  resumen: string
  orientacion: 'horizontal' | 'vertical'
  columnas: number
  filas: number
  dobleFaz: boolean
  /** Para doble faz: por qué borde se voltea la hoja. */
  volteo?: 'corto' | 'largo'
  /** Cantidad de páginas que termina teniendo para las páginas pedidas. */
  totalPaginas(pedidas: number): number
  /** Si se pueden agregar y sacar páginas (los libros sí, el fanzine de 8 no). */
  paginasVariables: boolean
  /** Si se arma en cuadernillos cosidos. */
  cuadernillos: boolean
  /** Imposición: para cada cara de cada hoja, qué página va en cada panel. Función pura. */
  imponer(totalPaginas: number, opciones?: OpcionesImposicion): CaraFormato[]
  /** Líneas de corte y doblez de cada cara. */
  lineas: LineaGrilla[]
  cortes: number
  dobleces: number
  /** Cómo se arma, en una frase: "1 corte, 3 dobleces" o "Doblar cada hoja y coser". */
  armado: string
  papel: { recomendado: string; detalle: string }
  /** Nombre visible de una página: "Tapa", "Contratapa" o "Pág. 3". */
  nombrePagina(indice: number, total: number): string
  /**
   * Cómo se lee armado, para el paso Ojear. 'libro': se pasan hojas (pliegos de a dos páginas).
   * 'tira': se despliega entero y se lee de corrido (acordeón panorámico).
   */
  vista?: 'libro' | 'tira'
  /** Para 'libro': los pliegos al ojear. Si no está, tapa sola, pares lado a lado y contratapa sola. */
  lectura?(total: number): { paginas: [number | null, number | null]; disposicion: 'horizontal' | 'vertical' }[]
  /** El dorso se imprime solo si tiene algo (si no, sale a una sola cara). */
  dorsoOpcional?: boolean
  /** Permite fotos panorámicas que siguen en los paneles de al lado. */
  panoramica?: boolean
  /** Si está, el formato todavía se está verificando: se muestra este aviso. */
  enPrueba?: string
}
