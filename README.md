Nombre del estudiante: Francisco Tapia Reyes

# ti3062-19 · Sistema de gestión del Proyecto Integrador

Sistema web que reemplaza al informe tradicional de la Evaluación 4 de TI3062 (Seguridad en Infraestructura Cloud y Redes). Registra la planificación, la problemática, los requerimientos, la comparación cloud, los controles NIST SP 800-53, la bitácora de implementación con evidencias, las pruebas de validación y la evaluación final, y genera el documento técnico en PDF a partir de esos datos.

Caso implementado: **Biblioteca Comunitaria Los Aromos**, registro seguro de socios y préstamos en AWS (VPC con subred pública para la web y subred privada para la base de datos).

- **Autor:** Francisco Tapia Reyes · N° de lista 19
- **Sistema publicado:** https://ti3062-19.pages.dev
- **Repositorio:** https://github.com/Panchoski70/ti3062-19

## Módulos

| Módulo | Contenido |
|---|---|
| Panel de resumen | Indicadores y gráficos calculados desde los datos: avance %, avance por hito, tareas por estado y rol, controles por capa, pruebas por resultado, riesgos residuales |
| Datos del proyecto | Estudiante, número de lista y URLs |
| Gestión y planificación | Hitos y tareas con rol, responsable, fechas, dependencia y estado; carta Gantt automática |
| Problemática y requerimientos | Contexto, actores, procesos, características clave, RF/RNF, dependencias y limitaciones |
| Análisis cloud | Comparación AWS / Azure y selección justificada |
| Controles NIST | Componentes con control de acceso y controles por capa |
| Implementación y bitácora | Topología dibujada desde los datos, Security Groups y registro por fecha con evidencias |
| Validación y cierre | Pruebas P1 a P16, hallazgos, CIA, riesgos residuales, Gobierno TI y mejoras |
| Documento | Informe personalizable: secciones, gráficos, imágenes, tipografía, notas de última hora y fuentes; vista previa, aprobación y historial de versiones |

## Uso

1. Abre el sitio publicado. La primera vez carga los datos desde `/data/proyecto-19.json`.
2. Los cambios se guardan automáticamente en el navegador (localStorage).
3. **Exportar JSON** descarga el proyecto completo. Para respaldarlo en el repositorio, reemplaza `/data/proyecto-19.json` con ese archivo y haz commit.
4. **Importar JSON** o **Cargar desde repositorio** restauran el proyecto completo.
5. **Generar PDF** arma el documento técnico con los datos actuales. Si se modifica un dato, el PDF regenerado refleja el cambio. En la pestaña **Documento** se puede personalizar, revisar en vista previa y aprobar antes de descargar.
6. Todas las listas se pueden ordenar por cualquier campo (por ejemplo, tareas por fecha o estado).
7. Las capturas de evidencia se guardan en `/evidencias` y se referencian en cada registro con su ruta (por ejemplo `evidencias/b01-vpc.png`).

En los textos, `{NN}` se reemplaza por el número de lista con dos dígitos y `{IP}` por el número sin cero inicial (para direcciones IP).

## Ejecución local

```bash
python3 -m http.server 8080
# abrir http://localhost:8080
```

## Tecnología

HTML, CSS y JavaScript sin dependencias de compilación. PDF generado en el navegador con jsPDF y jsPDF-AutoTable (incluidas en `js/vendor`). Publicado como sitio estático en Cloudflare Pages.

## Aplicación del caso

La carpeta `app-biblioteca` contiene la aplicación PHP que se despliega en la instancia `web-19` de AWS (ver su README). No forma parte del sistema de gestión publicado en Cloudflare.
