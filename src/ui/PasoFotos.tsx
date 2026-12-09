import {
  DndContext,
  DragOverlay,
  KeyboardSensor,
  MouseSensor,
  TouchSensor,
  pointerWithin,
  useSensor,
  useSensors,
  type DragEndEvent,
  type DragStartEvent,
} from '@dnd-kit/core'
import { SortableContext, rectSortingStrategy, sortableKeyboardCoordinates, useSortable } from '@dnd-kit/sortable'
import { CSS } from '@dnd-kit/utilities'
import { useState, type DragEvent } from 'react'
import { guardarFoto } from '../estado/almacen'
import { paginaVaciaEn } from '../pdf/plan'
import { diagramaDe, fotoPorId, useProyecto, type Foto, type Pagina } from '../estado/proyecto'
import { buscarFormato } from '../formatos'
import { ACEPTA, importarFoto } from '../fotos/importar'
import { confirmarBorrado, FotoDeBandeja, Miniatura, Tacho } from './Bandeja'
import { Boton, Titulo } from './comunes'
import { PaginaSvg, tramoVista, type TramoVista } from './PaginaSvg'

export function PasoFotos() {
  const { proyecto, agregarFotos, asignarFoto, moverPagina, activarPagina, irA, cambiarCantidad, borrarFotoCargada } = useProyecto()
  const formato = buscarFormato(proyecto.formatoId)
  const d = diagramaDe(proyecto)
  const medida = { ancho: d.pagina.ancho, alto: d.pagina.alto }
  const [progreso, setProgreso] = useState<{ hechas: number; total: number } | null>(null)
  const [fallidas, setFallidas] = useState<string[]>([])
  const [elegida, setElegida] = useState<string | null>(null)
  const [arrastrando, setArrastrando] = useState<string | null>(null)

  const sensores = useSensors(
    useSensor(MouseSensor, { activationConstraint: { distance: 6 } }),
    useSensor(TouchSensor, { activationConstraint: { delay: 200, tolerance: 8 } }),
    useSensor(KeyboardSensor, { coordinateGetter: sortableKeyboardCoordinates }),
  )

  async function subir(archivos: FileList | File[]) {
    const lista = [...archivos]
    if (!lista.length) return
    setFallidas([])
    setProgreso({ hechas: 0, total: lista.length })
    const malas: string[] = []
    for (const [i, file] of lista.entries()) {
      try {
        const { foto, blob } = await importarFoto(file)
        await guardarFoto(foto.id, blob)
        agregarFotos([foto])
      } catch {
        malas.push(file.name)
      }
      setProgreso({ hechas: i + 1, total: lista.length })
    }
    setProgreso(null)
    setFallidas(malas)
  }

  function soltarArchivos(e: DragEvent) {
    e.preventDefault()
    void subir(e.dataTransfer.files)
  }

  function alTerminar(e: DragEndEvent) {
    setArrastrando(null)
    const de = String(e.active.id)
    const a = e.over ? String(e.over.id) : null
    if (a === 'tacho' && de.startsWith('foto:')) return borrar(de.slice(5))
    if (!a?.startsWith('pag:')) return
    const hasta = proyecto.paginas.findIndex((p) => `pag:${p.id}` === a)
    if (de.startsWith('foto:')) asignarFoto(hasta, de.slice(5))
    if (de.startsWith('pag:')) {
      const desde = proyecto.paginas.findIndex((p) => `pag:${p.id}` === de)
      if (desde !== hasta) moverPagina(desde, hasta)
    }
  }

  function borrar(fotoId: string) {
    if (!confirmarBorrado(proyecto, fotoId)) return
    borrarFotoCargada(fotoId)
    setElegida(null)
  }

  function tocarPagina(i: number) {
    if (elegida) {
      asignarFoto(i, elegida)
      setElegida(null)
      return
    }
    activarPagina(i)
    irA(3)
  }

  // En el acordeón de 6 tiras el dorso es opcional: no cuenta como página vacía.
  const vacias = proyecto.paginas.filter((_, i) => paginaVaciaEn(proyecto, i) && !(formato.dorsoOpcional && i >= proyecto.paginas.length / 2)).length
  const activa = arrastrando?.startsWith('foto:') ? fotoPorId(proyecto, arrastrando.slice(5)) : null
  const paginaActiva = arrastrando?.startsWith('pag:') ? proyecto.paginas.find((p) => `pag:${p.id}` === arrastrando) : null

  return (
    <section>
      <Titulo detalle={formato.paginasVariables ? 'Se van poniendo en orden. Si no alcanzan las páginas, se agregan solas antes de la contratapa.' : 'Se van poniendo en orden en las páginas vacías. Después las podés mover.'}>Subí tus fotos</Titulo>

      <label
        onDragOver={(e) => e.preventDefault()}
        onDrop={soltarArchivos}
        className="mb-5 block cursor-pointer rounded-sm border border-dashed border-tinta-2 px-4 py-6 text-center"
      >
        <input type="file" accept={ACEPTA} multiple className="sr-only" onChange={(e) => void subir(e.target.files ?? [])} />
        <span className="versalitas block text-[13px]">{progreso ? `Preparando ${progreso.hechas} de ${progreso.total}` : 'Elegir fotos'}</span>
        <span className="mt-1 block text-[13px] text-tinta-2">Podés elegir varias a la vez. También fotos de iPhone (HEIC).</span>
      </label>
      {fallidas.length > 0 && (
        <p className="mb-4 bg-coral px-3 py-2 text-[13px] text-coral-texto">No pude abrir: {fallidas.join(', ')}. Probá exportarlas como JPG.</p>
      )}

      <DndContext sensors={sensores} collisionDetection={pointerWithin} onDragStart={(e: DragStartEvent) => setArrastrando(String(e.active.id))} onDragEnd={alTerminar} onDragCancel={() => setArrastrando(null)}>
        {proyecto.fotos.length > 0 && (
          <div className="mb-5">
            <p className="versalitas mb-2 text-[11px] text-tinta-2">Tus fotos · tocá una y después una página, o arrastrala</p>
            <div className="-mx-1 flex gap-3 overflow-x-auto px-1 pt-2 pb-2">
              {proyecto.fotos.map((f) => (
                <FotoDeBandeja key={f.id} foto={f} elegida={elegida === f.id} alTocar={() => setElegida(elegida === f.id ? null : f.id)} alBorrar={() => borrar(f.id)} />
              ))}
            </div>
            <div className="min-h-14">
              {arrastrando?.startsWith('foto:') ? (
                <Tacho visible />
              ) : (
                <p className="text-[12px] text-tinta-2">
                  {elegida ? 'Tocá una página para ponerla ahí, o el tachito para borrarla.' : 'Para borrar una foto, tocala y usá el tachito, o arrastrala al tacho que aparece acá.'}
                </p>
              )}
            </div>
          </div>
        )}

        {formato.paginasVariables && (
          <div className="mb-4 flex items-center justify-between gap-3 border-y border-linea py-3">
            <span className="text-[15px]">
              {proyecto.paginas.length} páginas
              <span className="block text-[12px] text-tinta-2">Siempre de a 4: cada hoja doblada da 4 páginas.</span>
            </span>
            <div className="flex gap-2">
              <Boton variante="chico" onClick={() => cambiarCantidad(-4)} aria-label="Sacar 4 páginas vacías" disabled={proyecto.paginas.length <= 8}>
                − 4
              </Boton>
              <Boton variante="chico" onClick={() => cambiarCantidad(4)} aria-label="Agregar 4 páginas">
                + 4
              </Boton>
            </div>
          </div>
        )}
        <p className="versalitas mb-2 text-[11px] text-tinta-2">Páginas en orden de lectura · mantené apretado para moverlas</p>
        <SortableContext items={proyecto.paginas.map((p) => `pag:${p.id}`)} strategy={rectSortingStrategy}>
          <ol className="grid grid-cols-4 gap-2">
            {proyecto.paginas.map((p, i) => (
              <PaginaOrdenable
                key={p.id}
                pagina={p}
                fotos={proyecto.fotos}
                tramo={tramoVista(proyecto, i)}
                etiqueta={formato.nombrePagina(i, proyecto.paginas.length)}
                medida={medida}
                resaltada={elegida !== null}
                alTocar={() => tocarPagina(i)}
              />
            ))}
          </ol>
        </SortableContext>

        <DragOverlay>
          {activa && <Miniatura foto={activa} className="w-16 opacity-90" />}
          {paginaActiva && (
            <div className="w-20 opacity-90 outline outline-coral">
              <PaginaSvg pagina={paginaActiva} fotos={proyecto.fotos} {...medida} tramo={tramoVista(proyecto, proyecto.paginas.indexOf(paginaActiva))} />
            </div>
          )}
        </DragOverlay>
      </DndContext>

      <div className="mt-6">
        {vacias > 0 && <p className="mb-3 text-[13px] text-tinta-2">{vacias === 1 ? 'Queda 1 página sin foto. Si la dejás así, sale en blanco.' : `Quedan ${vacias} páginas sin foto. Si las dejás así, salen en blanco.`}</p>}
        <Boton variante="principal" onClick={() => irA(3)}>
          Seguir: ajustar
        </Boton>
      </div>
    </section>
  )
}

function PaginaOrdenable({
  pagina,
  fotos,
  tramo,
  etiqueta,
  medida,
  resaltada,
  alTocar,
}: {
  pagina: Pagina
  fotos: Foto[]
  tramo: TramoVista | null
  etiqueta: string
  medida: { ancho: number; alto: number }
  resaltada: boolean
  alTocar: () => void
}) {
  const { attributes, listeners, setNodeRef, transform, transition, isDragging, isOver } = useSortable({ id: `pag:${pagina.id}` })
  return (
    <li ref={setNodeRef} style={{ transform: CSS.Transform.toString(transform), transition }} className={isDragging ? 'opacity-30' : ''}>
      <button type="button" onClick={alTocar} className="block w-full touch-manipulation text-left" {...listeners} {...attributes}>
        <div className={`border ${isOver ? 'border-coral' : resaltada ? 'border-dashed border-coral' : 'border-linea'}`}>
          <PaginaSvg pagina={pagina} fotos={fotos} {...medida} tramo={tramo} />
        </div>
        <span className="mt-1 block text-[12px] text-tinta-2">{etiqueta}</span>
      </button>
    </li>
  )
}
