/**
 * Cómo se ve la revista armada al ojearla: la tapa sola a la derecha, después las páginas de a pares
 * (2-3, 4-5, …) y la contratapa sola a la izquierda. Páginas desde 0; null = no hay página de ese lado.
 */
export type Pliego = [number | null, number | null]

export function pliegosDeLectura(total: number): Pliego[] {
  if (total <= 0) return []
  if (total === 1) return [[null, 0]]
  const pliegos: Pliego[] = [[null, 0]]
  for (let izq = 1; izq < total - 1; izq += 2) pliegos.push([izq, izq + 1 < total - 1 ? izq + 1 : null])
  pliegos.push([total - 1, null])
  return pliegos
}

/** En qué pliego aparece una página. */
export const pliegoDePagina = (total: number, pagina: number) => pliegosDeLectura(total).findIndex(([a, b]) => a === pagina || b === pagina)
