// Login del sistema de gestión publicado en Cloudflare Pages.
// Se ejecuta en el servidor de Cloudflare antes de entregar cualquier archivo del sitio.
// El usuario y la clave NO están en este código: se leen de las variables secretas
// USUARIO_GESTION y CLAVE_GESTION, configuradas en el panel de Cloudflare.

async function huella(texto) {
  const datos = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(texto));
  return new Uint8Array(datos);
}

// Compara sin revelar por el tiempo de respuesta cuántos caracteres coinciden.
async function iguales(a, b) {
  const [x, y] = await Promise.all([huella(a), huella(b)]);
  let diferencia = 0;
  for (let i = 0; i < x.length; i++) diferencia |= x[i] ^ y[i];
  return diferencia === 0;
}

export async function onRequest({ request, env, next }) {
  if (!env.USUARIO_GESTION || !env.CLAVE_GESTION) {
    return new Response('Falta configurar el acceso en Cloudflare.', { status: 503 });
  }
  const cabecera = request.headers.get('Authorization') || '';
  if (cabecera.startsWith('Basic ')) {
    let recibido = '';
    try { recibido = atob(cabecera.slice(6)); } catch { recibido = ''; }
    if (await iguales(recibido, `${env.USUARIO_GESTION}:${env.CLAVE_GESTION}`)) return next();
  }
  return new Response('Acceso restringido. Ingresa usuario y clave.', {
    status: 401,
    headers: {
      'WWW-Authenticate': 'Basic realm="Sistema de gestion - Proyecto 19"',
      'Content-Type': 'text/plain; charset=utf-8',
      'Cache-Control': 'no-store'
    }
  });
}
