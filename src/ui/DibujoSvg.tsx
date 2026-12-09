import type { Dibujo } from '../guia/contenido'
import { ALTO, ANCHO, COLORES, formasDe, type Estilo } from '../guia/dibujos'

/** Atributos SVG de cada estilo (los mismos colores que en el PDF). */
export function atributos(e: Estilo): React.SVGProps<SVGElement> {
  switch (e) {
    case 'papel':
      return { fill: COLORES.papel, stroke: COLORES.tinta, strokeWidth: 0.4 }
    case 'papel-rosa':
      return { fill: COLORES.rosa, stroke: COLORES.tinta, strokeWidth: 0.4 }
    case 'tinta':
      return { fill: 'none', stroke: COLORES.tinta, strokeWidth: 0.5 }
    case 'corte':
      return { fill: 'none', stroke: COLORES.coral, strokeWidth: 1.2 }
    case 'doblez':
      return { fill: 'none', stroke: COLORES.doblez, strokeWidth: 0.4, strokeDasharray: '1.5 1.2' }
    case 'flecha':
      return { fill: 'none', stroke: COLORES.coral, strokeWidth: 0.6 }
    case 'hilo':
      return { fill: 'none', stroke: COLORES.coral, strokeWidth: 0.8 }
    case 'hilo-adentro':
      return { fill: 'none', stroke: COLORES.coral, strokeWidth: 0.8, strokeDasharray: '1.6 1' }
    case 'agujero':
      return { fill: COLORES.tinta }
    case 'texto':
      return { fill: COLORES.tinta }
    case 'texto-suave':
      return { fill: COLORES.suave }
  }
}

/** Esquema de un paso del instructivo, sobre fondo blanco (se ve igual en modo claro y oscuro). */
export function DibujoSvg({ dibujo, className = '' }: { dibujo: Dibujo; className?: string }) {
  return (
    <svg viewBox={`0 0 ${ANCHO} ${ALTO}`} className={`block w-full bg-white ${className}`} role="img" aria-hidden="true">
      {formasDe(dibujo).map((f, i) => {
        const a = atributos(f.estilo)
        switch (f.t) {
          case 'rect':
            return <rect key={i} x={f.x} y={f.y} width={f.w} height={f.h} {...(a as React.SVGProps<SVGRectElement>)} />
          case 'linea':
            return <line key={i} x1={f.x1} y1={f.y1} x2={f.x2} y2={f.y2} {...(a as React.SVGProps<SVGLineElement>)} />
          case 'path': {
            // Las puntas de flecha (caminos cerrados) van rellenas.
            const cerrado = f.d.trim().endsWith('Z')
            return <path key={i} d={f.d} {...(a as React.SVGProps<SVGPathElement>)} fill={cerrado ? COLORES.coral : (a.fill as string)} />
          }
          case 'circulo':
            return <circle key={i} cx={f.cx} cy={f.cy} r={f.r} {...(a as React.SVGProps<SVGCircleElement>)} />
          case 'texto':
            return (
              <text key={i} x={f.x} y={f.y} fontSize={f.tam} textAnchor={f.anchor} fontFamily="Jost" {...(a as React.SVGProps<SVGTextElement>)}>
                {f.texto}
              </text>
            )
        }
      })}
    </svg>
  )
}
