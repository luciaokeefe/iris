# Genera los íconos de Punk Sudoku (PNG) sin dependencias: papel rosa, la franja coral del lomo y una grilla de 3 × 3.
# Correr: python3 scripts/iconos.py
import struct, zlib, os

PAPEL = (0xF2, 0xE3, 0xE1)
CORAL = (0xEF, 0x64, 0x5E)
TINTA = (0x23, 0x1F, 0x1E)

def png(tam, margen_seguro=0.0):
    franja = int(tam * 0.30)
    # Una grilla de 3 × 3 (un guiño al sudoku) de línea finita de tinta, centrada en la parte de papel.
    lado = int((tam - franja) * (0.52 - margen_seguro / 2))
    x0 = franja + (tam - franja - lado) // 2
    y0 = (tam - lado) // 2
    grosor = max(1, round(tam * 0.012))
    lineas = [x0 + round(lado * k / 3) for k in range(4)]
    lineas_y = [y0 + round(lado * k / 3) for k in range(4)]
    filas = []
    for y in range(tam):
        fila = bytearray([0])
        for x in range(tam):
            # El borde de afuera, igual de grueso que las líneas de adentro.
            dentro = x0 - grosor < x < x0 + lado + grosor and y0 - grosor < y < y0 + lado + grosor
            en_linea = dentro and (any(abs(x - lx) < grosor for lx in lineas) or any(abs(y - ly) < grosor for ly in lineas_y))
            if x < franja:
                c = CORAL
            elif en_linea:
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
