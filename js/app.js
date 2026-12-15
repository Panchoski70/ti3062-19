// Sistema de gestión, planificación y generación del informe. TI3062.
// Ruta del archivo de datos dentro del repositorio. Número de lista: 19.
const ARCHIVO_DATOS = 'data/proyecto-19.json';
const CLAVE_LOCAL = 'ti3062-proyecto';

let estado = null;
let moduloActual = 'resumen';

// ---------- Utilidades ----------
function nn() { return String(estado?.config?.nn || 'NN').padStart(2, '0'); }
function ipOcteto() { const n = parseInt(estado?.config?.nn, 10); return isNaN(n) ? 'NN' : String(n); }
// Reemplaza {NN} (dos dígitos, para nombres) e {IP} (número sin cero inicial, para direcciones IP)
function tx(v) { return v == null ? '' : String(v).replaceAll('{NN}', nn()).replaceAll('{IP}', ipOcteto()); }
function esc(s) { return String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c])); }
function lista(nombre) { if (!Array.isArray(estado[nombre])) estado[nombre] = []; return estado[nombre]; }
function objeto(nombre) { if (!estado[nombre] || typeof estado[nombre] !== 'object') estado[nombre] = {}; return estado[nombre]; }

function opcionesDocumento() {
  const d = objeto('documento');
  if (!d.tipografia) d.tipografia = 'helvetica';
  SECCIONES_PDF.forEach(([k]) => { if (d[k] === undefined) d[k] = true; });
  if (d.graficos === undefined) d.graficos = true;
  if (d.evidencias === undefined) d.evidencias = true;
  return d;
}

let temporizador = null;
function guardar() {
  clearTimeout(temporizador);
  temporizador = setTimeout(() => {
    try { localStorage.setItem(CLAVE_LOCAL, JSON.stringify(estado)); } catch (e) { console.warn('No se pudo guardar', e); }
    actualizarCabecera();
  }, 300);
}

// ---------- Indicadores calculados ----------
function contar(arr, campo, valores) {
  const r = {}; (valores || []).forEach(v => r[v] = 0);
  arr.forEach(x => { const k = x[campo] || 'Sin dato'; r[k] = (r[k] || 0) + 1; });
  return r;
}

function indicadores() {
  const tareas = lista('tareas');
  const porEstado = contar(tareas, 'estado', OPC.estadoTarea);
  const avance = tareas.length ? Math.round(100 * (porEstado['Completada'] || 0) / tareas.length) : 0;
  const porRol = contar(tareas, 'rol', OPC.rol);
  const controles = lista('controles');
  const pruebas = lista('pruebas');
  const bit = lista('bitacora');
  const avanceHitos = lista('hitos').map(h => {
    const ts = tareas.filter(t => t.hito === h.id);
    const c = ts.filter(t => t.estado === 'Completada').length;
    return { etq: h.id + ' ' + tx(h.nombre), valor: ts.length ? Math.round(100 * c / ts.length) : 0, total: ts.length };
  });
  const controlesCapa = OPC.capa.map(c => ({
    etq: c, total: controles.filter(x => x.capa === c).length,
    impl: controles.filter(x => x.capa === c && x.estado === 'Implementado').length
  }));
  return {
    avance, porEstado, porRol, totalTareas: tareas.length, avanceHitos, controlesCapa,
    ctrlImpl: controles.filter(c => c.estado === 'Implementado').length, ctrlTotal: controles.length,
    porResultado: contar(pruebas, 'resultado', OPC.resultado),
    aprobadas: pruebas.filter(p => p.resultado === 'Aprobada').length,
    fallidas: pruebas.filter(p => p.resultado === 'Fallida').length,
    pendientes: pruebas.filter(p => p.resultado !== 'Aprobada' && p.resultado !== 'Fallida').length,
    totalPruebas: pruebas.length,
    riesgos: lista('riesgos').length,
    riesgosAltos: lista('riesgos').filter(r => r.impacto === 'Alto').length,
    bitRealizada: bit.filter(b => b.estado === 'Realizado').length, bitTotal: bit.length,
    evidencias: bit.filter(b => b.imagen).length + pruebas.filter(p => p.imagen).length,
    hallazgos: lista('hallazgos').length,
    porCategoria: contar(lista('requerimientos'), 'categoria', OPC.catReq),
    rf: lista('requerimientos').filter(r => r.tipo === 'RF').length,
    rnf: lista('requerimientos').filter(r => r.tipo === 'RNF').length
  };
}

// ---------- Gráficos SVG para la interfaz ----------
const COLORES = { Completada: '#2e7d4f', Aprobada: '#2e7d4f', Implementado: '#2e7d4f', 'En curso': '#b7791f', Parcial: '#b7791f', Fallida: '#b3261e', Pendiente: '#9aa5b1' };
function barras(titulo, datos, { max = null, sufijo = '' } = {}) {
  const m = max || Math.max(1, ...datos.map(d => d.valor));
  const alto = 26, ancho = 360, etqAncho = 150;
  const filas = datos.map((d, i) => {
    const w = Math.round((ancho - etqAncho - 40) * d.valor / m);
    return `<text x="0" y="${i * alto + 17}" font-size="12" fill="#4a5563">${esc(d.etq.length > 24 ? d.etq.slice(0, 23) + '…' : d.etq)}</text>
      <rect x="${etqAncho}" y="${i * alto + 5}" width="${Math.max(w, 1)}" height="16" rx="3" fill="${d.color || COLORES[d.etq] || '#1f5f8b'}"/>
      <text x="${etqAncho + w + 6}" y="${i * alto + 17}" font-size="12" fill="#1d2733">${d.valor}${sufijo}</text>`;
  }).join('');
  return `<div class="grafico"><div class="gtitulo">${titulo}</div><svg viewBox="0 0 ${ancho} ${datos.length * alto + 4}" width="100%" role="img" aria-label="${esc(titulo)}">${filas}</svg></div>`;
}

function gantt() {
  const ts = lista('tareas').filter(t => t.inicio && t.termino);
  if (!ts.length) return '';
  const d = s => new Date(s + 'T00:00:00').getTime();
  const ini = Math.min(...ts.map(t => d(t.inicio))), fin = Math.max(...ts.map(t => d(t.termino)));
  const dias = Math.round((fin - ini) / 864e5) + 1;
  const x0 = 220, an = 640, paso = (an - x0) / dias, h = 22;
  let s = '';
  for (let i = 0; i < dias; i++) {
    const f = new Date(ini + i * 864e5);
    s += `<text x="${x0 + i * paso + 4}" y="12" font-size="11" fill="#627080">${f.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit' })}</text>
      <line x1="${x0 + i * paso}" y1="16" x2="${x0 + i * paso}" y2="${20 + ts.length * h}" stroke="#e1e6ec"/>`;
  }
  ts.forEach((t, i) => {
    const a = (d(t.inicio) - ini) / 864e5, b = (d(t.termino) - ini) / 864e5 + 1;
    const nombre = (t.id + ' ' + tx(t.nombre));
    s += `<text x="0" y="${20 + i * h + 15}" font-size="11" fill="#1d2733">${esc(nombre.length > 34 ? nombre.slice(0, 33) + '…' : nombre)}</text>
      <rect x="${x0 + a * paso + 2}" y="${20 + i * h + 4}" width="${(b - a) * paso - 4}" height="14" rx="3" fill="${COLORES[t.estado] || '#9aa5b1'}"><title>${esc(t.estado || '')}</title></rect>`;
  });
  return `<div class="grafico ancho"><div class="gtitulo">Carta Gantt (verde: completada · amarillo: en curso · gris: pendiente)</div><svg viewBox="0 0 ${an} ${24 + ts.length * h}" width="100%">${s}</svg></div>`;
}

function topologiaSVG() {
  const n = nn(), ip = ipOcteto();
  return `<div class="grafico ancho"><div class="gtitulo">Topología generada desde los datos</div>
  <svg viewBox="0 0 680 250" width="100%" font-family="system-ui, sans-serif">
    <rect x="10" y="95" width="90" height="40" rx="6" fill="#fff" stroke="#627080"/><text x="55" y="120" font-size="12" text-anchor="middle">Internet</text>
    <line x1="100" y1="115" x2="140" y2="115" stroke="#627080"/>
    <rect x="140" y="95" width="70" height="40" rx="6" fill="#fff" stroke="#627080"/><text x="175" y="120" font-size="12" text-anchor="middle">IGW-${n}</text>
    <rect x="225" y="10" width="445" height="230" rx="12" fill="#f7f9fb" stroke="#1f5f8b"/><text x="240" y="30" font-size="12" font-weight="600" fill="#1f5f8b">VPC-${n} · 10.${ip}.0.0/16 · us-east-1a</text>
    <rect x="240" y="45" width="200" height="180" rx="8" fill="#e8f2fa" stroke="#7aa7c7"/><text x="250" y="64" font-size="12" fill="#1f5f8b">Subred pública 10.${ip}.1.0/24</text>
    <rect x="455" y="45" width="200" height="180" rx="8" fill="#f8f0e5" stroke="#c9a574"/><text x="465" y="64" font-size="12" fill="#8a5a1a">Subred privada 10.${ip}.2.0/24</text>
    <line x1="210" y1="115" x2="265" y2="115" stroke="#627080"/>
    <rect x="265" y="90" width="150" height="56" rx="6" fill="#fff" stroke="#627080"/><text x="340" y="112" font-size="12" font-weight="600" text-anchor="middle">web-${n}</text><text x="340" y="130" font-size="11" text-anchor="middle" fill="#627080">10.${ip}.1.10 · Apache/PHP</text>
    <rect x="480" y="90" width="150" height="56" rx="6" fill="#fff" stroke="#627080"/><text x="555" y="112" font-size="12" font-weight="600" text-anchor="middle">bd-${n}</text><text x="555" y="130" font-size="11" text-anchor="middle" fill="#627080">10.${ip}.2.10 · MariaDB</text>
    <line x1="415" y1="118" x2="480" y2="118" stroke="#627080"/><text x="447" y="110" font-size="10" text-anchor="middle" fill="#627080">3306/22</text>
    <text x="250" y="175" font-size="11" fill="#4a5563">sg-web-${n}: 80 y 443 públicos</text>
    <text x="250" y="192" font-size="11" fill="#4a5563">22 solo desde IP del admin</text>
    <text x="250" y="209" font-size="11" fill="#4a5563">Ruta 0.0.0.0/0 hacia IGW-${n}</text>
    <text x="465" y="175" font-size="11" fill="#4a5563">sg-bd-${n}: solo desde sg-web-${n}</text>
    <text x="465" y="192" font-size="11" fill="#4a5563">Sin IP pública ni ruta a Internet</text>
    <text x="465" y="209" font-size="11" fill="#4a5563">/respaldos cifrado con LUKS</text>
  </svg></div>`;
}

// ---------- Interfaz ----------
function actualizarCabecera() {
  const c = objeto('config');
  document.getElementById('tituloProyecto').textContent = tx(c.nombreProyecto || 'Proyecto Integrador TI3062');
  document.getElementById('subtitulo').textContent = `${c.estudiante || 'Estudiante'} · N° de lista ${nn()} · ${c.asignatura || 'TI3062'}`;
}

function pintarMenu() {
  document.getElementById('menu').innerHTML = MODULOS.map(m =>
    `<a href="#${m.id}" data-id="${m.id}" class="${m.id === moduloActual ? 'activo' : ''}">${m.titulo}</a>`).join('');
}

function pintar() {
  pintarMenu();
  actualizarCabecera();
  const m = MODULOS.find(x => x.id === moduloActual) || MODULOS[0];
  const cont = document.getElementById('contenido');
  if (m.id === 'resumen') { cont.innerHTML = vistaResumen(); return; }
  if (m.id === 'documento') { cont.innerHTML = vistaDocumento(m); return; }
  let extra = '';
  if (m.id === 'planificacion') extra = `<div class="graficos">${gantt()}</div>`;
  if (m.id === 'implementacion') extra = `<div class="graficos">${topologiaSVG()}</div>`;
  cont.innerHTML = `<h2>${m.titulo}</h2>` + extra + m.bloques.map(b => b.obj ? vistaObjeto(b) : vistaTabla(b)).join('');
}

function controlHTML(campo, valor, ruta) {
  const [clave, , tipo] = campo;
  const attr = `data-ruta="${ruta}" data-clave="${clave}"`;
  if (tipo === 'largo') return `<textarea ${attr}>${esc(valor)}</textarea>`;
  if (tipo === 'fecha') return `<input type="date" ${attr} value="${esc(valor)}">`;
  if (tipo === 'numero') return `<input type="number" step="0.01" ${attr} value="${esc(valor)}">`;
  if (tipo.startsWith('sel:') || tipo.startsWith('ref:')) {
    const opciones = tipo.startsWith('sel:') ? OPC[tipo.slice(4)] : lista(tipo.slice(4)).map(x => x.id);
    return `<select ${attr}><option value=""></option>${opciones.map(o =>
      `<option ${o === valor ? 'selected' : ''}>${esc(o)}</option>`).join('')}</select>`;
  }
  if (tipo === 'imagen') {
    const img = valor ? `<img class="miniatura" src="${esc(valor)}" alt="" onerror="this.style.display='none'">` : '';
    return `<input type="text" placeholder="evidencias/archivo.png" ${attr} value="${esc(valor)}">${img}`;
  }
  return `<input type="text" ${attr} value="${esc(valor)}">`;
}

function vistaObjeto(b) {
  const o = objeto(b.obj);
  return `<h3>${b.titulo}</h3>${b.ayuda ? `<p class="ayuda">${b.ayuda}</p>` : ''}<div class="ficha"><div class="campos">` +
    b.campos.map(c => `<div class="campo ${c[2] === 'largo' ? 'ancho' : ''}"><label>${c[1]}</label>${controlHTML(c, o[c[0]], b.obj)}</div>`).join('') +
    `</div></div>`;
}

function vistaTabla(b) {
  const filas = lista(b.tabla);
  const orden = `<span class="orden">Ordenar por <select data-ordenar="${b.tabla}"><option value="">(elige un campo)</option>${b.campos.map(c => `<option value="${c[0]}">${c[1]}</option>`).join('')}</select>
    <button data-sentido="${b.tabla}:1" title="Ascendente">A→Z</button><button data-sentido="${b.tabla}:-1" title="Descendente">Z→A</button></span>`;
  return `<div class="cabtabla"><h3>${b.titulo} <span class="chip">${filas.length}</span></h3>${filas.length > 1 ? orden : ''}</div>${b.ayuda ? `<p class="ayuda">${b.ayuda}</p>` : ''}` +
    filas.map((f, i) => `<div class="ficha"><div class="cab"><strong>${esc(tx(f.id || f.codigo || f.proveedor || f.componente || f.dimension || f.ambito || f.grupo || f.actor || f.caracteristica || f.referencia || f.tipo || ('#' + (i + 1))).slice(0, 80))}</strong>
      <span><button data-mover="${b.tabla}:${i}:-1" title="Subir">↑</button> <button data-mover="${b.tabla}:${i}:1" title="Bajar">↓</button>
      <button class="peligro" data-borrar="${b.tabla}:${i}">Eliminar</button></span></div><div class="campos">` +
      b.campos.map(c => `<div class="campo ${c[2] === 'largo' ? 'ancho' : ''}"><label>${c[1]}</label>${controlHTML(c, f[c[0]], b.tabla + ':' + i)}</div>`).join('') +
      `</div></div>`).join('') +
    `<button data-agregar="${b.tabla}" data-prefijo="${b.prefijo || ''}">+ Agregar</button>`;
}

function chipEstado(v) {
  const cls = ['Completada', 'Aprobada', 'Implementado', 'Realizado'].includes(v) ? 'ok' : ['Fallida'].includes(v) ? 'mal' : ['En curso', 'Parcial'].includes(v) ? 'alerta' : '';
  return `<span class="chip ${cls}">${esc(v || 'Sin estado')}</span>`;
}

function vistaResumen() {
  const k = indicadores();
  const kpi = (v, e, extra = '') => `<div class="kpi"><div class="valor">${v}</div><div class="etq">${e}</div>${extra}</div>`;
  const aDatos = obj => Object.entries(obj).map(([etq, valor]) => ({ etq, valor }));
  return `<h2>Panel de resumen</h2>
  <div class="kpis">
    ${kpi(k.avance + '%', 'Avance del proyecto (tareas completadas)', `<div class="barra"><div style="width:${k.avance}%"></div></div>`)}
    ${OPC.estadoTarea.map(e => kpi(k.porEstado[e] || 0, 'Tareas ' + ({ Pendiente: 'pendientes', 'En curso': 'en curso', Completada: 'completadas' }[e]))).join('')}
    ${kpi(`${k.ctrlImpl}/${k.ctrlTotal}`, 'Controles NIST implementados')}
    ${kpi(`${k.aprobadas}/${k.totalPruebas}`, 'Pruebas aprobadas')}
    ${kpi(k.fallidas, 'Pruebas fallidas')}
    ${kpi(`${k.bitRealizada}/${k.bitTotal}`, 'Configuraciones realizadas (bitácora)')}
    ${kpi(k.evidencias, 'Evidencias adjuntas')}
    ${kpi(k.riesgos, `Riesgos residuales (${k.riesgosAltos} de impacto alto)`)}
    ${kpi(k.hallazgos, 'Hallazgos registrados')}
    ${kpi(`${k.rf} / ${k.rnf}`, 'Requerimientos RF / RNF')}
  </div>
  <div class="graficos">
    ${barras('Tareas por estado', aDatos(k.porEstado))}
    ${barras('Avance por hito', k.avanceHitos.map(h => ({ etq: h.etq, valor: h.valor })), { max: 100, sufijo: '%' })}
    ${barras('Pruebas por resultado', aDatos(k.porResultado))}
    ${barras('Controles implementados por capa', k.controlesCapa.map(c => ({ etq: `${c.etq} (${c.impl}/${c.total})`, valor: c.impl, color: '#2e7d4f' })), { max: Math.max(1, ...k.controlesCapa.map(c => c.total)) })}
    ${barras('Tareas por rol', aDatos(k.porRol))}
    ${barras('Requerimientos por categoría', aDatos(k.porCategoria))}
  </div>
  <h3>Estado de tareas</h3>
  <table class="resumen"><tr><th>ID</th><th>Tarea</th><th>Hito</th><th>Rol</th><th>Inicio</th><th>Término</th><th>Estado</th></tr>
  ${lista('tareas').map(t => `<tr><td>${esc(t.id)}</td><td>${esc(tx(t.nombre))}</td><td>${esc(t.hito)}</td><td>${esc(t.rol)}</td><td>${esc(t.inicio)}</td><td>${esc(t.termino)}</td><td>${chipEstado(t.estado)}</td></tr>`).join('')}</table>
  <h3>Pruebas</h3>
  <table class="resumen"><tr><th>ID</th><th>Objetivo</th><th>Control</th><th>Estado</th></tr>
  ${lista('pruebas').map(p => `<tr><td>${esc(p.id)}</td><td>${esc(tx(p.objetivo))}</td><td>${esc(p.control)}</td><td>${chipEstado(p.resultado)}</td></tr>`).join('')}</table>`;
}

function vistaDocumento(m) {
  const d = opcionesDocumento();
  const hist = lista('historialPDF');
  const casilla = (k, etq) => `<label class="casilla"><input type="checkbox" data-ruta="documento" data-clave="${k}" ${d[k] ? 'checked' : ''}> ${etq}</label>`;
  return `<h2>Documento técnico</h2>
  <p>El PDF se arma en el momento con los datos registrados. Si cambias cualquier dato y lo vuelves a generar, el documento refleja el cambio.
  Aquí puedes elegir qué incluir, revisarlo en una vista previa y aprobarlo antes de descargarlo.</p>
  <div class="ficha"><div class="gtitulo">Secciones a incluir (la portada siempre va)</div>
    <div class="casillas">${SECCIONES_PDF.map(([k, e]) => casilla(k, e)).join('')}</div>
    <div class="gtitulo" style="margin-top:10px">Opciones</div>
    <div class="casillas">${casilla('graficos', 'Incluir gráficos')}${casilla('evidencias', 'Incluir imágenes de evidencia')}</div>
  </div>
  ${m.bloques.map(b => b.obj ? vistaObjeto(b) : vistaTabla(b)).join('')}
  <h3>Revisión y aprobación</h3>
  <p>
    <button onclick="vistaPrevia()">1. Vista previa</button>
    <button class="principal" onclick="aprobarYDescargar()">2. Aprobar y descargar</button>
    <span class="muted"> Versión que se generará: v${hist.length + 1}</span>
  </p>
  <div id="previa"></div>
  <h3>Historial de versiones aprobadas</h3>
  <table class="resumen"><tr><th>Versión</th><th>Fecha</th><th>Aprobado por</th><th>Secciones</th></tr>
  ${hist.length ? hist.map(h => `<tr><td>v${esc(h.version)}</td><td>${esc(h.fecha)}</td><td>${esc(h.aprobadoPor)}</td><td>${esc(h.secciones)}</td></tr>`).join('') : '<tr><td colspan="4">Aún no hay versiones aprobadas.</td></tr>'}</table>`;
}

async function vistaPrevia() {
  const cont = document.getElementById('previa');
  cont.innerHTML = '<p class="muted">Generando vista previa…</p>';
  const url = await generarPDF({ modo: 'previa' });
  cont.innerHTML = `<iframe class="previa" src="${url}" title="Vista previa del informe"></iframe>`;
}

async function aprobarYDescargar() {
  const d = opcionesDocumento();
  if (!d.aprobadoPor || !d.aprobadoPor.trim()) { alert('Escribe quién aprueba el informe en "Aprobado por" antes de descargarlo.'); return; }
  if (!confirm(`¿Aprobar y descargar la versión v${lista('historialPDF').length + 1} del informe?`)) return;
  const hist = lista('historialPDF');
  const registro = {
    version: hist.length + 1, fecha: new Date().toLocaleString('es-CL'), aprobadoPor: d.aprobadoPor.trim(),
    secciones: SECCIONES_PDF.filter(([k]) => d[k]).map(([, e]) => e.split('.')[0]).join(', ')
  };
  await generarPDF({ modo: 'descarga', aprobacion: registro });
  hist.push(registro); guardar(); pintar();
}

// ---------- Eventos ----------
document.addEventListener('input', e => {
  const el = e.target; const ruta = el.dataset.ruta; if (!ruta) return;
  const [nombre, idx] = ruta.split(':');
  const destino = idx === undefined ? objeto(nombre) : lista(nombre)[+idx];
  destino[el.dataset.clave] = el.type === 'checkbox' ? el.checked : el.type === 'number' ? (el.value === '' ? '' : Number(el.value)) : el.value;
  guardar();
});
document.addEventListener('change', e => {
  if (e.target.type === 'checkbox' && e.target.dataset.ruta) e.target.dispatchEvent(new Event('input', { bubbles: true }));
  else if (e.target.tagName === 'SELECT' && e.target.dataset.ruta) guardar();
});

function ordenar(tabla, campo, sentido) {
  if (!campo) { alert('Primero elige el campo por el que quieres ordenar.'); return; }
  lista(tabla).sort((a, b) => sentido * String(a[campo] ?? '').localeCompare(String(b[campo] ?? ''), 'es', { numeric: true, sensitivity: 'base' }));
  guardar(); pintar();
}

document.addEventListener('click', e => {
  const t = e.target;
  if (t.dataset.agregar) {
    const filas = lista(t.dataset.agregar); const nueva = {};
    if (t.dataset.prefijo) nueva.id = t.dataset.prefijo + String(filas.length + 1).padStart(2, '0');
    filas.push(nueva); guardar(); pintar();
  } else if (t.dataset.borrar) {
    const [n, i] = t.dataset.borrar.split(':');
    if (confirm('¿Eliminar este registro?')) { lista(n).splice(+i, 1); guardar(); pintar(); }
  } else if (t.dataset.mover) {
    const [n, i, d] = t.dataset.mover.split(':'); const a = lista(n); const j = +i + +d;
    if (j >= 0 && j < a.length) { [a[+i], a[j]] = [a[j], a[+i]]; guardar(); pintar(); }
  } else if (t.dataset.sentido) {
    const [n, s] = t.dataset.sentido.split(':');
    const sel = document.querySelector(`select[data-ordenar="${n}"]`);
    ordenar(n, sel && sel.value, +s);
  }
});

window.addEventListener('hashchange', () => { moduloActual = location.hash.slice(1) || 'resumen'; pintar(); });

function exportarJSON() {
  const blob = new Blob([JSON.stringify(estado, null, 2)], { type: 'application/json' });
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = `proyecto-${nn()}.json`; a.click();
  URL.revokeObjectURL(a.href);
}

function aplicarDatos(datos, origen) {
  if (!datos || typeof datos !== 'object' || !datos.config) { alert('El archivo no tiene el formato del proyecto.'); return; }
  estado = datos; localStorage.setItem(CLAVE_LOCAL, JSON.stringify(estado)); pintar();
  alert('Proyecto restaurado desde ' + origen + '.');
}

document.getElementById('btnExportar').onclick = exportarJSON;
document.getElementById('btnPDF').onclick = () => generarPDF({ modo: 'descarga' });
document.getElementById('inputImportar').onchange = e => {
  const f = e.target.files[0]; if (!f) return;
  f.text().then(t => aplicarDatos(JSON.parse(t), f.name)).catch(() => alert('No se pudo leer el JSON.'));
  e.target.value = '';
};
document.getElementById('btnCargarRepo').onclick = () => {
  if (!confirm('Esto reemplaza los datos de este navegador por los del repositorio. ¿Continuar?')) return;
  fetch(ARCHIVO_DATOS + '?t=' + Date.now()).then(r => { if (!r.ok) throw 0; return r.json(); })
    .then(d => aplicarDatos(d, ARCHIVO_DATOS)).catch(() => alert('No se encontró ' + ARCHIVO_DATOS));
};

// ---------- Inicio ----------
async function iniciar() {
  moduloActual = location.hash.slice(1) || 'resumen';
  try { estado = JSON.parse(localStorage.getItem(CLAVE_LOCAL)); } catch { estado = null; }
  if (!estado) {
    try { const r = await fetch(ARCHIVO_DATOS); if (r.ok) estado = await r.json(); } catch { }
  }
  if (!estado) estado = { config: { nn: 'NN', asignatura: 'TI3062' } };
  pintar();
}
iniciar();
