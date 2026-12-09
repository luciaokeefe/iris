# Iris

App web para armar fanzines y libros de fotos caseros: elegís un formato, subís tus fotos, las acomodás página por página y descargás un PDF listo para imprimir, con la nota para la imprenta.

Todo corre en el navegador: las fotos no salen de tu dispositivo (se guardan en IndexedDB).

## Correrla

```bash
npm install
npm run dev      # http://localhost:5180
npm test         # tests de imposición, recorte y PDF
npm run build
```

## Cómo está armada

- `src/formatos/`: un archivo por formato con su imposición (qué página va en cada lugar de la hoja y girada o no). Para sumar un formato alcanza con agregar un archivo.
- `src/core/`: geometría en milímetros (hojas, sangrado, recorte de fotos, dpi). Funciones puras, con tests.
- `src/pdf/`: PDF para imprimir (fotos a 300 dpi), PDF de prueba con números y nota para la imprenta.
- `src/ui/`: los 4 pasos (formato, fotos, ajuste, imprimir).

Estilo: ver [DESIGN.md](DESIGN.md).

## Estado

Fases 1 a 4 listas: fanzine de 8, libros A5 y A6 en cuadernillos, acordeón serpentina (en prueba) y acordeón de 6 tiras con panorámica, editor completo y paso Ojear.
