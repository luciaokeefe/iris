import { useEffect, useLayoutEffect, useRef, useState, type PointerEvent as PE } from 'react'
import { ubicarMarco, type Pagina } from '../core/pagina'
import { moverAjuste, normalizarAjuste, type Ajuste } from '../core/recorte'
import type { Foto, Seleccion } from '../estado/proyecto'
import { PaginaSvg, type TramoVista } from './PaginaSvg'

interface Props {
  pagina: Pagina
  fotos: Foto[]
  ancho: number
  alto: number
  seleccion: Seleccion
  alSeleccionar: (s: Seleccion) => void
  alAjustarFoto: (marcoId: string, a: Ajuste) => void
  alMoverTexto: (textoId: string, x: number, y: number) => void
  /** La X sobre lo elegido: saca la foto del marco o borra el texto. */
  alQuitarFoto: (marcoId: string) => void
  alBorrarTexto: (textoId: string) => void
  /** Marco donde se va a soltar una foto que se está arrastrando. */
  resaltado?: string | null
  /** Si la página es parte de una foto a doble página. Su "marco" se llama `pano:<id>` y ocupa toda la página. */
  tramo?: TramoVista | null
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
export function EditorPagina({ pagina, fotos, ancho, alto, seleccion, alSeleccionar, alAjustarFoto, alMoverTexto, alQuitarFoto, alBorrarTexto, resaltado, tramo = null }: Props) {
  const svg = useRef<SVGSVGElement>(null)
  const punteros = useRef(new Map<number, { x: number; y: number }>())
  const gesto = useRef<Gesto>(null)
  const pellizco = useRef<{ distancia: number; zoom: number } | null>(null)
  const actual = useRef(pagina)
  actual.current = pagina
  const tramoActual = useRef(tramo)
  tramoActual.current = tramo

  /** La foto que se mueve con un marco (o con la panorámica entera), y el tamaño de ese marco en mm. */
  function objetivo(marcoId: string): { foto: Foto; ajuste: Ajuste; w: number; h: number } | null {
    const t = tramoActual.current
    if (marcoId.startsWith('pano:')) return t?.foto ? { foto: t.foto, ajuste: t.ajuste, w: t.cantidad * ancho, h: alto } : null
    const m = actual.current.marcos.find((x) => x.id === marcoId)
    const foto = m?.fotoId ? fotos.find((f) => f.id === m.fotoId) : undefined
    if (!m || !foto) return null
    const u = ubicarMarco(m, ancho, alto)
    return { foto, ajuste: m.ajuste, w: u.rect.w, h: u.rect.h }
  }

  const mmPorPx = () => ancho / (svg.current?.clientWidth || 1)
  const marcoSelId = seleccion?.tipo === 'marco' ? seleccion.id : undefined

  function onPointerDown(e: PE<SVGSVGElement>) {
    const x = (e.target as Element).closest('[data-quitar-foto],[data-borrar-texto]')
    if (x) {
      const marcoId = x.getAttribute('data-quitar-foto')
      const textoId = x.getAttribute('data-borrar-texto')
      if (marcoId) alQuitarFoto(marcoId)
      if (textoId) alBorrarTexto(textoId)
      return
    }
    e.currentTarget.setPointerCapture(e.pointerId)
    punteros.current.set(e.pointerId, { x: e.clientX, y: e.clientY })
    if (punteros.current.size === 2) {
      const id = marcoSelId ?? (tramo ? `pano:${tramo.id}` : pagina.marcos[0]?.id)
      const o = id ? objetivo(id) : null
      if (id && o) {
        gesto.current = { tipo: 'foto', marcoId: id }
        pellizco.current = { distancia: distancia(), zoom: o.ajuste.zoom }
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
    const o = objetivo(g.marcoId)
    if (!o) return
    if (punteros.current.size >= 2 && pellizco.current) {
      alAjustarFoto(g.marcoId, normalizarAjuste({ zoom: (pellizco.current.zoom * distancia()) / pellizco.current.distancia }, o.ajuste))
    } else if (punteros.current.size === 1) {
      const k = mmPorPx()
      alAjustarFoto(g.marcoId, moverAjuste({ w: o.foto.ancho, h: o.foto.alto }, { w: o.w / k, h: o.h / k }, o.ajuste, e.clientX - previo.x, e.clientY - previo.y))
    }
  }

  function onPointerUp(e: PE<SVGSVGElement>) {
    punteros.current.delete(e.pointerId)
    if (punteros.current.size < 2) pellizco.current = null
    if (punteros.current.size === 0) gesto.current = null
  }

  // En la compu: pellizcar el trackpad (o Ctrl + rueda) hace zoom en la foto elegida.
  const seleccionRef = useRef(marcoSelId)
  seleccionRef.current = marcoSelId
  const objetivoRef = useRef(objetivo)
  objetivoRef.current = objetivo
  useEffect(() => {
    const el = svg.current
    if (!el) return
    const rueda = (e: WheelEvent) => {
      const id = seleccionRef.current
      const o = id ? objetivoRef.current(id) : null
      if (!e.ctrlKey || !id || !o) return
      e.preventDefault()
      alAjustarFoto(id, normalizarAjuste({ zoom: o.ajuste.zoom * Math.exp(-e.deltaY / 100) }, o.ajuste))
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
      ayudas
      resaltado={resaltado}
      tramo={tramo}
      data-editor
      className="touch-none cursor-grab border border-linea active:cursor-grabbing"
      onPointerDown={onPointerDown}
      onPointerMove={onPointerMove}
      onPointerUp={onPointerUp}
      onPointerCancel={onPointerUp}
      extra={<MarcaSeleccion svg={svg} pagina={pagina} ancho={ancho} alto={alto} seleccion={seleccion} tramo={tramo} />}
      aria-label="Página para editar"
    />
  )
}

/** Recuadro coral alrededor de lo que está elegido. */
function MarcaSeleccion({ svg, pagina, ancho, alto, seleccion, tramo }: { svg: React.RefObject<SVGSVGElement | null>; pagina: Pagina; ancho: number; alto: number; seleccion: Seleccion; tramo: TramoVista | null }) {
  const [caja, setCaja] = useState<{ x: number; y: number; w: number; h: number } | null>(null)
  const grosor = Math.min(ancho, alto) * 0.012

  useLayoutEffect(() => {
    if (seleccion?.tipo !== 'texto') return setCaja(null)
    const el = svg.current?.querySelector(`[data-texto="${seleccion.id}"]`) as SVGGraphicsElement | null
    if (!el) return setCaja(null)
    const b = el.getBBox()
    setCaja({ x: b.x, y: b.y, w: b.width, h: b.height })
  }, [svg, seleccion, pagina])

  // La X es chica para no tapar la foto; el área que se puede tocar es bastante más grande (ver BotonX).
  const radio = Math.min(ancho, alto) * 0.032
  if (seleccion?.tipo === 'marco' && tramo && seleccion.id === `pano:${tramo.id}`) {
    return (
      <>
        <rect x={grosor / 2} y={grosor / 2} width={ancho - grosor} height={alto - grosor} fill="none" stroke="var(--coral)" strokeWidth={grosor} pointerEvents="none" />
        {tramo.foto && <BotonX x={ancho - radio * 1.3} y={radio * 1.3} radio={radio} atributo={{ 'data-quitar-foto': seleccion.id }} etiqueta="Sacar la foto de la doble página" />}
      </>
    )
  }
  if (seleccion?.tipo === 'marco') {
    const m = pagina.marcos.find((x) => x.id === seleccion.id)
    if (!m) return null
    const r = ubicarMarco(m, ancho, alto).rect
    return (
      <>
        <rect x={r.x + grosor / 2} y={r.y + grosor / 2} width={r.w - grosor} height={r.h - grosor} fill="none" stroke="var(--coral)" strokeWidth={grosor} pointerEvents="none" />
        {m.fotoId && <BotonX x={r.x + r.w - radio * 1.3} y={r.y + radio * 1.3} radio={radio} atributo={{ 'data-quitar-foto': m.id }} etiqueta="Sacar la foto de este marco" />}
      </>
    )
  }
  if (caja && seleccion?.tipo === 'texto') {
    const p = grosor * 1.5
    return (
      <>
        <rect x={caja.x - p} y={caja.y - p} width={caja.w + 2 * p} height={caja.h + 2 * p} fill="none" stroke="var(--coral)" strokeWidth={grosor} strokeDasharray={`${grosor * 3} ${grosor * 2}`} pointerEvents="none" />
        <BotonX x={Math.min(caja.x + caja.w + p, ancho - radio)} y={Math.max(caja.y - p, radio)} radio={radio} atributo={{ 'data-borrar-texto': seleccion.id }} etiqueta="Borrar este texto" />
      </>
    )
  }
  return null
}

/** Círculo coral con una X, para sacar lo que está elegido. */
function BotonX({ x, y, radio, atributo, etiqueta }: { x: number; y: number; radio: number; atributo: Record<string, string>; etiqueta: string }) {
  const brazo = radio * 0.42
  return (
    <g {...atributo} role="button" aria-label={etiqueta} style={{ cursor: 'pointer' }}>
      {/* Área de toque más grande que el dibujo, para el dedo. */}
      <circle cx={x} cy={y} r={radio * 2.6} fill="transparent" />
      <circle cx={x} cy={y} r={radio} fill="var(--coral)" stroke="#fff" strokeWidth={radio * 0.12} />
      <path d={`M ${x - brazo} ${y - brazo} L ${x + brazo} ${y + brazo} M ${x + brazo} ${y - brazo} L ${x - brazo} ${y + brazo}`} stroke="#fff" strokeWidth={radio * 0.22} strokeLinecap="round" />
    </g>
  )
}
