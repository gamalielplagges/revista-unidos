/* Contador de lecturas de la Revista Unidos.
   Guarda solo totales por día y por número: ni nombres, ni teléfonos, ni direcciones.
   1. Ejecutar "instalar" una vez: crea la planilla "Lecturas Revista Unidos" en tu Drive, con tu clave.
   2. Implementar > Nueva implementación > Aplicación web. Ejecutar como: Yo. Acceso: Cualquier usuario. */

const TITULOS = ['Fecha', 'Número', 'Lecturas', 'Lectores nuevos', 'Leídas hasta el final'];

function instalar() {
  const props = PropertiesService.getScriptProperties();
  if (props.getProperty('PLANILLA')) return;
  const libro = SpreadsheetApp.create('Lecturas Revista Unidos');
  const datos = libro.getSheets()[0].setName('Lecturas');
  datos.appendRow(TITULOS);
  datos.setFrozenRows(1);
  datos.getRange('A:A').setNumberFormat('@');
  const ajustes = libro.insertSheet('Clave');
  ajustes.getRange('B1').setNumberFormat('@');
  ajustes.getRange('A1:B1').setValues([['Clave para ver las lecturas en la app (la puedes cambiar)', Utilities.getUuid().slice(0, 8)]]);
  props.setProperty('PLANILLA', libro.getId());
}

function libro_() { return SpreadsheetApp.openById(PropertiesService.getScriptProperties().getProperty('PLANILLA')); }

// Google convierte la fecha escrita en la planilla en una fecha de verdad: se vuelve a leer como AAAA-MM-DD.
function dia_(v, libro) { return v instanceof Date ? Utilities.formatDate(v, libro.getSpreadsheetTimeZone(), 'yyyy-MM-dd') : String(v); }

function doPost(e) {
  let r;
  try {
    const p = JSON.parse(e.postData.contents);
    r = p.accion === 'ver' ? ver_(p.clave) : contar_(p);
  } catch (err) { r = {ok: false, error: 'pedido'}; }
  return ContentService.createTextOutput(JSON.stringify(r)).setMimeType(ContentService.MimeType.JSON);
}

function contar_(p) {
  const columna = {lectura: 3, final: 5}[p.accion];
  if (!columna || !/^n\d{1,3}$/.test(p.numero)) return {ok: false, error: 'pedido'};
  const candado = LockService.getScriptLock();
  candado.waitLock(15000);
  try {
    const libro = libro_();
    const hoja = libro.getSheetByName('Lecturas');
    const hoy = Utilities.formatDate(new Date(), 'America/Santiago', 'yyyy-MM-dd');
    const filas = hoja.getDataRange().getValues();
    let i = filas.length - 1;
    while (i > 0 && !(dia_(filas[i][0], libro) === hoy && filas[i][1] === p.numero)) i--;
    if (i < 1) { hoja.appendRow([hoy, p.numero, 0, 0, 0]); i = filas.length; filas.push([hoy, p.numero, 0, 0, 0]); }
    hoja.getRange(i + 1, columna).setValue(Number(filas[i][columna - 1]) + 1);
    if (p.accion === 'lectura' && p.nuevo === true) hoja.getRange(i + 1, 4).setValue(Number(filas[i][3]) + 1);
    SpreadsheetApp.flush();
    return {ok: true};
  } finally { candado.releaseLock(); }
}

function ver_(clave) {
  const cache = CacheService.getScriptCache();
  const fallos = Number(cache.get('fallos') || 0);
  if (fallos >= 10) return {ok: false, error: 'espera'};
  const libro = libro_();
  const buena = String(libro.getSheetByName('Clave').getRange('B1').getValue()).trim();
  if (!buena || String(clave || '').trim() !== buena) {
    cache.put('fallos', String(fallos + 1), 900);
    return {ok: false, error: 'clave'};
  }
  const filas = libro.getSheetByName('Lecturas').getDataRange().getValues().slice(1);
  return {ok: true, filas: filas.map(f => ({fecha: dia_(f[0], libro), numero: f[1], lecturas: Number(f[2]), lectores: Number(f[3]), finales: Number(f[4])}))};
}
