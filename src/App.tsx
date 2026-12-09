import { useEffect } from 'react'
import { useProyecto, type Paso } from './estado/proyecto'
import { PasoAjuste } from './ui/PasoAjuste'
import { PasoFormato } from './ui/PasoFormato'
import { PasoFotos } from './ui/PasoFotos'
import { PasoImpresion } from './ui/PasoImpresion'
import { PasoOjear } from './ui/PasoOjear'
import { MisProyectos } from './ui/MisProyectos'
import { BotonTema } from './ui/Tema'

const PASOS: { n: Paso; nombre: string }[] = [
  { n: 1, nombre: 'Formato' },
  { n: 2, nombre: 'Fotos' },
  { n: 3, nombre: 'Ajuste' },
  { n: 4, nombre: 'Ojear' },
  { n: 5, nombre: 'Imprimir' },
]

export default function App() {
  const { cargado, paso, irA, proyecto, renombrar, deshacer, rehacer, aviso, cerrarAviso, vista, verVista } = useProyecto()
  const puedeDeshacer = useProyecto((s) => s.historial.length > 0)
  const puedeRehacer = useProyecto((s) => s.futuro.length > 0)

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [paso, vista])

  // Cmd/Ctrl + Z deshace y Cmd/Ctrl + Shift + Z rehace, salvo mientras se escribe en un campo.
  useEffect(() => {
    const tecla = (e: KeyboardEvent) => {
      if (!(e.metaKey || e.ctrlKey) || e.key.toLowerCase() !== 'z') return
      const t = e.target as HTMLElement
      if (t.closest('input[type=text], input:not([type]), textarea')) return
      e.preventDefault()
      if (e.shiftKey) rehacer()
      else deshacer()
    }
    window.addEventListener('keydown', tecla)
    return () => window.removeEventListener('keydown', tecla)
  }, [deshacer, rehacer])

  if (!cargado) return null

  return (
    <div className="min-h-dvh">
      {/* Lomo: la franja coral del borde, con el nombre del proyecto como en el lomo de un libro. */}
      <aside className="fixed inset-y-0 left-0 z-10 flex w-7 justify-center bg-coral pt-4 text-coral-texto" aria-hidden="true">
        <span className="lomo versalitas truncate text-[11px]" style={{ maxHeight: 'calc(100dvh - 2rem)' }}>
          {proyecto.nombre} — {new Date(proyecto.creado).getFullYear()}
        </span>
      </aside>

      <div className="mx-auto max-w-2xl pr-4 pb-16 pl-11">
        <header className="flex items-center gap-3 pt-4">
          <h1 className="versalitas text-[20px] font-normal tracking-[0.3em]">Iris</h1>
          <span className="flex-1" />
          <BotonTema />
        </header>

        {vista === 'proyectos' ? (
          <div className="mt-3 mb-6 border-b border-linea pb-2">
            <button type="button" onClick={() => verVista('editor')} className="versalitas py-1.5 text-[11px] text-coral">
              ← Volver a «{proyecto.nombre}»
            </button>
          </div>
        ) : (
          <div className="mt-2 flex items-center gap-2">
            <button type="button" onClick={() => verVista('proyectos')} className="versalitas shrink-0 py-1.5 text-[11px] text-coral">
              Mis proyectos
            </button>
            <input
              value={proyecto.nombre}
              onChange={(e) => renombrar(e.target.value)}
              aria-label="Nombre del proyecto"
              className="min-w-0 flex-1 border-b border-transparent bg-transparent text-right text-[14px] text-tinta-2 focus:border-linea focus:outline-none"
            />
          </div>
        )}
        {vista === 'editor' && (
        <div className="flex justify-end gap-1 text-[12px]">
          <button type="button" onClick={deshacer} disabled={!puedeDeshacer} className="versalitas px-2 py-1.5 text-tinta-2 disabled:opacity-30">
            ↶ Deshacer
          </button>
          <button type="button" onClick={rehacer} disabled={!puedeRehacer} className="versalitas px-2 py-1.5 text-tinta-2 disabled:opacity-30">
            Rehacer ↷
          </button>
        </div>
        )}

        {vista === 'proyectos' ? (
          <main>
            <MisProyectos />
          </main>
        ) : (
        <>
        <nav className="sticky top-0 z-[5] -mr-4 mb-6 bg-papel pt-1 pr-4" aria-label="Pasos">
          <ol className="flex justify-between gap-2 overflow-x-auto border-b border-linea text-[11px] sm:justify-start sm:gap-4 sin-barra">
            {PASOS.map((p) => (
              <li key={p.n}>
                <button
                  type="button"
                  onClick={() => irA(p.n)}
                  aria-current={paso === p.n ? 'step' : undefined}
                  className={`versalitas -mb-px border-b-2 pb-2 whitespace-nowrap tracking-[0.06em] sm:tracking-[0.18em] ${paso === p.n ? 'border-coral text-coral' : 'border-transparent text-tinta-2'}`}
                >
                  {p.n} {p.nombre}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        {aviso && (
          <div role="status" className="mb-5 flex items-start gap-3 bg-rosa px-3 py-2.5 text-[14px] text-rosa-texto">
            <p className="flex-1">{aviso}</p>
            <button type="button" onClick={cerrarAviso} aria-label="Cerrar aviso" className="px-1 text-[16px] leading-none">
              ×
            </button>
          </div>
        )}

        <main>
          {paso === 1 && <PasoFormato />}
          {paso === 2 && <PasoFotos />}
          {paso === 3 && <PasoAjuste />}
          {paso === 4 && <PasoOjear />}
          {paso === 5 && <PasoImpresion />}
        </main>
        </>
        )}
      </div>
    </div>
  )
}
