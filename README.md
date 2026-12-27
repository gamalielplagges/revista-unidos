# Revista Unidos · app de lectura

Sitio estático publicado con GitHub Pages (rama `main`, carpeta `/docs`): https://gamalielplagges.github.io/revista-unidos/

- `docs/`: la app completa, sin compilación. Todo lo que está ahí lo puede ver cualquier persona.
- `herramientas/`: el proceso que convierte el PDF de un número en páginas para la app.
- `contador/Codigo.gs`: contador de lecturas (Google Apps Script). Guarda totales por día en una planilla privada.

## Regla de publicación
Un número entra en `docs/` solo cuando el editor general da su ok para ese número. Las maquetas y los borradores no se suben a este repositorio.

## Anunciar el próximo número
`docs/numeros/proximo.json` muestra en el inicio una portada con "Próximamente" y su fecha; no se puede abrir. Solo va la portada, y solo con el ok del editor general. Para cambiar la fecha o la imagen se edita ese archivo. Sin anuncio, el archivo contiene `null`. `publicar_numero.py` lo retira solo cuando ese número se publica.

## Sumar un número
1. Copiar `herramientas/ficha_n1.json` como `ficha_n2.json` y completar id, numero, tema, periodo, pagina_indice y contenido. Los títulos van iguales a los impresos. `"poema": true` conserva los versos y `"sin_texto": true` deja fuera del modo de letra grande los juegos y dibujos.
2. `python3 herramientas/publicar_numero.py herramientas/ficha_n2.json Unidos_N02_digital.pdf --ok "fecha y mensaje del ok"`
   Requiere poppler (pdftoppm, pdftotext, pdftohtml) y Pillow. El PDF va en páginas sueltas y en orden de lectura, no en cuadernillo.
3. Leer `docs/numeros/n2-v1/articulos.json` contra el PDF: es el texto del modo de letra grande.
4. Revisar con `python3 -m http.server -d docs` y subir a `main`.

El número nuevo queda en la portada de la app y los anteriores en "Todos los números". La imagen que se ve al compartir el enlace también cambia sola a la portada del número más nuevo. Para corregir uno ya publicado se repite el paso 2 con la misma ficha.

## Contador
La dirección de la implementación va en `docs/config.js`. La clave para ver las lecturas (`#lecturas`) está solo en la planilla, hoja "Clave"; nunca en este repositorio.
