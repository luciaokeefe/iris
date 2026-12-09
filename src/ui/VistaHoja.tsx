import type { Diagrama } from '../core/geometria'
import { calcularRecorte } from '../core/recorte'
import type { Proyecto } from '../estado/proyecto'
import { useUrlFoto } from './comunes'

interface Props {
  diagrama: Diagrama
  /** Si se pasa, muestra las fotos; si no, los números de página. */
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
        const foto = pagina?.fotoId ? proyecto?.fotos.find((f) => f.id === pagina.fotoId) : undefined
        return (
          <g key={l.pagina} transform={l.rotacion === 180 ? `rotate(180 ${cx} ${cy})` : undefined}>
            <rect x={l.rect.x} y={l.rect.y} width={l.rect.w} height={l.rect.h} fill={l.pagina === 0 && !proyecto ? 'var(--rosa)' : '#fff'} />
            {foto && pagina ? (
              <FotoEnHoja fotoId={foto.id} ancho={foto.ancho} alto={foto.alto} ajuste={pagina.ajuste} rect={l.rect} />
            ) : (
              <text x={cx} y={cy} textAnchor="middle" dominantBaseline="central" fontSize={Math.min(l.rect.w, l.rect.h) * 0.4} fill="#231f1e" fontFamily="Jost">
                {l.pagina + 1}
              </text>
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

function FotoEnHoja({ fotoId, ancho, alto, ajuste, rect }: { fotoId: string; ancho: number; alto: number; ajuste: Proyecto['paginas'][number]['ajuste']; rect: { x: number; y: number; w: number; h: number } }) {
  const url = useUrlFoto(fotoId)
  if (!url) return <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill="var(--papel-2)" />
  const r = calcularRecorte({ w: ancho, h: alto }, { w: rect.w, h: rect.h }, ajuste)
  return (
    <svg x={rect.x} y={rect.y} width={rect.w} height={rect.h} viewBox={`${r.sx} ${r.sy} ${r.sw} ${r.sh}`} preserveAspectRatio="none">
      <image href={url} width={ancho} height={alto} />
    </svg>
  )
}
