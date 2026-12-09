import type { Hoja, HojaId } from './tipos'

export const HOJAS: Record<HojaId, Hoja> = {
  A4: { id: 'A4', nombre: 'A4', ancho: 210, alto: 297 },
  Carta: { id: 'Carta', nombre: 'Carta', ancho: 215.9, alto: 279.4 },
  A3: { id: 'A3', nombre: 'A3', ancho: 297, alto: 420 },
}

/** Sangrado en los bordes exteriores cuando se imprime en imprenta. */
export const SANGRADO = 3
/** Espacio entre el sangrado y el borde de la hoja para las marcas de corte. */
export const ZONA_MARCAS = 7

export const MM_A_PT = 72 / 25.4
export const DPI_EXPORTACION = 300
