"""Saca del PDF el texto de cada artículo, en párrafos, para el modo de letra grande.

Se apoya en el diseño de Unidos (tamaños y tipografías de la maqueta). Después de
publicar hay que leer articulos.json completo y compararlo con el PDF."""
import html, re, subprocess
from collections import Counter


def _junta(t):
    """'F E   F E' -> 'FE FE' en los rótulos espaciados."""
    if len(re.findall(r"(?:^| )\S(?= |$)", t)) >= max(3, len(t.split()) * .7):
        return " ".join(p.replace(" ", "") for p in re.split(r" {2,}", t.strip()))
    return re.sub(r"\s+", " ", t)


def _lineas(pdf):
    xml = subprocess.run(["pdftohtml", "-xml", "-i", "-stdout", str(pdf)], check=True, capture_output=True, text=True).stdout
    fuentes = {m[1]: (int(m[2]), m[3], m[4]) for m in re.finditer(r'<fontspec id="(\d+)" size="(\d+)" family="([^"]*)" color="([^"]*)"', xml)}
    for n, cuerpo in re.findall(r'<page number="(\d+)".*?>(.*?)</page>', xml, re.S):
        fila = None
        for m in re.finditer(r'<text top="(-?\d+)" left="(-?\d+)" width="(-?\d+)" height="(\d+)" font="(\d+)">(.*?)</text>', cuerpo, re.S):
            y, x, w, h = map(int, m.groups()[:4])
            if y < 72 or y > 822:                      # cabecera y pie de página
                continue
            tam, fam, col = fuentes[m[5]]
            if "<i>" in m[6] and "Italic" not in fam:
                fam += "-Italic"
            t = _junta(html.unescape(re.sub(r"<[^>]+>", "", m[6])))
            medio = y + h / 2
            if fila and abs(medio - fila["m"]) < 7 and -3 <= x - fila["fin"] < 14:
                fila["t"] += t; fila["fin"] = x + w; fila["tam"].append((len(t), tam, fam, col))
                continue
            if fila:
                yield fila
            fila = {"p": int(n), "y": y, "m": medio, "x": x, "fin": x + w, "h": h, "t": t, "tam": [(len(t), tam, fam, col)]}
        if fila:
            yield fila


def _tipo(f):
    _, tam, fam, col = max(f["tam"])
    if tam >= 19 and "Bold" in fam and "Italic" not in fam: return "h2"
    if tam in (14, 15) and "ExtraBold" in fam and col == "#2e6fa7": return "p"      # arranque destacado del primer párrafo
    if 14 <= tam <= 15 and ("ExtraBold" in fam or "Black" in fam): return "h3"
    if tam == 17 and "ExtraBold" in fam: return "cita"
    if tam <= 12 and "AlegreyaSans" in fam: return "nota"
    if "Italic" in fam: return "verso"
    return "p"


def _bloques(pdf, poemas=()):
    bloque = ant = None
    margen = {}
    lineas = [f for f in _lineas(pdf)]
    for f in lineas:                                   # margen izquierdo de cada columna
        f["tipo"] = _tipo(f)
        margen.setdefault((f["p"], f["x"] > 280), Counter())[f["x"]] += 1
    for f in lineas:
        izq = margen[(f["p"], f["x"] > 280)].most_common(1)[0][0]
        cierra = ant and ant["t"].rstrip()[-1:] in '.!?:”»'
        aparte = cierra and (8 < f["x"] - izq < 26 or f["t"].lstrip().startswith("—"))
        salto = ant and ant["p"] == f["p"] and f["y"] > ant["y"]
        letra = lambda l: max(l["tam"])[1]
        if not bloque or f["tipo"] != bloque[0]:
            sigue = False
        elif salto:
            aire = 1.25 if f["p"] in poemas and letra(f) == 13 else 1.45      # entre estrofas hay menos espacio
            sigue = f["m"] - ant["m"] < aire * f["h"] and not (aparte and aire == 1.45)
            if f["tipo"] in ("nota", "verso"):
                abierta = "".join(bloque[1]).count("“") > "".join(bloque[1]).count("”")
                sigue = sigue and (abs(f["x"] - ant["x"]) < 100 or abierta) and letra(f) == letra(ant)
        else:                                          # otra columna u otra página
            sigue = f["tipo"] == "p" and not aparte and letra(f) > 13
        if sigue:
            bloque[1].append(f["t"].strip())
        else:
            if bloque:
                yield bloque
            bloque = [f["tipo"], [f["t"].strip()], f["p"], f["y"]]
        ant = f
    if bloque:
        yield bloque


def articulos(pdf, contenido, pagina_indice=None):
    llano = lambda s: re.sub(r"\W", "", s).lower()
    titulos = {llano(c["titulo"]): i for i, c in enumerate(contenido) if not c.get("sin_texto")}
    salida, actual, capital = {}, None, ""
    paginas_sin = {c["pagina"] for c in contenido if c.get("sin_texto")} | {pagina_indice}
    for tipo, lineas, p, y in _bloques(pdf, {c["pagina"] for c in contenido if c.get("poema")}):
        if p in paginas_sin:
            actual = None
            continue
        t = " ".join(lineas)
        i = titulos.get(llano(t)) if tipo == "h2" else None
        if i is not None and contenido[i]["pagina"] == p:
            # el rótulo de sección que va encima del título no pertenece al artículo anterior
            while actual and actual[-1][0] == "nota" and actual[-1][2] == p and abs(y - actual[-1][3]) < 60:
                actual.pop()
            actual = salida[str(i)] = []
            continue
        if tipo == "h2" and len(t) == 1:               # letra capital
            capital = t
            continue
        if capital:
            lineas[0] = capital + lineas[0]; t = capital + t; capital = ""
        if actual is not None:
            verso = contenido[int(next(k for k, v in salida.items() if v is actual))].get("poema") and tipo == "p"
            actual.append([tipo, re.sub(r"\n([a-záéíóúñ]+[:.,;]?)(?=\n|$)", r" \1", "\n".join(lineas)) if verso else t, p, y])
    faltan = [c["titulo"] for t, c in ((llano(c["titulo"]), c) for c in contenido) if t in titulos and str(titulos[t]) not in salida]
    if faltan:
        print("AVISO: sin texto para letra grande:", "; ".join(faltan))
    return {k: [b[:2] for b in v] for k, v in salida.items()}
