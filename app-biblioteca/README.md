# Aplicación del caso: Biblioteca Comunitaria Los Aromos

Aplicación PHP desplegada en la instancia `web-19` (subred pública). Se conecta a MariaDB en `bd-19` (10.19.2.10, subred privada) con el usuario exclusivo `app19`, que solo tiene permisos SELECT e INSERT sobre `ti3062_19`.

- `index.php`: formulario de socios, formulario de préstamos y listados leídos desde la base de datos.
- `schema.sql`: tablas `socios` y `prestamos` (relacionadas por `prestamos.socio_id`).
- `db.ini.ejemplo`: formato del archivo de credenciales. El real vive en `/etc/biblioteca/db.ini` en el servidor, fuera del código publicado.

Medidas de seguridad en el código: consultas preparadas (PDO), validación de RUT, correo, teléfono y fechas, token contra envíos falsificados (CSRF), escape de la salida HTML y RUT parcialmente oculto en los listados.
