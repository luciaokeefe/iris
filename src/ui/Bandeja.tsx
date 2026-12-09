import { useDraggable, useDroppable, type DragMoveEvent } from '@dnd-kit/core'
import type { Foto, Proyecto } from '../estado/proyecto'
import { useUrlFoto } from './comunes'

export function Miniatura({ foto, className = '' }: { foto: Foto; className?: string }) {
  const url = useUrlFoto(foto.id)
  return <div className={`aspect-square bg-papel-2 bg-cover bg-center ${className}`} style={url ? { backgroundImage: `url(${url})` } : undefined} />
}

/**
 * Una foto de "Tus fotos": se toca o se arrastra. Cuando está elegida aparece el tachito para borrarla.
 */
export function FotoDeBandeja({ foto, elegida, alTocar, alBorrar }: { foto: Foto; elegida: boolean; alTocar: () => void; alBorrar: () => void }) {
  const { attributes, listeners, setNodeRef, isDragging } = useDraggable({ id: `foto:${foto.id}` })
  return (
    <div className={`relative shrink-0 ${isDragging ? 'opacity-30' : ''}`}>
      <button
        ref={setNodeRef}
        type="button"
        onClick={alTocar}
        aria-label={`Foto ${foto.nombre}`}
        className={`block touch-manipulation ${elegida ? 'outline-2 outline-offset-2 outline-coral' : ''}`}
        {...listeners}
        {...attributes}
        aria-pressed={elegida}
      >
        <Miniatura foto={foto} className="w-16" />
      </button>
      {elegida && (
        <button
          type="button"
          onClick={alBorrar}
          aria-label={`Borrar la foto ${foto.nombre}`}
          className="absolute -top-2 -right-2 grid size-7 place-items-center rounded-full border-2 border-white bg-coral text-coral-texto"
        >
          <IconoTacho />
        </button>
      )}
    </div>
  )
}

function IconoTacho({ className = 'size-3.5' }: { className?: string }) {
  return (
    <svg viewBox="0 0 16 16" fill="none" stroke="currentColor" strokeWidth={1.6} strokeLinecap="round" className={className} aria-hidden="true">
      <path d="M2.5 4h11M6.5 4V2.5h3V4M4 4l.7 9.5h6.6L12 4M6.8 6.5v4.5M9.2 6.5v4.5" />
    </svg>
  )
}

/**
 * Lugar donde soltar una foto para borrarla. Aparece solo mientras se arrastra una foto, justo debajo
 * de "Tus fotos" (no flotando: así nunca tapa un marco donde se quiere soltar la foto).
 */
export function Tacho({ visible }: { visible: boolean }) {
  const { setNodeRef, isOver } = useDroppable({ id: 'tacho' })
  if (!visible) return null
  return (
    <div
      ref={setNodeRef}
      data-tacho
      className={`flex h-14 items-center justify-center gap-2 rounded-sm border-2 border-dashed px-3 text-[14px] ${isOver ? 'border-coral bg-coral text-coral-texto' : 'border-coral text-coral'}`}
    >
      <IconoTacho className="size-5" />
      Soltala acá para borrarla
    </div>
  )
}

/** Si la foto está puesta en alguna página, pregunta antes de borrarla. */
export function confirmarBorrado(p: Proyecto, fotoId: string): boolean {
  const usos = p.paginas.filter((pg) => pg.marcos.some((m) => m.fotoId === fotoId)).length
  if (!usos) return true
  const donde = usos === 1 ? 'en 1 página' : `en ${usos} páginas`
  return window.confirm(`Esta foto está ${donde}. Si la borrás, esos marcos quedan vacíos (lo podés deshacer). ¿Borrarla?`)
}

/** Dónde está el dedo (o el mouse) durante un arrastre de dnd-kit, en coordenadas de la pantalla. */
export function puntero(e: Pick<DragMoveEvent, 'activatorEvent' | 'delta'>): { x: number; y: number } | null {
  const a = e.activatorEvent as PointerEvent | MouseEvent | TouchEvent | null
  if (!a) return null
  const p = 'touches' in a ? (a.touches[0] ?? a.changedTouches[0]) : a
  if (!p) return null
  return { x: p.clientX + e.delta.x, y: p.clientY + e.delta.y }
}
