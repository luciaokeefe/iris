import type { Foto } from '../estado/proyecto'

/** Lado más largo con el que se guarda cada foto. Alcanza para 300 dpi en un A6 con zoom 3x. */
const LADO_MAXIMO = 4000

const esHeic = (f: File) => /image\/hei[cf]/i.test(f.type) || /\.hei[cf]$/i.test(f.name)

function cargarImagen(blob: Blob): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const url = URL.createObjectURL(blob)
    const img = new Image()
    img.onload = () => {
      URL.revokeObjectURL(url)
      resolve(img)
    }
    img.onerror = () => {
      URL.revokeObjectURL(url)
      reject(new Error('No se pudo leer la imagen'))
    }
    img.src = url
  })
}

async function decodificar(file: File): Promise<HTMLImageElement> {
  try {
    // Safari abre HEIC sin ayuda; el resto de los navegadores, no.
    return await cargarImagen(file)
  } catch (e) {
    if (!esHeic(file)) throw e
    const { default: heic2any } = await import('heic2any')
    const convertida = await heic2any({ blob: file, toType: 'image/jpeg', quality: 0.95 })
    return cargarImagen(Array.isArray(convertida) ? convertida[0] : convertida)
  }
}

/**
 * Lee una foto, la endereza según su orientación EXIF (el navegador lo hace al dibujarla),
 * la achica si es enorme y la guarda como JPEG. Así todas las fotos quedan iguales por dentro.
 */
export async function importarFoto(file: File): Promise<{ foto: Foto; blob: Blob }> {
  const img = await decodificar(file)
  const ancho = img.naturalWidth
  const alto = img.naturalHeight
  const escala = Math.min(1, LADO_MAXIMO / Math.max(ancho, alto))
  const w = Math.round(ancho * escala)
  const h = Math.round(alto * escala)
  const canvas = document.createElement('canvas')
  canvas.width = w
  canvas.height = h
  const ctx = canvas.getContext('2d')!
  ctx.fillStyle = '#ffffff'
  ctx.fillRect(0, 0, w, h)
  ctx.imageSmoothingQuality = 'high'
  ctx.drawImage(img, 0, 0, w, h)
  const blob = await new Promise<Blob>((resolve, reject) =>
    canvas.toBlob((b) => (b ? resolve(b) : reject(new Error('No se pudo guardar la foto'))), 'image/jpeg', 0.92),
  )
  canvas.width = canvas.height = 0
  return {
    foto: { id: crypto.randomUUID(), nombre: file.name, ancho: w, alto: h },
    blob,
  }
}

export const ACEPTA = 'image/*,.heic,.heif'
