import { recorridoCostura, type Dibujo } from './contenido'

/**
 * Esquemas de cada paso, en una caja de 100 × 70. Son líneas simples (sin ilustraciones): papel blanco,
 * corte en coral, doblez punteado. Se dibujan igual en la pantalla (DibujoSvg) y en el PDF (dibujoPdf).
 */
export type Estilo = 'papel' | 'papel-rosa' | 'tinta' | 'corte' | 'doblez' | 'flecha' | 'hilo' | 'hilo-adentro' | 'agujero' | 'texto' | 'texto-suave'

export type Forma =
  | { t: 'rect'; x: number; y: number; w: number; h: number; estilo: Estilo }
  | { t: 'linea'; x1: number; y1: number; x2: number; y2: number; estilo: Estilo }
  | { t: 'path'; d: string; estilo: Estilo }
  | { t: 'circulo'; cx: number; cy: number; r: number; estilo: Estilo }
  | { t: 'texto'; x: number; y: number; texto: string; tam: number; anchor: 'start' | 'middle' | 'end'; estilo: Estilo }

export const ANCHO = 100
export const ALTO = 70

export const COLORES = { tinta: '#231f1e', suave: '#6e5f5c', coral: '#ef645e', rosa: '#f2e3e1', papel: '#ffffff', doblez: '#8c7b77' }

const linea = (x1: number, y1: number, x2: number, y2: number, estilo: Estilo): Forma => ({ t: 'linea', x1, y1, x2, y2, estilo })
const texto = (x: number, y: number, t: string, tam = 4, anchor: 'start' | 'middle' | 'end' = 'middle', estilo: Estilo = 'texto-suave'): Forma => ({ t: 'texto', x, y, texto: t, tam, anchor, estilo })

/** Flecha recta con punta. */
function flecha(x1: number, y1: number, x2: number, y2: number): Forma[] {
  const ang = Math.atan2(y2 - y1, x2 - x1)
  const l = 2.6
  const a = { x: x2 - l * Math.cos(ang - 0.45), y: y2 - l * Math.sin(ang - 0.45) }
  const b = { x: x2 - l * Math.cos(ang + 0.45), y: y2 - l * Math.sin(ang + 0.45) }
  return [linea(x1, y1, x2, y2, 'flecha'), { t: 'path', d: `M ${x2} ${y2} L ${a.x} ${a.y} L ${b.x} ${b.y} Z`, estilo: 'flecha' }]
}

/** Flecha curva (un arco) de (x1,y1) a (x2,y2) pasando por el punto de control (cx,cy). */
function arco(x1: number, y1: number, cx: number, cy: number, x2: number, y2: number): Forma[] {
  const ang = Math.atan2(y2 - cy, x2 - cx)
  const l = 2.6
  const a = { x: x2 - l * Math.cos(ang - 0.45), y: y2 - l * Math.sin(ang - 0.45) }
  const b = { x: x2 - l * Math.cos(ang + 0.45), y: y2 - l * Math.sin(ang + 0.45) }
  return [
    { t: 'path', d: `M ${x1} ${y1} Q ${cx} ${cy} ${x2} ${y2}`, estilo: 'flecha' },
    { t: 'path', d: `M ${x2} ${y2} L ${a.x} ${a.y} L ${b.x} ${b.y} Z`, estilo: 'flecha' },
  ]
}

function hoja(x: number, y: number, w: number, h: number, estilo: Estilo = 'papel'): Forma {
  return { t: 'rect', x, y, w, h, estilo }
}

export function formasDe(d: Dibujo): Forma[] {
  switch (d.tipo) {
    case 'volteo': {
      const [w, h] = d.horizontal ? [56, 40] : [36, 50]
      const x = (ANCHO - w) / 2
      const y = d.horizontal ? 18 : 12
      const f: Forma[] = [hoja(x, y, w, h), texto(x + w / 2, y + h / 2 + 1.5, 'Frente', 4, 'middle', 'texto-suave')]
      if (d.borde === 'ninguno') return [...f, texto(ANCHO / 2, y + h + 7, 'Una sola cara', 4)]
      // En los dos casos se voltea sobre el lado vertical (izquierda ↔ derecha).
      return [...f, ...arco(x + 6, y - 2, ANCHO / 2, y - 14, x + w - 6, y - 2), texto(ANCHO / 2, y + h + 7, `Voltear por el borde ${d.borde}`, 4)]
    }
    case 'z8-doblez-largo':
      return [hoja(10, 12, 80, 46), linea(10, 35, 90, 35, 'doblez'), ...arco(93, 15, 101, 25, 93, 33), texto(50, 66, 'Doblar a lo largo y abrir')]
    case 'z8-dobleces-ancho':
      return [hoja(10, 12, 80, 46), linea(10, 35, 90, 35, 'doblez'), linea(30, 12, 30, 58, 'doblez'), linea(50, 12, 50, 58, 'doblez'), linea(70, 12, 70, 58, 'doblez'), texto(50, 66, 'Marcar 3 dobleces a lo ancho')]
    case 'z8-corte':
      return [
        hoja(10, 12, 80, 46),
        linea(10, 35, 30, 35, 'doblez'),
        linea(70, 35, 90, 35, 'doblez'),
        linea(30, 12, 30, 58, 'doblez'),
        linea(50, 12, 50, 58, 'doblez'),
        linea(70, 12, 70, 58, 'doblez'),
        linea(30, 35, 70, 35, 'corte'),
        texto(50, 66, 'Cortar solo el centro'),
      ]
    case 'z8-empujar':
      return [
        { t: 'path', d: 'M 10 30 L 40 30 L 50 22 L 60 30 L 90 30 L 90 40 L 60 40 L 50 48 L 40 40 L 10 40 Z', estilo: 'papel' },
        linea(40, 30, 50, 38, 'corte'),
        linea(60, 30, 50, 38, 'corte'),
        ...flecha(2, 35, 12, 35),
        ...flecha(98, 35, 88, 35),
        texto(50, 62, 'Empujar las puntas al centro'),
      ]
    case 'z8-cerrar':
      return [hoja(42, 16, 26, 38), hoja(38, 14, 26, 38, 'papel-rosa'), texto(51, 35, '1', 9, 'middle', 'texto'), texto(50, 64, 'Tapa adelante')]
    case 'cortar-mitad':
      return [hoja(32, 6, 36, 52), linea(32, 32, 68, 32, 'corte'), linea(50, 6, 50, 58, 'doblez'), texto(50, 66, 'Cortar al medio')]
    case 'recortar': {
      const f: Forma[] = []
      const [sw, sh] = d.horizontal ? [62, 44] : [40, 56]
      const sx = (ANCHO - sw) / 2
      const sy = 4
      f.push(hoja(sx, sy, sw, sh))
      const bloques = d.pliegos > 1 ? [0, 1] : [0]
      for (const i of bloques) {
        const bw = sw * 0.8
        const bh = d.pliegos > 1 ? sh * 0.36 : sh * 0.8
        const bx = sx + (sw - bw) / 2
        const by = d.pliegos > 1 ? sy + i * (sh / 2) + (sh / 2 - bh) / 2 : sy + (sh - bh) / 2
        f.push({ t: 'rect', x: bx, y: by, w: bw, h: bh, estilo: 'papel-rosa' })
        f.push(linea(bx + bw / 2, by, bx + bw / 2, by + bh, 'doblez'))
        for (const [cx, cy, dx, dy] of [
          [bx, by, -1, -1],
          [bx + bw, by, 1, -1],
          [bx, by + bh, -1, 1],
          [bx + bw, by + bh, 1, 1],
        ]) {
          f.push(linea(cx + dx * 1, cy, cx + dx * 4, cy, 'tinta'), linea(cx, cy + dy * 1, cx, cy + dy * 4, 'tinta'))
        }
      }
      f.push(texto(50, 66, 'Recortar por las marcas'))
      return f
    }
    case 'doblar':
      return [hoja(14, 14, 72, 42), linea(50, 14, 50, 56, 'doblez'), ...arco(80, 10, 65, -2, 52, 10), texto(50, 66, 'Doblar al medio')]
    case 'encajar': {
      // Vista de costado: pliegos doblados uno dentro del otro, con el lomo a la izquierda.
      const f: Forma[] = []
      const capas = [16, 11, 6]
      capas.forEach((abre, i) => {
        f.push({ t: 'path', d: `M 82 ${35 - abre} L 24 ${35 - abre * 0.15} Q ${20} 35 24 ${35 + abre * 0.15} L 82 ${35 + abre}`, estilo: 'tinta' })
        f.push(texto(88, 35 - abre + 1.2, String(i + 1), 3.6, 'start', 'texto'))
      })
      f.push(texto(16, 37, 'lomo', 3.6, 'end'))
      f.push(texto(50, 64, 'La hoja 1 afuera'))
      return f
    }
    case 'agujeros': {
      const f: Forma[] = [hoja(20, 6, 60, 52), linea(50, 6, 50, 58, 'doblez')]
      for (let i = 0; i < d.n; i++) {
        const y = 10 + (44 * i) / (d.n - 1)
        f.push({ t: 'circulo', cx: 50, cy: y, r: 1.3, estilo: 'agujero' })
        f.push(texto(54, y + 1.3, String(i + 1), 3.4, 'start', 'texto-suave'))
      }
      f.push(texto(50, 66, `${d.n} agujeros sobre el doblez`))
      return f
    }
    case 'costura': {
      // El lomo visto de frente: afuera a la izquierda, adentro a la derecha.
      const y = (h: number) => 8 + (48 * (h - 1)) / (d.n - 1)
      const f: Forma[] = [linea(50, 4, 50, 60, 'doblez'), texto(28, 6, 'afuera', 3.6), texto(72, 6, 'adentro', 3.6)]
      const r = recorridoCostura(d.n)
      for (let i = 0; i < r.length - 1; i++) {
        const a = y(r[i].agujero)
        const b = y(r[i + 1].agujero)
        // Entre "sale" y "entra" el hilo va por afuera; entre "entra" y "sale", por adentro.
        const afuera = r[i].accion === 'sale'
        const off = (afuera ? -1 : 1) * (6 + i * 1.6)
        f.push({ t: 'path', d: `M 50 ${a} Q ${50 + off} ${(a + b) / 2} 50 ${b}`, estilo: afuera ? 'hilo' : 'hilo-adentro' })
      }
      for (let h = 1; h <= d.n; h++) f.push({ t: 'circulo', cx: 50, cy: y(h), r: 1.3, estilo: 'agujero' }, texto(30, y(h) + 1.2, String(h), 3.4, 'middle', 'texto'))
      const medio = y((d.n + 1) / 2)
      f.push(linea(51, medio, 60, medio + 3, 'hilo-adentro'), texto(61, medio + 6, 'nudo', 3.4, 'start'))
      f.push(texto(50, 67, 'Empezar y terminar en el del medio'))
      return f
    }
    case 'abrochar':
      return [hoja(20, 6, 60, 52), linea(50, 6, 50, 58, 'doblez'), linea(50, 14, 50, 22, 'tinta'), linea(50, 42, 50, 50, 'tinta'), { t: 'rect', x: 49.2, y: 14, w: 1.6, h: 8, estilo: 'agujero' }, { t: 'rect', x: 49.2, y: 42, w: 1.6, h: 8, estilo: 'agujero' }, texto(50, 66, 'Dos grampas en el doblez')]
  }
}
