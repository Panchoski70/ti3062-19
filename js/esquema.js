// Definición de módulos, tablas y campos del sistema.
// Cada "bloque" es un objeto simple (campos sueltos) o una tabla (lista de filas).

const OPC = {
  rol: ['Administración', 'Desarrollo', 'Auditoría'],
  estadoTarea: ['Pendiente', 'En curso', 'Completada'],
  tipoReq: ['RF', 'RNF'],
  catReq: ['Funcional', 'Seguridad', 'Disponibilidad', 'Rendimiento'],
  capa: ['Identidad', 'Red', 'Aplicación', 'Proveedor'],
  estadoControl: ['Implementado', 'Parcial', 'Pendiente'],
  estadoBitacora: ['Realizado', 'Pendiente'],
  resultado: ['Aprobada', 'Fallida', 'Pendiente'],
  clasif: ['Falla', 'Desviación', 'Comportamiento esperado', 'Riesgo'],
  tipoDep: ['Dependencia', 'Limitación'],
  nivel: ['Alto', 'Medio', 'Bajo'],
  prob: ['Alta', 'Media', 'Baja'],
  cia: ['Confidencialidad', 'Integridad', 'Disponibilidad'],
  gob: ['Identidad', 'Acceso', 'Monitoreo', 'Continuidad', 'Respaldo'],
  tipografia: ['helvetica', 'times', 'courier']
};

// Secciones del documento PDF (la portada siempre se incluye)
const SECCIONES_PDF = [
  ['s1', '1. Planificación y gestión'], ['s2', '2. Problemática y requerimientos'], ['s3', '3. Alternativas cloud y selección'],
  ['s4', '4. Controles NIST'], ['s5', '5. Implementación'], ['s6', '6. Validación'], ['s7', '7. Evaluación final']
];

// tipo: texto | largo | fecha | numero | sel (opciones) | ref (id de otra tabla) | imagen
const MODULOS = [
  { id: 'resumen', titulo: 'Panel de resumen', bloques: [] },
  {
    id: 'proyecto', titulo: 'Datos del proyecto', bloques: [
      { obj: 'config', titulo: 'Identificación', ayuda: 'Cambia el número de lista (NN) aquí: todo texto con {NN} o {IP} se actualiza solo en el panel y en el PDF.', campos: [
        ['estudiante', 'Estudiante', 'texto'], ['nn', 'Número de lista (NN, dos dígitos)', 'texto'],
        ['asignatura', 'Asignatura', 'texto'], ['docente', 'Docente', 'texto'], ['sede', 'Sede', 'texto'],
        ['nombreProyecto', 'Nombre del proyecto', 'texto'],
        ['urlSistema', 'URL del sistema (Cloudflare Pages)', 'texto'], ['urlRepo', 'URL del repositorio (GitHub)', 'texto'],
        ['urlApp', 'URL de la aplicación del caso (EC2)', 'texto']
      ] }
    ]
  },
  {
    id: 'planificacion', titulo: 'Gestión y planificación', bloques: [
      { tabla: 'hitos', titulo: 'Hitos', prefijo: 'H', campos: [
        ['id', 'ID', 'texto'], ['nombre', 'Hito', 'texto'], ['fecha', 'Fecha objetivo', 'fecha'], ['descripcion', 'Descripción', 'largo']
      ] },
      { tabla: 'tareas', titulo: 'Tareas', prefijo: 'T', campos: [
        ['id', 'ID', 'texto'], ['nombre', 'Tarea', 'texto'], ['hito', 'Hito', 'ref:hitos'], ['rol', 'Rol responsable', 'sel:rol'],
        ['responsable', 'Responsable', 'texto'], ['inicio', 'Inicio', 'fecha'], ['termino', 'Término', 'fecha'],
        ['dependencia', 'Depende de', 'texto'], ['estado', 'Estado', 'sel:estadoTarea']
      ] }
    ]
  },
  {
    id: 'problema', titulo: 'Problemática y requerimientos', bloques: [
      { obj: 'problema', titulo: 'Contexto', campos: [
        ['titulo', 'Caso', 'texto'], ['contexto', 'Contexto', 'largo'], ['procesos', 'Procesos afectados (uno por línea)', 'largo'],
        ['necesidades', 'Necesidades críticas (una por línea)', 'largo'], ['normativa', 'Normativa aplicable', 'largo']
      ] },
      { tabla: 'actores', titulo: 'Actores', campos: [['actor', 'Actor', 'texto'], ['interes', 'Rol e interés', 'largo']] },
      { tabla: 'caracteristicas', titulo: 'Características clave (3 a 5)', campos: [
        ['caracteristica', 'Característica', 'texto'], ['diseno', 'Cómo influye en el diseño', 'largo']
      ] },
      { tabla: 'requerimientos', titulo: 'Requerimientos', prefijo: 'R', campos: [
        ['id', 'ID (RF-XX / RNF-XX)', 'texto'], ['tipo', 'Tipo', 'sel:tipoReq'], ['categoria', 'Categoría', 'sel:catReq'],
        ['descripcion', 'Descripción', 'largo'], ['control', 'Control NIST asociado', 'texto']
      ] },
      { tabla: 'dependencias', titulo: 'Dependencias y limitaciones', campos: [
        ['tipo', 'Tipo', 'sel:tipoDep'], ['descripcion', 'Descripción', 'largo'], ['impacto', 'Impacto en la arquitectura', 'largo']
      ] }
    ]
  },
  {
    id: 'cloud', titulo: 'Análisis cloud', bloques: [
      { tabla: 'proveedores', titulo: 'Alternativas cloud', campos: [
        ['proveedor', 'Proveedor', 'texto'], ['servicio', 'Servicio equivalente', 'largo'], ['seguridad', 'Seguridad', 'largo'],
        ['disponibilidad', 'Disponibilidad', 'largo'], ['costo', 'Costo mensual estimado (USD)', 'numero'], ['fuente', 'Fuente del costo', 'largo'],
        ['beneficios', 'Beneficios', 'largo'], ['limitaciones', 'Limitaciones', 'largo'], ['riesgos', 'Riesgos', 'largo']
      ] },
      { obj: 'seleccion', titulo: 'Selección y Gobierno TI', campos: [
        ['proveedor', 'Proveedor seleccionado', 'texto'], ['justificacion', 'Justificación contra RF/RNF', 'largo'],
        ['gobierno', 'Relación con Gobierno TI', 'largo'], ['region', 'Región', 'texto'], ['zona', 'Zona de disponibilidad', 'texto'],
        ['justZona', 'Justificación de la zona', 'largo']
      ] }
    ]
  },
  {
    id: 'nist', titulo: 'Controles NIST', bloques: [
      { tabla: 'componentes', titulo: 'Componentes y control de acceso', campos: [
        ['componente', 'Componente', 'texto'], ['acceso', 'Control de acceso aplicado', 'largo'], ['rol', 'Rol protector', 'largo']
      ] },
      { tabla: 'controles', titulo: 'Controles NIST SP 800-53 Rev. 5', campos: [
        ['codigo', 'Código', 'texto'], ['nombre', 'Nombre', 'texto'], ['riesgo', 'Riesgo mitigado', 'largo'],
        ['punto', 'Punto de aplicación', 'largo'], ['capa', 'Capa', 'sel:capa'], ['requerimiento', 'Requerimiento asociado', 'texto'],
        ['impacto', 'Impacto esperado', 'largo'], ['estado', 'Estado', 'sel:estadoControl']
      ] }
    ]
  },
  {
    id: 'implementacion', titulo: 'Implementación y bitácora', bloques: [
      { tabla: 'red', titulo: 'Topología y direccionamiento', campos: [
        ['componente', 'Componente', 'texto'], ['valor', 'Valor / configuración', 'largo'], ['proposito', 'Propósito', 'largo']
      ] },
      { tabla: 'sg', titulo: 'Reglas de Security Groups', campos: [
        ['grupo', 'Security Group', 'texto'], ['puerto', 'Puerto', 'texto'], ['origen', 'Origen', 'texto'], ['justificacion', 'Justificación', 'largo']
      ] },
      { tabla: 'bitacora', titulo: 'Bitácora de implementación', prefijo: 'B', ayuda: 'La imagen se indica como ruta dentro del repositorio, por ejemplo evidencias/b01-vpc.png.', campos: [
        ['id', 'ID', 'texto'], ['fecha', 'Fecha', 'fecha'], ['configuracion', 'Configuración realizada', 'texto'], ['instancia', 'Instancia', 'texto'],
        ['comando', 'Comando o archivo aplicado', 'largo'], ['justificacion', 'Justificación', 'largo'], ['responsable', 'Responsable', 'texto'],
        ['tarea', 'Tarea', 'ref:tareas'], ['control', 'Control NIST', 'texto'], ['evTitulo', 'Título de la evidencia', 'texto'],
        ['evDesc', 'Descripción de la evidencia', 'largo'], ['imagen', 'Imagen de evidencia (ruta)', 'imagen'], ['estado', 'Estado', 'sel:estadoBitacora']
      ] }
    ]
  },
  {
    id: 'validacion', titulo: 'Validación y cierre', bloques: [
      { tabla: 'pruebas', titulo: 'Pruebas técnicas', prefijo: 'P', campos: [
        ['id', 'ID', 'texto'], ['objetivo', 'Objetivo', 'largo'], ['comando', 'Comando ejecutado', 'largo'], ['esperado', 'Resultado esperado', 'largo'],
        ['obtenido', 'Resultado obtenido', 'largo'], ['resultado', 'Estado', 'sel:resultado'], ['control', 'Control NIST', 'texto'],
        ['imagen', 'Captura (ruta)', 'imagen']
      ] },
      { tabla: 'hallazgos', titulo: 'Hallazgos', prefijo: 'HZ', campos: [
        ['id', 'ID', 'texto'], ['descripcion', 'Hallazgo', 'largo'], ['clasificacion', 'Clasificación', 'sel:clasif'],
        ['requerimiento', 'RF/RNF', 'texto'], ['control', 'Control NIST', 'texto'], ['impacto', 'Riesgo e impacto', 'largo'], ['correccion', 'Corrección o mejora', 'largo']
      ] },
      { tabla: 'cia', titulo: 'Análisis CIA', campos: [
        ['dimension', 'Dimensión', 'sel:cia'], ['control', 'Controles que la protegen', 'largo'], ['verificacion', 'Cómo se verificó', 'largo'], ['impacto', 'Impacto operativo', 'largo']
      ] },
      { tabla: 'riesgos', titulo: 'Riesgos residuales', campos: [
        ['riesgo', 'Riesgo', 'largo'], ['impacto', 'Impacto', 'sel:nivel'], ['probabilidad', 'Probabilidad', 'sel:prob'],
        ['continuidad', 'Efecto en la continuidad', 'largo'], ['tratamiento', 'Tratamiento', 'largo']
      ] },
      { tabla: 'gobierno', titulo: 'Coherencia con Gobierno TI', campos: [
        ['ambito', 'Ámbito', 'sel:gob'], ['coherencia', 'Cómo lo cubre el proyecto', 'largo'], ['evidencia', 'Evidencia o control', 'texto']
      ] },
      { tabla: 'mejoras', titulo: 'Acciones de mejora', campos: [
        ['accion', 'Acción', 'largo'], ['control', 'Control NIST', 'texto'], ['gobierno', 'Ámbito de Gobierno TI', 'sel:gob'], ['evidencia', 'Evidencia de impacto esperada', 'largo']
      ] },
      { obj: 'cierre', titulo: 'Conclusión', campos: [['conclusion', 'Conclusión', 'largo']] }
    ]
  },
  {
    id: 'documento', titulo: 'Documento', bloques: [
      { obj: 'documento', titulo: 'Personalización del informe', campos: [
        ['titulo', 'Título del informe (vacío = nombre del proyecto)', 'texto'], ['autor', 'Elaborado por', 'texto'],
        ['aprobadoPor', 'Aprobado por', 'texto'], ['tipografia', 'Tipografía', 'sel:tipografia'],
        ['notas', 'Notas de última hora (se agregan como sección al final)', 'largo']
      ] },
      { tabla: 'fuentes', titulo: 'Fuentes y referencias', campos: [
        ['referencia', 'Referencia', 'largo'], ['url', 'Enlace', 'texto'], ['uso', 'Para qué se usó', 'texto']
      ] }
    ]
  }
];
