import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as PE } from 'react'
import { ubicarMarco, type Pagina } from '../core/pagina'
import { moverAjuste, normalizarAjuste, type Ajuste } from '../core/recorte'
import type { Foto, Seleccion } from '../estado/proyecto'
import { PaginaSvg } from './PaginaSvg'

interface Props {
  pagina: Pagina
  fotos: Foto[]
  ancho: number
  alto: number
  seleccion: Seleccion
  alSeleccionar: (s: Seleccion) => void
  alAjustarFoto: (marcoId: string, a: Ajuste) => void
  alMoverTexto: (textoId: string, x: number, y: number) => void
}

type Gesto =
  | { tipo: 'foto'; marcoId: string }
  | { tipo: 'texto'; textoId: string; desde: { x: number; y: number }; inicio: { x: number; y: number } }
  | null

const limitar = (v: number) => Math.min(100, Math.max(0, v))

/**
 * La página en grande, para tocarla: un toque elige un marco o un texto, arrastrar mueve la foto
 * (o el texto) y pellizcar con dos dedos hace zoom en la foto elegida.
 */
export function EditorPagina({ pagina, fotos, ancho, alto, seleccion, alSeleccionar, alAjustarFoto, alMoverTexto }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const punteros = useRef(new Map<number, { x: number; y: number }>())
  const gesto = useRef<Gesto>(null)
  const pellizco = useRef<{ distancia: number; zoom: number } | null>(null)
  const actual = useRef(pagina)
  actual.current = pagina

  const mmPorPx = () => ancho / (svg.current?.clientWidth || 1)
  const marcoSel = seleccion?.tipo === 'marco' ? pagina.marcos.find((m) => m.id === seleccion.id) : undefined

  function onPointerDown(e: PE<SVGSVGElement>) {
    e.currentTarget.setPointerCapture(e.pointerId)
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (punteros.current.size === 2) {
      const m = marcoSel ?? pagina.marcos[0]
      if (m) {
        gesto.current = { tipo: 'foto', marcoId: m.id }
        pellizco.current = { distancia: distancia(), zoom: m.ajuste.zoom }
      }
      return
    }
    const el = (e.target as Element).closest('[data-texto],[data-marco]')
    const textoId = el?.getAttribute('data-texto')
    const marcoId = el?.getAttribute('data-marco')
    if (textoId) {
      const t = pagina.textos.find((x) => x.id === textoId)!
      alSeleccionar({ tipo: 'texto', id: textoId })
      gesto.current = { tipo: 'texto', textoId, desde: { x: e.clientX, y: e.clientY }, inicio: { x: t.x, y: t.y } }
    } else if (marcoId) {
      alSeleccionar({ tipo: 'marco', id: marcoId })
      gesto.current = { tipo: 'foto', marcoId }
    } else {
      gesto.current = null
    }
  }

  function distancia() {
    const [a, b] = [...punteros.current.values()]
    return Math.hypot(a.x - b.x, a.y - b.y)
  }

  function onPointerMove(e: PE<SVGSVGElement>) {
    const previo = punteros.current.get(e.pointerId)
    if (!previo) return
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    const g = gesto.current
    if (!g) return
    if (g.tipo === 'texto') {
      const k = mmPorPx()
      const x = limitar(g.inicio.x + (((e.clientX - g.desde.x) * k) / ancho) * 100)
      const y = limitar(g.inicio.y + (((e.clientY - g.desde.y) * k) / alto) * 100)
      alMoverTexto(g.textoId, x, y)
      return
    }
    const m = actual.current.marcos.find((x) => x.id === g.marcoId)
    const foto = m?.fotoId ? fotos.find((f) => f.id === m.fotoId) : undefined
    if (!m || !foto) return
    if (punteros.current.size >= 2 && pellizco.current) {
      alAjustarFoto(m.id, normalizarAjuste({ zoom: (pellizco.current.zoom * distancia()) / pellizco.current.distancia }, m.ajuste))
    } else if (punteros.current.size === 1) {
      const u = ubicarMarco(m, ancho, alto)
      const k = mmPorPx()
      alAjustarFoto(m.id, moverAjuste({ w: foto.ancho, h: foto.alto }, { w: u.rect.w / k, h: u.rect.h / k }, m.ajuste, e.clientX - previo.x, e.clientY - previo.y))
    }
  }

  function onPointerUp(e: PE<SVGSVGElement>) {
    punteros.current.delete(e.pointerId)
    if (punteros.current.size < 2) pellizco.current = null
    if (punteros.current.size === 0) gesto.current = null
  }

  // En la compu: pellizcar el trackpad (o Ctrl + rueda) hace zoom en la foto elegida.
  const seleccionRef = useRef(marcoSel)
  seleccionRef.current = marcoSel
  useEffect(() => {
    const el = svg.current
    if (!el) return
    const rueda = (e: WheelEvent) => {
      const m = seleccionRef.current
      if (!e.ctrlKey || !m) return
      e.preventDefault()
      alAjustarFoto(m.id, normalizarAjuste({ zoom: m.ajuste.zoom * Math.exp(-e.deltaY / 100) }, m.ajuste))
    }
    el.addEventListener('wheel', rueda, { passive: false })
    return () => el.removeEventListener('wheel', rueda)
  }, [alAjustarFoto])

  return (
    <PaginaSvg
      ref={svg}
      pagina={pagina}
      fotos={fotos}
      ancho={ancho}
      alto={alto}
      className="touch-none cursor-grab border border-linea active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      extra={<MarcaSeleccion svg={svg} pagina={pagina} ancho={ancho} alto={alto} seleccion={seleccion} />}
    />
  )
}

/** Recuadro coral alrededor de lo que está elegido. */
function MarcaSeleccion({ svg, pagina, ancho, alto, seleccion }: { svg: React.RefObject<SVGSVGElement | null>; pagina: Pagina; ancho: number; alto: number; seleccion: Seleccion }) {
  const [caja, setCaja] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const grosor = Math.min(ancho, alto) * 0.012

  useLayoutEffect(() => {
    if (seleccion?.tipo !== 'texto') return setCaja(null)
    const el = svg.current?.querySelector(`[data-texto="${seleccion.id}"]`) as SVGGraphicsElement | null
    if (!el) return setCaja(null)
    const b = el.getBBox()
    setCaja({ x: b.x, y: b.y, w: b.width, h: b.height })
  }, [svg, seleccion, pagina])

  if (seleccion?.tipo === 'marco') {
    const m = pagina.marcos.find((x) => x.id === seleccion.id)
    if (!m) return null
    const r = ubicarMarco(m, ancho, alto).rect
    return <rect x={r.x + grosor / 2} y={r.y + grosor / 2} width={r.w - grosor} height={r.h - grosor} fill="none" stroke="var(--coral)" strokeWidth={grosor} pointerEvents="none" />
  }
  if (caja) {
    const p = grosor * 1.5
    return <rect x={caja.x - p} y={caja.y - p} width={caja.w + 2 * p} height={caja.h + 2 * p} fill="none" stroke="var(--coral)" strokeWidth={grosor} strokeDasharray={`${grosor * 3} ${grosor * 2}`} pointerEvents="none" />
  }
  return null
}
