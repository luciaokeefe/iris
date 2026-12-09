# Genera los íconos de la app (PNG) sin dependencias: papel rosa con la franja coral del lomo.
# Correr: python3 scripts/iconos.py
import struct, zlib, os

PAPEL = (0xF2, 0xE3, 0xE1)
CORAL = (0xEF, 0x64, 0x5E)
TINTA = (0x23, 0x1F, 0x1E)

def png(tam, margen_seguro=0.0):
    franja = int(tam * 0.30)
    # La "I" de Iris: una barra finita de tinta, centrada en la parte de papel.
    ancho_i = max(2, int(tam * 0.045))
    x_i = franja + (tam - franja - ancho_i) // 2
    alto_i0 = int(tam * (0.30 + margen_seguro / 2))
    alto_i1 = int(tam * (0.70 - margen_seguro / 2))
    filas = []
    for y in range(tam):
        fila = bytearray([0])
        for x in range(tam):
            if x < franja:
                c = CORAL
            elif x_i <= x < x_i + ancho_i and alto_i0 <= y < alto_i1:
                c = TINTA
            else:
                c = PAPEL
            fila += bytes(c)
        filas.append(bytes(fila))
    crudo = zlib.compress(b''.join(filas), 9)
    def bloque(tipo, datos):
        return struct.pack('>I', len(datos)) + tipo + datos + struct.pack('>I', zlib.crc32(tipo + datos) & 0xffffffff)
    return b'\x89PNG\r\n\x1a\n' + bloque(b'IHDR', struct.pack('>IIBBBBB', tam, tam, 8, 2, 0, 0, 0)) + bloque(b'IDAT', crudo) + bloque(b'IEND', b'')

os.makedirs('public', exist_ok=True)
for nombre, tam, seguro in [('icono-192.png', 192, 0), ('icono-512.png', 512, 0), ('icono-mascara-512.png', 512, 0.2), ('apple-touch-icon.png', 180, 0)]:
    open(os.path.join('public', nombre), 'wb').write(png(tam, seguro))
    print(nombre)
