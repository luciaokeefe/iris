import { useEffect, useState, type ButtonHTMLAttributes, type ReactNode } from 'react'
import { urlFoto } from '../estado/almacen'

type Variante = 'principal' | 'secundario' | 'chico'

export function Boton({ variante = 'secundario', className = '', ...props }: ButtonHTMLAttributes<HTMLButtonElement> & { variante?: Variante }) {
  const estilos: Record<Variante, string> = {
    principal: 'bg-coral text-coral-texto px-4 py-3.5 text-[13px] w-full',
    secundario: 'border border-tinta px-4 py-3 text-[13px] w-full',
    chico: 'border border-linea px-2.5 py-2 text-[11px] whitespace-nowrap',
  }
  return (
    <button
      type="button"
      className={`versalitas rounded-sm transition-opacity active:opacity-70 disabled:opacity-40 ${estilos[variante]} ${className}`}
      {...props}
    />
  )
}

/** Datos en dos columnas, como los créditos de una película. */
export function Creditos({ filas }: { filas: { etiqueta: string; valor: ReactNode }[] }) {
  return (
    <dl className="grid grid-cols-[5.5rem_1fr] gap-x-3 gap-y-1 text-[14px] leading-snug">
      {filas.map((f) => (
        <div key={f.etiqueta} className="contents">
          <dt className="text-tinta-2">{f.etiqueta}</dt>
          <dd>{f.valor}</dd>
        </div>
      ))}
    </dl>
  )
}

export function Titulo({ children, detalle }: { children: ReactNode; detalle?: ReactNode }) {
  return (
    <div className="mb-4">
      <h2 className="text-[22px] font-normal leading-tight">{children}</h2>
      {detalle && <p className="mt-1 text-[14px] text-tinta-2">{detalle}</p>}
    </div>
  )
}

export function Opcion({ activa, onClick, titulo, detalle }: { activa: boolean; onClick: () => void; titulo: string; detalle?: string }) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-pressed={activa}
      className={`rounded-sm border px-3 py-2.5 text-left transition-colors ${activa ? 'border-coral bg-coral text-coral-texto' : 'border-linea bg-papel-2'}`}
    >
      <span className="block text-[14px] font-medium">{titulo}</span>
      {detalle && <span className={`mt-0.5 block text-[12px] leading-snug ${activa ? 'opacity-90' : 'text-tinta-2'}`}>{detalle}</span>}
    </button>
  )
}

export function useUrlFoto(id: string | null) {
  const [url, setUrl] = useState<string | null>(null)
  useEffect(() => {
    let vivo = true
    if (!id) {
      setUrl(null)
      return
    }
    urlFoto(id).then((u) => vivo && setUrl(u)).catch(() => vivo && setUrl(null))
    return () => {
      vivo = false
    }
  }, [id])
  return url
}
