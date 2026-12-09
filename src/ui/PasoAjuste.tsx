import { useState } from 'react'
import { diagramar } from '../core/geometria'
import { AJUSTE_INICIAL, ZOOM_MAX, calcularRecorte, dpiEfectivo, type Ajuste } from '../core/recorte'
import { fotoPorId, useProyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'
import { Boton, Titulo, useUrlFoto } from './comunes'
import { VistaPagina } from './VistaPagina'

const RAPIDOS: { etiqueta: string; cambio: Partial<Ajuste> }[] = [
  { etiqueta: 'Centro', cambio: { x: 50, y: 50 } },
  { etiqueta: '← Izq', cambio: { x: 0 } },
  { etiqueta: 'Der →', cambio: { x: 100 } },
  { etiqueta: '↑ Arriba', cambio: { y: 0 } },
  { etiqueta: '↓ Abajo', cambio: { y: 100 } },
  { etiqueta: 'Reset', cambio: AJUSTE_INICIAL },
]

export function PasoAjuste() {
  const { proyecto, paginaActiva: i, activarPagina, ajustar, asignarFoto, irA } = useProyecto()
  const [cambiando, setCambiando] = useState(false)
  const formato = buscarFormato(proyecto.formatoId)
  const total = proyecto.paginas.length
  const d = diagramar(formato, proyecto.impresion.hoja, proyecto.impresion.donde, total)
  const proporcion = d.pagina.ancho / d.pagina.alto
  const pagina = proyecto.paginas[Math.min(i, total - 1)]
  const foto = fotoPorId(proyecto, pagina.fotoId)
  const a = pagina.ajuste

  const dpi = foto ? dpiEfectivo(calcularRecorte({ w: foto.ancho, h: foto.alto }, { w: d.pagina.ancho, h: d.pagina.alto }, a), { w: d.pagina.ancho, h: d.pagina.alto }) : null

  return (
    <section>
      <Titulo detalle="Arrastrá la foto con el dedo para moverla y pellizcá para acercarla.">Ajustá cada página</Titulo>

      <div className="-mx-1 mb-4 flex gap-2 overflow-x-auto px-1 pb-2">
        {proyecto.paginas.map((p, j) => (
          <button key={p.id} type="button" onClick={() => activarPagina(j)} className="w-12 shrink-0 text-left" aria-pressed={j === i}>
            <VistaPagina foto={fotoPorId(proyecto, p.fotoId)} ajuste={p.ajuste} proporcion={proporcion} vacia="" className={`border ${j === i ? 'border-coral outline outline-coral' : 'border-linea'}`} />
            <span className={`mt-1 block text-[11px] ${j === i ? 'text-coral' : 'text-tinta-2'}`}>{j + 1}</span>
          </button>
        ))}
      </div>

      <div className="mb-2 flex items-baseline justify-between">
        <h3 className="text-[18px] font-medium">{formato.nombrePagina(i, total)}</h3>
        {dpi !== null && <AvisoDpi dpi={dpi} />}
      </div>

      <div className="mx-auto max-w-[230px] sm:max-w-[320px]">
        <VistaPagina foto={foto} ajuste={a} proporcion={proporcion} alAjustar={(n) => ajustar(i, n)} vacia="Esta página no tiene foto" className="border border-linea" />
      </div>

      <div className="mt-3 grid grid-cols-3 gap-2 whitespace-nowrap">
        <Boton variante="chico" disabled={i === 0} onClick={() => activarPagina(i - 1)}>
          ← Anterior
        </Boton>
        <Boton variante="chico" onClick={() => setCambiando(!cambiando)}>
          {foto ? 'Cambiar' : 'Elegir foto'}
        </Boton>
        <Boton variante="chico" disabled={i === total - 1} onClick={() => activarPagina(i + 1)}>
          Siguiente →
        </Boton>
      </div>

      {cambiando && (
        <SelectorFoto
          alElegir={(id) => {
            asignarFoto(i, id)
            setCambiando(false)
          }}
          puedeQuitar={!!foto}
        />
      )}

      {foto && (
        <div className="mt-5 space-y-4">
          <div className="flex flex-wrap gap-1.5">
            {RAPIDOS.map((r) => (
              <Boton key={r.etiqueta} variante="chico" onClick={() => ajustar(i, r.cambio)}>
                {r.etiqueta}
              </Boton>
            ))}
          </div>
          <Deslizador etiqueta="Horizontal" valor={a.x} min={0} max={100} paso={1} texto={`${Math.round(a.x)}%`} alCambiar={(x) => ajustar(i, { x })} />
          <Deslizador etiqueta="Vertical" valor={a.y} min={0} max={100} paso={1} texto={`${Math.round(a.y)}%`} alCambiar={(y) => ajustar(i, { y })} />
          <Deslizador
            etiqueta="Zoom"
            valor={a.zoom}
            min={1}
            max={ZOOM_MAX}
            paso={0.05}
            texto={`${a.zoom.toLocaleString('es-AR', { minimumFractionDigits: 1, maximumFractionDigits: 1 })}×`}
            alCambiar={(zoom) => ajustar(i, { zoom })}
          />
        </div>
      )}

      <Boton variante="principal" className="mt-6" onClick={() => irA(4)}>
        Seguir: imprimir
      </Boton>
    </section>
  )
}

function Deslizador(props: { etiqueta: string; valor: number; min: number; max: number; paso: number; texto: string; alCambiar: (v: number) => void }) {
  return (
    <label className="grid grid-cols-[5.5rem_1fr_3rem] items-center gap-3 text-[14px]">
      <span className="text-tinta-2">{props.etiqueta}</span>
      <input type="range" min={props.min} max={props.max} step={props.paso} value={props.valor} onChange={(e) => props.alCambiar(Number(e.target.value))} />
      <span className="text-right tabular-nums">{props.texto}</span>
    </label>
  )
}

export function AvisoDpi({ dpi }: { dpi: number }) {
  if (dpi >= 250) return <span className="text-[12px] text-tinta-2">{dpi} dpi · bien</span>
  if (dpi >= 150) return <span className="bg-rosa px-1.5 py-0.5 text-[12px] text-tinta">{dpi} dpi · justo</span>
  return <span className="bg-coral px-1.5 py-0.5 text-[12px] text-coral-texto">{dpi} dpi · puede salir pixelada</span>
}

function SelectorFoto({ alElegir, puedeQuitar }: { alElegir: (id: string | null) => void; puedeQuitar: boolean }) {
  const fotos = useProyecto((s) => s.proyecto.fotos)
  return (
    <div className="mt-3 rounded-sm border border-linea bg-papel-2 p-3">
      {fotos.length === 0 ? (
        <p className="text-[13px] text-tinta-2">Todavía no subiste fotos. Volvé al paso 2.</p>
      ) : (
        <div className="flex gap-2 overflow-x-auto pb-1">
          {fotos.map((f) => (
            <MiniFoto key={f.id} id={f.id} alTocar={() => alElegir(f.id)} />
          ))}
        </div>
      )}
      {puedeQuitar && (
        <Boton variante="chico" className="mt-3" onClick={() => alElegir(null)}>
          Dejar la página sin foto
        </Boton>
      )}
    </div>
  )
}

function MiniFoto({ id, alTocar }: { id: string; alTocar: () => void }) {
  const url = useUrlFoto(id)
  return (
    <button type="button" onClick={alTocar} className="size-16 shrink-0 bg-papel bg-cover bg-center" style={url ? { backgroundImage: `url(${url})` } : undefined} aria-label="Usar esta foto" />
  )
}
