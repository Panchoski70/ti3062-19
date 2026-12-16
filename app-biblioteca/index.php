<?php
// Biblioteca Comunitaria Los Aromos · registro de socios y préstamos.
// Aplicación del caso TI3062 (se despliega en web-19, distinta del sistema de gestión).
// Las credenciales NO están en este código: se leen de /etc/biblioteca/db.ini en el servidor.

declare(strict_types=1);
date_default_timezone_set('America/Santiago');
session_start();

const ARCHIVO_CONFIG = '/etc/biblioteca/db.ini';

function e(?string $s): string { return htmlspecialchars((string)$s, ENT_QUOTES, 'UTF-8'); }

function conectar(): PDO {
    $cfg = @parse_ini_file(ARCHIVO_CONFIG);
    if (!$cfg) { throw new RuntimeException('No se pudo leer la configuración de la base de datos.'); }
    $dsn = sprintf('mysql:host=%s;port=%d;dbname=%s;charset=utf8mb4', $cfg['host'], (int)($cfg['puerto'] ?? 3306), $cfg['nombre']);
    return new PDO($dsn, $cfg['usuario'], $cfg['clave'], [
        PDO::ATTR_ERRMODE => PDO::ERRMODE_EXCEPTION,
        PDO::ATTR_DEFAULT_FETCH_MODE => PDO::FETCH_ASSOC,
        PDO::ATTR_EMULATE_PREPARES => false,
    ]);
}

// Oculta parte del RUT en los listados (protección de datos personales).
function rutOculto(string $rut): string {
    $limpio = preg_replace('/[^0-9kK]/', '', $rut);
    if (strlen($limpio) < 4) { return '***'; }
    return substr($limpio, 0, 2) . '.***.***-' . strtoupper(substr($limpio, -1));
}

function validarRut(string $rut): bool {
    $r = strtoupper(preg_replace('/[^0-9kK]/', '', $rut));
    if (strlen($r) < 8 || strlen($r) > 9) { return false; }
    $cuerpo = substr($r, 0, -1); $dv = substr($r, -1);
    $suma = 0; $mult = 2;
    for ($i = strlen($cuerpo) - 1; $i >= 0; $i--) { $suma += (int)$cuerpo[$i] * $mult; $mult = $mult === 7 ? 2 : $mult + 1; }
    $res = 11 - ($suma % 11);
    $esperado = $res === 11 ? '0' : ($res === 10 ? 'K' : (string)$res);
    return $dv === $esperado;
}

// Guarda el RUT siempre con el mismo formato (12.345.678-5), para que no se pueda repetir escrito de otra forma.
function formatoRut(string $rut): string {
    $r = strtoupper(preg_replace('/[^0-9kK]/', '', $rut));
    return number_format((int)substr($r, 0, -1), 0, ',', '.') . '-' . substr($r, -1);
}

if (empty($_SESSION['csrf'])) { $_SESSION['csrf'] = bin2hex(random_bytes(16)); }
$mensaje = $_SESSION['mensaje'] ?? null; unset($_SESSION['mensaje']);
$error = null;

try {
    $db = conectar();

    if ($_SERVER['REQUEST_METHOD'] === 'POST') {
        if (!hash_equals($_SESSION['csrf'], $_POST['csrf'] ?? '')) { throw new InvalidArgumentException('Formulario vencido, vuelve a intentarlo.'); }
        $accion = $_POST['accion'] ?? '';

        if ($accion === 'socio') {
            $nombre = trim($_POST['nombre'] ?? '');
            $rut = strtoupper(trim($_POST['rut'] ?? ''));
            $telefono = trim($_POST['telefono'] ?? '');
            $correo = trim($_POST['correo'] ?? '');
            if ($nombre === '' || mb_strlen($nombre) > 100) { throw new InvalidArgumentException('Ingresa un nombre válido.'); }
            if (!validarRut($rut)) { throw new InvalidArgumentException('El RUT no es válido.'); }
            $rut = formatoRut($rut);
            if ($correo !== '' && !filter_var($correo, FILTER_VALIDATE_EMAIL)) { throw new InvalidArgumentException('El correo no es válido.'); }
            if ($telefono !== '' && !preg_match('/^\+?[0-9 ]{8,15}$/', $telefono)) { throw new InvalidArgumentException('El teléfono no es válido.'); }
            $st = $db->prepare('INSERT INTO socios (nombre, rut, telefono, correo) VALUES (?, ?, ?, ?)');
            $st->execute([$nombre, $rut, $telefono ?: null, $correo ?: null]);
            $_SESSION['mensaje'] = 'Socio registrado.';
        } elseif ($accion === 'prestamo') {
            $socio = (int)($_POST['socio_id'] ?? 0);
            $titulo = trim($_POST['titulo'] ?? '');
            $fp = $_POST['fecha_prestamo'] ?? ''; $fd = $_POST['fecha_devolucion'] ?? '';
            if ($socio <= 0) { throw new InvalidArgumentException('Selecciona un socio.'); }
            if ($titulo === '' || mb_strlen($titulo) > 200) { throw new InvalidArgumentException('Ingresa el título del libro.'); }
            if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $fp) || !preg_match('/^\d{4}-\d{2}-\d{2}$/', $fd) || $fd < $fp) {
                throw new InvalidArgumentException('Revisa las fechas: la devolución debe ser igual o posterior al préstamo.');
            }
            $st = $db->prepare('INSERT INTO prestamos (socio_id, titulo_libro, fecha_prestamo, fecha_devolucion) VALUES (?, ?, ?, ?)');
            $st->execute([$socio, $titulo, $fp, $fd]);
            $_SESSION['mensaje'] = 'Préstamo registrado.';
        }
        header('Location: ' . strtok($_SERVER['REQUEST_URI'], '?'));
        exit;
    }

    $socios = $db->query('SELECT s.id, s.nombre, s.rut, s.creado_en, COUNT(p.id) AS prestamos
                          FROM socios s LEFT JOIN prestamos p ON p.socio_id = s.id
                          GROUP BY s.id, s.nombre, s.rut, s.creado_en ORDER BY s.nombre')->fetchAll();
    $prestamos = $db->query('SELECT p.id, p.titulo_libro, p.fecha_prestamo, p.fecha_devolucion, s.nombre
                             FROM prestamos p JOIN socios s ON s.id = p.socio_id
                             ORDER BY p.fecha_prestamo DESC, p.id DESC LIMIT 500')->fetchAll();
} catch (InvalidArgumentException $ex) {
    $_SESSION['mensaje'] = null; $error = $ex->getMessage();
    $socios = $socios ?? []; $prestamos = $prestamos ?? [];
    if (isset($db)) {
        $socios = $db->query('SELECT s.id, s.nombre, s.rut, s.creado_en, COUNT(p.id) AS prestamos FROM socios s LEFT JOIN prestamos p ON p.socio_id = s.id GROUP BY s.id, s.nombre, s.rut, s.creado_en ORDER BY s.nombre')->fetchAll();
        $prestamos = $db->query('SELECT p.id, p.titulo_libro, p.fecha_prestamo, p.fecha_devolucion, s.nombre FROM prestamos p JOIN socios s ON s.id = p.socio_id ORDER BY p.fecha_prestamo DESC, p.id DESC LIMIT 500')->fetchAll();
    }
} catch (Throwable $ex) {
    error_log('biblioteca: ' . $ex->getMessage());
    $codigo = $ex instanceof PDOException ? ($ex->errorInfo[1] ?? 0) : 0;
    $error = $codigo === 1062 ? 'Ese RUT ya está registrado.' : ($codigo === 1452 ? 'El socio seleccionado no existe.' : 'No se pudo completar la operación. Revisa el registro de errores del servidor.');
    $socios = $socios ?? []; $prestamos = $prestamos ?? [];
}
$hoy = date('Y-m-d');
?>
<!DOCTYPE html>
<html lang="es">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Biblioteca Comunitaria Los Aromos</title>
<style>
  body { font-family: system-ui, sans-serif; margin: 0; background: #f5f3ee; color: #2a2a2a; }
  header { background: #3d5a40; color: #fff; padding: 16px 24px; }
  header h1 { margin: 0; font-size: 20px; } header p { margin: 4px 0 0; opacity: .85; font-size: 13px; }
  main { max-width: 1100px; margin: 0 auto; padding: 20px; display: grid; grid-template-columns: 1fr 1fr; gap: 20px; }
  section { background: #fff; border: 1px solid #ddd6c8; border-radius: 8px; padding: 16px; }
  section.ancho { grid-column: 1 / -1; }
  h2 { font-size: 16px; margin: 0 0 12px; color: #3d5a40; }
  label { display: block; font-size: 13px; margin: 8px 0 3px; }
  input, select { width: 100%; padding: 7px; border: 1px solid #ccc; border-radius: 5px; font: inherit; box-sizing: border-box; }
  button { margin-top: 12px; padding: 8px 14px; background: #3d5a40; color: #fff; border: 0; border-radius: 5px; cursor: pointer; }
  table { width: 100%; border-collapse: collapse; font-size: 14px; }
  th, td { text-align: left; padding: 6px; border-bottom: 1px solid #eee; } th { background: #f0ece3; }
  .ok { background: #e3f1e4; border: 1px solid #9cc79f; padding: 8px 12px; border-radius: 5px; grid-column: 1 / -1; }
  .error { background: #f8e1df; border: 1px solid #d99a94; padding: 8px 12px; border-radius: 5px; grid-column: 1 / -1; }
  .atraso { color: #a3341f; font-weight: 600; }
  footer { text-align: center; font-size: 12px; color: #777; padding: 16px; }
  @media (max-width: 760px) { main { grid-template-columns: 1fr; } }
</style>
</head>
<body>
<header>
  <h1>Biblioteca Comunitaria Los Aromos</h1>
  <p>Registro de socios y préstamos de libros</p>
</header>
<main>
  <?php if ($mensaje): ?><div class="ok"><?= e($mensaje) ?></div><?php endif; ?>
  <?php if ($error): ?><div class="error"><?= e($error) ?></div><?php endif; ?>

  <section>
    <h2>Inscribir socio</h2>
    <form method="post">
      <input type="hidden" name="csrf" value="<?= e($_SESSION['csrf']) ?>">
      <input type="hidden" name="accion" value="socio">
      <label>Nombre completo</label><input name="nombre" maxlength="100" required>
      <label>RUT (ej. 12.345.678-5)</label><input name="rut" maxlength="12" required>
      <label>Teléfono</label><input name="telefono" maxlength="15" placeholder="+56 9 1234 5678">
      <label>Correo</label><input name="correo" type="email" maxlength="120">
      <button>Guardar socio</button>
    </form>
  </section>

  <section>
    <h2>Registrar préstamo</h2>
    <form method="post">
      <input type="hidden" name="csrf" value="<?= e($_SESSION['csrf']) ?>">
      <input type="hidden" name="accion" value="prestamo">
      <label>Socio</label>
      <select name="socio_id" required>
        <option value="">Selecciona un socio</option>
        <?php foreach ($socios as $s): ?><option value="<?= (int)$s['id'] ?>"><?= e($s['nombre']) ?></option><?php endforeach; ?>
      </select>
      <label>Título del libro</label><input name="titulo" maxlength="200" required>
      <label>Fecha de préstamo</label><input type="date" name="fecha_prestamo" value="<?= e($hoy) ?>" required>
      <label>Fecha de devolución</label><input type="date" name="fecha_devolucion" value="<?= e(date('Y-m-d', strtotime('+14 days'))) ?>" required>
      <button>Guardar préstamo</button>
    </form>
  </section>

  <section class="ancho">
    <h2>Préstamos registrados (<?= count($prestamos) ?>)</h2>
    <table>
      <tr><th>N°</th><th>Libro</th><th>Socio</th><th>Prestado</th><th>Devolver</th></tr>
      <?php foreach ($prestamos as $p): ?>
      <tr>
        <td><?= (int)$p['id'] ?></td><td><?= e($p['titulo_libro']) ?></td><td><?= e($p['nombre']) ?></td>
        <td><?= e($p['fecha_prestamo']) ?></td>
        <td class="<?= $p['fecha_devolucion'] < $hoy ? 'atraso' : '' ?>"><?= e($p['fecha_devolucion']) ?></td>
      </tr>
      <?php endforeach; ?>
      <?php if (!$prestamos): ?><tr><td colspan="5">Aún no hay préstamos.</td></tr><?php endif; ?>
    </table>
  </section>

  <section class="ancho">
    <h2>Socios inscritos (<?= count($socios) ?>)</h2>
    <table>
      <tr><th>Nombre</th><th>RUT</th><th>Préstamos</th><th>Inscrito</th></tr>
      <?php foreach ($socios as $s): ?>
      <tr><td><?= e($s['nombre']) ?></td><td><?= e(rutOculto($s['rut'])) ?></td><td><?= (int)$s['prestamos'] ?></td><td><?= e(substr((string)$s['creado_en'], 0, 10)) ?></td></tr>
      <?php endforeach; ?>
      <?php if (!$socios): ?><tr><td colspan="4">Aún no hay socios.</td></tr><?php endif; ?>
    </table>
  </section>
</main>
<footer>Servidor: <?= e(gethostname()) ?> · Datos leídos desde la base de datos ti3062_19</footer>
</body>
</html>
