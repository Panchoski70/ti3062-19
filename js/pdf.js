// Genera el documento técnico en PDF exclusivamente a partir de los datos del sistema.
// opciones.modo: 'descarga' (guarda el archivo) o 'previa' (devuelve una URL para mostrarlo en pantalla).
// opciones.aprobacion: registro de aprobación { version, fecha, aprobadoPor } cuando se aprueba desde el módulo Documento.

async function imagenADataURL(ruta) {
  try {
    const r = await fetch(ruta); if (!r.ok) return null;
    const blob = await r.blob();
    const url = await new Promise(ok => { const fr = new FileReader(); fr.onload = () => ok(fr.result); fr.readAsDataURL(blob); });
    const dim = await new Promise(ok => { const i = new Image(); i.onload = () => ok({ w: i.width, h: i.height }); i.onerror = () => ok(null); i.src = url; });
    if (!dim) return null;
    return { url, ...dim, formato: blob.type.includes('png') ? 'PNG' : 'JPEG' };
  } catch { return null; }
}

async function generarPDF(opciones = {}) {
  const modo = opciones.modo || 'descarga';
  const op = opcionesDocumento();
  const F = OPC.tipografia.includes(op.tipografia) ? op.tipografia : 'helvetica';
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit: 'mm', format: 'a4', compress: true });
  const AN = 210, AL = 297, MI = 18, ANCHO = AN - 2 * MI;
  const AZUL = [31, 95, 139];
  let y = MI;
  const c = objeto('config');
  const tituloInforme = tx(op.titulo || c.nombreProyecto || 'Proyecto Integrador');

  const nuevaPagina = () => { doc.addPage(); y = MI; };
  const espacio = h => { if (y + h > AL - 18) nuevaPagina(); };
  const titulo = (t) => { nuevaPagina(); doc.setFont(F, 'bold'); doc.setFontSize(16); doc.setTextColor(...AZUL); doc.text(t, MI, y); y += 4; doc.setDrawColor(...AZUL); doc.line(MI, y, AN - MI, y); y += 8; doc.setTextColor(0); };
  const subtitulo = (t) => { espacio(14); doc.setFont(F, 'bold'); doc.setFontSize(12); doc.setTextColor(...AZUL); doc.text(t, MI, y); y += 6; doc.setTextColor(0); };
  const parrafo = (t, o = {}) => {
    if (!t) return; doc.setFont(F, o.negrita ? 'bold' : 'normal'); doc.setFontSize(o.tam || 10);
    const lineas = doc.splitTextToSize(tx(t), ANCHO);
    lineas.forEach(l => { espacio(5); doc.text(l, MI, y); y += 4.6; }); y += 2;
  };
  const vinetas = (texto) => String(tx(texto) || '').split('\n').filter(s => s.trim()).forEach(s => parrafo('•  ' + s.trim()));
  const tabla = (cabeceras, filas, anchos) => {
    if (!filas.length) { parrafo('(Sin registros)'); return; }
    const columnStyles = {}; (anchos || []).forEach((w, i) => { if (w) columnStyles[i] = { cellWidth: w }; });
    doc.autoTable({
      startY: y, head: [cabeceras], body: filas.map(f => f.map(v => tx(v))), margin: { left: MI, right: MI },
      styles: { font: F, fontSize: 8, cellPadding: 1.6, valign: 'top' }, headStyles: { fillColor: AZUL }, columnStyles
    });
    y = doc.lastAutoTable.finalY + 6;
  };
  // Gráfico de barras horizontales dibujado con los datos del sistema
  const COL = { Completada: [46, 125, 79], Aprobada: [46, 125, 79], Implementado: [46, 125, 79], 'En curso': [183, 121, 31], Parcial: [183, 121, 31], Fallida: [179, 38, 30], Pendiente: [154, 165, 177] };
  const grafico = (tit, datos, { max = null, sufijo = '' } = {}) => {
    if (!op.graficos || !datos.length) return;
    const m = max || Math.max(1, ...datos.map(d => d.valor));
    const fila = 6.5, etq = 55, anchoB = ANCHO - etq - 16;
    espacio(10 + datos.length * fila);
    doc.setFont(F, 'bold'); doc.setFontSize(9); doc.text(tit, MI, y); y += 4;
    doc.setFont(F, 'normal'); doc.setFontSize(8);
    datos.forEach(d => {
      const w = anchoB * d.valor / m;
      doc.setTextColor(60); doc.text(doc.splitTextToSize(String(d.etq), etq - 2)[0], MI, y + 3.6);
      doc.setFillColor(...(d.color || COL[d.etq] || AZUL)); doc.rect(MI + etq, y + 0.8, Math.max(w, 0.4), 4, 'F');
      doc.setTextColor(0); doc.text(String(d.valor) + sufijo, MI + etq + w + 2, y + 3.6);
      y += fila;
    });
    y += 4;
  };
  const evidencia = async (tit, descripcion, referencia, ruta) => {
    espacio(20);
    parrafo(tit, { negrita: true });
    parrafo(descripcion);
    parrafo('Referencia: ' + referencia, { tam: 9 });
    if (!op.evidencias) return;
    if (!ruta) { parrafo('(Evidencia pendiente de adjuntar)', { tam: 9 }); return; }
    const img = await imagenADataURL(ruta);
    if (!img) { parrafo('(No se encontró la imagen ' + ruta + ')', { tam: 9 }); return; }
    let w = ANCHO, h = w * img.h / img.w;
    if (h > 120) { h = 120; w = h * img.w / img.h; }
    espacio(h + 4); doc.addImage(img.url, img.formato, MI, y, w, h, undefined, 'FAST'); y += h + 6;
  };
  const k = indicadores();
  const aDatos = obj => Object.entries(obj).map(([etq, valor]) => ({ etq, valor }));
  const s = objeto('seleccion');

  // ---------- 0. Portada ----------
  doc.setFont(F, 'bold'); doc.setFontSize(11); doc.setTextColor(...AZUL);
  doc.text((c.asignatura || 'TI3062') + (c.sede ? ' · Sede ' + c.sede : ''), MI, 40);
  doc.setFontSize(22); doc.setTextColor(0);
  const lt = doc.splitTextToSize(tituloInforme, ANCHO); doc.text(lt, MI, 58);
  doc.setFontSize(13); doc.setFont(F, 'normal');
  doc.text(doc.splitTextToSize(tx(objeto('problema').titulo || ''), ANCHO), MI, 62 + lt.length * 9);
  const ap = opciones.aprobacion;
  const estadoDoc = ap ? `Versión v${ap.version} aprobada por ${ap.aprobadoPor} el ${ap.fecha}` : modo === 'previa' ? 'Borrador (vista previa, no aprobado)' : 'Versión de trabajo (no aprobada)';
  const portada = [
    ['Estudiante', c.estudiante], ['Número de lista', nn()], ['Docente', c.docente], ['Elaborado por', op.autor || c.estudiante],
    ['Fecha de generación', new Date().toLocaleString('es-CL')], ['Estado del documento', estadoDoc],
    ['URL del sistema', c.urlSistema], ['URL del repositorio', c.urlRepo], ['URL de la aplicación', c.urlApp]
  ];
  doc.autoTable({ startY: 98, body: portada.map(([a, b]) => [a, tx(b || '-')]), theme: 'plain', margin: { left: MI, right: MI },
    styles: { font: F, fontSize: 10.5 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 50 } } });
  let yc = doc.lastAutoTable.finalY + 8;
  doc.setFont(F, 'bold'); doc.setFontSize(11); doc.setTextColor(...AZUL); doc.text('Contenido', MI, yc); yc += 6;
  doc.setFont(F, 'normal'); doc.setFontSize(10); doc.setTextColor(0);
  const contenido = SECCIONES_PDF.filter(([kk]) => op[kk]).map(([, e]) => e);
  if (op.notas && op.notas.trim()) contenido.push('Anexo A. Notas de última hora');
  if (lista('fuentes').length) contenido.push('Anexo B. Fuentes y referencias');
  contenido.forEach(e => { doc.text(e, MI + 4, yc); yc += 5.2; });

  // ---------- 1. Planificación ----------
  if (op.s1) {
    titulo('1. Planificación y gestión');
    parrafo(`Avance del proyecto: ${k.avance}% (${k.porEstado['Completada'] || 0} de ${k.totalTareas} tareas completadas). En curso: ${k.porEstado['En curso'] || 0}. Pendientes: ${k.porEstado['Pendiente'] || 0}. Controles NIST implementados: ${k.ctrlImpl} de ${k.ctrlTotal}. Pruebas aprobadas: ${k.aprobadas} de ${k.totalPruebas}, fallidas: ${k.fallidas}.`);
    grafico('Tareas por estado', aDatos(k.porEstado));
    grafico('Avance por hito', k.avanceHitos.map(h => ({ etq: h.etq, valor: h.valor })), { max: 100, sufijo: '%' });
    grafico('Tareas por rol', aDatos(k.porRol));
    subtitulo('Hitos');
    tabla(['ID', 'Hito', 'Fecha', 'Descripción'], lista('hitos').map(h => [h.id, h.nombre, h.fecha, h.descripcion]), [14, 45, 22]);
    OPC.rol.forEach(rol => {
      const ts = lista('tareas').filter(t => t.rol === rol);
      subtitulo('Tareas de ' + rol.toLowerCase() + ` (${ts.length})`);
      tabla(['ID', 'Tarea', 'Hito', 'Responsable', 'Inicio', 'Término', 'Depende de', 'Estado'],
        ts.map(t => [t.id, t.nombre, t.hito, t.responsable, t.inicio, t.termino, t.dependencia, t.estado]), [11, 52, 11, 22, 18, 18, 18]);
    });
    const tareas = lista('tareas').filter(t => t.inicio && t.termino);
    if (tareas.length) {
      subtitulo('Cronograma');
      const d = x => new Date(x + 'T00:00:00').getTime();
      const ini = Math.min(...tareas.map(t => d(t.inicio))), fin = Math.max(...tareas.map(t => d(t.termino)));
      const dias = Math.round((fin - ini) / 864e5) + 1;
      const x0 = MI + 30, anchoG = ANCHO - 30, paso = anchoG / dias, filaH = 5.5;
      espacio(10 + tareas.length * filaH);
      doc.setFontSize(7); doc.setFont(F, 'normal');
      for (let i = 0; i < dias; i++) {
        const f = new Date(ini + i * 864e5);
        doc.text(f.toLocaleDateString('es-CL', { day: '2-digit', month: '2-digit' }), x0 + i * paso + 1, y);
        doc.setDrawColor(220); doc.line(x0 + i * paso, y + 1, x0 + i * paso, y + 2 + tareas.length * filaH);
      }
      y += 3;
      tareas.forEach(t => {
        const a = (d(t.inicio) - ini) / 864e5, b = (d(t.termino) - ini) / 864e5 + 1;
        doc.setTextColor(0); doc.text(t.id + ' ' + (t.rol || '').slice(0, 5), MI, y + 3.8);
        doc.setFillColor(...(COL[t.estado] || COL.Pendiente)); doc.rect(x0 + a * paso + 0.5, y + 1, (b - a) * paso - 1, filaH - 2, 'F');
        y += filaH;
      });
      y += 4; doc.setFontSize(8); doc.text('Verde: completada · Amarillo: en curso · Gris: pendiente', MI, y); y += 6;
    }
  }

  // ---------- 2. Problemática ----------
  if (op.s2) {
    const p = objeto('problema');
    titulo('2. Problemática y requerimientos');
    subtitulo('Contexto'); parrafo(p.contexto);
    subtitulo('Actores'); tabla(['Actor', 'Rol e interés'], lista('actores').map(a => [a.actor, a.interes]), [40]);
    subtitulo('Procesos afectados'); vinetas(p.procesos);
    subtitulo('Necesidades críticas'); vinetas(p.necesidades);
    subtitulo('Normativa aplicable'); parrafo(p.normativa);
    subtitulo('Características clave'); tabla(['Característica', 'Influencia en el diseño'], lista('caracteristicas').map(x => [x.caracteristica, x.diseno]), [50]);
    grafico('Requerimientos por categoría', aDatos(k.porCategoria));
    subtitulo('Requerimientos funcionales');
    tabla(['ID', 'Descripción', 'Control NIST'], lista('requerimientos').filter(r => r.tipo === 'RF').map(r => [r.id, r.descripcion, r.control]), [18, null, 30]);
    subtitulo('Requerimientos no funcionales');
    tabla(['ID', 'Categoría', 'Descripción', 'Control NIST'], lista('requerimientos').filter(r => r.tipo === 'RNF').map(r => [r.id, r.categoria, r.descripcion, r.control]), [18, 26, null, 30]);
    subtitulo('Dependencias y limitaciones');
    tabla(['Tipo', 'Descripción', 'Impacto en la arquitectura'], lista('dependencias').map(x => [x.tipo, x.descripcion, x.impacto]), [24]);
  }

  // ---------- 3. Cloud ----------
  if (op.s3) {
    titulo('3. Alternativas cloud y selección');
    subtitulo('Tabla comparativa');
    const prov = lista('proveedores');
    const filasComp = [['Servicio', 'servicio'], ['Seguridad', 'seguridad'], ['Disponibilidad', 'disponibilidad'], ['Costo mensual (USD)', 'costo'],
      ['Fuente del costo', 'fuente'], ['Beneficios', 'beneficios'], ['Limitaciones', 'limitaciones'], ['Riesgos', 'riesgos']]
      .map(([e, kk]) => [e, ...prov.map(x => kk === 'costo' && x[kk] !== '' && x[kk] != null ? 'USD ' + Number(x[kk]).toFixed(2) : x[kk])]);
    tabla(['Criterio', ...prov.map(x => x.proveedor)], filasComp, [30]);
    grafico('Costo mensual estimado (USD)', prov.filter(x => x.costo !== '' && x.costo != null).map(x => ({ etq: x.proveedor, valor: Number(x.costo) })));
    subtitulo('Selección: ' + tx(s.proveedor || '')); parrafo(s.justificacion);
    subtitulo('Relación con Gobierno TI'); parrafo(s.gobierno);
    subtitulo('Región y zona de disponibilidad'); parrafo(`Región: ${tx(s.region)}. Zona: ${tx(s.zona)}.`); parrafo(s.justZona);
  }

  // ---------- 4. NIST ----------
  if (op.s4) {
    titulo('4. Controles NIST SP 800-53 Rev. 5');
    subtitulo('Componentes con control de acceso');
    tabla(['Componente', 'Control de acceso', 'Rol protector'], lista('componentes').map(x => [x.componente, x.acceso, x.rol]), [35]);
    subtitulo('Controles seleccionados y justificación');
    tabla(['Código', 'Control', 'Riesgo mitigado', 'Punto de aplicación', 'Capa', 'Req.', 'Impacto', 'Estado'],
      lista('controles').map(x => [x.codigo, x.nombre, x.riesgo, x.punto, x.capa, x.requerimiento, x.impacto, x.estado]), [15, 22, 30, 30, 16, 16, null, 18]);
    grafico('Controles implementados por capa', k.controlesCapa.map(cc => ({ etq: `${cc.etq} (${cc.impl}/${cc.total})`, valor: cc.impl, color: COL.Implementado })), { max: Math.max(1, ...k.controlesCapa.map(cc => cc.total)) });
    subtitulo('Integración por capas');
    OPC.capa.forEach(capa => {
      const cs = lista('controles').filter(x => x.capa === capa);
      parrafo(`Capa ${capa.toLowerCase()}: ` + (cs.length ? cs.map(x => `${x.codigo} (${x.nombre}) en ${tx(x.punto).replace(/\.$/, '')}`).join('; ') + '.' : 'sin controles registrados.'));
    });
  }

  // ---------- 5. Implementación ----------
  if (op.s5) {
    titulo('5. Implementación');
    subtitulo('Topología');
    espacio(78);
    const top = y; const ipo = ipOcteto();
    doc.setDrawColor(...AZUL); doc.setLineWidth(0.4); doc.setFontSize(8); doc.setFont(F, 'normal');
    doc.rect(MI + 40, top + 14, ANCHO - 40, 58); doc.text(`VPC-${nn()} · 10.${ipo}.0.0/16`, MI + 42, top + 18);
    doc.setFillColor(232, 242, 250); doc.rect(MI + 45, top + 22, 60, 45, 'FD'); doc.text(`Subred pública 10.${ipo}.1.0/24`, MI + 47, top + 26);
    doc.setFillColor(245, 240, 232); doc.rect(MI + 110, top + 22, 60, 45, 'FD'); doc.text(`Subred privada 10.${ipo}.2.0/24`, MI + 112, top + 26);
    doc.setFillColor(255); doc.rect(MI + 52, top + 33, 46, 18, 'FD'); doc.rect(MI + 117, top + 33, 46, 18, 'FD');
    doc.setFont(F, 'bold'); doc.text(`EC2 web-${nn()}`, MI + 55, top + 39); doc.text(`EC2 bd-${nn()}`, MI + 120, top + 39);
    doc.setFont(F, 'normal'); doc.text(`10.${ipo}.1.10 · HTTP/HTTPS`, MI + 55, top + 44); doc.text(`10.${ipo}.2.10 · sin IP pública`, MI + 120, top + 44);
    doc.text('Ruta 0.0.0.0/0 -> IGW', MI + 47, top + 62); doc.text('Sin ruta hacia Internet', MI + 112, top + 62);
    doc.rect(MI, top + 36, 32, 12); doc.text(`IGW-${nn()}`, MI + 3, top + 43);
    doc.text('Internet', MI + 9, top + 6); doc.line(MI + 16, top + 8, MI + 16, top + 36);
    doc.line(MI + 32, top + 42, MI + 52, top + 42); doc.line(MI + 98, top + 42, MI + 117, top + 42);
    doc.setFontSize(7); doc.text('3306 / 22', MI + 101, top + 40); doc.setFontSize(8);
    y = top + 78; doc.setLineWidth(0.2);
    tabla(['Componente', 'Valor / configuración', 'Propósito'], lista('red').map(x => [x.componente, x.valor, x.proposito]), [35]);
    subtitulo('Security Groups');
    tabla(['Security Group', 'Puerto', 'Origen', 'Justificación'], lista('sg').map(x => [x.grupo, x.puerto, x.origen, x.justificacion]), [28, 24, 40]);
    subtitulo('Disponibilidad');
    parrafo(`Zona de disponibilidad: ${tx(s.zona)}. ${tx(s.justZona)}`);
    subtitulo('Bitácora de implementación y endurecimiento');
    tabla(['ID', 'Fecha', 'Configuración', 'Instancia', 'Responsable', 'Tarea', 'NIST', 'Estado'],
      lista('bitacora').map(b => [b.id, b.fecha, b.configuracion, b.instancia, b.responsable, b.tarea, b.control, b.estado]), [12, 18, null, 18, 20, 12, 18, 18]);
    subtitulo('Detalle y evidencias');
    for (const b of lista('bitacora')) {
      await evidencia(`${b.id}. ${tx(b.evTitulo || b.configuracion)}`, `${tx(b.evDesc || '')}\nComando o archivo: ${tx(b.comando || '-')}\nJustificación: ${tx(b.justificacion || '-')}`,
        `tarea ${b.tarea || '-'}, control ${b.control || '-'}, instancia ${tx(b.instancia || '-')}`, b.imagen);
    }
  }

  // ---------- 6. Validación ----------
  if (op.s6) {
    titulo('6. Validación');
    grafico('Pruebas por resultado', aDatos(k.porResultado));
    subtitulo('Pruebas técnicas');
    tabla(['ID', 'Objetivo', 'Comando', 'Esperado', 'Obtenido', 'Estado', 'NIST'],
      lista('pruebas').map(x => [x.id, x.objetivo, x.comando, x.esperado, x.obtenido, x.resultado, x.control]), [10, 30, 38, 26, 30, 16, 16]);
    subtitulo('Verificación de controles');
    tabla(['Control', 'Pruebas que lo verifican', 'Resultado'], lista('controles').map(ct => {
      const ps = lista('pruebas').filter(x => (x.control || '').includes(ct.codigo));
      return [ct.codigo + ' ' + ct.nombre, ps.map(x => x.id).join(', ') || 'Verificado por evidencia de bitácora', ps.length ? ps.map(x => x.id + ': ' + (x.resultado || 'Pendiente')).join(', ') : ct.estado];
    }), [50]);
    subtitulo('Hallazgos y contraste con requerimientos y NIST');
    tabla(['ID', 'Hallazgo', 'Clasificación', 'RF/RNF', 'NIST', 'Riesgo e impacto', 'Corrección'],
      lista('hallazgos').map(h => [h.id, h.descripcion, h.clasificacion, h.requerimiento, h.control, h.impacto, h.correccion]), [12, 36, 20, 16, 16]);
    subtitulo('Evidencias de las pruebas');
    for (const pr of lista('pruebas')) {
      await evidencia(`${pr.id}. ${tx(pr.objetivo)}`, `Resultado obtenido: ${tx(pr.obtenido || 'pendiente')}`, `control ${pr.control || '-'}`, pr.imagen);
    }
  }

  // ---------- 7. Evaluación final ----------
  if (op.s7) {
    titulo('7. Evaluación final');
    subtitulo('Análisis CIA');
    tabla(['Dimensión', 'Controles', 'Verificación', 'Impacto operativo'], lista('cia').map(x => [x.dimension, x.control, x.verificacion, x.impacto]), [28]);
    subtitulo('Riesgos residuales');
    tabla(['Riesgo', 'Impacto', 'Prob.', 'Efecto en la continuidad', 'Tratamiento'], lista('riesgos').map(x => [x.riesgo, x.impacto, x.probabilidad, x.continuidad, x.tratamiento]), [45, 16, 14]);
    subtitulo('Coherencia con Gobierno TI');
    tabla(['Ámbito', 'Cobertura en el proyecto', 'Evidencia o control'], lista('gobierno').map(x => [x.ambito, x.coherencia, x.evidencia]), [26, null, 40]);
    subtitulo('Acciones de mejora');
    tabla(['Acción', 'NIST', 'Gobierno TI', 'Evidencia de impacto esperada'], lista('mejoras').map(x => [x.accion, x.control, x.gobierno, x.evidencia]), [60, 18, 24]);
    subtitulo('Conclusión'); parrafo(objeto('cierre').conclusion);
  }

  // ---------- Anexos personalizables ----------
  if (op.notas && op.notas.trim()) { titulo('Anexo A. Notas de última hora'); parrafo(op.notas); }
  if (lista('fuentes').length) {
    titulo('Anexo B. Fuentes y referencias');
    tabla(['N°', 'Referencia', 'Enlace', 'Uso'], lista('fuentes').map((f, i) => [i + 1, f.referencia, f.url, f.uso]), [10, 70, 55]);
  }

  // Pie de página en todas las páginas
  const total = doc.getNumberOfPages();
  const marca = ap ? `v${ap.version} aprobada` : modo === 'previa' ? 'BORRADOR' : 'versión de trabajo';
  for (let i = 1; i <= total; i++) {
    doc.setPage(i); doc.setFont(F, 'normal'); doc.setFontSize(8); doc.setTextColor(120);
    doc.text(`TI3062 · ${c.estudiante || ''} · N° ${nn()} · ${marca} · generado el ${new Date().toLocaleDateString('es-CL')}`, MI, AL - 8);
    doc.text(`${i} / ${total}`, AN - MI, AL - 8, { align: 'right' });
  }
  if (modo === 'previa') return doc.output('bloburl');
  doc.save(`informe-ti3062-${nn()}${ap ? '-v' + ap.version : ''}.pdf`);
}
