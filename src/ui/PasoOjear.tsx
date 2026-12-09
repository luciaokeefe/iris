import { useEffect, useRef, useState, type PointerEvent as PE } from 'react'
import { pliegosDeLectura, type Pliego } from '../core/lectura'
import { imprimeDorso } from '../pdf/plan'
import { diagramaDe, useProyecto, type Proyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'
import { Boton, Titulo } from './comunes'
import { PaginaSvg, tramoVista } from './PaginaSvg'

type Giro = 'adelante' | 'atras' | null

const DURACION_MS = 550

/**
 * La revista armada, para ojearla antes de imprimir: tapa sola, páginas de a pares y contratapa sola.
 * Se pasa de página deslizando, tocando el costado, con las flechas o con el teclado.
 */
export function PasoOjear() {
  const { proyecto, irA, activarPagina } = useProyecto()
  const formato = buscarFormato(proyecto.formatoId)
  const total = proyecto.paginas.length
  const d = diagramaDe(proyecto)
  const pw = d.pagina.ancho
  const ph = d.pagina.alto
  const lectura = formato.lectura ? formato.lectura(total) : pliegosDeLectura(total).map((paginas) => ({ paginas, disposicion: 'horizontal' as const }))
  const pliegos: Pliego[] = lectura.map((x) => x.paginas)
  const [i, setI] = useState(0)
  const [giro, setGiro] = useState<Giro>(null)
  const actual = pliegos[Math.min(i, pliegos.length - 1)]
  const siguiente = pliegos[i + 1]
  const anterior = pliegos[i - 1]

  const sinMovimiento = typeof window !== 'undefined' && window.matchMedia?.('(prefers-reduced-motion: reduce)').matches

  function ir(dir: 'adelante' | 'atras') {
    if (giro) return
    const destino = i + (dir === 'adelante' ? 1 : -1)
    if (destino < 0 || destino >= pliegos.length) return
    // La hoja gira solo entre pliegos lado a lado; los de arriba/abajo (serpentina) cambian directo.
    const lado = (k: number) => lectura[k].disposicion === 'horizontal'
    if (sinMovimiento || !lado(i) || !lado(destino)) setI(destino)
    else setGiro(dir)
  }

  function terminarGiro() {
    setI((x) => x + (giro === 'adelante' ? 1 : -1))
    setGiro(null)
  }

  // Flechas del teclado.
  const irRef = useRef(ir)
  irRef.current = ir
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if ((e.target as HTMLElement).closest('input, textarea')) return
      if (e.key === 'ArrowRight') irRef.current('adelante')
      if (e.key === 'ArrowLeft') irRef.current('atras')
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [])

  // Deslizar con el dedo, o tocar el costado derecho / izquierdo.
  const inicio = useRef<{ x: number; y: number } | null>(null)
  function onPointerDown(e: PE<HTMLDivElement>) {
    inicio.current = { x: e.clientX, y: e.clientY }
    // Que el gesto termine acá aunque el dedo o el mouse salgan de la revista.
    e.currentTarget.setPointerCapture?.(e.pointerId)
  }
  function onPointerUp(e: PE<HTMLDivElement>) {
    const a = inicio.current
    inicio.current = null
    if (!a) return
    const dx = e.clientX - a.x
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(e.clientY - a.y)) return ir(dx < 0 ? 'adelante' : 'atras')
    const caja = e.currentTarget.getBoundingClientRect()
    ir(e.clientX > caja.left + caja.width / 2 ? 'adelante' : 'atras')
  }

  // Qué se ve quieto debajo y qué hoja gira.
  let base: Pliego = actual
  let hoja: { lado: 'der' | 'izq'; frente: number | null; dorso: number | null } | null = null
  if (giro === 'adelante' && siguiente) {
    base = [actual[0], siguiente[1]]
    hoja = { lado: 'der', frente: actual[1], dorso: siguiente[0] }
  }
  if (giro === 'atras' && anterior) {
    base = [anterior[0], actual[1]]
    hoja = { lado: 'izq', frente: actual[0], dorso: anterior[1] }
  }

  const nombre = (p: Pliego) => {
    const [a, b] = p
    if (a === null && b !== null) return formato.nombrePagina(b, total)
    if (b === null && a !== null) return formato.nombrePagina(a, total)
    return `Págs. ${(a ?? 0) + 1} y ${(b ?? 0) + 1}`
  }
  const paginaParaEditar = actual[1] ?? actual[0] ?? 0
  const vertical = lectura[Math.min(i, lectura.length - 1)]?.disposicion === 'vertical'

  if (formato.vista === 'tira') return <OjearTira proyecto={proyecto} pw={pw} ph={ph} />

  return (
    <section>
      <Titulo detalle="Así se ve armada. Deslizá o tocá el costado para pasar de página.">Ojeala antes de imprimir</Titulo>

      <div className="mb-3 flex items-baseline justify-between text-[14px]">
        <span className="font-medium">{nombre(actual)}</span>
        <span className="text-tinta-2 tabular-nums">
          {i + 1} de {pliegos.length}
        </span>
      </div>

      <div
        className="relative mx-auto max-w-[640px] cursor-pointer touch-pan-y select-none"
        style={{ aspectRatio: vertical ? `${pw / (2 * ph)}` : `${(2 * pw) / ph}`, perspective: '2200px', // Un pliego de arriba/abajo es muy alto: se limita para que entre entero en la pantalla.
          maxWidth: vertical ? `calc(32dvh * ${(pw / ph).toFixed(3)})` : undefined }}
        onPointerDown={onPointerDown}
        onPointerUp={onPointerUp}
        onPointerCancel={() => (inicio.current = null)}
        // Sin esto, con el mouse el navegador arrastra la imagen y el gesto se corta.
        onDragStart={(e) => e.preventDefault()}
        role="group"
        aria-label={`Revista abierta en ${nombre(actual)}`}
      >
        <Cara proyecto={proyecto} pagina={base[0]} lado={vertical ? 'arriba' : 'izq'} pw={pw} ph={ph} />
        <Cara proyecto={proyecto} pagina={base[1]} lado={vertical ? 'abajo' : 'der'} pw={pw} ph={ph} />
        {hoja && (
          <div
            key={`${i}-${giro}`}
            className={`absolute top-0 h-full w-1/2 ${hoja.lado === 'der' ? 'left-1/2 origin-left' : 'left-0 origin-right'}`}
            style={{
              transformStyle: 'preserve-3d',
              animation: `${hoja.lado === 'der' ? 'iris-pasar-adelante' : 'iris-pasar-atras'} ${DURACION_MS}ms cubic-bezier(.45,.05,.3,1) forwards`,
            }}
            onAnimationEnd={terminarGiro}
          >
            <Cara proyecto={proyecto} pagina={hoja.frente} lado={hoja.lado} pw={pw} ph={ph} llena />
            <Cara proyecto={proyecto} pagina={hoja.dorso} lado={hoja.lado === 'der' ? 'izq' : 'der'} pw={pw} ph={ph} llena dorso />
          </div>
        )}
        {/* El lomo: una línea finita en el medio, solo si hay páginas de los dos lados. */}
        {base[0] !== null && base[1] !== null &&
          (vertical ? (
            <div className="pointer-events-none absolute inset-x-0 top-1/2 h-px -translate-y-1/2 bg-black/15" />
          ) : (
            <div className="pointer-events-none absolute inset-y-0 left-1/2 w-px -translate-x-1/2 bg-black/15" />
          ))}
      </div>

      <div className="mt-4 grid grid-cols-2 gap-2">
        <Boton variante="chico" disabled={i === 0 || !!giro} onClick={() => ir('atras')}>
          ← Anterior
        </Boton>
        <Boton variante="chico" disabled={i === pliegos.length - 1 || !!giro} onClick={() => ir('adelante')}>
          Siguiente →
        </Boton>
      </div>

      <div className="-mx-1 mt-5 flex gap-2 overflow-x-auto px-1 pb-2" aria-label="Saltar a">
        {pliegos.map((p, j) => (
          <button
            key={j}
            type="button"
            onClick={() => !giro && setI(j)}
            aria-current={j === i}
            aria-label={nombre(p)}
            className={`flex shrink-0 self-start border ${lectura[j].disposicion === 'vertical' ? 'flex-col' : ''} ${j === i ? 'border-coral outline outline-coral' : 'border-linea'}`}
          >
            {p.map((pg, k) => (
              <div key={k} className={lectura[j].disposicion === 'vertical' ? 'w-5' : 'w-7'} style={{ aspectRatio: `${pw / ph}` }}>
                {pg !== null && <PaginaSvg pagina={proyecto.paginas[pg]} fotos={proyecto.fotos} ancho={pw} alto={ph} guias={false} tramo={tramoVista(proyecto, pg)} />}
              </div>
            ))}
          </button>
        ))}
      </div>

      <div className="mt-6 space-y-2">
        <Boton
          onClick={() => {
            activarPagina(paginaParaEditar)
            irA(3)
          }}
        >
          Editar {formato.nombrePagina(paginaParaEditar, total).toLowerCase()}
        </Boton>
        <Boton variante="principal" onClick={() => irA(5)}>
          Seguir: imprimir
        </Boton>
      </div>
    </section>
  )
}

/** Una página de la revista abierta. Sin página (antes de la tapa o después de la contratapa) no se dibuja nada. */
function Cara({ proyecto, pagina, lado, pw, ph, llena, dorso }: { proyecto: Proyecto; pagina: number | null; lado: 'izq' | 'der' | 'arriba' | 'abajo'; pw: number; ph: number; llena?: boolean; dorso?: boolean }) {
  const posiciones = { izq: 'left-0 top-0 h-full w-1/2', der: 'left-1/2 top-0 h-full w-1/2', arriba: 'left-0 top-0 h-1/2 w-full', abajo: 'left-0 top-1/2 h-1/2 w-full' }
  const posicion = llena ? 'inset-0' : posiciones[lado]
  return (
    <div
      className={`absolute ${posicion}`}
      style={{ backfaceVisibility: 'hidden', WebkitBackfaceVisibility: 'hidden', transform: dorso ? 'rotateY(180deg)' : undefined }}
    >
      {pagina !== null && (
        <div className="h-full w-full overflow-hidden border border-linea bg-white">
          <PaginaSvg pagina={proyecto.paginas[pagina]} fotos={proyecto.fotos} ancho={pw} alto={ph} guias={false} tramo={tramoVista(proyecto, pagina)} className="h-full" />
        </div>
      )}
    </div>
  )
}

/** Acordeón panorámico: se lee desplegado de corrido. El dorso, abajo, solo si tiene algo. */
function OjearTira({ proyecto, pw, ph }: { proyecto: Proyecto; pw: number; ph: number }) {
  const { irA, activarPagina } = useProyecto()
  const d = diagramaDe(proyecto)
  const conDorso = imprimeDorso(proyecto)
  const tiras = d.caras.filter((c) => c.lado === 'frente' || conDorso).map((c) => ({ lado: c.lado, paginas: [...c.lugares].sort((a, b) => a.rect.x - b.rect.x).map((l) => l.pagina) }))
  return (
    <section>
      <Titulo detalle="Así se ve desplegado. Tocá un panel para editarlo.">Ojealo antes de imprimir</Titulo>
      {tiras.map((t) => (
        <figure key={t.lado} className="mb-6">
          <figcaption className="versalitas mb-2 text-[11px] text-tinta-2">{t.lado === 'frente' ? 'Frente' : 'Dorso (dado vuelta)'}</figcaption>
          <div className="flex border border-linea bg-white">
            {t.paginas.map((pg) => (
              <button
                key={pg}
                type="button"
                className="flex-1 border-r border-black/10 last:border-r-0"
                style={{ aspectRatio: `${pw / ph}` }}
                onClick={() => {
                  activarPagina(pg)
                  irA(3)
                }}
                aria-label={`Editar ${pg + 1}`}
              >
                <PaginaSvg pagina={proyecto.paginas[pg]} fotos={proyecto.fotos} ancho={pw} alto={ph} guias={false} tramo={tramoVista(proyecto, pg)} />
              </button>
            ))}
          </div>
        </figure>
      ))}
      {!conDorso && <p className="mb-6 text-[13px] text-tinta-2">El dorso está vacío: se imprime de un solo lado. Si querés usarlo, poné fotos o texto en los paneles Dorso 1 a 6.</p>}
      <Boton variante="principal" onClick={() => irA(5)}>
        Seguir: imprimir
      </Boton>
    </section>
  )
}
