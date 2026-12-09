import type { Diagrama } from '../core/geometria'
import type { Proyecto } from '../estado/proyecto'
import { ContenidoPagina, tramoVista } from './PaginaSvg'

interface Props {
  diagrama: Diagrama
  /** Si se pasa, muestra las páginas armadas; si no, los números de página. */
  proyecto?: Proyecto
  cara?: number
  className?: string
}

/** Cómo queda la hoja impresa: dónde cae cada página, girada como corresponde, con cortes y dobleces. */
export function VistaHoja({ diagrama: d, proyecto, cara = 0, className = '' }: Props) {
  const lugares = d.caras[cara]?.lugares ?? []
  return (
    <svg viewBox={`0 0 ${d.ancho} ${d.alto}`} className={`block w-full bg-white ${className}`} role="img" aria-label="Vista de la hoja impresa">
      {lugares.map((l) => {
        const cx = l.rect.x + l.rect.w / 2
        const cy = l.rect.y + l.rect.h / 2
        const pagina = proyecto?.paginas[l.pagina]
        return (
          <g key={l.pagina} transform={l.rotacion === 180 ? `rotate(180 ${cx} ${cy})` : undefined}>
            {pagina && proyecto ? (
              <svg x={l.rect.x} y={l.rect.y} width={l.rect.w} height={l.rect.h} viewBox={`0 0 ${l.rect.w} ${l.rect.h}`} overflow="hidden">
                <ContenidoPagina pagina={pagina} fotos={proyecto.fotos} ancho={l.rect.w} alto={l.rect.h} guias={false} tramo={tramoVista(proyecto, l.pagina)} />
              </svg>
            ) : (
              <>
                <rect x={l.rect.x} y={l.rect.y} width={l.rect.w} height={l.rect.h} fill={l.pagina === 0 ? 'var(--rosa)' : '#fff'} />
                <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(l.rect.w, l.rect.h) * 0.4} fill="#231f1e" fontFamily="Jost">
                  {l.pagina + 1}
                </text>
              </>
            )}
          </g>
        )
      })}
      {d.donde === 'imprenta' && (
        <rect x={d.area.x} y={d.area.y} width={d.area.w} height={d.area.h} fill="none" stroke="#6e5f5c" strokeWidth={0.3} strokeDasharray="1 1" />
      )}
      {d.lineas.map((l, i) => (
        <line
          key={i}
          x1={l.x1}
          y1={l.y1}
          x2={l.x2}
          y2={l.y2}
          stroke={l.tipo === 'corte' ? '#ef645e' : '#6e5f5c'}
          strokeWidth={l.tipo === 'corte' ? 1 : 0.5}
          strokeDasharray={l.tipo === 'doblez' ? '2 2' : undefined}
        />
      ))}
    </svg>
  )
}
