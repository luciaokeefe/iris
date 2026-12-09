const comoBlob = (bytes: Uint8Array) => new Blob([bytes as BlobPart], { type: 'application/pdf' })

export function descargar(bytes: Uint8Array, nombre: string, tipo = 'application/pdf') {
  const url = URL.createObjectURL(new Blob([bytes as BlobPart], { type: tipo }))
  const a = document.createElement('a')
  a.href = url
  a.download = nombre
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

const esIOS = () => /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)

/**
 * Abre el diálogo de impresión del navegador con el PDF. En iPhone y iPad eso no funciona
 * desde una página, así que se abre el PDF y desde ahí se imprime con el botón de compartir.
 */
export function imprimir(bytes: Uint8Array) {
  const url = URL.createObjectURL(comoBlob(bytes))
  if (esIOS()) {
    window.open(url, '_blank')
    return
  }
  const marco = document.createElement('iframe')
  marco.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0'
  marco.src = url
  marco.onload = () => {
    try {
      marco.contentWindow?.focus()
      marco.contentWindow?.print()
    } catch {
      window.open(url, '_blank')
    }
  }
  document.body.appendChild(marco)
  setTimeout(() => {
    marco.remove()
    URL.revokeObjectURL(url)
  }, 120_000)
}
