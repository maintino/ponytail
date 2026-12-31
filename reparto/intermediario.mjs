// Cloudflare Worker entre WhatsApp, Telegram y la hoja: Apps Script responde con una redirección y no ve las firmas.
// Secretos: CLAVE_VERIFICACION, SECRETO_APP, CLAVE_TELEGRAM y URL_HOJA (la URL /exec con ?clave=...)

async function firmaValida(cuerpo, firma, secreto) {
  const hex = firma?.match(/^sha256=([0-9a-f]{64})$/)?.[1];
  if (!hex || !secreto) return false;
  const codificar = t => new TextEncoder().encode(t);
  const llave = await crypto.subtle.importKey('raw', codificar(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', llave, Uint8Array.from(hex.match(/../g), b => parseInt(b, 16)), codificar(cuerpo));
}

const rechazar = () => new Response('no', { status: 403 });

export default {
  async fetch(peticion, env) {
    const url = new URL(peticion.url);
    if (peticion.method === 'GET') {
      return env.CLAVE_VERIFICACION && url.searchParams.get('hub.verify_token') === env.CLAVE_VERIFICACION
        ? new Response(url.searchParams.get('hub.challenge'))
        : rechazar();
    }
    const cuerpo = await peticion.text();
    if (url.pathname === '/telegram') {
      const clave = peticion.headers.get('x-telegram-bot-api-secret-token');
      if (!env.CLAVE_TELEGRAM || clave !== env.CLAVE_TELEGRAM) return rechazar();
    } else {
      if (!await firmaValida(cuerpo, peticion.headers.get('x-hub-signature-256'), env.SECRETO_APP)) return rechazar();
      // Los avisos de enviado, entregado y leído no le sirven a la hoja.
      if (!/"messages":|"failed"/.test(cuerpo)) return new Response('ok');
    }
    const r = await fetch(env.URL_HOJA, { method: 'POST', body: cuerpo });
    // Apps Script puede fallar con estado 200 y una página de error; con 502 reintentan y el pedido no se pierde.
    return (await r.text()) === 'ok' ? new Response('ok') : new Response('la hoja falló', { status: 502 });
  },
};
