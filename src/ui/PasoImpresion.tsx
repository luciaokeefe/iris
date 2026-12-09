import { useState } from 'react'
import { MAX_HOJAS_JUNTAS, repartirCuadernillos } from '../core/cuadernillos'
import { HOJAS } from '../core/hojas'
import type { HojaId } from '../core/tipos'
import { diagramaDe, hojasPorCuadernilloDe, useProyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'
import { guia, TIPOS_IMPRESION } from '../guia/contenido'
import { admiteTapaGruesa, creditos, notaParaImprenta, textoCuadernillos } from '../pdf/nota'
import { fotosDelPlan, nombreArchivo, planificar } from '../pdf/plan'
import { Boton, Creditos, Opcion, Titulo } from './comunes'
import { DibujoSvg } from './DibujoSvg'
import { AvisoDpi } from './PasoAjuste'
import { descargar, imprimir } from './salida'
import { VistaHoja } from './VistaHoja'

type Pestana = 'imprimir' | 'imprenta' | 'armado'

const PESTANAS: { id: Pestana; nombre: string }[] = [
  { id: 'imprimir', nombre: 'Imprimir' },
  { id: 'imprenta', nombre: 'Imprenta' },
  { id: 'armado', nombre: 'Armado' },
]

export function PasoImpresion() {
  const [pestana, setPestana] = useState<Pestana>('imprimir')
  return (
    <section>
      <div role="tablist" className="mb-6 flex border-b border-linea">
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
      {pestana === 'imprimir' && <PestanaImprimir irA={setPestana} />}
      {pestana === 'imprenta' && <PestanaImprenta />}
      {pestana === 'armado' && <PestanaArmado />}
    </section>
  )
}

function PestanaImprimir({ irA }: { irA: (p: Pestana) => void }) {
  const { proyecto, configurarImpresion, configurarEncuadernacion } = useProyecto()
  const enc = proyecto.encuadernacion
  const imp = proyecto.impresion
  const formato = buscarFormato(proyecto.formatoId)
  const d = diagramaDe(proyecto)
  const plan = planificar(proyecto)
  const vacias = plan.caras.flatMap((c) => c.vacias).length
  const hojasJuntas = Math.max(...repartirCuadernillos(proyecto.paginas.length / 4, hojasPorCuadernilloDe(proyecto)))
  const bajas = fotosDelPlan(plan).filter((p) => p.dpi < 150)
  const [estado, setEstado] = useState<string | null>(null)
  const [hojaVista, setHojaVista] = useState(0)
  const hoja = Math.min(hojaVista, d.hojas - 1)
  const caras = d.caras.map((c, i) => ({ ...c, i })).filter((c) => c.hoja === hoja)

  async function generar(accion: 'guardar' | 'imprimir') {
    try {
      setEstado('Preparando el PDF…')
      // pdf-lib es pesado: se carga recién cuando se arma el primer PDF.
      const { exportarPdf } = await import('../pdf/exportar')
      const bytes = await exportarPdf(proyecto, (h, t) => setEstado(`Preparando fotos: ${h} de ${t}`))
      if (accion === 'guardar') descargar(bytes, nombreArchivo(proyecto))
      else imprimir(bytes)
      setEstado(null)
    } catch (e) {
      setEstado(`No se pudo armar el PDF: ${e instanceof Error ? e.message : 'error desconocido'}`)
    }
  }

  return (
    <>
      <Titulo>¿Dónde lo vas a imprimir?</Titulo>
      <div className="grid grid-cols-2 gap-2">
        <Opcion
          activa={imp.donde === 'casa'}
          onClick={() => configurarImpresion({ donde: 'casa' })}
          titulo="En casa"
          detalle={formato.paginaFija ? 'Con sangrado y marcas para recortar cada pliego.' : 'Ocupa la hoja entera. La impresora deja un borde blanco finito.'}
        />
        <Opcion activa={imp.donde === 'imprenta'} onClick={() => configurarImpresion({ donde: 'imprenta' })} titulo="En una imprenta" detalle="Con sangrado y marcas de corte para un corte limpio." />
      </div>

      <h3 className="mt-6 mb-2 text-[16px] font-medium">¿En qué hoja?</h3>
      <div className="flex gap-2">
        {(Object.keys(HOJAS) as HojaId[]).map((h) => (
          <Opcion key={h} activa={imp.hoja === h} onClick={() => configurarImpresion({ hoja: h })} titulo={HOJAS[h].nombre} />
        ))}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-4">
        <div>
          <h3 className="mb-2 text-[16px] font-medium">Copias</h3>
          <div className="flex items-center gap-3">
            <Boton variante="chico" className="w-10" aria-label="Una copia menos" onClick={() => configurarImpresion({ copias: Math.max(1, imp.copias - 1) })}>
              −
            </Boton>
            <span className="min-w-6 text-center text-[18px] tabular-nums">{imp.copias}</span>
            <Boton variante="chico" className="w-10" aria-label="Una copia más" onClick={() => configurarImpresion({ copias: imp.copias + 1 })}>
              +
            </Boton>
          </div>
        </div>
        <div>
          <h3 className="mb-2 text-[16px] font-medium">Tinta</h3>
          <div className="flex gap-2">
            <Opcion activa={imp.color} onClick={() => configurarImpresion({ color: true })} titulo="Color" />
            <Opcion activa={!imp.color} onClick={() => configurarImpresion({ color: false })} titulo="B y N" />
          </div>
        </div>
      </div>

      {formato.cuadernillos && (
        <>
          <h3 className="mt-8 mb-2 text-[16px] font-medium">Encuadernación</h3>
          <p className="mb-3 text-[13px] text-tinta-2">
            Cada cuadernillo son hojas dobladas una dentro de la otra. Con muchas hojas conviene armar varios cuadernillos de 4 o 5 y coserlos juntos.
          </p>
          <div className="flex flex-wrap gap-2">
            <Opcion activa={!!enc.automatico} onClick={() => configurarEncuadernacion({ automatico: true })} titulo="Automático" />
            {[0, 3, 4, 5].map((n) => (
              <Opcion
                key={n}
                activa={!enc.automatico && enc.hojasPorCuadernillo === n}
                onClick={() => configurarEncuadernacion({ automatico: false, hojasPorCuadernillo: n })}
                titulo={n === 0 ? 'Todas juntas' : `De a ${n} hojas`}
              />
            ))}
          </div>
          <p className="mt-2 text-[14px]">
            {textoCuadernillos(proyecto)}
            {enc.automatico && <span className="text-tinta-2"> · elegido según la cantidad de hojas</span>}
          </p>
          {hojasJuntas > MAX_HOJAS_JUNTAS && (
            <p className="mt-2 rounded-sm bg-rosa px-3 py-2 text-[13px] text-rosa-texto">
              Ojo: {hojasJuntas} hojas en un solo cuadernillo es mucho para doblar y coser. Conviene «Automático» o de a 4 o 5.
            </p>
          )}
          <label className="mt-4 flex items-start gap-2 text-[14px]">
            <input type="checkbox" checked={enc.corrimiento} onChange={(e) => configurarEncuadernacion({ corrimiento: e.target.checked })} className="mt-1 size-4 shrink-0 accent-[var(--coral)]" />
            <span>
              Compensar el corrimiento
              <span className="block text-[12px] text-tinta-2">
                En cuadernillos gruesos las hojas de adentro sobresalen un poco. Esto corre su contenido hacia el lomo (0,1 mm por hoja) para que quede parejo si después refilás el borde.
              </span>
            </span>
          </label>
        </>
      )}

      <h3 className="mt-8 mb-2 text-[16px] font-medium">Así sale {d.hojas > 1 ? 'cada hoja' : 'la hoja'}</h3>
      {d.hojas > 1 && (
        <div className="mb-3 flex items-center justify-between gap-2">
          <Boton variante="chico" disabled={hoja === 0} onClick={() => setHojaVista(hoja - 1)} aria-label="Hoja anterior">
            ←
          </Boton>
          <span className="text-[14px]">
            Hoja {hoja + 1} de {d.hojas}
          </span>
          <Boton variante="chico" disabled={hoja === d.hojas - 1} onClick={() => setHojaVista(hoja + 1)} aria-label="Hoja siguiente">
            →
          </Boton>
        </div>
      )}
      <div className={`grid gap-3 ${caras.length > 1 && formato.orientacion === 'vertical' ? 'grid-cols-2' : ''}`}>
        {caras.map((c) => (
          <figure key={c.i}>
            {formato.dobleFaz && <figcaption className="versalitas mb-1 text-[11px] text-tinta-2">{c.lado === 'frente' ? 'Frente' : 'Dorso'}</figcaption>}
            <VistaHoja diagrama={d} proyecto={proyecto} cara={c.i} className="border border-linea" />
          </figure>
        ))}
      </div>
      <p className="mt-2 text-[12px] text-tinta-2">
        {formato.dobleFaz
          ? `Imprimí doble faz volteando por el borde ${formato.volteo}. Las páginas no quedan en orden en la hoja: se ordenan solas al doblar.`
          : 'Las páginas de arriba van dadas vuelta a propósito: quedan derechas al doblar.'}{' '}
        Línea coral: corte. Punteada: doblez.
      </p>
      {imp.donde === 'casa' && !d.recorte && (
        <label className="mt-3 flex items-center gap-2 text-[14px]">
          <input type="checkbox" checked={imp.marcarDobleces} onChange={(e) => configurarImpresion({ marcarDobleces: e.target.checked })} className="size-4 accent-[var(--coral)]" />
          Marcar también los dobleces en el PDF
        </label>
      )}

      {(vacias > 0 || bajas.length > 0) && (
        <div className="mt-5 space-y-2">
          {vacias > 0 && <p className="text-[13px]">{vacias === 1 ? 'Hay 1 página vacía: sale en blanco.' : `Hay ${vacias} páginas vacías: salen en blanco.`}</p>}
          {bajas.map((p) => (
            <p key={`${p.marcoId}-${p.pagina}`} className="flex items-center gap-2 text-[13px]">
              {formato.nombrePagina(p.pagina, proyecto.paginas.length)} <AvisoDpi dpi={p.dpi} />
            </p>
          ))}
        </div>
      )}

      <div className="mt-6 space-y-2">
        <Boton variante="principal" disabled={!!estado && estado.startsWith('Prep')} onClick={() => void generar('guardar')}>
          Guardar PDF para imprimir
        </Boton>
        <Boton disabled={!!estado && estado.startsWith('Prep')} onClick={() => void generar('imprimir')}>
          Imprimir ahora
        </Boton>
        {estado && (
          <p className="pt-1 text-[13px] text-tinta-2" role="status">
            {estado}
          </p>
        )}
      </div>

      <div className="mt-6 grid grid-cols-2 gap-2">
        <Boton variante="chico" onClick={() => irA('imprenta')}>
          Qué pedir en la imprenta →
        </Boton>
        <Boton variante="chico" onClick={() => irA('armado')}>
          Cómo armarlo →
        </Boton>
      </div>

      <div className="mt-8 border-t border-linea pt-4">
        <p className="mb-2 text-[13px] text-tinta-2">¿Primera vez con este formato? Imprimí la prueba (con las mismas páginas y cuadernillos que tu proyecto), doblala y fijate que los números queden en orden.</p>
        <Boton
          variante="chico"
          onClick={async () => {
            const { pdfDePrueba } = await import('../pdf/prueba')
            descargar(await pdfDePrueba(formato, imp.hoja, proyecto.paginas.length, hojasPorCuadernilloDe(proyecto)), `punk-sudoku_${formato.id}_prueba.pdf`)
          }}
        >
          Bajar PDF de prueba
        </Boton>
      </div>
    </>
  )
}

/** Qué pedirle a la imprenta: tipo de impresión, papel y el mensaje listo para WhatsApp. */
function PestanaImprenta() {
  const { proyecto, configurarImpresion } = useProyecto()
  const imp = proyecto.impresion
  const g = guia(proyecto)
  const [copiada, setCopiada] = useState(false)
  const [error, setError] = useState(false)
  const nota = notaParaImprenta(proyecto)

  async function copiar() {
    try {
      await navigator.clipboard.writeText(nota)
      setCopiada(true)
      setError(false)
      setTimeout(() => setCopiada(false), 2500)
    } catch {
      setError(true)
    }
  }

  return (
    <>
      <Titulo detalle={g.recomendacion}>¿Qué tipo de impresión?</Titulo>
      <div className="grid gap-2">
        {TIPOS_IMPRESION.map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => configurarImpresion({ tipo: imp.tipo === t.id ? null : t.id })}
            aria-pressed={imp.tipo === t.id}
            className={`rounded-sm border px-3 py-2.5 text-left ${imp.tipo === t.id ? 'border-coral bg-coral text-coral-texto' : 'border-linea bg-papel-2'}`}
          >
            <span className="block text-[14px] font-medium">{t.nombre}</span>
            <span className={`mt-0.5 block text-[12px] leading-snug ${imp.tipo === t.id ? 'opacity-90' : 'text-tinta-2'}`}>
              A favor: {t.pros} En contra: {t.contras}
            </span>
          </button>
        ))}
      </div>
      <p className="mt-2 text-[12px] text-tinta-2">Es opcional: si elegís una, va en el mensaje.</p>

      <h3 className="mt-8 mb-2 text-[16px] font-medium">Papel</h3>
      <dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1 text-[14px]">
        <dt className="text-tinta-2">Interior</dt>
        <dd>{g.papel.interior}</dd>
        {g.papel.tapa && (
          <>
            <dt className="text-tinta-2">Tapa</dt>
            <dd>{g.papel.tapa}</dd>
          </>
        )}
      </dl>
      <p className="mt-2 text-[13px] text-tinta-2">{g.papel.detalle}</p>
      {admiteTapaGruesa(proyecto) && (
        <label className="mt-3 flex items-start gap-2 text-[14px]">
          <input type="checkbox" checked={!!imp.tapaGruesa} onChange={(e) => configurarImpresion({ tapaGruesa: e.target.checked })} className="mt-1 size-4 shrink-0 accent-[var(--coral)]" />
          <span>
            Tapa en papel más grueso
            <span className="block text-[12px] text-tinta-2">Pide que la hoja de afuera (la que tiene la tapa y la contratapa) vaya en ilustración 250 g.</span>
          </span>
        </label>
      )}

      <h3 className="mt-8 mb-3 text-[16px] font-medium">Resumen</h3>
      <Creditos filas={creditos(proyecto)} />

      <h3 className="mt-8 mb-2 text-[16px] font-medium">Mensaje para mandar</h3>
      <pre className="rounded-sm border border-linea bg-papel-2 p-3 font-sans text-[13px] whitespace-pre-wrap select-all">{nota}</pre>
      <Boton variante="principal" className="mt-3" onClick={() => void copiar()}>
        {copiada ? 'Mensaje copiado' : 'Copiar mensaje'}
      </Boton>
      {error && <p className="mt-2 text-[13px] text-tinta-2">No pude copiar. Mantené apretado el texto de arriba para copiarlo.</p>}
      <p className="mt-2 text-[12px] text-tinta-2">Mandá también el PDF para imprimir (pestaña Imprimir).</p>
    </>
  )
}

/** Cómo armarlo: materiales y pasos con dibujos, y el instructivo en PDF. */
function PestanaArmado() {
  const { proyecto } = useProyecto()
  const g = guia(proyecto)
  const [estado, setEstado] = useState<string | null>(null)

  async function bajar() {
    try {
      setEstado('Preparando el instructivo…')
      const { pdfInstructivo } = await import('../pdf/instructivo')
      descargar(await pdfInstructivo(proyecto), nombreArchivo(proyecto).replace('_imprimir.pdf', '_instructivo.pdf'))
      setEstado(null)
    } catch (e) {
      setEstado(`No se pudo armar el instructivo: ${e instanceof Error ? e.message : 'error desconocido'}`)
    }
  }

  return (
    <>
      <Titulo detalle={`Medida final de cada página: ${g.medidaFinal}.`}>Cómo armarlo</Titulo>

      <h3 className="mb-2 text-[16px] font-medium">Vas a necesitar</h3>
      <ul className="mb-8 list-disc space-y-1 pl-5 text-[14px]">
        {g.materiales.map((m) => (
          <li key={m}>{m}</li>
        ))}
      </ul>

      <ol className="space-y-6">
        {g.pasos.map((p, i) => (
          <li key={p.titulo} className="grid grid-cols-[1fr_7.5rem] gap-3 sm:grid-cols-[1fr_11rem]">
            <div>
              <h4 className="text-[15px] font-medium">
                <span className="mr-1.5 text-coral tabular-nums">{i + 1}.</span>
                {p.titulo}
              </h4>
              <p className="mt-1 text-[14px] leading-snug text-tinta-2">{p.texto}</p>
            </div>
            {p.dibujo ? <DibujoSvg dibujo={p.dibujo} className="border border-linea" /> : <span />}
          </li>
        ))}
      </ol>

      <Boton variante="principal" className="mt-8" disabled={!!estado && estado.startsWith('Prep')} onClick={() => void bajar()}>
        Bajar instructivo en PDF
      </Boton>
      {estado && (
        <p className="mt-2 text-[13px] text-tinta-2" role="status">
          {estado}
        </p>
      )}
    </>
  )
}
