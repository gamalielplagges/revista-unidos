{
const $ = id => document.getElementById(id);
const dos = n => String(n).padStart(2, '0');
const quieto = matchMedia('(prefers-reduced-motion:reduce)');
const guardar = (k, v) => { try { localStorage.setItem('unidos-' + k, v); } catch {} };
const leer = k => { try { return localStorage.getItem('unidos-' + k); } catch { return null; } };
const el = (tag, texto, clase) => { const e = document.createElement(tag); if (texto) e.textContent = texto; if (clase) e.className = clase; return e; };
const ruta = (n, archivo) => `numeros/${n.id}-v${n.version}/${archivo}`;
const nombre = n => `N.º ${n.numero} · ${n.periodo}`;
const contador = (window.UNIDOS || {}).contador;

let numeros = [];
let rev = null;            // número abierto
let pag = 1;               // página actual
let doble = false;         // dos páginas a la vista
let W = 0, H = 0;          // tamaño de la mesa
let ancho = 0, alto = 0;   // tamaño de una página sin zoom
let z = 1, px = 0, py = 0; // zoom y desplazamiento
let giro = null;           // hoja doblándose: {a, b, base, x, y, destino}
let cuadro = 0;
let enTexto = null;        // artículo abierto con letra grande
const textos = {}, articulos = {};
const marcas = new Set((leer('marcas') || '').split(',').filter(Boolean));

/* ---------- Inicio ---------- */

function listaContenido(ol, n) {
  ol.replaceChildren(...n.contenido.map(c => {
    const li = el('li'), b = el('button'), d = el('span');
    d.append(el('strong', c.titulo), el('small', [c.seccion, c.autor].filter(Boolean).join(' · ')));
    b.append(el('b', String(c.pagina)), d);
    b.onclick = () => ir(n, c.pagina);
    li.append(b);
    return li;
  }));
}

// Luz de la portada: el fondo toma los colores de la tapa que está al frente.
const meses = p => p.replace(' – ', ' a ').toLowerCase();
let alFrente = 0, tapas = [], capa = 0, colorArriba = '#17243f';
// la barra del teléfono acompaña con el color de arriba (de noche, oscurecido igual que el fondo)
function barra() {
  const noche = document.documentElement.dataset.papel === 'noche';
  document.querySelector('meta[name=theme-color]').content = !noche ? colorArriba
    : '#' + colorArriba.match(/\w\w/g).map(v => Math.round(parseInt(v, 16) * .4).toString(16).padStart(2, '0')).join('');
}
function iluminar(luz) {
  const nueva = $('luz-' + (capa ^= 1)), [a, b, c] = luz || ['#17243f', '#17243f', '#17243f'];
  nueva.style.cssText = `--a:${a};--b:${b};--c:${c}`;
  colorArriba = a; barra();
  nueva.classList.add('ver'); $('luz-' + (capa ^ 1)).classList.remove('ver');
}
function ponerAlFrente(i) {
  const t = tapas[i]; if (!t) return;
  alFrente = i; $('vitrina').classList.toggle('segunda', i > 0);
  $('u-num').textContent = `N.º ${t.numero}, ${meses(t.periodo)}`;
  $('u-tema').textContent = t.tema;
  $('u-leer').hidden = !t.contenido;                 // un número anunciado no se abre
  $('u-leer').onclick = () => ir(t, 1);
  $('u-seguir').classList.toggle('no', i > 0);
  $('s-fecha').hidden = !!t.contenido;
  iluminar(t.luz);
}
// En el celular las tapas se deslizan; en computador están las dos a la vista y crece la elegida.
function traer(i) {
  const v = $('vitrina');
  if (v.scrollWidth > v.clientWidth + 40) v.children[i].scrollIntoView({behavior: 'smooth', inline: 'center', block: 'nearest'});
  else ponerAlFrente(i);
}
function segundaTapa(t, imagen) {
  tapas[1] = t;
  const b = $('s-ejemplar');
  $('s-img').src = imagen; $('s-franja').hidden = !!t.contenido;
  b.setAttribute('aria-label', t.contenido ? `Ver el N.º ${t.numero}` : `Ver el anuncio del N.º ${t.numero}, próximamente`);
  b.onclick = () => alFrente === 1 && t.contenido ? ir(t, 1) : traer(1);
  b.hidden = false;
}
$('vitrina').addEventListener('scroll', () => {
  const v = $('vitrina'), i = tapas.length > 1 && v.scrollLeft > (v.scrollWidth - v.clientWidth) / 2 ? 1 : 0;
  if (i !== alFrente) ponerAlFrente(i);
}, {passive: true});

function pintarInicio() {
  const n = numeros[0];
  if (!n) { $('u-num').textContent = 'Pronto estará aquí el primer número.'; return; }
  $('u-img').src = ruta(n, 'p01.webp');
  $('u-ejemplar').hidden = false;
  $('u-ejemplar').onclick = () => alFrente ? traer(0) : ir(n, 1);
  tapas = [n]; ponerAlFrente(0);
  if (numeros[1]) segundaTapa(numeros[1], ruta(numeros[1], 'p01.webp'));
  const [id, p] = (leer('ultima') || '').split('-');
  const previo = numeros.find(x => x.id === id);
  $('u-seguir').hidden = !(previo && +p > 1);
  if (previo) {
    $('u-seguir').textContent = previo === n ? `Seguir en la página ${+p}` : `Seguir el N.º ${previo.numero}, página ${+p}`;
    $('u-seguir').onclick = () => ir(previo, +p);
  }
  listaContenido($('u-contenido'), n);
  $('estante').replaceChildren(...numeros.map(x => {
    const b = el('button'), t = el('span', '', 'ejemplar'), i = el('img');
    i.src = ruta(x, 'p01.webp'); i.alt = ''; i.loading = 'lazy'; i.width = 1100; i.height = Math.round(1100 * x.proporcion);
    t.append(i);
    b.append(t, el('strong', x.tema), el('span', `N.º ${x.numero}`), el('span', x.periodo));
    b.onclick = () => ir(x, 1);
    return b;
  }));
  $('sec-contenido').hidden = $('sec-todos').hidden = false;
}

// Portada anunciada: se ve, pero no se abre. Desaparece sola cuando ese número entra en la lista.
function pintarProximo(x) {
  if (!x || numeros.some(n => n.numero >= x.numero)) return;
  const dia = new Date(x.fecha + 'T12:00:00');
  $('s-fecha').textContent = dia < Date.now() - 432e5 ? 'Próximamente'   // pasado el día, ya no se anuncia la fecha
    : 'Se publica el ' + dia.toLocaleDateString('es', {weekday: 'long', day: 'numeric', month: 'long'}).replace(',', '');
  segundaTapa(x, 'numeros/' + x.portada);
}

/* ---------- Direcciones: #n1-p6, #lecturas ---------- */

function ir(n, p) { location.hash = `${n.id}-p${p}`; }

function segunDireccion() {
  $('editor').hidden = location.hash !== '#lecturas';
  const m = location.hash.match(/^#(n\d+)(?:-p(\d+))?$/);
  const n = m && numeros.find(x => x.id === m[1]);
  if (!n) { cerrar(); if (!$('editor').hidden) { $('inicio').hidden = true; abrirEditor(); } return; }
  const p = Math.min(n.paginas, Math.max(1, +(m[2] || 1)));
  if (rev !== n) abrir(n, p);
  else { lectura(null); if (inicioDe(p) !== pag) mostrar(p); }
  panel(false);
}

function abrir(n, p) {
  rev = n;
  $('inicio').hidden = $('editor').hidden = true; $('lector').hidden = false; iluminar(n.luz);
  document.documentElement.style.overflow = 'hidden';
  $('l-titulo').textContent = `N.º ${n.numero} · ${n.tema}`;
  listaContenido($('p-contenido'), n);
  $('p-minis').replaceChildren(...Array.from({length: n.paginas}, (_, i) => {
    const b = el('button'), im = el('img');
    im.src = ruta(n, `m${dos(i + 1)}.webp`); im.alt = 'Página'; im.loading = 'lazy';
    im.width = 240; im.height = Math.round(240 * n.proporcion);
    b.append(im, String(i + 1)); b.onclick = () => { ir(n, i + 1); panel(false); };
    return b;
  }));
  $('p-pdf').hidden = !n.pdf;
  if (n.pdf) { $('p-pdf').href = ruta(n, n.pdf); $('p-pdf').download = n.pdf; }
  $('buscar').value = ''; buscar();
  pintarMarcas();
  lectura(null);
  pag = p;
  medir();
  asentar();
  $('mesa').focus({preventScroll: true});
  for (const [donde, archivo] of [[textos, 'texto.json'], [articulos, 'articulos.json']])
    if (!donde[n.id]) fetch(ruta(n, archivo)).then(r => r.json()).then(t => { donde[n.id] = t; if (rev === n) leerTexto(); }).catch(() => {});
  empezarLectura();
}

function cerrar() {
  cancelAnimationFrame(cuadro); giro = null; rev = null;
  clearTimeout(empezarLectura.t);
  $('lector').hidden = true; $('inicio').hidden = false; ajustes(false);
  document.documentElement.style.overflow = '';
  pintarInicio();
}

/* ---------- El libro ---------- */

// En doble página: 1 sola, 2-3, 4-5… y la contraportada sola.
const inicioDe = p => doble ? (p < 2 ? 1 : p - p % 2) : p;
const siguiente = p => doble ? (p === 1 ? 2 : p + 2) : p + 1;
const anterior = p => doble ? (p === 2 ? 1 : p - 2) : p - 1;
const izquierda = p => doble && p > 1 ? p : 0;
const derecha = p => doble ? (p === 1 ? 1 : p + 1) : p;
const existe = p => p >= 1 && p <= rev.paginas;
const avance = () => giro ? Math.max(0, Math.min(1, (1 - giro.x) / 2)) : 0;

function poner(hoja, p) {
  const im = hoja.firstElementChild, hay = existe(p);
  hoja.style.visibility = hay ? '' : 'hidden';
  if (!hay) { im.removeAttribute('src'); im.dataset.p = ''; return; }
  const clave = `${rev.id}-${p}-${z > 1.15 ? 'g' : 'p'}`;
  if (im.dataset.p === clave) return;
  im.dataset.p = clave;
  const chica = ruta(rev, `p${dos(p)}.webp`);
  if (!(im.getAttribute('src') || '').endsWith(chica)) im.src = chica;
  if (z > 1.15) {                       // al acercar: primero la liviana, luego la nítida
    const g = new Image();
    g.onload = () => { if (im.dataset.p === clave) im.src = g.getAttribute('src'); };
    g.src = ruta(rev, `g${dos(p)}.webp`);
  }
}

function medir() {
  if (!rev) return;
  W = $('mesa').clientWidth; H = $('mesa').clientHeight;
  if (!W || !H) return;
  doble = W > 760 && W / H > 1.05;
  ancho = Math.min((W - (doble ? 60 : 22)) / (doble ? 2 : 1), (H - 20) / rev.proporcion);
  alto = ancho * rev.proporcion;
  $('libro').classList.toggle('una', !doble);
  z = 1; px = py = 0;
  pag = inicioDe(pag);
  cancelAnimationFrame(cuadro); giro = null;
  pintar();
}

function pintar() {
  const w = ancho * z, h = alto * z, total = doble ? 2 * w : w, lomo = doble ? w : 0;
  const {a, b} = giro || {a: pag, b: pag}, t = avance();
  // la portada y la contraportada, solas, van al centro de la mesa
  const corr = p => !doble ? 0 : p === 1 ? -w / 2 : derecha(p) > rev.paginas ? w / 2 : 0;
  const c = corr(a) + (corr(b) - corr(a)) * t;
  const mx = Math.max(0, ((doble && !c ? 2 * w : w) - W) / 2 + (z > 1 ? 12 : 0)), my = Math.max(0, (h - H) / 2 + (z > 1 ? 12 : 0));
  px = Math.max(-mx, Math.min(mx, px)); py = Math.max(-my, Math.min(my, py));
  const L = $('libro').style;
  L.width = total + 'px'; L.height = h + 'px';
  L.transform = `translate(${(W - total) / 2 + c + px}px,${(H - h) / 2 + py}px)`;
  const [i, d, f, dorso, borde] = ['fija-i', 'fija-d', 'frente', 'dorso', 'borde'].map($);
  for (const x of [i, d, f, dorso, borde]) x.style.width = w + 'px';
  i.style.left = 0; d.style.left = f.style.left = lomo + 'px';
  poner(i, izquierda(a)); poner(d, derecha(b));

  // canto: las hojas que quedan a cada lado
  const q = (a + (b - a) * t) / rev.paginas, grueso = Math.min(9, 2 + rev.paginas / 4) * Math.min(z, 1.6);
  const gi = doble && !(b === 1 || (a === 1 && t < .5)) ? 1 + grueso * q : 0, gd = derecha(b) > rev.paginas && (a === b || t > .5) ? 0 : 1 + grueso * (1 - q);
  $('canto-i').style.cssText = `left:${-gi}px;width:${gi ? w : 0}px`;
  $('canto-d').style.cssText = `left:${lomo + gd}px;width:${gd ? w : 0}px`;

  f.hidden = dorso.hidden = borde.hidden = !giro;
  d.lastElementChild.style.opacity = giro ? 1 : 0;
  if (giro) doblar(w, h, lomo, f, dorso, borde, d.lastElementChild);

  const marcada = !giro && [izquierda(pag), derecha(pag)].find(p => marcas.has(`${rev.id}-${p}`));
  $('cinta').hidden = !marcada;
  if (marcada) $('cinta').style.left = (marcada === derecha(pag) ? lomo + w * .86 : w * .08) + 'px';
  $('b-zoom').setAttribute('aria-pressed', z > 1.02);
  $('b-zoom').setAttribute('aria-label', z > 1.02 ? 'Ver la página completa' : 'Acercar la página');
  if (!giro) controles();
}

/* La hoja se dobla como papel: la esquina tomada va a (x, y) y el doblez es la
   mediatriz entre la esquina y ese punto. Lo que queda más allá del doblez se
   refleja y muestra el dorso. x va de 1 (sin girar) a -1 (ya dada vuelta). */
function doblar(w, h, lomo, frente, dorso, borde, sombra) {
  const cy = giro.base * h, oy = h - cy;
  let x = Math.min(giro.x * w, w - .5), y = cy + giro.y * h;
  const ceñir = (ax, ay, r) => { const l = Math.hypot(x - ax, y - ay); if (l > r) { x = ax + (x - ax) * r / l; y = ay + (y - ay) * r / l; } };
  ceñir(0, cy, w - .25); ceñir(0, oy, Math.hypot(w, h) - .25);   // el papel no se estira ni se suelta del lomo
  const l = Math.hypot(w - x, cy - y), nx = (w - x) / l, ny = (cy - y) / l;
  const mx = (w + x) / 2, my = (cy + y) / 2, k = mx * nx + my * ny;
  const pagina = [[0, 0], [w, 0], [w, h], [0, h]];
  const cortar = lado => {
    const r = [];
    pagina.forEach((p, i) => {
      const s = pagina[(i + 1) % 4], dp = (p[0] * nx + p[1] * ny - k) * lado, ds = (s[0] * nx + s[1] * ny - k) * lado;
      if (dp >= 0) r.push(p);
      if (dp * ds < 0) { const u = dp / (dp - ds); r.push([p[0] + (s[0] - p[0]) * u, p[1] + (s[1] - p[1]) * u]); }
    });
    return r;
  };
  const poligono = ps => ps.length ? `polygon(${ps.map(p => `${p[0].toFixed(1)}px ${p[1].toFixed(1)}px`).join(',')})` : 'inset(100%)';
  poner(frente, derecha(giro.a));
  poner(dorso, doble ? izquierda(giro.b) : giro.a);
  frente.style.clipPath = poligono(cortar(-1));
  dorso.style.clipPath = borde.style.clipPath = poligono(cortar(1).map(p => [w - p[0], p[1]]));
  // reflejo a través del doblez, con el dorso puesto del derecho
  const A = 1 - 2 * nx * nx, B = -2 * nx * ny, D = 1 - 2 * ny * ny;
  const matriz = corrido => `matrix(${-A},${-B},${B},${D},${lomo + A * w + 2 * k * nx - corrido},${B * w + 2 * k * ny + corrido * .6})`;
  dorso.style.transform = matriz(0); borde.style.transform = matriz(5);
  const curva = Math.sin(Math.PI * avance()), largo = 3 * h;
  const franja = (e, x0, y0, ang, tam) => { e.style.height = largo + 'px'; e.style.transform = `translate(${x0}px,${y0}px) rotate(${ang}rad) translateY(${-largo / 2}px) scaleX(${Math.max(1, tam) / 100})`; };
  franja(sombra, mx, my, Math.atan2(ny, nx), Math.min(l * .6, w * .4));
  sombra.style.opacity = curva;
  franja(dorso.lastElementChild, w - mx, my, Math.atan2(ny, -nx), Math.min(l * .5, w * .45));
  dorso.lastElementChild.style.opacity = .25 + .75 * curva;
}

function controles() {
  const f = doble && pag > 1 && existe(pag + 1) ? `Páginas ${pag} y ${pag + 1}` : `Página ${pag}`;
  $('l-pag').textContent = `${f} de ${rev.paginas}`;
  $('ant').disabled = enTexto ? !vecino(-1) : pag <= 1;
  $('sig').disabled = enTexto ? !vecino(1) : !existe(siguiente(pag));
  const m = [izquierda(pag), derecha(pag)].some(p => marcas.has(`${rev.id}-${p}`));
  $('b-marca').setAttribute('aria-pressed', m);
  $('b-marca').lastElementChild.textContent = m ? 'Marcada' : 'Marcar';
}

function asentar() {
  guardar('ultima', `${rev.id}-${pag}`);
  const h = `#${rev.id}-p${pag}`;
  if (location.hash !== h) history.replaceState(null, '', h);
  for (const p of [siguiente(pag), siguiente(pag) + 1, anterior(pag), anterior(pag) + 1])
    if (existe(p)) new Image().src = ruta(rev, `p${dos(p)}.webp`);
  [...$('p-minis').children].forEach((b, i) => inicioDe(i + 1) === pag ? b.setAttribute('aria-current', 'page') : b.removeAttribute('aria-current'));
  leerTexto();
  if (derecha(pag) >= rev.paginas) contar('final');
}

function leerTexto() {
  const t = textos[rev.id]; if (!t) return;
  $('texto').textContent = [izquierda(pag), derecha(pag)].filter(existe).map(p => `Página ${p}. ${t[p - 1]}`).join(' ');
}

function mostrar(p) { cancelAnimationFrame(cuadro); giro = null; pag = inicioDe(p); px = 0; py = 1e6; pintar(); asentar(); }

// Lleva la hoja hasta un lado: fin = 1 (sin girar) o -1 (dada vuelta).
function soltar(fin) {
  const g = giro, x0 = g.x, y0 = g.y, t0 = performance.now(), dur = quieto.matches ? 0 : 200 + 300 * Math.abs(fin - x0);
  const paso = ahora => {
    const u = dur ? Math.min(1, Math.max(0, (ahora - t0) / dur)) : 1, s = u < .5 ? 2 * u * u : 1 - (2 - 2 * u) ** 2 / 2;
    if (u >= 1) { giro = null; pag = fin < 0 ? g.b : g.a; pintar(); asentar(); return; }
    g.x = x0 + (fin - x0) * s;
    g.y = y0 * (1 - s) - g.vuelo * Math.sin(Math.PI * s) * (g.base ? 1 : -1);
    pintar(); cuadro = requestAnimationFrame(paso);
  };
  cancelAnimationFrame(cuadro); cuadro = requestAnimationFrame(paso);
}

function terminar() {           // cierra de inmediato un giro pendiente
  if (!giro) return;
  cancelAnimationFrame(cuadro);
  pag = giro.destino; giro = null;
}

function pasar(dir) {
  if (enTexto) { const v = vecino(dir); if (v) lectura(v); return; }
  terminar();
  const p = dir > 0 ? siguiente(pag) : anterior(pag);
  if (!existe(p) || (dir < 0 && pag === 1)) { pintar(); return; }
  if (z > 1) { px = dir > 0 ? 1e6 : -1e6; py = 1e6; }
  giro = {a: dir > 0 ? pag : p, b: dir > 0 ? p : pag, x: dir, y: 0, base: 1, vuelo: .14, destino: p};
  soltar(-dir);
}

/* ---------- Zoom ---------- */

function acercar(nz, x, y) {    // x, y: punto de la mesa que no debe moverse
  terminar();
  nz = Math.max(1, Math.min(5, nz));
  const cx = x - W / 2, cy = y - H / 2, k = nz / z;
  px = cx - (cx - px) * k; py = cy - (cy - py) * k; z = nz;
  if (z === 1) px = py = 0;
  pintar();
}
const nivel = () => Math.max(1.6, Math.min(3, (doble ? 760 : 720) / ancho));
function alternar(x, y) { acercar(z > 1.02 ? 1 : nivel(), x, y); }

/* ---------- Dedos y ratón ---------- */

const dedos = new Map(), mesa = $('mesa');
let gesto = null, toque = 0;
const punto = e => { const r = mesa.getBoundingClientRect(); return {x: e.clientX - r.left, y: e.clientY - r.top}; };

mesa.addEventListener('pointerdown', e => {
  if (e.button) return;
  ajustes(false);
  mesa.setPointerCapture(e.pointerId);
  dedos.set(e.pointerId, punto(e));
  const p = [...dedos.values()];
  if (p.length === 1) { terminar(); pintar(); gesto = {tipo: '', x: p[0].x, y: p[0].y, px, py, hora: e.timeStamp}; }
  else if (p.length === 2) {
    giro = null;
    gesto = {tipo: 'pinza', d: Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) || 1, mx: (p[0].x + p[1].x) / 2, my: (p[0].y + p[1].y) / 2, z};
    pintar();
  }
});

mesa.addEventListener('pointermove', e => {
  if (!dedos.has(e.pointerId) || !gesto) return;
  dedos.set(e.pointerId, punto(e));
  const p = [...dedos.values()];
  if (gesto.tipo === 'pinza') {
    if (p.length < 2) return;
    const mx = (p[0].x + p[1].x) / 2, my = (p[0].y + p[1].y) / 2;
    px += mx - gesto.mx; py += my - gesto.my; gesto.mx = mx; gesto.my = my;
    acercar(gesto.z * Math.hypot(p[0].x - p[1].x, p[0].y - p[1].y) / gesto.d, mx, my);
    return;
  }
  const dx = p[0].x - gesto.x, dy = p[0].y - gesto.y;
  if (!gesto.tipo) {
    if (Math.hypot(dx, dy) < 8) return;
    if (z > 1.02) gesto.tipo = 'mover';
    else {
      const dir = dx < 0 ? 1 : -1, q = dir > 0 ? siguiente(pag) : anterior(pag);
      if (Math.abs(dy) > Math.abs(dx) || !existe(q) || (dir < 0 && pag === 1)) { gesto.tipo = 'nada'; return; }
      gesto.tipo = 'hoja'; gesto.dir = dir;
      giro = {a: dir > 0 ? pag : q, b: dir > 0 ? q : pag, x: dir, y: 0, base: gesto.y > H / 2 ? 1 : 0, vuelo: 0, destino: pag};
    }
  }
  if (gesto.tipo === 'mover') { px = gesto.px + dx; py = gesto.py + dy; pintar(); }
  if (gesto.tipo === 'hoja' && giro) {
    gesto.f = Math.max(0, Math.min(1, -dx * gesto.dir / (ancho * (doble ? 1.7 : 1))));
    giro.x = gesto.dir * (1 - 2 * gesto.f);
    giro.y = Math.max(-.45, Math.min(.45, dy / alto)) - .05 * Math.sin(Math.PI * gesto.f) * (giro.base ? 1 : -1);
    pintar();
  }
});

const levantar = e => {
  if (!dedos.delete(e.pointerId) || !gesto) return;
  const g = gesto;
  if (g.tipo === 'pinza') {
    if (dedos.size === 0) { gesto = null; if (z < 1.1) acercar(1, 0, 0); }
    else { const p = [...dedos.values()][0]; gesto = {tipo: 'mover', x: p.x, y: p.y, px, py}; }
    return;
  }
  gesto = null;
  if (g.tipo === 'hoja' && giro) {
    const rapido = e.timeStamp - g.hora < 300 && g.f > .06;
    const pasa = e.type !== 'pointercancel' && (g.f > .3 || rapido);
    const fin = pasa ? -g.dir : g.dir;
    giro.destino = fin < 0 ? giro.b : giro.a;
    soltar(fin);
  } else if (!g.tipo && e.type === 'pointerup') {
    if (e.timeStamp - toque < 320) { toque = 0; clearTimeout(levantar.espera); alternar(g.x, g.y); return; }
    toque = e.timeStamp;
    const dir = g.x > W * .75 ? 1 : g.x < W * .25 ? -1 : 0;    // un toque en el borde pasa la hoja
    if (z <= 1.02 && dir) levantar.espera = setTimeout(() => rev && pasar(dir), 330);
  }
};
mesa.addEventListener('pointerup', levantar);
mesa.addEventListener('pointercancel', levantar);
mesa.addEventListener('wheel', e => {
  e.preventDefault();
  const p = punto(e);
  if (e.ctrlKey || e.metaKey) acercar(z * Math.exp(-e.deltaY / 200), p.x, p.y);
  else if (z > 1.02) { px -= e.deltaX; py -= e.deltaY; pintar(); }
}, {passive: false});

$('ant').onclick = () => pasar(-1);
$('sig').onclick = () => pasar(1);
$('b-zoom').onclick = () => { if (enTexto) lectura(null); alternar(0, 0); };
$('cerrar').onclick = () => { location.hash = ''; scrollTo(0, 0); };

addEventListener('keydown', e => {
  if (!rev) return;
  if (e.key === 'Escape') {
    if (!$('panel').hidden) panel(false); else if (!$('ajustes').hidden) ajustes(false);
    else if (enTexto) lectura(null); else if (z > 1) acercar(1, 0, 0); else $('cerrar').click();
    return;
  }
  if (e.target.matches('input') || e.ctrlKey || e.metaKey || e.altKey) return;
  const y = {ArrowDown: -80, ArrowUp: 80}[e.key];
  if (e.key === 'ArrowRight' || (e.key === 'PageDown' && !enTexto)) pasar(1);
  else if (e.key === 'ArrowLeft' || (e.key === 'PageUp' && !enTexto)) pasar(-1);
  else if (enTexto) return;
  else if (e.key === 'Home') mostrar(1);
  else if (e.key === 'End') mostrar(rev.paginas);
  else if (e.key === '+') acercar(z * 1.25, W / 2, H / 2);
  else if (e.key === '-') acercar(z / 1.25, W / 2, H / 2);
  else if (y && z > 1) { py += y; pintar(); }
  else return;
  e.preventDefault();
});

/* ---------- Letra grande ---------- */

const conTexto = () => rev.contenido.filter(c => (articulos[rev.id] || {})[rev.contenido.indexOf(c)]);
const vecino = dir => { const l = conTexto(); return l[l.indexOf(enTexto) + dir]; };

function lectura(c) {
  enTexto = c;
  $('lectura').hidden = !c; $('mesa').hidden = !!c;
  $('b-lectura').textContent = c ? 'Volver a la página impresa' : 'Leer con letra grande';
  if (!c) { if (rev && W) pintar(); return; }
  const nodos = [el('p', c.seccion, 'rot'), el('h1', c.titulo)];
  for (const [tipo, t] of articulos[rev.id][rev.contenido.indexOf(c)])
    nodos.push(/^h\d$/.test(tipo) ? el(tipo, t) : el('p', t, tipo === 'p' ? (c.poema ? 'poema' : '') : tipo));
  const pie = el('div', '', 'botones'), v = vecino(1);
  if (v) { const b = el('button', `Siguiente: ${v.titulo}`, 'lleno'); b.onclick = () => lectura(v); pie.append(b); }
  const b = el('button', 'Volver a la página impresa', 'linea'); b.onclick = () => lectura(null); pie.append(b);
  $('lectura').replaceChildren(...nodos, pie);
  $('lectura').scrollTop = 0;
  pag = inicioDe(c.pagina); asentar(); controles();
}

$('b-lectura').onclick = () => {
  ajustes(false);
  if (enTexto) return lectura(null);
  const visibles = [izquierda(pag), derecha(pag)].filter(existe), l = conTexto();
  const c = l.find(x => visibles.includes(x.pagina)) || l.filter(x => x.pagina <= pag).pop() || l[0];
  if (!c) return avisar('El texto todavía se está cargando.');
  lectura(c);
};

function ajustes(ver) {
  $('ajustes').hidden = !ver;
  $('b-letra').setAttribute('aria-expanded', ver);
  $('f-letra').hidden = !enTexto;
}
$('b-letra').onclick = () => { panel(false); ajustes($('ajustes').hidden); };
let letra = +leer('letra') || 21;
function ponerLetra(d) {
  letra = Math.max(17, Math.min(37, letra + d)); guardar('letra', letra);
  document.documentElement.style.setProperty('--letra', letra + 'px');
}
$('menos').onclick = () => ponerLetra(-2); $('mas').onclick = () => ponerLetra(2); ponerLetra(0);
function ponerPapel(p) {
  document.documentElement.dataset.papel = p; guardar('hoja', p);
  document.querySelectorAll('[data-papel]').forEach(b => b.matches('button') && b.setAttribute('aria-pressed', b.dataset.papel === p));
  barra();
}
$('ajustes').addEventListener('click', e => { const b = e.target.closest('[data-papel]'); if (b) ponerPapel(b.dataset.papel); });
ponerPapel(['crema', 'noche'].includes(leer('hoja')) ? leer('hoja') : 'blanco');

/* ---------- Marcas ---------- */

$('b-marca').onclick = () => {
  const ps = [izquierda(pag), derecha(pag)].filter(existe), puesta = ps.filter(p => marcas.has(`${rev.id}-${p}`));
  if (puesta.length) puesta.forEach(p => marcas.delete(`${rev.id}-${p}`));
  else { marcas.add(`${rev.id}-${enTexto ? enTexto.pagina : ps[0]}`); avisar('Página marcada. La encuentras en Contenido.'); }
  guardar('marcas', [...marcas].join(','));
  pintarMarcas(); if (enTexto) controles(); else pintar();
};
function pintarMarcas() {
  const ps = [...marcas].filter(m => m.startsWith(rev.id + '-')).map(m => +m.split('-')[1]).sort((a, b) => a - b), d = el('div');
  ps.forEach(p => { const b = el('button', `Página ${p}`); b.onclick = () => { ir(rev, p); panel(false); }; d.append(b); });
  $('p-marcas').replaceChildren(...(ps.length ? [el('h2', 'Tus marcas'), d] : []));
}

/* ---------- Contenido y búsqueda ---------- */

function panel(ver) {
  $('panel').hidden = !ver;
  $('b-indice').setAttribute('aria-expanded', ver);
}
$('b-indice').onclick = () => { ajustes(false); panel($('panel').hidden); };
$('p-cerrar').onclick = () => { panel(false); $('b-indice').focus(); };
$('p-contenido').addEventListener('click', e => { if (e.target.closest('button')) { panel(false); lectura(null); } });

// sin tildes y con el mismo largo, para poder marcar la palabra en el original
const llano = s => [...s].map(c => c.normalize('NFD')[0].toLowerCase()[0] || c).join('');
function buscar() {
  const q = llano($('buscar').value.trim()), res = $('p-res');
  $('p-cuerpo').hidden = q.length > 1; res.hidden = q.length < 2;
  if (q.length < 2) return;
  const n = rev, hall = [];
  // la coincidencia parte al comienzo de una palabra: "oracion" no trae "adoración"
  const aguja = new RegExp('(^|[^a-z0-9])' + q.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  (textos[n.id] || []).forEach((t, i) => {
    const ll = llano(t);
    let k = ll.search(aguja); if (k < 0) return;
    k = ll.indexOf(q, k);
    const b = el('button'), d = Math.max(0, k - 50), s = el('span');
    s.append((d ? '…' : '') + t.slice(d, k), el('mark', t.slice(k, k + q.length)), t.slice(k + q.length, k + q.length + 80) + '…');
    b.append(el('b', `Página ${i + 1}`), s);
    b.onclick = () => { panel(false); lectura(null); ir(n, i + 1); };
    hall.push(b);
  });
  res.replaceChildren(...(hall.length ? hall : [el('p', textos[n.id] ? 'No aparece en este número. Prueba con otra palabra.' : 'El texto todavía se está cargando. Vuelve a intentarlo en un momento.')]));
}
$('buscar').oninput = buscar;

/* ---------- Contador de lecturas ----------
   Se envía solo el número de la revista y si es la primera vez en este aparato.
   Una lectura = tener abierto el número 10 segundos; como máximo una al día por aparato. */

const hoy = () => { const d = new Date(); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; };
const pedir = datos => fetch(contador, {method: 'POST', body: JSON.stringify(datos)}).then(r => r.json());

function empezarLectura() {
  clearTimeout(empezarLectura.t);
  empezarLectura.t = setTimeout(() => rev && contar('lectura'), 10000);
}
function contar(accion) {
  if (!contador || !rev || leer('editor')) return;      // las visitas del editor no suman
  const k = `${accion}-${rev.id}`, valor = accion === 'final' ? 'si' : hoy(), antes = leer(k);
  if (antes === valor) return;
  guardar(k, valor);
  pedir({accion, numero: rev.id, nuevo: !antes}).then(r => { if (!r.ok) throw r; }).catch(() => { try { antes ? guardar(k, antes) : localStorage.removeItem('unidos-' + k); } catch {} });
}

function abrirEditor() {
  scrollTo(0, 0);
  if (!contador) { $('e-form').hidden = true; $('e-estado').textContent = 'El contador todavía no está conectado.'; return; }
  if (leer('editor')) verLecturas(leer('editor'));
}
$('e-volver').onclick = () => { location.hash = ''; };
$('e-form').onsubmit = e => { e.preventDefault(); verLecturas($('e-clave').value.trim()); };

async function verLecturas(clave) {
  $('e-estado').textContent = 'Buscando las lecturas…';
  let r;
  try { r = await pedir({accion: 'ver', clave}); } catch { $('e-estado').textContent = 'No se pudo conectar. Revisa tu conexión e inténtalo de nuevo.'; return; }
  if (!r.ok) {
    if (r.error === 'clave') { try { localStorage.removeItem('unidos-editor'); } catch {} $('e-form').hidden = false; }
    $('e-estado').textContent = {clave: 'Esa clave no es correcta.', espera: 'Demasiados intentos. Prueba de nuevo en 15 minutos.'}[r.error] || 'El contador no respondió bien. Inténtalo más tarde.';
    return;
  }
  guardar('editor', clave);
  $('e-form').hidden = true; $('e-estado').textContent = '';
  const dias = Array.from({length: 30}, (_, i) => { const d = new Date(); d.setDate(d.getDate() - 29 + i); return `${d.getFullYear()}-${dos(d.getMonth() + 1)}-${dos(d.getDate())}`; });
  $('e-datos').replaceChildren(...numeros.map(n => {
    const filas = r.filas.filter(f => f.numero === n.id), suma = k => filas.reduce((t, f) => t + f[k], 0);
    const s = el('section'), c = el('div', '', 'cifras');
    for (const [k, t] of [['lecturas', 'lecturas'], ['lectores', 'teléfonos o computadores distintos'], ['finales', 'llegaron al final']]) {
      const d = el('div'); d.append(el('b', suma(k).toLocaleString('es-CL')), el('span', t)); c.append(d);
    }
    const porDia = dias.map(d => filas.filter(f => f.fecha === d).reduce((t, f) => t + f.lecturas, 0)), max = Math.max(1, ...porDia);
    const g = el('div', '', 'dias'), eje = el('div', '', 'ejes');
    g.setAttribute('role', 'img'); g.setAttribute('aria-label', `Lecturas de los últimos 30 días: ${porDia.reduce((a, b) => a + b, 0)}. Máximo en un día: ${Math.max(...porDia)}.`);
    porDia.forEach((v, i) => { const b = el('i'); b.style.height = v / max * 100 + '%'; b.title = `${dias[i].split('-').reverse().join('-')}: ${v}`; g.append(b); });
    eje.append(el('span', 'Hace 30 días'), el('span', `Máximo en un día: ${Math.max(...porDia)}`), el('span', 'Hoy'));
    s.append(el('h2', `N.º ${n.numero} · ${n.tema}`), c, g, eje);
    return s;
  }));
}

/* ---------- Compartir e instalar ---------- */

function avisar(t) {
  $('aviso').textContent = t; $('aviso').classList.add('ver');
  clearTimeout(avisar.t); avisar.t = setTimeout(() => $('aviso').classList.remove('ver'), 2600);
}
$('b-compartir').onclick = async () => {
  const url = location.href, title = `Revista Unidos N.º ${rev.numero}`;
  if (navigator.share) { try { await navigator.share({title, url}); return; } catch (e) { if (e.name === 'AbortError') return; } }
  try { await navigator.clipboard.writeText(url); avisar('Enlace a esta página copiado'); }
  catch { avisar('No se pudo copiar. Usa el enlace de la barra del navegador.'); }
};

if ('serviceWorker' in navigator && location.protocol !== 'file:') navigator.serviceWorker.register('sw.js').catch(() => {});
if (!matchMedia('(display-mode:standalone)').matches && !navigator.standalone) {
  if (/iPhone|iPad/.test(navigator.userAgent)) {
    $('instalar-texto').textContent = 'En Safari, toca Compartir y luego “Agregar a inicio”. La revista queda como una app más.';
    $('sec-instalar').hidden = false;
  }
  addEventListener('beforeinstallprompt', e => {
    e.preventDefault();
    $('instalar-texto').textContent = 'Queda como una app más, y puedes releer sin conexión las páginas que ya abriste.';
    $('sec-instalar').hidden = $('instalar').hidden = false;
    $('instalar').onclick = async () => { e.prompt(); await e.userChoice; $('sec-instalar').hidden = true; };
  });
}

/* ---------- Partida ---------- */

$('aviso-contador').hidden = !contador;
new ResizeObserver(() => { if (rev && !enTexto && ($('mesa').clientWidth !== W || $('mesa').clientHeight !== H)) medir(); }).observe(mesa);
addEventListener('hashchange', segunDireccion);
fetch('numeros/indice.json', {cache: 'no-cache'}).then(r => { if (!r.ok) throw r; return r.json(); })
  .then(l => { numeros = l; pintarInicio(); segunDireccion(); return fetch('numeros/proximo.json', {cache: 'no-cache'}).then(r => r.json()).then(pintarProximo).catch(() => {}); })
  .catch(() => { $('u-num').textContent = 'No se pudo cargar la revista. Revisa tu conexión y vuelve a abrirla.'; });
}
