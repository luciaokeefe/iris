import { forwardRef, type SVGProps } from 'react'
import { fuentePorId } from '../core/fuentes'
import { maquetarTexto, ubicarMarco, type Pagina } from '../core/pagina'
import { calcularRecorte } from '../core/recorte'
import type { Foto } from '../estado/proyecto'
import { useUrlFoto } from './comunes'

interface Contenido {
  pagina: Pagina
  fotos: Foto[]
  /** Medidas de la página en mm. */
  ancho: number
  alto: number
  /** Mostrar los marcos vacíos (en el editor y las miniaturas sí; en la vista de la hoja, no). */
  guias?: boolean
  /** En el editor: escribir "Poné una foto" en los marcos vacíos y resaltar el marco donde se va a soltar una foto. */
  ayudas?: boolean
  resaltado?: string | null
}

/**
 * Dibuja el contenido de una página en coordenadas de milímetros.
 * Los textos usan los mismos renglones y líneas de base que el PDF (maquetarTexto).
 */
export function ContenidoPagina({ pagina, fotos, ancho, alto, guias = true, ayudas = false, resaltado = null }: Contenido) {
  return (
    <g>
      <rect width={ancho} height={alto} fill={pagina.fondo} />
      {pagina.marcos.map((m) => {
        const u = ubicarMarco(m, ancho, alto)
        const foto = m.fotoId ? fotos.find((f) => f.id === m.fotoId) : undefined
        return (
          <g key={m.id} data-marco={m.id}>
            {foto ? (
              <FotoEnMarco foto={foto} ajuste={m.ajuste} rect={u.rect} />
            ) : (
              guias && (
                <>
                  <rect x={u.rect.x} y={u.rect.y} width={u.rect.w} height={u.rect.h} fill="#f1e8e6" stroke="#cdb8b4" strokeWidth={Math.min(ancho, alto) * 0.006} strokeDasharray="2 1.5" />
                  {ayudas && (
                    <text
                      x={u.rect.x + u.rect.w / 2}
                      y={u.rect.y + u.rect.h / 2}
                      textAnchor="middle"
                      dominantBaseline="central"
                      fontFamily="Jost"
                      fontSize={Math.min(u.rect.w, u.rect.h, Math.min(ancho, alto) * 0.5) * 0.11}
                      fill="#8c7b77"
                      pointerEvents="none"
                    >
                      Poné una foto
                    </text>
                  )}
                </>
              )
            )}
            {resaltado === m.id && (
              <rect
                x={u.rect.x}
                y={u.rect.y}
                width={u.rect.w}
                height={u.rect.h}
                fill="rgba(239,100,94,0.18)"
                stroke="#ef645e"
                strokeWidth={Math.min(ancho, alto) * 0.016}
                pointerEvents="none"
              />
            )}
          </g>
        )
      })}
      {pagina.textos.map((t) => {
        const f = fuentePorId(t.fuente)
        const m = maquetarTexto(t, ancho, alto)
        const anchor = t.alineacion === 'izq' ? 'start' : t.alineacion === 'der' ? 'end' : 'middle'
        return (
          <text
            key={t.id}
            data-texto={t.id}
            fontFamily={`'${f.familia}'`}
            fontStyle={f.estilo}
            fontWeight={f.peso}
            fontSize={m.tamanoMm}
            fill={t.color}
            // Borde invisible: hace que el texto se pueda tocar también entre las letras, no solo encima.
            stroke="transparent"
            strokeWidth={m.tamanoMm * 0.9}
            textAnchor={anchor}
            style={{ whiteSpace: 'pre' }}
          >
            {m.lineas.map((l, i) => (
              <tspan key={i} x={l.x} y={l.base}>
                {l.texto || ' '}
              </tspan>
            ))}
          </text>
        )
      })}
    </g>
  )
}

function FotoEnMarco({ foto, ajuste, rect }: { foto: Foto; ajuste: Pagina['marcos'][number]['ajuste']; rect: { x: number; y: number; w: number; h: number } }) {
  const url = useUrlFoto(foto.id)
  if (!url) return <rect x={rect.x} y={rect.y} width={rect.w} height={rect.h} fill="#f1e8e6" />
  const r = calcularRecorte({ w: foto.ancho, h: foto.alto }, { w: rect.w, h: rect.h }, ajuste)
  return (
    <svg x={rect.x} y={rect.y} width={rect.w} height={rect.h} viewBox={`${r.sx} ${r.sy} ${r.sw} ${r.sh}`} preserveAspectRatio="none">
      <image href={url} width={foto.ancho} height={foto.alto} />
    </svg>
  )
}

type PropsSvg = Contenido & Omit<SVGProps<SVGSVGElement>, 'ref'> & { extra?: React.ReactNode }

/** Una página sola, escalada al ancho de su contenedor. */
export const PaginaSvg = forwardRef<SVGSVGElement, PropsSvg>(function PaginaSvg({ pagina, fotos, ancho, alto, guias, ayudas, resaltado, extra, className = '', ...resto }, ref) {
  return (
    <svg ref={ref} viewBox={`0 0 ${ancho} ${alto}`} className={`block w-full select-none ${className}`} {...resto}>
      <ContenidoPagina pagina={pagina} fotos={fotos} ancho={ancho} alto={alto} guias={guias} ayudas={ayudas} resaltado={resaltado} />
      {extra}
    </svg>
  )
})
