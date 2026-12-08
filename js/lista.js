// Lista privada (solo lectura) de quienes han confirmado. Se actualiza en vivo.
// Aquí (y solo aquí) cada persona sale en su propia fila, aunque varias hayan
// confirmado juntas escribiendo sus nombres en un solo campo ("Ana, Luis y Sara").
import { escucharColeccion } from './data.js?v=20261208171712';

const L = (k) => document.querySelector(`[data-l="${k}"]`);
const fecha = (ms) => (ms ? new Date(ms).toLocaleString('es-CO', { day: 'numeric', month: 'short', hour: 'numeric', minute: '2-digit', timeZone: 'America/Bogota' }) : '');
const sinTildes = (s) => (s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

/** Convierte una confirmación en una fila por persona. */
function personasDe(c) {
  const nombres = (c.nombre || '').split(/\s*(?:,|;|&|\+|\s[yYeE]\s)\s*/).map((n) => n.trim()).filter((n) => n.length > 1);
  if (!nombres.length) nombres.push(c.nombre || 'Sin nombre');
  const acomp = (c.acompanantes || []).map((a) => (a || '').trim()).filter(Boolean);
  const titular = nombres[0];
  const filas = [{ nombre: titular, mensaje: c.mensaje || '', cuando: c.creadoEn }];
  for (const n of nombres.slice(1)) filas.push({ nombre: n, nota: `Confirmó con ${titular}` });
  for (const n of acomp) filas.push({ nombre: n, nota: `Acompañante de ${titular}` });
  // Acompañantes que marcó en el número pero sin escribir el nombre.
  const faltan = (c.personas || 1) - filas.length;
  for (let i = 0; i < faltan; i++) filas.push({ nombre: `Acompañante de ${titular}`, nota: 'Sin nombre', anonimo: true });
  return filas;
}

let confirmaciones = [];
let personas = [];
let cargado = false;

function crear(tag, clase, texto) {
  const n = document.createElement(tag);
  if (clase) n.className = clase;
  if (texto != null) n.textContent = texto;
  return n;
}

function pintar() {
  L('personas').textContent = cargado ? personas.length : '–';
  L('confirmaciones').textContent = cargado ? confirmaciones.length : '–';

  const q = sinTildes(L('buscar').value.trim());
  const filas = personas
    .map((p, i) => ({ p, n: i + 1 }))
    .filter(({ p }) => !q || sinTildes(`${p.nombre} ${p.nota || ''}`).includes(q));

  const ol = L('lista');
  ol.replaceChildren();
  for (const { p, n } of filas) {
    const li = crear('li', p.anonimo ? 'anonimo' : '');
    const cuerpo = crear('div');
    cuerpo.append(crear('p', 'nombre', p.nombre));
    if (p.nota) cuerpo.append(crear('p', 'con', p.nota));
    if (p.mensaje) cuerpo.append(crear('p', 'msj', `“${p.mensaje}”`));
    if (p.cuando) cuerpo.append(crear('p', 'fecha', fecha(p.cuando)));
    li.append(crear('span', 'n', n), cuerpo);
    ol.append(li);
  }
  if (cargado && !filas.length) ol.append(crear('p', 'vacio', personas.length ? 'Nadie con ese nombre.' : 'Todavía no hay confirmaciones.'));
  if (cargado) L('estado').textContent = q ? `${filas.length} de ${personas.length}` : `Actualizado ${fecha(Date.now())} · se actualiza solo`;
}

escucharColeccion('confirmaciones', (lista) => {
  confirmaciones = lista;
  personas = lista.flatMap(personasDe);
  cargado = true;
  pintar();
});
L('buscar').addEventListener('input', pintar);

L('copiar').addEventListener('click', async () => {
  const lineas = personas.map((p, i) => `${i + 1}. ${p.nombre}${p.anonimo ? ' (sin nombre)' : ''}`);
  const texto = `Confirmados Primera Comunión: ${personas.length} personas\n\n${lineas.join('\n')}`;
  const btn = L('copiar');
  try {
    await navigator.clipboard.writeText(texto);
    btn.textContent = '¡Copiada!';
  } catch { btn.textContent = 'No se pudo copiar'; }
  setTimeout(() => { btn.textContent = 'Copiar lista'; }, 1800);
});

setTimeout(() => { if (!cargado) L('estado').textContent = 'Está tardando… revisa tu conexión y recarga.'; }, 9000);
