import { diagramar, medidaCm } from '../core/geometria'
import { paginaVacia } from '../core/pagina'
import { useProyecto } from '../estado/proyecto'
import { FORMATOS, PROXIMAMENTE } from '../formatos'
import { Boton, Creditos, Titulo } from './comunes'
import { VistaHoja } from './VistaHoja'

export function PasoFormato() {
  const { proyecto, elegirFormato, irA } = useProyecto()

  return (
    <section>
      <Titulo detalle="Las medidas son para una hoja A4. En el último paso elegís en qué hoja lo imprimís y se ajustan solas.">Elegí el formato</Titulo>
      <div className="grid gap-4 sm:grid-cols-2">
        {FORMATOS.map((f) => {
          const total = f.totalPaginas(8)
          const d = diagramar(f, 'A4', 'casa', total)
          const elegido = proyecto.formatoId === f.id
          return (
            <article key={f.id} className={`rounded-sm border bg-papel-2 p-4 ${elegido ? 'border-coral' : 'border-linea'}`}>
              <VistaHoja diagrama={d} className="mb-4 border border-linea" />
              <h3 className="mb-3 text-[18px] font-medium">{f.nombre}</h3>
              <Creditos
                filas={[
                  { etiqueta: 'Hoja', valor: `A4 ${f.orientacion}, ${f.dobleFaz ? `doble faz (volteo por borde ${f.volteo})` : 'una cara'}` },
                  {
                    etiqueta: 'Páginas',
                    valor: f.paginasVariables
                      ? `Desde ${total}, de a 4 · ${medidaCm(d.pagina.ancho, d.pagina.alto)}`
                      : f.dorsoOpcional
                        ? `${total / 2} paneles de ${medidaCm(d.pagina.ancho, d.pagina.alto)}, más dorso opcional`
                        : `${total} de ${medidaCm(d.pagina.ancho, d.pagina.alto)}`,
                  },
                  { etiqueta: 'Armado', valor: f.armado },
                ]}
              />
              {f.enPrueba && <p className="mt-3 bg-rosa px-2.5 py-2 text-[13px] text-rosa-texto">{f.enPrueba}</p>}
              <Boton
                variante="principal"
                className="mt-4"
                onClick={() => {
                  // Pasar a un formato con menos páginas borra las que sobran: avisar si tienen algo.
                  const sobran = proyecto.paginas.slice(f.totalPaginas(proyecto.paginas.length))
                  const conAlgo = sobran.filter((p) => !paginaVacia(p)).length
                  if (conAlgo && !window.confirm(`${f.nombre} tiene ${f.totalPaginas(proyecto.paginas.length)} páginas. Se van a sacar las últimas ${sobran.length} (${conAlgo} con fotos o texto). Lo podés deshacer. ¿Seguir?`)) return
                  elegirFormato(f.id)
                  irA(2)
                }}
              >
                Elegir
              </Boton>
            </article>
          )
        })}
        {PROXIMAMENTE.map((f) => (
          <article key={f.nombre} className="rounded-sm border border-dashed border-linea p-4 text-tinta-2">
            <h3 className="text-[16px] font-medium">{f.nombre}</h3>
            <p className="mt-1 text-[13px]">{f.resumen}</p>
            <p className="versalitas mt-3 text-[11px]">Próximamente</p>
          </article>
        ))}
      </div>
    </section>
  )
}
