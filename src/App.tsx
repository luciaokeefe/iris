import { useEffect } from 'react'
import { useProyecto, type Paso } from './estado/proyecto'
import { PasoAjuste } from './ui/PasoAjuste'
import { PasoFormato } from './ui/PasoFormato'
import { PasoFotos } from './ui/PasoFotos'
import { PasoImpresion } from './ui/PasoImpresion'

const PASOS: { n: Paso; nombre: string }[] = [
  { n: 1, nombre: 'Formato' },
  { n: 2, nombre: 'Fotos' },
  { n: 3, nombre: 'Ajuste' },
  { n: 4, nombre: 'Imprimir' },
]

export default function App() {
  const { cargado, paso, irA, proyecto, renombrar } = useProyecto()

  useEffect(() => {
    window.scrollTo({ top: 0 })
  }, [paso])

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
        <header className="flex items-baseline gap-4 pt-4">
          <h1 className="versalitas text-[20px] font-normal tracking-[0.3em]">Iris</h1>
          <input
            value={proyecto.nombre}
            onChange={(e) => renombrar(e.target.value)}
            aria-label="Nombre del proyecto"
            className="min-w-0 flex-1 border-b border-transparent bg-transparent text-right text-[14px] text-tinta-2 focus:border-linea focus:outline-none"
          />
        </header>

        <nav className="sticky top-0 z-[5] -mr-4 mb-6 bg-papel pt-3 pr-4" aria-label="Pasos">
          <ol className="flex gap-3 overflow-x-auto border-b border-linea text-[11px]">
            {PASOS.map((p) => (
              <li key={p.n}>
                <button
                  type="button"
                  onClick={() => irA(p.n)}
                  aria-current={paso === p.n ? 'step' : undefined}
                  className={`versalitas -mb-px border-b-2 pb-2 whitespace-nowrap ${paso === p.n ? 'border-coral text-coral' : 'border-transparent text-tinta-2'}`}
                >
                  {p.n} {p.nombre}
                </button>
              </li>
            ))}
          </ol>
        </nav>

        <main>
          {paso === 1 && <PasoFormato />}
          {paso === 2 && <PasoFotos />}
          {paso === 3 && <PasoAjuste />}
          {paso === 4 && <PasoImpresion />}
        </main>
      </div>
    </div>
  )
}
