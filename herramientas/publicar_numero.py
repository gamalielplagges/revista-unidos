#!/usr/bin/env python3
"""Agrega (o reemplaza) un número OFICIAL en la app Unidos.

Uso:  python3 publicar_numero.py ficha.json revista.pdf --app ../docs --ok "fecha y mensaje del jefe"

Todo lo que entra en docs/ queda a la vista de cualquier lector. Por eso el
script no corre sin --ok: ahí va el mensaje con que el editor general aprobó
ese número. Nunca copiar maquetas ni borradores dentro de docs/.
"""
import argparse, json, pathlib, re, shutil, subprocess, sys, tempfile
from datetime import date
from PIL import Image
from compartir import compartir
from extraer_texto import articulos
from luz import luz

CAMPOS = {"id", "numero", "tema", "periodo", "contenido"}
p = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
p.add_argument("ficha"); p.add_argument("pdf")
p.add_argument("--app", default=str(pathlib.Path(__file__).resolve().parent.parent / "docs"))
p.add_argument("--ok", required=True, help="aprobación del editor general (fecha y mensaje)")
a = p.parse_args()

if not a.ok.strip():
    sys.exit("Falta el ok del editor general.")
ficha = json.loads(pathlib.Path(a.ficha).read_text("utf-8"))
if falta := CAMPOS - ficha.keys():
    sys.exit(f"A la ficha le faltan campos: {', '.join(sorted(falta))}")
if not re.fullmatch(r"n\d+", ficha["id"]):
    sys.exit('El id debe ser "n" y el número, por ejemplo n2.')

numeros = pathlib.Path(a.app) / "numeros"
indice = numeros / "indice.json"
lista = json.loads(indice.read_text("utf-8")) if indice.exists() else []
anterior = next((n for n in lista if n["id"] == ficha["id"]), None)

with tempfile.TemporaryDirectory() as t:
    t = pathlib.Path(t)
    subprocess.run(["pdftoppm", "-scale-to-x", "1980", "-scale-to-y", "-1", "-png", a.pdf, t / "p"], check=True)
    pngs = sorted(t.glob("p-*.png"), key=lambda f: int(f.stem.split("-")[1]))
    for c in ficha["contenido"]:
        if not 1 <= c["pagina"] <= len(pngs):
            sys.exit(f"Página fuera de rango en el contenido: {c['titulo']}")
    nueva = t / "salida"; nueva.mkdir()
    textos = []
    for i, f in enumerate(pngs, 1):
        im = Image.open(f).convert("RGB")
        ancho, alto = im.size
        im.save(nueva / f"g{i:02}.webp", quality=80, method=5)
        im.resize((1100, round(alto * 1100 / ancho)), Image.LANCZOS).save(nueva / f"p{i:02}.webp", quality=80, method=5)
        im.resize((240, round(alto * 240 / ancho)), Image.LANCZOS).save(nueva / f"m{i:02}.webp", quality=75, method=5)
        s = subprocess.run(["pdftotext", "-f", str(i), "-l", str(i), a.pdf, "-"], check=True, capture_output=True, text=True).stdout
        # los rótulos espaciados salen letra por letra: se vuelven a unir, palabra por palabra
        textos.append(" ".join(re.sub(r"(?<!\S)(?:\S ){2,}\S(?!\S)", lambda m: m[0].replace(" ", ""), l).strip() for l in s.splitlines() if l.strip()))
    (nueva / "texto.json").write_text(json.dumps(textos, ensure_ascii=False, indent=0), "utf-8")
    arts = articulos(a.pdf, ficha["contenido"], ficha.get("pagina_indice"))
    (nueva / "articulos.json").write_text(json.dumps(arts, ensure_ascii=False, indent=0), "utf-8")
    shutil.copy(a.pdf, nueva / f"Unidos_N{ficha['numero']:02}.pdf")
    ficha["luz"] = luz(nueva / "g01.webp")  # colores del fondo del inicio
    version = (anterior or {}).get("version", 0) + 1
    # cada versión va en su carpeta, para que nadie vea páginas viejas guardadas en su teléfono
    shutil.copytree(nueva, numeros / f"{ficha['id']}-v{version}")
    if anterior:
        shutil.rmtree(numeros / f"{ficha['id']}-v{anterior['version']}")

ficha.update(paginas=len(pngs), proporcion=round(alto / ancho, 4), pdf=f"Unidos_N{ficha['numero']:02}.pdf",
             version=version, publicado=(anterior or {}).get("publicado", date.today().isoformat()))
lista = sorted([n for n in lista if n["id"] != ficha["id"]] + [ficha], key=lambda n: -n["numero"])
indice.write_text(json.dumps(lista, ensure_ascii=False, indent=1), "utf-8")
compartir(a.app)
# si ese número estaba anunciado como "Próximamente", el anuncio se retira
aviso = numeros / "proximo.json"
proximo = json.loads(aviso.read_text("utf-8")) if aviso.exists() else None
if proximo and proximo["numero"] <= ficha["numero"]:
    (numeros / proximo["portada"]).unlink(missing_ok=True)
    aviso.write_text("null\n", "utf-8")
with open(pathlib.Path(__file__).with_name("registro_publicaciones.txt"), "a", encoding="utf-8") as r:
    r.write(f"{date.today()} · {ficha['id']} v{ficha['version']} · ok: {a.ok}\n")
print(f"{ficha['id']}: {len(pngs)} páginas. En la app: {', '.join(n['id'] for n in lista)}")
