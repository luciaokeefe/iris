import { DndContext, DragOverlay, MouseSensor, TouchSensor, pointerWithin, useSensor, useSensors, type DragEndEvent, type DragMoveEvent } from '@dnd-kit/core'
import { useCallback, useEffect, useState } from 'react'
import { FUENTES } from '../core/fuentes'
import { MARGEN_MAX, PLANTILLAS, ubicarMarco, type Alineacion, type Forma, type Marco, type PlantillaId, type Texto } from '../core/pagina'
import { izquierdaEnfrentada, recorteDeTramo } from '../core/panorama'
import { AJUSTE_INICIAL, ZOOM_MAX, calcularRecorte, dpiEfectivo, type Ajuste } from '../core/recorte'
import { diagramaDe, fotoPorId, useProyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'
import { confirmarBorrado, FotoDeBandeja, Miniatura, puntero, Tacho } from './Bandeja'
import { Boton, Titulo, useUrlFoto } from './comunes'
import { AyudaControles, ayudaVista } from './AyudaControles'
import { EditorPagina } from './EditorPagina'
import { PaginaSvg, tramoVista } from './PaginaSvg'

type Pestana = 'foto' | 'marco' | 'texto' | 'pagina'

// Página va primero: primero se elige cómo es la página (cuántas fotos, fondo) y después se ajusta.
const PESTANAS: { id: Pestana; nombre: string }[] = [
  { id: 'pagina', nombre: 'Página' },
  { id: 'foto', nombre: 'Foto' },
  { id: 'marco', nombre: 'Marco' },
  { id: 'texto', nombre: 'Texto' },
]

/** Qué marco del editor (o el tacho) hay debajo de un punto de la pantalla. */
function destinoEn(punto: { x: number; y: number } | null): { marcoId?: string; editor: boolean } {
  if (!punto) return { editor: false }
  for (const el of document.elementsFromPoint(punto.x, punto.y)) {
    if (!el.closest('[data-editor]')) continue
    const marco = el.closest('[data-marco]')?.getAttribute('data-marco')
    return { marcoId: marco ?? undefined, editor: true }
  }
  return { editor: false }
}

const RAPIDOS: { etiqueta: string; cambio: Partial<Ajuste> }[] = [
  { etiqueta: 'Centro', cambio: { x: 50, y: 50 } },
  { etiqueta: '← Izq', cambio: { x: 0 } },
  { etiqueta: 'Der →', cambio: { x: 100 } },
  { etiqueta: '↑ Arriba', cambio: { y: 0 } },
  { etiqueta: '↓ Abajo', cambio: { y: 100 } },
  { etiqueta: 'Reset', cambio: AJUSTE_INICIAL },
]

const FORMAS: { id: Forma; nombre: string }[] = [
  { id: 'llena', nombre: 'Llena' },
  { id: 'horizontal', nombre: 'Horizontal' },
  { id: 'vertical', nombre: 'Vertical' },
  { id: 'cuadrado', nombre: 'Cuadrado' },
  { id: 'libre', nombre: 'Libre' },
]

const COLORES = [
  { color: '#231f1e', nombre: 'Tinta' },
  { color: '#ffffff', nombre: 'Blanco' },
  { color: '#ef645e', nombre: 'Coral' },
  { color: '#e7b2ad', nombre: 'Rosa' },
  { color: '#f2e3e1', nombre: 'Papel' },
]

export function PasoAjuste() {
  const s = useProyecto()
  const { proyecto, paginaActiva, seleccion, seleccionar, activarPagina, irA, asignarFoto, borrarFotoCargada, borrarTexto } = s
  const formato = buscarFormato(proyecto.formatoId)
  const total = proyecto.paginas.length
  const i = Math.min(paginaActiva, total - 1)
  const d = diagramaDe(proyecto)
  const pw = d.pagina.ancho
  const ph = d.pagina.alto
  const pagina = proyecto.paginas[i]
  const [pestana, setPestana] = useState<Pestana>('pagina')
  // Ayuda de los controles: sola la primera vez que hay una foto puesta; o cuando se pide.
  const [ayuda, setAyuda] = useState<'no' | 'primera' | 'pedida' | 'cerrada'>('no')
  const [arrastrando, setArrastrando] = useState<string | null>(null)
  const [resaltado, setResaltado] = useState<string | null>(null)
  const [elegida, setElegida] = useState<string | null>(null)
  const sensores = useSensors(useSensor(MouseSensor, { activationConstraint: { distance: 6 } }), useSensor(TouchSensor, { activationConstraint: { delay: 180, tolerance: 8 } }))

  // Página que es parte de una foto a doble página: su único "marco" es la foto entera (las dos páginas).
  const tramo = tramoVista(proyecto, i)
  const idDoble = tramo ? `pano:${tramo.id}` : null
  // Si no hay nada elegido, queda elegido el primer marco de la página.
  const marco = tramo ? undefined : (seleccion?.tipo === 'marco' && pagina.marcos.find((m) => m.id === seleccion.id)) || (seleccion ? undefined : pagina.marcos[0])
  const texto = seleccion?.tipo === 'texto' ? pagina.textos.find((t) => t.id === seleccion.id) : undefined
  const foto = marco ? fotoPorId(proyecto, marco.fotoId) : null

  // Al cambiar de página no queda ningún texto elegido: volver a la pestaña Página.
  useEffect(() => setPestana((p) => (p === 'texto' ? 'pagina' : p)), [i])

  // Tocar un texto lleva a la pestaña Texto; tocar una foto, a la pestaña Foto.
  useEffect(() => {
    if (seleccion?.tipo === 'texto') setPestana('texto')
    else if (seleccion?.tipo === 'marco') setPestana((p) => (p === 'texto' || p === 'pagina' ? 'foto' : p))
  }, [seleccion])

  /** Poner una foto de "Tus fotos" en la página: en el marco indicado, o en el elegido, o en el primero vacío. */
  function ponerFoto(fotoId: string, marcoId?: string) {
    if (tramo) {
      useProyecto.getState().fotoDoblePagina(tramo.id, fotoId)
      seleccionar({ tipo: 'marco', id: `pano:${tramo.id}` })
      setElegida(null)
      return
    }
    const destino = marcoId ?? (seleccion?.tipo === 'marco' ? seleccion.id : pagina.marcos.find((m) => !m.fotoId)?.id ?? marco?.id)
    asignarFoto(i, fotoId, destino)
    const nuevo = destino ?? useProyecto.getState().proyecto.paginas[i].marcos[0]?.id
    if (nuevo) seleccionar({ tipo: 'marco', id: nuevo })
    setElegida(null)
  }

  function borrar(fotoId: string) {
    if (!confirmarBorrado(proyecto, fotoId)) return
    borrarFotoCargada(fotoId)
    setElegida(null)
  }

  function alMover(e: DragMoveEvent) {
    setResaltado(destinoEn(puntero(e)).marcoId ?? null)
  }

  function alSoltar(e: DragEndEvent) {
    setArrastrando(null)
    setResaltado(null)
    const fotoId = String(e.active.id).replace(/^foto:/, '')
    if (e.over?.id === 'tacho') return borrar(fotoId)
    const d = destinoEn(puntero(e))
    if (d.editor) ponerFoto(fotoId, d.marcoId)
  }

  const ajustarFoto = useCallback((id: string, a: Ajuste) => {
    const st = useProyecto.getState()
    if (id.startsWith('pano:')) st.ajustarDoblePagina(id.slice(5), a)
    else st.ajustarFoto(st.paginaActiva, id, a)
  }, [])
  const moverTexto = useCallback((id: string, x: number, y: number) => useProyecto.getState().cambiarTexto(useProyecto.getState().paginaActiva, id, { x, y }), [])

  const hayFoto = !!foto || !!tramo?.foto
  useEffect(() => {
    if (hayFoto && ayuda === 'no' && !ayudaVista()) setAyuda('primera')
  }, [hayFoto, ayuda])

  let dpi: number | null = null
  if (tramo?.foto) {
    const r = recorteDeTramo({ w: tramo.foto.ancho, h: tramo.foto.alto }, pw, ph, { panorama: { id: tramo.id, desde: 0, cantidad: tramo.cantidad, fotoId: tramo.foto.id, ajuste: tramo.ajuste }, indice: tramo.indice })
    dpi = dpiEfectivo(r, { w: pw, h: ph })
  } else if (marco && foto) {
    const r = ubicarMarco(marco, pw, ph).rect
    dpi = dpiEfectivo(calcularRecorte({ w: foto.ancho, h: foto.alto }, { w: r.w, h: r.h }, marco.ajuste), { w: r.w, h: r.h })
  }

  return (
    <section>
      <Titulo detalle="Tocá la foto o el texto para elegirlo. Arrastrá para moverlo y pellizcá para acercar la foto.">Ajustá cada página</Titulo>

      <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-2 sin-barra" aria-label="Páginas">
        {proyecto.paginas.map((p, j) => (
          <button key={p.id} type="button" onClick={() => activarPagina(j)} className="w-12 shrink-0 text-left" aria-pressed={j === i} aria-label={formato.nombrePagina(j, total)}>
            <div className={`border ${j === i ? 'border-coral outline outline-coral' : 'border-linea'}`}>
              <PaginaSvg pagina={p} fotos={proyecto.fotos} ancho={pw} alto={ph} tramo={tramoVista(proyecto, j)} />
            </div>
            <span className={`mt-1 block text-[11px] ${j === i ? 'text-coral' : 'text-tinta-2'}`}>{j + 1}</span>
          </button>
        ))}
      </div>

      <DndContext
        sensors={sensores}
        collisionDetection={pointerWithin}
        onDragStart={(e) => setArrastrando(String(e.active.id))}
        onDragMove={alMover}
        onDragEnd={alSoltar}
        onDragCancel={() => {
          setArrastrando(null)
          setResaltado(null)
        }}
      >
        <div className="mb-4 border-y border-linea py-3">
          <div className="mb-2 flex items-baseline justify-between gap-2">
            <p className="versalitas text-[11px] text-tinta-2">Tus fotos</p>
            <button type="button" onClick={() => irA(2)} className="versalitas text-[11px] text-coral">
              Subir más
            </button>
          </div>
          {proyecto.fotos.length ? (
            <>
              <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pt-2 pb-1 sin-barra">
                {proyecto.fotos.map((f) => (
                  <FotoDeBandeja
                    key={f.id}
                    foto={f}
                    elegida={elegida === f.id}
                    alTocar={() => (elegida === f.id ? ponerFoto(f.id) : setElegida(f.id))}
                    alBorrar={() => borrar(f.id)}
                  />
                ))}
              </div>
              <div className="mt-1 min-h-14">
                {arrastrando ? (
                  <Tacho visible />
                ) : (
                  <p className="text-[12px] text-tinta-2">
                    {elegida ? 'Tocala otra vez para ponerla en el marco elegido, o tocá el tachito para borrarla.' : 'Arrastrá una foto a un marco de la página, o tocala dos veces para ponerla en el marco elegido. Para borrarla, arrastrala al tacho que aparece acá.'}
                  </p>
                )}
              </div>
            </>
          ) : (
            <p className="text-[13px] text-tinta-2">Todavía no subiste fotos.</p>
          )}
        </div>

        <div className="mb-2 flex items-baseline justify-between gap-2">
          <h3 className="text-[18px] font-medium">{formato.nombrePagina(i, total)}</h3>
          {dpi !== null && <AvisoDpi dpi={dpi} />}
        </div>

        <div className="mx-auto max-w-[230px] sm:max-w-[320px]">
          <EditorPagina
            pagina={pagina}
            fotos={proyecto.fotos}
            ancho={pw}
            alto={ph}
            seleccion={seleccion ?? (idDoble ? { tipo: 'marco', id: idDoble } : marco ? { tipo: 'marco', id: marco.id } : null)}
            alSeleccionar={seleccionar}
            alAjustarFoto={ajustarFoto}
            alMoverTexto={moverTexto}
            alQuitarFoto={(id) => (id.startsWith('pano:') ? useProyecto.getState().fotoDoblePagina(id.slice(5), null) : asignarFoto(i, null, id))}
            alBorrarTexto={(id) => borrarTexto(i, id)}
            resaltado={resaltado}
            tramo={tramo}
          />
        </div>

        <DragOverlay>{arrastrando && fotoPorId(proyecto, arrastrando.replace(/^foto:/, '')) && <Miniatura foto={fotoPorId(proyecto, arrastrando.replace(/^foto:/, ''))!} className="w-16 opacity-90 shadow-lg" />}</DragOverlay>
      </DndContext>

      <div className="mt-3 grid grid-cols-2 gap-2 whitespace-nowrap">
        <Boton variante="chico" disabled={i === 0} onClick={() => activarPagina(i - 1)}>
          ← Anterior
        </Boton>
        <Boton variante="chico" disabled={i === total - 1} onClick={() => activarPagina(i + 1)}>
          Siguiente →
        </Boton>
      </div>

      {ayuda === 'primera' || ayuda === 'pedida' ? (
        <AyudaControles key={ayuda} forzada={ayuda === 'pedida'} alCerrar={() => setAyuda('cerrada')} alMostrarPestana={setPestana} />
      ) : (
        <button type="button" onClick={() => setAyuda('pedida')} className="mt-3 text-[12px] text-tinta-2 underline">
          ¿Cómo funcionan los controles?
        </button>
      )}

      <div role="tablist" className="mt-6 flex border-b border-linea">
        {PESTANAS.map((p) => (
          <button
            key={p.id}
            role="tab"
            type="button"
            aria-selected={pestana === p.id}
            onClick={() => setPestana(p.id)}
            className={`versalitas -mb-px flex-1 border-b-2 pb-2 text-[11px] ${pestana === p.id ? 'border-coral text-coral' : 'border-transparent text-tinta-2'}`}
          >
            {p.nombre}
          </button>
        ))}
      </div>

      <div className="space-y-5 pt-5">
        {pestana === 'foto' && (tramo ? <PanelFotoDoble tramo={tramo} /> : <PanelFoto pagina={i} marco={marco} tieneFoto={!!foto} />)}
        {pestana === 'marco' &&
          (tramo ? <p className="text-[14px] text-tinta-2">Una foto a doble página va a sangre en las dos páginas. Para separarla, usá la pestaña Página.</p> : <PanelMarco pagina={i} marco={marco} />)}
        {pestana === 'texto' && <PanelTexto pagina={i} texto={texto} textos={pagina.textos} />}
        {pestana === 'pagina' && (
          <>
            <PanelDoblePagina pagina={i} />
            {!tramo && <PanelPagina pagina={i} fondo={pagina.fondo} plantilla={pagina.plantilla} proporcion={pw / ph} puedeBorrar={formato.paginasVariables} />}
          </>
        )}
      </div>

      <Boton variante="principal" className="mt-8" onClick={() => irA(4)}>
        Seguir: ojear
      </Boton>
    </section>
  )
}

/** Pestaña Foto de una página que es parte de una foto a doble página: todo se aplica a la foto entera. */
function PanelFotoDoble({ tramo }: { tramo: NonNullable<ReturnType<typeof tramoVista>> }) {
  const { ajustarDoblePagina, fotoDoblePagina } = useProyecto()
  const [cambiando, setCambiando] = useState(false)
  const a = tramo.ajuste
  const ajustar = (c: Partial<Ajuste>) => ajustarDoblePagina(tramo.id, c)
  return (
    <>
      <p className="text-[13px] text-tinta-2">
        Esta es la mitad {tramo.indice === 0 ? 'izquierda' : 'derecha'} de una foto a doble página. Lo que ajustes acá se aplica a la foto entera.
      </p>
      <Boton variante="chico" onClick={() => setCambiando(!cambiando)}>
        {tramo.foto ? 'Cambiar foto' : 'Elegir foto'}
      </Boton>
      {cambiando && (
        <SelectorFoto
          puedeQuitar={!!tramo.foto}
          alElegir={(id) => {
            fotoDoblePagina(tramo.id, id)
            setCambiando(false)
          }}
        />
      )}
      {tramo.foto && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {RAPIDOS.map((r) => (
              <Boton key={r.etiqueta} variante="chico" onClick={() => ajustar(r.cambio)}>
                {r.etiqueta}
              </Boton>
            ))}
          </div>
          <Deslizador etiqueta="Horizontal" valor={a.x} min={0} max={100} paso={1} texto={`${Math.round(a.x)}%`} alCambiar={(x) => ajustar({ x })} />
          <Deslizador etiqueta="Vertical" valor={a.y} min={0} max={100} paso={1} texto={`${Math.round(a.y)}%`} alCambiar={(y) => ajustar({ y })} />
          <Deslizador etiqueta="Zoom" valor={a.zoom} min={1} max={ZOOM_MAX} paso={0.05} texto={`${a.zoom.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`} alCambiar={(zoom) => ajustar({ zoom })} />
        </>
      )}
    </>
  )
}

/**
 * Pestaña Página: repartir una foto entre esta página y la de enfrente (las dos que se ven juntas al
 * abrir el fanzine). La app manda cada mitad a donde va cada página en la hoja impresa.
 */
function PanelDoblePagina({ pagina }: { pagina: number }) {
  const { proyecto, crearDoblePagina, quitarDoblePagina } = useProyecto()
  const formato = buscarFormato(proyecto.formatoId)
  const total = proyecto.paginas.length
  const t = tramoVista(proyecto, pagina)
  const izq = izquierdaEnfrentada(total, pagina)
  const nombre = (j: number) => formato.nombrePagina(j, total)
  return (
    <Grupo titulo="Foto a doble página">
      {t ? (
        <>
          <p className="text-[14px]">
            {nombre(pagina - t.indice)} y {nombre(pagina - t.indice + 1)} comparten una foto: al abrir el fanzine se ve entera, de una página a la otra.
          </p>
          <Boton variante="chico" onClick={() => quitarDoblePagina(t.id)}>
            Separar las páginas
          </Boton>
          <p className="text-[12px] text-tinta-2">Cada página vuelve a tener lo que tenía antes.</p>
        </>
      ) : izq === null ? (
        <p className="text-[13px] text-tinta-2">La tapa y la contratapa no tienen página enfrente. Probá desde otra página.</p>
      ) : (
        <>
          <p className="text-[13px] text-tinta-2">
            Una sola foto que ocupa {nombre(izq)} y {nombre(izq + 1)}, las dos que se ven juntas al abrir el fanzine. Al imprimir, cada mitad va a donde corresponde para que al doblar se junten.
          </p>
          <Boton variante="chico" onClick={() => crearDoblePagina(pagina)}>
            Foto a doble página
          </Boton>
          <p className="text-[12px] text-tinta-2">Lo que quede justo en el medio cae en el doblez: mejor que no sea una cara.</p>
        </>
      )}
    </Grupo>
  )
}

function SinMarco() {
  return <p className="text-[14px] text-tinta-2">Esta página no tiene fotos. En la pestaña Página podés elegir una plantilla con foto.</p>
}

function PanelFoto({ pagina, marco, tieneFoto }: { pagina: number; marco?: Marco; tieneFoto: boolean }) {
  const { ajustarFoto, asignarFoto } = useProyecto()
  const [cambiando, setCambiando] = useState(false)
  if (!marco) return <SinMarco />
  const a = marco.ajuste
  return (
    <>
      <Boton variante="chico" onClick={() => setCambiando(!cambiando)}>
        {tieneFoto ? 'Cambiar foto' : 'Elegir foto'}
      </Boton>
      {cambiando && (
        <SelectorFoto
          puedeQuitar={tieneFoto}
          alElegir={(id) => {
            asignarFoto(pagina, id, marco.id)
            setCambiando(false)
          }}
        />
      )}
      {tieneFoto && (
        <>
          <div className="flex flex-wrap gap-1.5">
            {RAPIDOS.map((r) => (
              <Boton key={r.etiqueta} variante="chico" onClick={() => ajustarFoto(pagina, marco.id, r.cambio)}>
                {r.etiqueta}
              </Boton>
            ))}
          </div>
          <Deslizador etiqueta="Horizontal" valor={a.x} min={0} max={100} paso={1} texto={`${Math.round(a.x)}%`} alCambiar={(x) => ajustarFoto(pagina, marco.id, { x })} />
          <Deslizador etiqueta="Vertical" valor={a.y} min={0} max={100} paso={1} texto={`${Math.round(a.y)}%`} alCambiar={(y) => ajustarFoto(pagina, marco.id, { y })} />
          <Deslizador etiqueta="Zoom" valor={a.zoom} min={1} max={ZOOM_MAX} paso={0.05} texto={`${a.zoom.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`} alCambiar={(zoom) => ajustarFoto(pagina, marco.id, { zoom })} />
        </>
      )}
    </>
  )
}

function PanelMarco({ pagina, marco }: { pagina: number; marco?: Marco }) {
  const { cambiarMarco } = useProyecto()
  if (!marco) return <SinMarco />
  const cambiar = (c: Parameters<typeof cambiarMarco>[2]) => cambiarMarco(pagina, marco.id, c)
  return (
    <>
      <Grupo titulo="Forma">
        <div className="flex flex-wrap gap-1.5">
          {FORMAS.map((f) => (
            <Chip key={f.id} activo={marco.forma === f.id} onClick={() => cambiar({ forma: f.id })}>
              {f.nombre}
            </Chip>
          ))}
        </div>
        {marco.forma === 'libre' && (
          <Deslizador etiqueta="Proporción" valor={marco.proporcion} min={0.4} max={2.5} paso={0.01} texto={proporcionTexto(marco.proporcion)} alCambiar={(proporcion) => cambiar({ proporcion })} />
        )}
      </Grupo>
      <Grupo titulo="Margen">
        <div className="flex items-center gap-3">
          <Chip activo={marco.margen === 0} onClick={() => cambiar({ margen: 0 })}>
            A sangre
          </Chip>
          <input type="range" min={0} max={MARGEN_MAX} step={1} value={marco.margen} onChange={(e) => cambiar({ margen: Number(e.target.value) })} aria-label="Margen" />
          <span className="w-16 shrink-0 text-right text-[14px] tabular-nums">{marco.margen === 0 ? 'A sangre' : `${marco.margen}%`}</span>
        </div>
        <p className="text-[12px] text-tinta-2">A sangre: la foto llega hasta el borde. En imprenta se extiende 3 mm más para que el corte quede limpio.</p>
      </Grupo>
      <Grupo titulo="Posición del marco">
        <Deslizador etiqueta="Horizontal" valor={marco.posicion.x} min={0} max={100} paso={1} texto={lado(marco.posicion.x, 'Izq', 'Der')} alCambiar={(x) => cambiar({ posicion: { ...marco.posicion, x } })} />
        <Deslizador etiqueta="Vertical" valor={marco.posicion.y} min={0} max={100} paso={1} texto={lado(marco.posicion.y, 'Arriba', 'Abajo')} alCambiar={(y) => cambiar({ posicion: { ...marco.posicion, y } })} />
        <Boton variante="chico" onClick={() => cambiar({ posicion: { x: 50, y: 50 } })}>
          Centrar
        </Boton>
      </Grupo>
    </>
  )
}

function PanelTexto({ pagina, texto, textos }: { pagina: number; texto?: Texto; textos: Texto[] }) {
  const { agregarTexto, cambiarTexto, borrarTexto, seleccionar } = useProyecto()
  const cambiar = (c: Partial<Texto>) => texto && cambiarTexto(pagina, texto.id, c)
  return (
    <>
      <div className="flex flex-wrap gap-1.5">
        <Boton variante="chico" onClick={() => agregarTexto(pagina)}>
          T+ Agregar texto
        </Boton>
        {textos
          .filter((t) => t.id !== texto?.id)
          .map((t) => (
            <Chip key={t.id} activo={false} onClick={() => seleccionar({ tipo: 'texto', id: t.id })}>
              {t.contenido.split('\n')[0].slice(0, 14) || 'Texto vacío'}
            </Chip>
          ))}
      </div>
      {!texto ? (
        <p className="text-[14px] text-tinta-2">{textos.length ? 'Tocá un texto en la página para editarlo.' : 'Esta página no tiene textos.'}</p>
      ) : (
        <>
          <textarea
            value={texto.contenido}
            onChange={(e) => cambiar({ contenido: e.target.value })}
            rows={3}
            className="w-full rounded-sm border border-linea bg-papel-2 p-2 text-[16px]"
            aria-label="Texto"
          />
          <Grupo titulo="Tipografía">
            <div className="grid grid-cols-2 gap-1.5">
              {FUENTES.map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => cambiar({ fuente: f.id })}
                  aria-pressed={texto.fuente === f.id}
                  className={`truncate rounded-sm border px-2 py-2 text-left text-[17px] ${texto.fuente === f.id ? 'border-coral bg-coral text-coral-texto' : 'border-linea bg-papel-2'}`}
                  style={{ fontFamily: `'${f.familia}'`, fontStyle: f.estilo, fontWeight: f.peso }}
                >
                  {f.nombre}
                </button>
              ))}
            </div>
          </Grupo>
          <Deslizador etiqueta="Tamaño" valor={texto.tamano} min={6} max={72} paso={1} texto={`${texto.tamano} pt`} alCambiar={(tamano) => cambiar({ tamano })} />
          <Grupo titulo="Color">
            <Colores valor={texto.color} alCambiar={(color) => cambiar({ color })} />
          </Grupo>
          <Grupo titulo="Alineación">
            <div className="flex gap-1.5">
              {(['izq', 'centro', 'der'] as Alineacion[]).map((al) => (
                <Chip key={al} activo={texto.alineacion === al} onClick={() => cambiar({ alineacion: al })}>
                  {al === 'izq' ? 'Izquierda' : al === 'centro' ? 'Centro' : 'Derecha'}
                </Chip>
              ))}
            </div>
          </Grupo>
          <Grupo titulo="Posición">
            <Deslizador etiqueta="Horizontal" valor={texto.x} min={0} max={100} paso={1} texto={`${Math.round(texto.x)}%`} alCambiar={(x) => cambiar({ x })} />
            <Deslizador etiqueta="Vertical" valor={texto.y} min={0} max={100} paso={1} texto={`${Math.round(texto.y)}%`} alCambiar={(y) => cambiar({ y })} />
          </Grupo>
          <Boton variante="chico" onClick={() => borrarTexto(pagina, texto.id)}>
            Borrar este texto
          </Boton>
        </>
      )}
    </>
  )
}

function PanelPagina({ pagina, fondo, plantilla, proporcion, puedeBorrar }: { pagina: number; fondo: string; plantilla: PlantillaId; proporcion: number; puedeBorrar: boolean }) {
  const { cambiarFondo, aplicarPlantilla, borrarPagina } = useProyecto()
  return (
    <>
      <Grupo titulo="Plantilla">
        <div className="grid grid-cols-4 gap-2">
          {PLANTILLAS.map((p) => (
            <button key={p.id} type="button" onClick={() => aplicarPlantilla(pagina, p.id, proporcion)} aria-pressed={plantilla === p.id} className="text-left">
              <EsquemaPlantilla id={p.id} activa={plantilla === p.id} proporcion={proporcion} />
              <span className={`mt-1 block text-[12px] leading-tight ${plantilla === p.id ? 'text-coral' : 'text-tinta-2'}`}>{p.nombre}</span>
            </button>
          ))}
        </div>
        <p className="text-[12px] text-tinta-2">Las fotos que ya pusiste pasan a la plantilla nueva. Si te arrepentís, usá deshacer.</p>
      </Grupo>
      <Grupo titulo="Color de fondo">
        <Colores valor={fondo} alCambiar={(c) => cambiarFondo(pagina, c)} />
      </Grupo>
      {puedeBorrar && (
        <Grupo titulo="Esta página">
          <Boton variante="chico" onClick={() => borrarPagina(pagina)}>
            Borrar esta página
          </Boton>
          <p className="text-[12px] text-tinta-2">Las siguientes se corren una para atrás. Para seguir con un múltiplo de 4 se agrega una en blanco antes de la contratapa.</p>
        </Grupo>
      )}
    </>
  )
}

/** Esquema simple de cada plantilla: rectángulos para las fotos y rayas para el texto. */
function EsquemaPlantilla({ id, activa, proporcion }: { id: PlantillaId; activa: boolean; proporcion: number }) {
  const w = 30
  const h = w / proporcion
  const vertical = proporcion <= 1
  const foto = 'var(--rosa)'
  const raya = (y: number) => <rect x={w * 0.2} y={y} width={w * 0.6} height={1.6} fill="var(--tinta-2)" />
  return (
    <svg viewBox={`0 0 ${w} ${h}`} className={`block w-full border ${activa ? 'border-coral outline outline-coral' : 'border-linea'} bg-white`}>
      {id === 'una-foto' && <rect width={w} height={h} fill={foto} />}
      {id === 'dos-fotos' &&
        (vertical ? (
          <>
            <rect x={2} y={2} width={w - 4} height={h / 2 - 3} fill={foto} />
            <rect x={2} y={h / 2 + 1} width={w - 4} height={h / 2 - 3} fill={foto} />
          </>
        ) : (
          <>
            <rect x={2} y={2} width={w / 2 - 3} height={h - 4} fill={foto} />
            <rect x={w / 2 + 1} y={2} width={w / 2 - 3} height={h - 4} fill={foto} />
          </>
        ))}
      {id === 'foto-texto' && (
        <>
          <rect x={2} y={2} width={w - 4} height={h * 0.72} fill={foto} />
          {raya(h * 0.85)}
        </>
      )}
      {id === 'solo-texto' && (
        <>
          {raya(h * 0.45)}
          {raya(h * 0.52)}
        </>
      )}
    </svg>
  )
}

function Colores({ valor, alCambiar }: { valor: string; alCambiar: (c: string) => void }) {
  const propio = !COLORES.some((c) => c.color === valor.toLowerCase())
  return (
    <div className="flex flex-wrap items-center gap-2">
      {COLORES.map((c) => (
        <button
          key={c.color}
          type="button"
          aria-label={c.nombre}
          aria-pressed={valor.toLowerCase() === c.color}
          onClick={() => alCambiar(c.color)}
          className={`size-9 rounded-sm border ${valor.toLowerCase() === c.color ? 'outline-2 outline-offset-2 outline-coral' : ''} border-linea`}
          style={{ background: c.color }}
        />
      ))}
      <label className={`relative grid size-9 place-items-center rounded-sm border border-linea text-[11px] ${propio ? 'outline-2 outline-offset-2 outline-coral' : ''}`} style={propio ? { background: valor } : undefined}>
        <span className={propio ? 'sr-only' : ''}>Otro</span>
        <input type="color" value={valor} onChange={(e) => alCambiar(e.target.value)} className="absolute inset-0 opacity-0" aria-label="Elegir otro color" />
      </label>
    </div>
  )
}

function Grupo({ titulo, children }: { titulo: string; children: React.ReactNode }) {
  return (
    <div className="space-y-2.5">
      <h4 className="versalitas text-[11px] text-tinta-2">{titulo}</h4>
      {children}
    </div>
  )
}

function Chip({ activo, onClick, children }: { activo: boolean; onClick: () => void; children: React.ReactNode }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activo}
      className={`versalitas rounded-sm border px-2.5 py-2 text-[11px] whitespace-nowrap ${activo ? 'border-coral bg-coral text-coral-texto' : 'border-linea'}`}
    >
      {children}
    </button>
  )
}

const lado = (v: number, a: string, b: string) => (Math.round(v) === 50 ? 'Centro' : v < 50 ? a : b)
const proporcionTexto = (p: number) => (Math.abs(p - 1) < 0.02 ? '1:1' : p > 1 ? `${p.toLocaleString('es-AR', { maximumFractionDigits: 1 })}:1` : `1:${(1 / p).toLocaleString('es-AR', { maximumFractionDigits: 1 })}`)

function Deslizador(props: { etiqueta: string; valor: number; min: number; max: number; paso: number; texto: string; alCambiar: (v: number) => void }) {
  return (
    <label className="grid grid-cols-[5.5rem_1fr_3.5rem] items-center gap-3 text-[14px]">
      <span className="text-tinta-2">{props.etiqueta}</span>
      <input type="range" min={props.min} max={props.max} step={props.paso} value={props.valor} onChange={(e) => props.alCambiar(Number(e.target.value))} />
      <span className="text-right tabular-nums">{props.texto}</span>
    </label>
  )
}

export function AvisoDpi({ dpi }: { dpi: number }) {
  if (dpi >= 250) return <span className="text-[12px] text-tinta-2">{dpi} dpi · bien</span>
  if (dpi >= 150) return <span className="bg-rosa px-1.5 py-0.5 text-[12px] text-rosa-texto">{dpi} dpi · justo</span>
  return <span className="bg-coral px-1.5 py-0.5 text-[12px] text-coral-texto">{dpi} dpi · puede salir pixelada</span>
}

function SelectorFoto({ alElegir, puedeQuitar }: { alElegir: (id: string | null) => void; puedeQuitar: boolean }) {
  const fotos = useProyecto((s) => s.proyecto.fotos)
  return (
    <div className="rounded-sm border border-linea bg-papel-2 p-3">
      {fotos.length === 0 ? (
        <p className="text-[13px] text-tinta-2">Todavía no subiste fotos. Volvé al paso 2.</p>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1 sin-barra">
          {fotos.map((f) => (
            <MiniFoto key={f.id} id={f.id} alTocar={() => alElegir(f.id)} />
          ))}
        </div>
      )}
      {puedeQuitar && (
        <Boton variante="chico" className="mt-3" onClick={() => alElegir(null)}>
          Dejar el marco sin foto
        </Boton>
      )}
    </div>
  )
}

function MiniFoto({ id, alTocar }: { id: string; alTocar: () => void }) {
  const url = useUrlFoto(id)
  return <button type="button" onClick={alTocar} className="size-16 shrink-0 bg-papel bg-cover bg-center" style={url ? { backgroundImage: `url(${url})` } : undefined} aria-label="Usar esta foto" />
}
