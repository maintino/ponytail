const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHmac } = require('node:crypto');

const codigo = fs.readFileSync(path.join(__dirname, '../reparto/Codigo.gs'), 'utf8');

const TACOS = '3300000001';
const PAUSADO = '3300000002';
const SIN_GRUPO = '3300000003';
const [LUIS, EVA, NORTE, SIN_AUTORIZAR] = [111, 222, 333, 444];
const GRUPO = -1001234567890;

// Google Sheets en memoria, con lo mínimo que usa Codigo.gs.
function entorno(propiedades = {}, responder = () => 200) {
  const hojas = {};
  const enviados = [];
  const hoja = (filas, maximo = 1000) => ({
    filas,
    getMaxRows: () => maximo,
    insertRowsAfter: (_, n) => { maximo += n; },
    getLastRow: () => filas.length,
    getDataRange: () => ({ getValues: () => filas.map(f => [...f]) }),
    getRange: (fila, col, alto, ancho) => ({
      getValues: () => [filas[fila - 1].slice(col - 1, col - 1 + ancho)],
      setValues: ([v]) => {
        assert.ok(fila <= maximo, 'fila fuera de la hoja');
        // Como Sheets: el apóstrofo inicial fuerza texto; sin él, "=" sería fórmula.
        filas[fila - 1] = v.map(x => {
          if (typeof x !== 'string' || x === '') return x;
          if (x[0] === "'") return x.slice(1);
          assert.fail(`texto sin proteger: ${x}`);
        });
      },
    }),
  });
  const ctx = vm.createContext({
    SpreadsheetApp: { getActive: () => ({ getSheetByName: n => hojas[n] }), flush() {} },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    PropertiesService: { getScriptProperties: () => ({ getProperty: k => propiedades[k] ?? null }) },
    ContentService: { createTextOutput: t => t },
    UrlFetchApp: {
      fetch: (url, p) => {
        enviados.push({ url, ...JSON.parse(p.payload) });
        const estado = responder(url, JSON.parse(p.payload));
        return { getResponseCode: () => estado, getContentText: () => 'detalle' };
      },
    },
  });
  vm.runInContext(codigo + '\nthis.HOJAS = HOJAS;', ctx);
  for (const [n, columnas] of Object.entries(ctx.HOJAS)) hojas[n] = hoja([[...columnas]]);
  const agregar = (n, ...filas) => filas.forEach(f => hojas[n].filas.push(ctx.HOJAS[n].map(c => f[c] ?? '')));
  agregar('Zonas', { zona: 'Santa Anita', grupo_telegram: GRUPO }, { zona: 'Norte', grupo_telegram: -5 });
  agregar('Negocios',
    { telefono: 3300000001, nombre: 'Tacos', zona: 'santa anita ', tarifa: 45, activo: true, paga_entrega: 'tienda' },
    { telefono: 3300000002, nombre: 'Pausado', zona: 'Santa Anita', tarifa: 45, activo: false },
    { telefono: 3300000003, nombre: 'Lejos', zona: 'Sur', tarifa: 45, activo: true });
  agregar('Repartidores',
    { telefono: 3300000011, nombre: 'Luis', zona: 'Santa Anita', autorizado: true, telegram: LUIS },
    { telefono: 3300000012, nombre: 'Eva', zona: 'Santa Anita', autorizado: true, telegram: EVA },
    { telefono: 3300000013, nombre: 'Nora', zona: 'Norte', autorizado: true, telegram: NORTE },
    { telefono: 3300000014, nombre: 'Beto', zona: 'Santa Anita', autorizado: false, telegram: SIN_AUTORIZAR });
  const celda = (n, i, columna) => hojas[n].filas[i]?.[ctx.HOJAS[n].indexOf(columna)];
  let n = 0;
  return {
    ctx, hojas, enviados, celda,
    // El 1 después del 52 es como WhatsApp entrega los celulares mexicanos.
    tienda: (tel, texto) => ctx.recibir({ canal: 'whatsapp', de: '521' + tel, texto }, 'w' + ++n),
    toca: (de, texto, chat = GRUPO) =>
      ctx.recibir({ canal: 'telegram', de, chat, texto, boton: { id: 'q', mensaje: 7 } }, 't' + ++n),
    escribe: (de, texto, chat = de) => ctx.recibir({ canal: 'telegram', de, chat, texto }, 't' + ++n),
    pedido: (columna, i = 1) => celda('Pedidos', i, columna),
  };
}
const resumen = ms => Array.from(ms, m => `${m.canal} ${m.para}`).join();

test('pedido completo: va al grupo, lo gana el primero y solo él ve la dirección', () => {
  const { tienda, toca, pedido } = entorno();
  const oferta = tienda(TACOS, 'Pedido Las Flores: Ana, Hidalgo 5, cobrar 230');
  assert.equal(resumen(oferta), `telegram ${GRUPO},whatsapp ${TACOS}`);
  assert.doesNotMatch(oferta[0].texto, /Hidalgo/);
  const boton = oferta[0].datos.reply_markup.inline_keyboard[0][0].callback_data;

  const gana = toca(EVA, boton);
  assert.deepEqual(Array.from(gana, m => m.metodo), ['answerCallbackQuery', 'editMessageText', 'sendMessage', undefined]);
  assert.equal(gana[1].datos.message_id, 7);
  assert.equal(gana[2].para, EVA);
  assert.match(gana[2].texto, /Hidalgo 5/);
  assert.match(gana[3].texto, /Eva.*3300000012/);
  for (const m of [gana[0], gana[1], gana[3]]) assert.doesNotMatch(m.texto, /Hidalgo/);

  const pierde = toca(LUIS, boton);
  assert.deepEqual(Array.from(pierde, m => m.metodo), ['answerCallbackQuery']);
  assert.equal(pedido('repartidor'), 'Eva');

  assert.match(toca(LUIS, 'entregado 1', LUIS)[0].texto, /no está/);
  assert.equal(pedido('estado'), 'aceptado');
  // La entrega no gasta mensajes de WhatsApp.
  assert.ok(toca(EVA, 'entregado 1', EVA).every(m => m.canal === 'telegram'));
  assert.equal(pedido('estado'), 'entregado');
});

test('tienda y repartidor saben cuánto es la entrega y quién la paga', () => {
  const { ctx, hojas, tienda, toca, pedido } = entorno();
  const oferta = tienda(TACOS, 'pedido Centro: x');
  assert.match(oferta[0].texto, /\$45, la paga: tienda/);
  assert.match(oferta[1].texto, /ticket.*\$45, la paga: tienda/);
  assert.match(toca(LUIS, 'acepto 1')[2].texto, /\$45, la paga: tienda/);
  assert.equal(pedido('paga_entrega'), 'tienda');
  hojas.Negocios.filas[1][ctx.HOJAS.Negocios.indexOf('paga_entrega')] = '';
  assert.match(tienda(TACOS, 'pedido Centro: x')[0].texto, /la paga: por definir/);
});

test('nadie ajeno puede pedir, aceptar ni cancelar', () => {
  const { tienda, toca, escribe, pedido, hojas } = entorno();
  assert.equal(tienda('3399999999', 'pedido Centro: x').length, 0);
  assert.match(tienda(PAUSADO, 'pedido Centro: x')[0].texto, /pausa/);
  assert.match(tienda(SIN_GRUPO, 'pedido Centro: x')[0].texto, /zona/);
  assert.equal(hojas.Pedidos.filas.length, 1);
  tienda(TACOS, 'pedido Centro: x');
  for (const ajeno of [NORTE, SIN_AUTORIZAR, 999]) toca(ajeno, 'acepto 1');
  // Un id de Telegram igual al teléfono de una tienda no da permisos de tienda.
  escribe(Number(TACOS), 'cancelar 1');
  tienda(PAUSADO, 'cancelar 1');
  assert.equal(pedido('estado'), 'nuevo');
});

test('cancelar avisa al grupo o al repartidor; un cancelado ya no se acepta', () => {
  const { tienda, toca, pedido } = entorno();
  tienda(TACOS, 'pedido Centro: x');
  assert.equal(resumen(tienda(TACOS, 'cancelar 1')), `whatsapp ${TACOS},telegram ${GRUPO}`);
  toca(EVA, 'acepto 1');
  assert.equal(pedido('estado'), 'cancelado');
  tienda(TACOS, 'pedido Centro: x');
  toca(LUIS, 'acepto 2');
  assert.equal(resumen(tienda(TACOS, 'cancelar 2')), `whatsapp ${TACOS},telegram ${LUIS}`);
});

test('mensajes sin formato o demasiado largos no crean pedido', () => {
  const { tienda, hojas } = entorno();
  for (const t of ['gracias', '', 'pedido Centro', 'pedido Centro: ' + 'x'.repeat(701)]) {
    assert.equal(tienda(TACOS, t).length, 1);
  }
  assert.equal(hojas.Pedidos.filas.length, 1);
});

test('el bot da los ids para registrar gente y grupos, y calla en lo demás del grupo', () => {
  const { escribe } = entorno();
  assert.match(escribe(999, '/start')[0].texto, /999/);
  assert.match(escribe(LUIS, 'hola')[0].texto, /Acepto/);
  assert.match(escribe(LUIS, '/id@MiBot', GRUPO)[0].texto, /-1001234567890/);
  assert.equal(escribe(LUIS, 'hola', GRUPO).length, 0);
});

test('baja detiene a la tienda y la ayuda da el contacto de una persona', () => {
  const { tienda, celda } = entorno({ CONTACTO: '3300000088' });
  assert.match(tienda(TACOS, 'hola')[0].texto, /persona.*3300000088/);
  assert.match(tienda(PAUSADO, 'hola')[0].texto, /persona.*3300000088/);
  tienda(TACOS, 'baja');
  assert.equal(celda('Negocios', 1, 'activo'), false);
});

test('la hoja crece al llenarse sus 1000 filas', () => {
  const { tienda, hojas } = entorno();
  while (hojas.Mensajes.filas.length < 1000) hojas.Mensajes.filas.push(['', '', '', '', '']);
  tienda(TACOS, 'hola');
  assert.equal(hojas.Mensajes.filas.length, 1002);
});

const meta = (texto, id = 'wamid.1') => JSON.stringify({ entry: [{ changes: [{ value: {
  messages: [{ from: '521' + TACOS, id, type: 'text', text: { body: texto } }] } }] }] });
const post = (ctx, clave, contents) => ctx.doPost({ parameter: { clave }, postData: { contents } });

test('webhook: exige clave, ignora repetidos y guarda fórmulas como texto', () => {
  assert.equal(entorno().ctx.doPost({ parameter: {}, postData: { contents: meta('x') } }), 'no');
  const { ctx, hojas, pedido, enviados } = entorno({ CLAVE_WEBHOOK: 's' });
  post(ctx, 'mala', meta('pedido Centro: x'));
  assert.equal(hojas.Pedidos.filas.length, 1);
  post(ctx, 's', meta('pedido Centro: =IMPORTXML("http://x")'));
  post(ctx, 's', meta('pedido Centro: =IMPORTXML("http://x")'));
  assert.equal(hojas.Pedidos.filas.length, 2);
  assert.equal(pedido('detalles'), '=IMPORTXML("http://x")');
  // Botón de Telegram tal como llega de su API.
  assert.equal(post(ctx, 's', JSON.stringify({ update_id: 5, callback_query: {
    id: 'q', from: { id: LUIS }, data: 'acepto 1', message: { message_id: 7, chat: { id: GRUPO } } } })), 'ok');
  assert.equal(pedido('repartidor'), 'Luis');
  assert.equal(post(ctx, 's', JSON.stringify({ update_id: 6, my_chat_member: {} })), 'ok');
  assert.equal(enviados.length, 0);
});

const REAL = { CLAVE_WEBHOOK: 's', TOKEN_WHATSAPP: 't', ID_NUMERO: '9', TOKEN_TELEGRAM: 'SECRETO', ENVIO_REAL: 'si' };

test('solo envía de verdad con ENVIO_REAL=si, y el simulador nunca', () => {
  const apagado = entorno({ ...REAL, ENVIO_REAL: null });
  apagado.tienda(TACOS, 'pedido Centro: x');
  assert.equal(apagado.enviados.length, 0);

  const real = entorno(REAL);
  real.tienda(TACOS, 'pedido Centro: x');
  assert.equal(real.enviados.length, 2);
  assert.equal(real.enviados[0].url, 'https://api.telegram.org/botSECRETO/sendMessage');
  assert.equal(real.enviados[0].chat_id, GRUPO);
  assert.equal(real.enviados[1].to, '52' + TACOS);
  real.ctx.recibir({ canal: 'whatsapp', de: TACOS, texto: 'pedido Centro: y' }, '', true);
  assert.equal(real.enviados.length, 2);
});

test('si Telegram falla, la tienda se entera y el token no queda en la hoja', () => {
  const caido = entorno(REAL, url => {
    if (url.includes('telegram')) throw new Error(`Address unavailable: ${url}`);
    return 200;
  });
  caido.tienda(TACOS, 'pedido Centro: x');
  assert.match(caido.enviados.at(-1).text.body, /no pudimos avisar/i);
  assert.doesNotMatch(JSON.stringify(caido.hojas.Mensajes.filas), /SECRETO/);

  const bloqueado = entorno(REAL, (url, p) => (p.chat_id === LUIS ? 403 : 200));
  bloqueado.tienda(TACOS, 'pedido Centro: x');
  bloqueado.toca(LUIS, 'acepto 1');
  assert.match(bloqueado.enviados.at(-1).text.body, /3300000011/);
});

test('intermediario: verifica, exige firma, filtra y pide reintento si la hoja falla', async t => {
  const { default: worker } = await import('../reparto/intermediario.mjs');
  const env = { CLAVE_VERIFICACION: 'v', SECRETO_APP: 'secreto', CLAVE_TELEGRAM: 'tg', URL_HOJA: 'https://hoja.test/exec?clave=s' };
  const pide = clave => worker.fetch(new Request(`https://w.test/?hub.verify_token=${clave}&hub.challenge=42`), env);
  assert.equal(await (await pide('v')).text(), '42');
  assert.equal((await pide('mala')).status, 403);

  let respuesta = 'ok';
  const hoja = t.mock.method(globalThis, 'fetch', async () => new Response(respuesta));
  const firma = c => 'sha256=' + createHmac('sha256', env.SECRETO_APP).update(c).digest('hex');
  const manda = async (body, f = firma(body)) => (await worker.fetch(
    new Request('https://w.test/', { method: 'POST', body, headers: { 'x-hub-signature-256': f } }), env)).status;

  const mensaje = meta('pedido Peñón: x');
  assert.equal(await manda(mensaje, firma('otro')), 403);
  assert.equal(await manda(mensaje, ''), 403);
  assert.equal(await manda('{"statuses":[{"status":"delivered"}]}'), 200);
  assert.equal(hoja.mock.callCount(), 0);
  assert.equal(await manda(mensaje), 200);
  assert.equal(hoja.mock.calls[0].arguments[1].body, mensaje);
  assert.equal(await manda('{"statuses":[{"status":"failed"}]}'), 200);
  assert.equal(hoja.mock.callCount(), 2);

  const telegram = async (clave, e = env) => (await worker.fetch(new Request('https://w.test/telegram', {
    method: 'POST', body: '{"update_id":1}', headers: clave ? { 'x-telegram-bot-api-secret-token': clave } : {} }), e)).status;
  assert.equal(await telegram('mala'), 403);
  assert.equal(await telegram('', { ...env, CLAVE_TELEGRAM: undefined }), 403);
  assert.equal(hoja.mock.callCount(), 2);
  assert.equal(await telegram('tg'), 200);
  assert.equal(hoja.mock.callCount(), 3);

  respuesta = '<html>Error de Google</html>';
  assert.equal(await manda(mensaje), 502);
  assert.equal(await telegram('tg'), 502);
});
