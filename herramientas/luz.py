#!/usr/bin/env python3
"""«Luz de la portada»: los colores del fondo del inicio salen de la foto de la tapa, de arriba abajo.

publicar_numero.py la usa sola. Aparte:  python3 luz.py tapa.webp   (escribe los tres colores)
"""
import colorsys, json, sys
from PIL import Image


def contraste_con_blanco(c):
    r, g, b = (v / 12.92 if v <= .03928 else ((v + .055) / 1.055) ** 2.4 for v in c)
    return 1.05 / (.2126 * r + .7152 * g + .0722 * b + .05)


def luz(tapa):
    im = Image.open(tapa).convert("RGB")
    w, h = im.size
    foto = im.crop((round(w * .14), round(h * .225), round(w * .86), round(h * .86))).resize((60, 80), Image.BOX)
    colores = []
    for i in (0, 1, 3):  # cielo, centro y suelo de la foto
        franja = [foto.getpixel((x, y)) for y in range(i * 20, i * 20 + 20) for x in range(60)]
        # se queda con el tono que más ocupa (mezclar cielo rosado y mar verde daría un gris que no está en la foto)
        hls = [colorsys.rgb_to_hls(*(v / 255 for v in p)) for p in franja]
        fuerza = [(max(p) - min(p)) * (.25 if l < .2 else 1) for p, (_, l, _) in zip(franja, hls)]
        cerca = lambda a, b: min(abs(a - b), 1 - abs(a - b)) < .07
        tono = max((k / 24 for k in range(24)), key=lambda k: sum(f for f, c in zip(fuerza, hls) if cerca(c[0], k)))
        pesos = [f + .01 if cerca(c[0], tono) else 0 for f, c in zip(fuerza, hls)]
        r, g, b = (sum(p[k] * q for p, q in zip(franja, pesos)) / sum(pesos) / 255 for k in range(3))
        t, l, s = colorsys.rgb_to_hls(r, g, b)
        s = min(.62, max(.24, s * 1.15))
        # el texto blanco va encima: se oscurece hasta que se lea bien
        while contraste_con_blanco(colorsys.hls_to_rgb(t, l, s)) < 5.2:
            l -= .005
        colores.append("#" + "".join(f"{round(v * 255):02x}" for v in colorsys.hls_to_rgb(t, l, s)))
    return colores


if __name__ == "__main__":
    print(json.dumps(luz(sys.argv[1])))
