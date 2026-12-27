#!/usr/bin/env python3
"""Imagen y textos que se ven al compartir el enlace: la portada del número más nuevo sobre el azul de la app.

publicar_numero.py la llama sola. También se puede correr aparte:  python3 compartir.py [carpeta docs]
La imagen lleva el número y la versión en el nombre, porque WhatsApp y Facebook guardan la anterior si no cambia.
"""
import html, json, pathlib, re, sys
from PIL import Image, ImageDraw, ImageFilter

AZUL, CANTO, CANTO2 = "#17243f", "#ffffff", "#aeb6c8"
SITIO = "https://gamalielplagges.github.io/revista-unidos/"
ANCHO, ALTO, MARGEN = 1200, 630, 16


def compartir(app):
    app = pathlib.Path(app)
    n = max(json.loads((app / "numeros/indice.json").read_text("utf-8")), key=lambda n: n["numero"])
    tapa = Image.open(app / f"numeros/{n['id']}-v{n['version']}/g01.webp").convert("RGB")
    h = ALTO - 2 * MARGEN - 4
    w = round(h * tapa.width / tapa.height)
    x, y = (ANCHO - w) // 2, MARGEN
    im = Image.new("RGB", (ANCHO, ALTO), AZUL)
    sombra = Image.new("L", im.size)
    ImageDraw.Draw(sombra).rectangle((x + 4, y + 8, x + w + 14, y + h + 10), fill=150)
    im.paste("#060c20", mask=sombra.filter(ImageFilter.GaussianBlur(12)))
    d = ImageDraw.Draw(im)
    for i in range(8, 0, -1):  # canto de las hojas
        d.rectangle((x + i, y + i // 2, x + w - 1 + i, y + h - 1 + i // 2), fill=CANTO2 if i % 2 == 0 else CANTO)
    im.paste(tapa.resize((w, h), Image.LANCZOS), (x, y))
    nombre = f"compartir-{n['id']}-v{n['version']}.jpg"
    for viejo in (app / "img").glob("compartir*.jpg"):
        viejo.unlink()
    im.save(app / "img" / nombre, quality=90, subsampling=0)

    titulo = f"Revista Unidos · N.º {n['numero']}: {n['tema']}"
    datos = {"og:type": "website", "og:url": SITIO, "og:site_name": "Revista Unidos", "og:title": titulo,
             "og:description": f"Revista de la Iglesia Cristiana Unida · {n['periodo']}",
             "og:image": f"{SITIO}img/{nombre}", "og:image:width": ANCHO, "og:image:height": ALTO,
             "og:image:alt": f"Portada de la revista Unidos N.º {n['numero']}"}
    metas = "".join(f'<meta property="{k}" content="{html.escape(str(v))}">\n' for k, v in datos.items())
    metas += '<meta name="twitter:card" content="summary_large_image">\n'
    pagina = app / "index.html"
    nuevo, veces = re.subn(r'(?:<meta (?:property="og:|name="twitter:)[^\n]*\n)+', lambda m: metas, pagina.read_text("utf-8"), count=1)
    if not veces:
        sys.exit("index.html no tiene las etiquetas og: para compartir.")
    pagina.write_text(nuevo, "utf-8")
    return nombre


if __name__ == "__main__":
    print(compartir(sys.argv[1] if len(sys.argv) > 1 else pathlib.Path(__file__).resolve().parent.parent / "docs"))
