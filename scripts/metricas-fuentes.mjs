// Lee las tipografías de las páginas y anota sus métricas verticales.
// Se usan para ubicar el texto igual en pantalla y en el PDF. Correr: node scripts/metricas-fuentes.mjs
import fontkit from '@pdf-lib/fontkit'
import { readFileSync } from 'node:fs'

const archivos = {
  jost: 'jost/files/jost-latin-400-normal.woff',
  cormorant: 'cormorant-garamond/files/cormorant-garamond-latin-500-italic.woff',
  'dm-serif': 'dm-serif-display/files/dm-serif-display-latin-400-normal.woff',
  courier: 'courier-prime/files/courier-prime-latin-400-normal.woff',
  caveat: 'caveat/files/caveat-latin-500-normal.woff',
  archivo: 'archivo-black/files/archivo-black-latin-400-normal.woff',
}
const salida = {}
for (const [id, ruta] of Object.entries(archivos)) {
  const f = fontkit.create(readFileSync(`node_modules/@fontsource/${ruta}`))
  const usarTypo = (f['OS/2']?.fsSelection?.useTypoMetrics) ?? false
  salida[id] = {
    ascent: +(f.ascent / f.unitsPerEm).toFixed(4),
    descent: +(Math.abs(f.descent) / f.unitsPerEm).toFixed(4),
    lineGap: +(f.lineGap / f.unitsPerEm).toFixed(4),
    glifos: f.numGlyphs,
    usarTypo,
    tieneEnie: f.hasGlyphForCodePoint(0xf1),
  }
}
console.log(JSON.stringify(salida, null, 2))
