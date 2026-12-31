// Cloudflare Worker entre Meta y la hoja: Apps Script responde con una redirección y no ve la firma de Meta.
// Secretos: CLAVE_VERIFICACION, SECRETO_APP y URL_HOJA (la URL /exec con ?clave=...)

async function firmaValida(cuerpo, firma, secreto) {
  const hex = firma?.match(/^sha256=([0-9a-f]{64})$/)?.[1];
  if (!hex || !secreto) return false;
  const codificar = t => new TextEncoder().encode(t);
  const llave = await crypto.subtle.importKey('raw', codificar(secreto), { name: 'HMAC', hash: 'SHA-256' }, false, ['verify']);
  return crypto.subtle.verify('HMAC', llave, Uint8Array.from(hex.match(/../g), b => parseInt(b, 16)), codificar(cuerpo));
}

export default {
  async fetch(peticion, env) {
    if (peticion.method === 'GET') {
      const q = new URL(peticion.url).searchParams;
      return env.CLAVE_VERIFICACION && q.get('hub.verify_token') === env.CLAVE_VERIFICACION
        ? new Response(q.get('hub.challenge'))
        : new Response('no', { status: 403 });
    }
    const cuerpo = await peticion.text();
    if (!await firmaValida(cuerpo, peticion.headers.get('x-hub-signature-256'), env.SECRETO_APP)) {
      return new Response('no', { status: 403 });
    }
    // Los avisos de enviado, entregado y leído no le sirven a la hoja.
    if (!/"messages":|"failed"/.test(cuerpo)) return new Response('ok');
    const r = await fetch(env.URL_HOJA, { method: 'POST', body: cuerpo });
    // Apps Script puede fallar con estado 200 y una página de error; con 502 Meta reintenta y el pedido no se pierde.
    return (await r.text()) === 'ok' ? new Response('ok') : new Response('la hoja falló', { status: 502 });
  },
};
