import { useEffect, useState } from 'react'
import { medidaCm } from '../core/geometria'
import { diagramaDe, migrarProyecto, useProyecto, type Proyecto } from '../estado/proyecto'
import { abrirProyecto, borrarProyecto, crearProyecto, duplicarProyecto, exportarProyecto, importarProyecto, renombrarProyecto, todosLosProyectos } from '../estado/proyectos'
import { buscarFormato } from '../formatos'
import { Boton, Titulo } from './comunes'
import { Instalar } from './Instalar'
import { PaginaSvg, tramoVista } from './PaginaSvg'
import { descargar } from './salida'

const fecha = (ms: number) => new Date(ms).toLocaleString('es-AR', { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' })

export function MisProyectos() {
  const abierto = useProyecto((s) => s.proyecto.id)
  const [lista, setLista] = useState<Proyecto[] | null>(null)
  const [error, setError] = useState<string | null>(null)

  const recargar = () => todosLosProyectos().then((l) => setLista(l.map(migrarProyecto)))
  useEffect(() => {
    void recargar()
  }, [])

  async function importar(archivo: File | undefined) {
    if (!archivo) return
    setError(null)
    try {
      await importarProyecto(archivo)
    } catch (e) {
      setError(e instanceof Error ? e.message : 'No se pudo importar el archivo.')
    }
  }

  return (
    <section>
      <Titulo detalle="Se guardan solos en este dispositivo. Para pasarlos a otro, exportalos como archivo.">Mis proyectos</Titulo>

      <div className="mb-6 grid grid-cols-2 gap-2">
        <Boton variante="principal" onClick={() => void crearProyecto()}>
          Nuevo proyecto
        </Boton>
        <label className="versalitas flex cursor-pointer items-center justify-center rounded-sm border border-tinta px-3 py-3 text-center text-[13px]">
          Importar archivo
          <input type="file" accept=".zip,application/zip" className="sr-only" onChange={(e) => void importar(e.target.files?.[0])} />
        </label>
      </div>
      {error && <p className="mb-4 bg-coral px-3 py-2 text-[13px] text-coral-texto">{error}</p>}

      {lista === null ? (
        <p className="text-[14px] text-tinta-2">Cargando…</p>
      ) : (
        <ul className="space-y-3">
          {lista.map((p) => (
            <Tarjeta key={p.id} p={p} abierto={p.id === abierto} alCambiar={() => void recargar()} />
          ))}
        </ul>
      )}

      <Instalar />
    </section>
  )
}

function Tarjeta({ p, abierto, alCambiar }: { p: Proyecto; abierto: boolean; alCambiar: () => void }) {
  const [renombrando, setRenombrando] = useState(false)
  const [nombre, setNombre] = useState(p.nombre)
  const [ocupado, setOcupado] = useState(false)
  const formato = buscarFormato(p.formatoId)
  const d = diagramaDe(p)

  async function hacer(accion: () => Promise<unknown>) {
    setOcupado(true)
    try {
      await accion()
    } finally {
      setOcupado(false)
      alCambiar()
    }
  }

  return (
    <li className={`grid grid-cols-[4.5rem_1fr] gap-3 rounded-sm border bg-papel-2 p-3 ${abierto ? 'border-coral' : 'border-linea'}`}>
      <button type="button" onClick={() => void abrirProyecto(p.id)} aria-label={`Abrir ${p.nombre}`} className="self-start border border-linea">
        <PaginaSvg pagina={p.paginas[0]} fotos={p.fotos} ancho={d.pagina.ancho} alto={d.pagina.alto} guias={false} tramo={tramoVista(p, 0)} />
      </button>
      <div className="min-w-0">
        {renombrando ? (
          <form
            onSubmit={(e) => {
              e.preventDefault()
              setRenombrando(false)
              void hacer(() => renombrarProyecto(p.id, nombre.trim() || p.nombre))
            }}
            className="flex gap-2"
          >
            <input value={nombre} onChange={(e) => setNombre(e.target.value)} autoFocus aria-label="Nombre nuevo" className="min-w-0 flex-1 rounded-sm border border-linea bg-papel px-2 py-1 text-[15px]" />
            <Boton variante="chico" type="submit">
              Listo
            </Boton>
          </form>
        ) : (
          <button type="button" onClick={() => void abrirProyecto(p.id)} className="block w-full truncate text-left text-[16px] font-medium">
            {p.nombre}
          </button>
        )}
        <p className="mt-0.5 text-[12px] leading-snug text-tinta-2">
          {formato.nombre} · {p.paginas.length} págs. de {medidaCm(d.pagina.ancho, d.pagina.alto)}
          <br />
          {abierto ? 'Abierto ahora · ' : ''}
          {fecha(p.modificado)}
        </p>
        <div className="mt-2 flex flex-wrap gap-1.5">
          <Boton variante="chico" disabled={ocupado} onClick={() => void abrirProyecto(p.id)}>
            Abrir
          </Boton>
          <Boton variante="chico" disabled={ocupado} onClick={() => setRenombrando(!renombrando)}>
            Renombrar
          </Boton>
          <Boton variante="chico" disabled={ocupado} onClick={() => void hacer(() => duplicarProyecto(p.id))}>
            Duplicar
          </Boton>
          <Boton
            variante="chico"
            disabled={ocupado}
            onClick={() =>
              void hacer(async () => {
                const { bytes, nombre } = await exportarProyecto(p.id)
                descargar(bytes, nombre, 'application/zip')
              })
            }
          >
            Exportar
          </Boton>
          <Boton
            variante="chico"
            disabled={ocupado}
            onClick={() => {
              if (window.confirm(`¿Borrar «${p.nombre}»? Se borra de este dispositivo y no se puede deshacer. Si querés guardarlo, exportalo antes.`)) void hacer(() => borrarProyecto(p.id))
            }}
          >
            Borrar
          </Boton>
        </div>
      </div>
    </li>
  )
}
