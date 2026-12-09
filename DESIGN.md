# Punk Sudoku · Diseño

Leer esto antes de tocar cualquier cosa visual.

## Referencia

El libro *Sofia Coppola Archive 1999–2023*: la tapa coral, las páginas rosa pálido y los créditos en una tipografía geométrica tipo Futura. Es sobrio y editorial. La personalidad sale del color, la tipografía y la composición.

## Reglas

- **Sin dibujitos.** Nada de ilustraciones, íconos decorativos ni adornos. Los íconos solo van donde hacen falta para usar la app (cerrar, borrar, arrastrar).
- **Sin azul ni verde.** La paleta es rosa, coral y tinta. Para los avisos de resolución se usan tonos de la misma familia (ver abajo).
- **Una sola tipografía para la interfaz:** Jost (libre, parecida a Futura), en 400 y 500.
- **Mayúsculas espaciadas** para el nombre, los pasos y los botones. La frase normal va para el resto.
- **Texto vertical tipo lomo** como recurso de identidad: la franja coral del borde dice «Memory keeper».
- **Datos en formato créditos:** dos columnas, etiqueta a la izquierda y valor a la derecha, como los créditos de una película. Se usa para la ficha del formato y la nota para la imprenta.
- **Bordes rectos.** Los botones y las tarjetas van con esquinas de 0 a 2 px. Nada de píldoras.
- **Superficies planas.** Sin sombras ni degradés.
- **Siempre modo claro.** No hay modo oscuro ni botón de tema (decisión de Luli, 09/12/2026).

## Colores

| Token | Color | (antes oscuro, ya no se usa) | Uso |
|---|---|---|---|
| `papel` | `#F2E3E1` | `#1E1A19` | Fondo |
| `papel-2` | `#F8EEEC` | `#2A2423` | Tarjetas, paneles |
| `rosa` | `#E7B2AD` | `#C99590` | Bloques, selección suave, separadores |
| `coral` | `#EF645E` | `#F06A63` | Acción principal, lomo, paso activo |
| `coral-texto` | `#FFFFFF` | `#1E1A19` | Texto sobre coral |
| `tinta` | `#231F1E` | `#F2E3E1` | Texto principal |
| `tinta-2` | `#6E5F5C` | `#B9A6A3` | Texto secundario |
| `linea` | `#DCC7C4` | `#3A3230` | Bordes y líneas de corte |

Avisos de resolución (DPI), sin salir de la paleta:
- **Bien (≥ 250 dpi):** `tinta`, con la etiqueta "Bien".
- **Justo (150–249 dpi):** `rosa` de fondo y `tinta` de texto.
- **Pixelada (< 150 dpi):** `coral` de fondo y `coral-texto`.

## Tipografía

- Interfaz: Jost 400 y 500, servida desde la app (sin Google Fonts) para que funcione sin conexión.
- Nombre: "PUNK SUDOKU" en Jost 400, mayúsculas, espaciado amplio (`letter-spacing: 0.3em`).
- Las tipografías para el texto dentro de las páginas del fanzine son otra lista y se definen en la fase 2.
