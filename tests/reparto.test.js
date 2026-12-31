const test = require('node:test');
const assert = require('node:assert');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { createHmac } = require('node:crypto');

const codigo = fs.readFileSync(path.join(__dirname, '../reparto/Codigo.gs'), 'utf8');

// Google Sheets en memoria, con lo mínimo que usa Codigo.gs.
function entorno(propiedades = {}) {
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
      fetchAll: ps => {
        enviados.push(...ps);
        return ps.map(() => ({ getResponseCode: () => 200, getContentText: () => 'ok' }));
      },
    },
  });
  vm.runInContext(codigo + '\nthis.HOJAS = HOJAS;', ctx);
  for (const [n, columnas] of Object.entries(ctx.HOJAS)) hojas[n] = hoja([[...columnas]]);
  hojas.Negocios.filas.push(
    [3300000001, 'Tacos', 'Centro', 45, 500, true, '', 'tienda'],
    [3300000002, 'Pausado', 'Centro', 45, 500, false]);
  hojas.Repartidores.filas.push(
    [3300000011, 'Luis', 'centro ', true, new Date()],
    [3300000012, 'Eva', 'Centro', true, new Date()],
    [3300000013, 'Norte', 'Norte', true, new Date()],
    [3300000014, 'Dormido', 'Centro', true, new Date(Date.now() - 24 * 3600e3)],
    [3300000015, 'Baja', 'Centro', false, new Date()]);
  let n = 0;
  return {
    ctx, hojas, enviados,
    // El 1 después del 52 es como WhatsApp entrega los celulares mexicanos.
    di: (tel, texto) => ctx.recibir('521' + tel, texto, 'id' + ++n),
    pedido: (i = 1) => Object.fromEntries(hojas.Pedidos.filas[0].map((c, j) => [c, hojas.Pedidos.filas[i]?.[j]])),
  };
}
const para = ms => Array.from(ms, m => m.para).join();

test('pedido completo: lo gana el primero y solo él ve la dirección', () => {
  const { di, pedido } = entorno();
  const oferta = di('3300000001', 'Pedido Las Flores: Ana, Hidalgo 5, cobrar 230');
  assert.equal(para(oferta), '3300000011,3300000012,3300000001');
  assert.doesNotMatch(oferta[0].texto, /Hidalgo/);

  const gana = di('3300000012', oferta[1].boton.id);
  assert.equal(para(gana), '3300000012,3300000001');
  assert.match(gana[0].texto, /Hidalgo 5/);

  const pierde = di('3300000011', 'acepto 1');
  assert.equal(para(pierde), '3300000011');
  assert.doesNotMatch(pierde[0].texto, /Hidalgo/);
  assert.equal(pedido().repartidor, 'Eva');

  assert.match(di('3300000011', 'entregado 1')[0].texto, /no está/);
  assert.equal(pedido().estado, 'aceptado');
  assert.equal(para(di('3300000012', gana[0].boton.id)), '3300000012,3300000001');
  assert.equal(pedido().estado, 'entregado');
});

test('tienda y repartidor saben cuánto es la entrega y quién la paga', () => {
  const { di, pedido, hojas } = entorno();
  const oferta = di('3300000001', 'pedido Centro: x');
  assert.match(oferta[0].texto, /\$45, la paga: tienda/);
  assert.match(oferta[2].texto, /ticket.*\$45, la paga: tienda/);
  assert.match(di('3300000011', 'acepto 1')[0].texto, /\$45, la paga: tienda/);
  assert.equal(pedido().paga_entrega, 'tienda');
  hojas.Negocios.filas[1][7] = '';
  assert.match(di('3300000001', 'pedido Centro: x')[0].texto, /la paga: por definir/);
});

test('nadie ajeno puede pedir, aceptar ni cancelar', () => {
  const { di, pedido, hojas } = entorno();
  assert.equal(di('3399999999', 'pedido Centro: x').length, 0);
  assert.match(di('3300000002', 'pedido Centro: x')[0].texto, /pausa/);
  assert.equal(hojas.Pedidos.filas.length, 1);
  di('3300000001', 'pedido Centro: x');
  di('3300000013', 'acepto 1');
  di('3300000015', 'acepto 1');
  di('3300000002', 'cancelar 1');
  assert.equal(pedido().estado, 'nuevo');
});

test('cancelar avisa al repartidor; un pedido cancelado ya no se acepta', () => {
  const { di, pedido } = entorno();
  di('3300000001', 'pedido Centro: x');
  di('3300000011', 'acepto 1');
  assert.equal(para(di('3300000001', 'cancelar 1')), '3300000001,3300000011');
  di('3300000012', 'acepto 1');
  assert.equal(pedido().estado, 'cancelado');
});

test('sin repartidores el negocio se entera, y quien entra después ve lo pendiente', () => {
  const { di, hojas } = entorno();
  di('3300000011', 'descanso');
  di('3300000012', 'descanso');
  assert.match(di('3300000001', 'pedido Centro: x')[0].texto, /no hay repartidores/i);
  assert.equal(di('3300000011', 'Activo')[1].boton.id, 'acepto 1');
  assert.ok(hojas.Repartidores.filas[1][4]);
});

test('mensajes sin formato o demasiado largos no crean pedido', () => {
  const { di, hojas } = entorno();
  for (const t of ['gracias', '', 'pedido Centro', 'pedido Centro: ' + 'x'.repeat(701)]) {
    assert.equal(di('3300000001', t).length, 1);
  }
  assert.equal(hojas.Pedidos.filas.length, 1);
});

test('la hoja crece al llenarse sus 1000 filas', () => {
  const { di, hojas } = entorno();
  while (hojas.Mensajes.filas.length < 1000) hojas.Mensajes.filas.push(['', '', '', '', '']);
  di('3300000001', 'hola');
  assert.equal(hojas.Mensajes.filas.length, 1002);
});

const aviso = (texto, id = 'wamid.1') => JSON.stringify({ entry: [{ changes: [{ value: {
  messages: [{ from: '5213300000001', id, type: 'text', text: { body: texto } }] } }] }] });
const post = (ctx, clave, contents) => ctx.doPost({ parameter: { clave }, postData: { contents } });

test('webhook: exige clave, ignora repetidos y guarda fórmulas como texto', () => {
  assert.equal(entorno().ctx.doPost({ parameter: {}, postData: { contents: aviso('x') } }), 'no');
  const { ctx, hojas, pedido, enviados } = entorno({ CLAVE_WEBHOOK: 's' });
  post(ctx, 'mala', aviso('pedido Centro: x'));
  assert.equal(hojas.Pedidos.filas.length, 1);
  post(ctx, 's', aviso('pedido Centro: =IMPORTXML("http://x")'));
  post(ctx, 's', aviso('pedido Centro: =IMPORTXML("http://x")'));
  assert.equal(hojas.Pedidos.filas.length, 2);
  assert.equal(pedido().detalles, '=IMPORTXML("http://x")');
  assert.equal(enviados.length, 0);
});

test('solo envía de verdad con ENVIO_REAL=si, y el simulador nunca', () => {
  const claves = { CLAVE_WEBHOOK: 's', TOKEN_WHATSAPP: 't', ID_NUMERO: '9' };
  const apagado = entorno(claves);
  post(apagado.ctx, 's', aviso('pedido Centro: x'));
  assert.equal(apagado.enviados.length, 0);

  const real = entorno({ ...claves, ENVIO_REAL: 'si' });
  real.di('3300000001', 'pedido Centro: x');
  assert.equal(real.enviados.length, 3);
  assert.equal(JSON.parse(real.enviados[0].payload).to, '523300000011');
  real.ctx.recibir('3300000001', 'pedido Centro: y', '', true);
  assert.equal(real.enviados.length, 3);
});

test('baja detiene todo y la ayuda da el contacto de una persona', () => {
  const { di, hojas } = entorno({ CONTACTO: '3300000088' });
  assert.match(di('3300000001', 'hola')[0].texto, /persona.*3300000088/);
  assert.match(di('3300000002', 'hola')[0].texto, /persona.*3300000088/);
  di('3300000011', 'Baja');
  assert.equal(para(di('3300000001', 'pedido Centro: x')), '3300000012,3300000001');
  assert.equal(di('3300000011', 'activo').length, 0);
  di('3300000001', 'baja');
  assert.equal(hojas.Negocios.filas[1][5], false);
});

test('intermediario: verifica, exige firma, filtra y pide reintento si la hoja falla', async t => {
  const { default: worker } = await import('../reparto/intermediario.mjs');
  const env = { CLAVE_VERIFICACION: 'v', SECRETO_APP: 'secreto', URL_HOJA: 'https://hoja.test/exec?clave=s' };
  const pide = clave => worker.fetch(new Request(`https://w.test/?hub.verify_token=${clave}&hub.challenge=42`), env);
  assert.equal(await (await pide('v')).text(), '42');
  assert.equal((await pide('mala')).status, 403);

  let respuesta = 'ok';
  const hoja = t.mock.method(globalThis, 'fetch', async () => new Response(respuesta));
  const firma = c => 'sha256=' + createHmac('sha256', env.SECRETO_APP).update(c).digest('hex');
  const manda = async (body, f = firma(body)) => (await worker.fetch(
    new Request('https://w.test/', { method: 'POST', body, headers: { 'x-hub-signature-256': f } }), env)).status;

  const mensaje = aviso('pedido Peñón: x');
  assert.equal(await manda(mensaje, firma('otro')), 403);
  assert.equal(await manda(mensaje, ''), 403);
  assert.equal(await manda('{"statuses":[{"status":"delivered"}]}'), 200);
  assert.equal(hoja.mock.callCount(), 0);
  assert.equal(await manda(mensaje), 200);
  assert.equal(hoja.mock.calls[0].arguments[1].body, mensaje);
  assert.equal(await manda('{"statuses":[{"status":"failed"}]}'), 200);
  assert.equal(hoja.mock.callCount(), 2);
  respuesta = '<html>Error de Google</html>';
  assert.equal(await manda(mensaje), 502);
});
