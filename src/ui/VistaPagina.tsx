import { useEffect, useRef, useState, type PointerEvent as PE } from 'react'
import { calcularRecorte, moverAjuste, normalizarAjuste, type Ajuste } from '../core/recorte'
import type { Foto } from '../estado/proyecto'
import { useUrlFoto } from './comunes'

interface Props {
  foto: Foto | null
  ajuste: Ajuste
  /** Ancho / alto de la página. */
  proporcion: number
  /** Si se pasa, la foto se puede mover con el dedo y hacer zoom pellizcando. */
  alAjustar?: (a: Ajuste) => void
  vacia?: string
  className?: string
}

export function VistaPagina({ foto, ajuste, proporcion, alAjustar, vacia = 'Sin foto', className = '' }: Props) {
  const caja = useRef<HTMLDivElement>(null)
  const [ancho, setAncho] = useState(0)
  const url = useUrlFoto(foto?.id ?? null)

  useEffect(() => {
    const el = caja.current
    if (!el) return
    const ro = new ResizeObserver(([e]) => setAncho(e.contentRect.width))
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  const alto = ancho / proporcion
  const gestos = useGestos(foto, ajuste, { w: ancho, h: alto }, alAjustar)

  // En la compu: pellizcar el trackpad (o Ctrl + rueda) hace zoom. La rueda sola sigue bajando la página.
  const ultimo = useRef({ ajuste, alAjustar })
  ultimo.current = { ajuste, alAjustar }
  useEffect(() => {
    const el = caja.current
    if (!el || !alAjustar) return
    const rueda = (e: WheelEvent) => {
      if (!e.ctrlKey) return
      e.preventDefault()
      const { ajuste: a, alAjustar: f } = ultimo.current
      f?.(normalizarAjuste({ zoom: a.zoom * Math.exp(-e.deltaY / 100) }, a))
    }
    el.addEventListener('wheel', rueda, { passive: false })
    return () => el.removeEventListener('wheel', rueda)
  }, [!!alAjustar])

  let estiloImg: React.CSSProperties | undefined
  if (foto && ancho > 0) {
    const r = calcularRecorte({ w: foto.ancho, h: foto.alto }, { w: ancho, h: alto }, ajuste)
    const escala = ancho / r.sw
    estiloImg = {
      width: foto.ancho * escala,
      height: foto.alto * escala,
      transform: `translate(${-r.sx * escala}px, ${-r.sy * escala}px)`,
    }
  }

  return (
    <div
      ref={caja}
      className={`relative overflow-hidden bg-papel-2 select-none ${alAjustar ? 'touch-none cursor-grab active:cursor-grabbing' : ''} ${className}`}
      style={{ aspectRatio: String(proporcion) }}
      {...(alAjustar ? gestos : {})}
    >
      {foto && url && estiloImg ? (
        <img src={url} alt="" draggable={false} className="pointer-events-none absolute top-0 left-0 max-w-none origin-top-left" style={estiloImg} />
      ) : (
        <div className="absolute inset-0 grid place-items-center p-1 text-center text-[11px] text-tinta-2">{foto ? '' : vacia}</div>
      )}
    </div>
  )
}

/** Un dedo mueve la foto; dos dedos (o la rueda del mouse) hacen zoom. */
function useGestos(foto: Foto | null, ajuste: Ajuste, marco: { w: number; h: number }, alAjustar?: (a: Ajuste) => void) {
  const punteros = useRef(new Map<number, { x: number; y: number }>())
  const inicioPellizco = useRef<{ distancia: number; zoom: number } | null>(null)
  const actual = useRef(ajuste)
  actual.current = ajuste

  const distancia = () => {
    const [a, b] = [...punteros.current.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  return {
    onPointerDown(e: PE) {
      ;(e.currentTarget as HTMLElement).setPointerCapture(e.pointerId)
      punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (punteros.current.size === 2) inicioPellizco.current = { distancia: distancia(), zoom: actual.current.zoom }
    },
    onPointerMove(e: PE) {
      const previo = punteros.current.get(e.pointerId)
      if (!previo || !foto || !alAjustar) return
      punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
      if (punteros.current.size >= 2 && inicioPellizco.current) {
        const zoom = (inicioPellizco.current.zoom * distancia()) / inicioPellizco.current.distancia
        alAjustar(normalizarAjuste({ zoom }, actual.current))
      } else if (punteros.current.size === 1) {
        alAjustar(moverAjuste({ w: foto.ancho, h: foto.alto }, marco, actual.current, e.clientX - previo.x, e.clientY - previo.y))
      }
    },
    onPointerUp(e: PE) {
      punteros.current.delete(e.pointerId)
      if (punteros.current.size < 2) inicioPellizco.current = null
    },
    onPointerCancel(e: PE) {
      punteros.current.delete(e.pointerId)
      inicioPellizco.current = null
    },
  }
}
