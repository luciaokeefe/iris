import { useState } from 'react'
import { diagramar } from '../core/geometria'
import { HOJAS } from '../core/hojas'
import type { HojaId } from '../core/tipos'
import { useProyecto } from '../estado/proyecto'
import { buscarFormato } from '../formatos'
import { creditos, notaParaImprenta } from '../pdf/nota'
import { nombreArchivo, planificar } from '../pdf/plan'
import { Boton, Creditos, Opcion, Titulo } from './comunes'
import { AvisoDpi } from './PasoAjuste'
import { descargar, imprimir } from './salida'
import { VistaHoja } from './VistaHoja'

export function PasoImpresion() {
  const { proyecto, configurarImpresion } = useProyecto()
  const imp = proyecto.impresion
  const formato = buscarFormato(proyecto.formatoId)
  const d = diagramar(formato, imp.hoja, imp.donde, proyecto.paginas.length)
  const plan = planificar(proyecto)
  const vacias = plan.caras.flatMap((c) => c.vacias).length
  const bajas = plan.caras.flatMap((c) => c.piezas).filter((p) => p.dpi < 150)
  const [estado, setEstado] = useState<string | null>(null)
  const [copiada, setCopiada] = useState(false)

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

  async function copiarNota() {
    try {
      await navigator.clipboard.writeText(notaParaImprenta(proyecto))
      setCopiada(true)
      setTimeout(() => setCopiada(false), 2500)
    } catch {
      setEstado('No pude copiar. Mantené apretado el texto de la nota para copiarlo.')
    }
  }

  return (
    <section>
      <Titulo>¿Dónde lo vas a imprimir?</Titulo>
      <div className="grid grid-cols-2 gap-2">
        <Opcion activa={imp.donde === 'casa'} onClick={() => configurarImpresion({ donde: 'casa' })} titulo="En casa" detalle="Ocupa la hoja entera. La impresora deja un borde blanco finito." />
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

      <h3 className="mt-8 mb-2 text-[16px] font-medium">Así sale la hoja</h3>
      <VistaHoja diagrama={d} proyecto={proyecto} className="border border-linea" />
      <p className="mt-2 text-[12px] text-tinta-2">
        Las páginas de arriba van dadas vuelta a propósito: quedan derechas al doblar. Línea coral: corte. Punteada: doblez.
      </p>
      {imp.donde === 'casa' && (
        <label className="mt-3 flex items-center gap-2 text-[14px]">
          <input type="checkbox" checked={imp.marcarDobleces} onChange={(e) => configurarImpresion({ marcarDobleces: e.target.checked })} className="size-4 accent-[var(--coral)]" />
          Marcar también los dobleces en el PDF
        </label>
      )}

      <h3 className="mt-8 mb-3 text-[16px] font-medium">Para la imprenta</h3>
      <Creditos filas={creditos(proyecto)} />
      <p className="mt-3 text-[13px] text-tinta-2">{formato.papel.detalle}</p>

      {(vacias > 0 || bajas.length > 0) && (
        <div className="mt-5 space-y-2">
          {vacias > 0 && <p className="text-[13px]">{vacias === 1 ? 'Hay 1 página sin foto: sale en blanco.' : `Hay ${vacias} páginas sin foto: salen en blanco.`}</p>}
          {bajas.map((p) => (
            <p key={p.pagina} className="flex items-center gap-2 text-[13px]">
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
        <Boton onClick={() => void copiarNota()}>{copiada ? 'Nota copiada' : 'Copiar nota para la imprenta'}</Boton>
        {estado && <p className="pt-1 text-[13px] text-tinta-2" role="status">{estado}</p>}
      </div>

      <details className="mt-6 text-[14px]">
        <summary className="cursor-pointer text-tinta-2">Ver la nota</summary>
        <pre className="mt-2 font-sans text-[13px] whitespace-pre-wrap select-all">{notaParaImprenta(proyecto)}</pre>
      </details>

      <div className="mt-8 border-t border-linea pt-4">
        <p className="mb-2 text-[13px] text-tinta-2">¿Primera vez con este formato? Imprimí la hoja de prueba, doblala y fijate que los números queden en orden.</p>
        <Boton variante="chico" onClick={async () => {
            const { pdfDePrueba } = await import('../pdf/prueba')
            descargar(await pdfDePrueba(formato, imp.hoja), `iris_${formato.id}_prueba.pdf`)
          }}>
          Bajar PDF de prueba
        </Boton>
      </div>
    </section>
  )
}
