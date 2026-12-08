// Lista privada (solo lectura) de quienes han confirmado. Se actualiza en vivo.
import { escucharColeccion } from './data.js?v=20261208171048';

const L = (k) => document.querySelector(`[data-l="${k}"]`);
const fecha = (ms) => (ms ? new Date(ms).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '');
const sinTildes = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/**
 * Personas reales de una confirmación: hay quien escribe varios nombres en un solo
 * campo ("Ana, Luis y Sara"). Cada nombre separado por coma, "y", "e" o "&" cuenta.
 */
function contar(c) {
  const nombres = (c.nombre || '').split(/\s*(?:,|;|&|\+|\s[yYeE]\s)\s*/).filter((n) => n.trim().length > 1);
  // Si además marcó acompañantes, no se cuentan dos veces: gana el número mayor.
  const nombrados = Math.max(1, nombres.length) + (c.acompanantes || []).filter(Boolean).length;
  return Math.max(c.personas || 1, nombrados);
}

let todos = [];
let cargado = false;

function crear(tag, clase, texto) {
  const n = document.createElement(tag);
  if (clase) n.className = clase;
  if (texto != null) n.textContent = texto;
  return n;
}

function pintar() {
  const personas = todos.reduce((s, c) => s + contar(c), 0);
  L('personas').textContent = cargado ? personas : '–';
  L('confirmaciones').textContent = cargado ? todos.length : '–';

  const q = sinTildes(L('buscar').value.trim());
  const filas = todos
    .map((c, i) => ({ c, n: i + 1 }))
    .filter(({ c }) => !q || sinTildes([c.nombre, ...(c.acompanantes || [])].join(' ')).includes(q));

  const ol = L('lista');
  ol.replaceChildren();
  for (const { c, n } of filas) {
    const li = crear('li');
    const cuerpo = crear('div');
    cuerpo.append(crear('p', 'nombre', c.nombre || 'Sin nombre'));
    const acomp = (c.acompanantes || []).filter(Boolean);
    const sinNombre = (c.personas || 1) - 1 - acomp.length;
    const partes = [...acomp];
    if (sinNombre > 0) partes.push(`${sinNombre} acompañante${sinNombre > 1 ? 's' : ''} sin nombre`);
    if (partes.length) cuerpo.append(crear('p', 'con', `Con: ${partes.join(', ')}`));
    if (c.mensaje) cuerpo.append(crear('p', 'msj', `“${c.mensaje}”`));
    cuerpo.append(crear('p', 'fecha', fecha(c.creadoEn)));
    const p = contar(c);
    li.append(crear('span', 'n', n), cuerpo, crear('span', 'cuantos', `${p} ${p > 1 ? 'personas' : 'persona'}`));
    ol.append(li);
  }
  if (cargado && !filas.length) ol.append(crear('p', 'vacio', todos.length ? 'Nadie con ese nombre.' : 'Todavía no hay confirmaciones.'));
  if (cargado) L('estado').textContent = q ? `${filas.length} de ${todos.length}` : `Actualizado ${fecha(Date.now())} · se actualiza solo`;
}

escucharColeccion('confirmaciones', (lista) => { todos = lista; cargado = true; pintar(); });
L('buscar').addEventListener('input', pintar);

L('copiar').addEventListener('click', async () => {
  const personas = todos.reduce((s, c) => s + contar(c), 0);
  const lineas = todos.map((c, i) => {
    const acomp = (c.acompanantes || []).filter(Boolean);
    return `${i + 1}. ${c.nombre} (${contar(c)})${acomp.length ? ` — con ${acomp.join(', ')}` : ''}`;
  });
  const texto = `Confirmados Primera Comunión: ${todos.length} confirmaciones, ${personas} personas\n\n${lineas.join('\n')}`;
  const btn = L('copiar');
  try {
    await navigator.clipboard.writeText(texto);
    btn.textContent = '¡Copiada!';
  } catch { btn.textContent = 'No se pudo copiar'; }
  setTimeout(() => { btn.textContent = 'Copiar lista'; }, 1800);
});

setTimeout(() => { if (!cargado) L('estado').textContent = 'Está tardando… revisa tu conexión y recarga.'; }, 9000);
