// Reparto local: la tienda pide por WhatsApp, los repartidores aceptan en Telegram. Instalación: README.md

const HOJAS = {
  Zonas: ['zona', 'grupo_telegram'],
  Negocios: ['telefono', 'nombre', 'zona', 'tarifa', 'paga_entrega', 'mensualidad', 'activo', 'permiso'],
  Repartidores: ['telefono', 'nombre', 'zona', 'telegram', 'autorizado', 'permiso'],
  Pedidos: ['id', 'creado', 'negocio', 'telefono_negocio', 'zona', 'tarifa', 'paga_entrega', 'destino', 'detalles',
    'estado', 'repartidor', 'telefono_repartidor', 'aceptado', 'entregado'],
  Mensajes: ['fecha', 'sentido', 'persona', 'texto', 'resultado'],
};
const FORMATO = 'Para pedir un repartidor escribe:\npedido COLONIA: nombre, dirección, teléfono, cuánto cobrar\n\n' +
  'Para cancelar: cancelar NÚMERO\nPara ya no usar el servicio: baja';

// ---------- Reglas (sin Google, WhatsApp ni Telegram) ----------

// México llega como 521 + 10 dígitos y se escribe como 52 + 10 dígitos: se comparan los últimos 10.
const diez = tel => String(tel).replace(/\D/g, '').slice(-10);
const entrega = p => `Entrega: $${p.tarifa}, la paga: ${p.paga_entrega || 'por definir'}`;
const zona = z => String(z).trim().toLowerCase();
const grupoDe = (zonas, z) => zonas.find(x => zona(x.zona) === zona(z))?.grupo_telegram;

const whatsapp = (para, texto) => ({ canal: 'whatsapp', para: diez(para), texto });
const telegram = (para, texto, boton) => ({ canal: 'telegram', metodo: 'sendMessage', para, texto, datos: {
  chat_id: para, text: texto,
  ...(boton && { reply_markup: { inline_keyboard: [[{ text: boton[0], callback_data: boton[1] }]] } }) } });

function leerOrden(texto, pedidos) {
  const [, accion, numero] = texto.trim().toLowerCase().match(/^(acepto|entregado|cancelar)\s*#?(\d+)$/) || [];
  return { accion, numero, pedido: pedidos.find(p => p.id === Number(numero)) };
}

// evento: { canal, de, texto } y en Telegram también { chat, boton: { id, mensaje } }.
// Devuelve los mensajes por enviar y las filas que cambiaron.
const procesar = (datos, evento, ahora) =>
  (evento.canal === 'telegram' ? procesarRepartidor : procesarTienda)(datos, evento, ahora);

function procesarTienda({ zonas, negocios, repartidores, pedidos, contacto }, { de, texto }, ahora) {
  const negocio = negocios.find(n => diez(n.telefono) === diez(de));
  if (!negocio) return { mensajes: [], cambios: [] };
  const responder = (t, ...cambios) => ({ mensajes: [whatsapp(de, t)], cambios });
  // WhatsApp exige que un bot ofrezca siempre una salida clara a una persona.
  const ayuda = t => responder(contacto ? `${t}\n\nHablar con una persona: ${contacto}` : t);
  const limpio = texto.trim();
  const { accion, numero, pedido } = leerOrden(texto, pedidos);

  if (limpio.toLowerCase() === 'baja') {
    negocio.activo = false;
    return responder('Listo, quedaste dado de baja. Para volver, comunícate con el administrador.',
      { hoja: 'Negocios', fila: negocio });
  }
  if (accion === 'cancelar') {
    if (!pedido || diez(pedido.telefono_negocio) !== diez(de) || !['nuevo', 'aceptado'].includes(pedido.estado)) {
      return responder(`No se puede cancelar el pedido #${numero}.`);
    }
    const repartidor = pedido.estado === 'aceptado' &&
      repartidores.find(r => diez(r.telefono) === diez(pedido.telefono_repartidor));
    pedido.estado = 'cancelado';
    const r = responder(`Pedido #${pedido.id} cancelado.`, { hoja: 'Pedidos', fila: pedido });
    const avisar = repartidor ? repartidor.telegram : grupoDe(zonas, pedido.zona);
    if (avisar) r.mensajes.push(telegram(avisar, `${pedido.negocio} canceló el pedido #${pedido.id}.`));
    return r;
  }
  if (negocio.activo !== true) return ayuda('Tu servicio está en pausa. Comunícate con el administrador.');

  const [, destino, detalles] = limpio.match(/^pedido\s+([^:]+):\s*([\s\S]+)$/i) || [];
  if (!destino) return ayuda(FORMATO);
  // Telegram admite 4096 caracteres por mensaje, contando lo que agrega el bot.
  if (destino.length > 100 || detalles.length > 700) {
    return responder('El pedido es muy largo. Usa máximo 100 letras para la colonia y 700 para los detalles.');
  }
  const grupo = grupoDe(zonas, negocio.zona);
  if (!grupo) return ayuda('Tu zona todavía no tiene repartidores. No se registró el pedido.');

  const nuevo = { id: Math.max(0, ...pedidos.map(p => p.id)) + 1, creado: ahora, negocio: negocio.nombre,
    telefono_negocio: diez(de), zona: negocio.zona, tarifa: negocio.tarifa, paga_entrega: negocio.paga_entrega,
    destino: destino.trim(), detalles, estado: 'nuevo' };
  const oferta = telegram(grupo, `Pedido #${nuevo.id} de ${nuevo.negocio} a ${nuevo.destino}. ${entrega(nuevo)}`,
    ['Acepto', `acepto ${nuevo.id}`]);
  oferta.siFalla = whatsapp(de, `No pudimos avisar a los repartidores del pedido #${nuevo.id}. ` +
    `Escribe "cancelar ${nuevo.id}" y vuelve a pedirlo.`);
  return {
    mensajes: [oferta, whatsapp(de, `Pedido #${nuevo.id} registrado. Te avisamos quién va.\n` +
      `Pon en tu ticket: ${entrega(nuevo)}`)],
    cambios: [{ hoja: 'Pedidos', fila: nuevo }],
  };
}

function procesarRepartidor({ repartidores, pedidos }, { de, chat, texto, boton }, ahora) {
  // Al tocar un botón se contesta con un aviso que solo ve esa persona, no con un mensaje al grupo.
  const responder = (t, ...cambios) => ({ cambios, mensajes: [boton
    ? { canal: 'telegram', metodo: 'answerCallbackQuery', para: de, texto: t,
      datos: { callback_query_id: boton.id, text: t, show_alert: true } }
    : telegram(chat, t)] });
  const enGrupo = String(chat) !== String(de);
  if (enGrupo && !boton) {
    return /^\/id(@\w+)?$/i.test(texto.trim()) ? responder(`Id de este grupo: ${chat}`) : { mensajes: [], cambios: [] };
  }
  const repartidor = repartidores.find(r => r.autorizado === true && String(r.telegram) === String(de));
  if (!repartidor) {
    return responder(`Aún no estás registrado. Pásale este número al administrador: ${de}` +
      (enGrupo ? '\nTambién abre un chat privado conmigo y escribe /start.' : ''));
  }

  const { accion, numero, pedido } = leerOrden(texto, pedidos);
  if (accion === 'acepto') {
    if (!pedido || pedido.estado !== 'nuevo' || zona(pedido.zona) !== zona(repartidor.zona)) {
      return responder(`El pedido #${numero} ya no está disponible.`);
    }
    Object.assign(pedido, { estado: 'aceptado', repartidor: repartidor.nombre,
      telefono_repartidor: diez(repartidor.telefono), aceptado: ahora });
    const r = responder(`El pedido #${pedido.id} es tuyo. Te mandé los datos por privado.`, { hoja: 'Pedidos', fila: pedido });
    if (boton?.mensaje) {
      const tomado = `Pedido #${pedido.id} de ${pedido.negocio}: va ${repartidor.nombre}.`;
      r.mensajes.push({ canal: 'telegram', metodo: 'editMessageText', para: chat, texto: tomado,
        datos: { chat_id: chat, message_id: boton.mensaje, text: tomado } });
    }
    const datos = telegram(de, `Pedido #${pedido.id}\nRecoger en: ${pedido.negocio}\nLlevar a: ${pedido.destino}\n` +
      `${pedido.detalles}\n${entrega(pedido)}`, ['Entregado', `entregado ${pedido.id}`]);
    datos.siFalla = whatsapp(pedido.telefono_negocio, `No pudimos mandarle a ${repartidor.nombre} los datos del pedido ` +
      `#${pedido.id}. Dáselos por teléfono: ${diez(repartidor.telefono)}`);
    r.mensajes.push(datos, whatsapp(pedido.telefono_negocio,
      `${repartidor.nombre} va por el pedido #${pedido.id}. Tel: ${diez(repartidor.telefono)}`));
    return r;
  }
  if (accion === 'entregado') {
    if (!pedido || pedido.estado !== 'aceptado' || diez(pedido.telefono_repartidor) !== diez(repartidor.telefono)) {
      return responder(`El pedido #${numero} no está en camino a tu nombre.`);
    }
    Object.assign(pedido, { estado: 'entregado', entregado: ahora });
    return responder(`Pedido #${pedido.id} entregado. Gracias.`, { hoja: 'Pedidos', fila: pedido });
  }
  return responder('Los pedidos llegan al grupo: toca Acepto para tomarlo y Entregado al terminar.');
}

// ---------- Hoja de Google ----------

const hoja = nombre => SpreadsheetApp.getActive().getSheetByName(nombre);

// shortcut: lee hojas completas en cada mensaje, archivar Pedidos y Mensajes viejos al pasar de unas 10,000 filas
function leer(nombre) {
  const [columnas, ...filas] = hoja(nombre).getDataRange().getValues();
  return filas.map((valores, i) => {
    const fila = { _fila: i + 2 };
    columnas.forEach((c, j) => { fila[c] = valores[j]; });
    return fila;
  }).filter(fila => fila[HOJAS[nombre][0]] !== '');
}

function escribir(nombre, fila) {
  const h = hoja(nombre);
  const columnas = h.getRange(1, 1, 1, HOJAS[nombre].length).getValues()[0];
  // El apóstrofo evita que un texto recibido como "=IMPORTXML(...)" se ejecute como fórmula.
  const valores = columnas.map(c => typeof fila[c] === 'string' && fila[c] ? "'" + fila[c] : fila[c] ?? '');
  const destino = fila._fila || h.getLastRow() + 1;
  if (destino > h.getMaxRows()) h.insertRowsAfter(h.getMaxRows(), 1000);
  h.getRange(destino, 1, 1, columnas.length).setValues([valores]);
}

const anotar = (sentido, persona, texto, resultado) =>
  escribir('Mensajes', { fecha: new Date(), sentido, persona: String(persona), texto, resultado });

function recibir(evento, idMensaje, simular) {
  const candado = LockService.getScriptLock();
  candado.waitLock(20000); // dos "acepto" al mismo tiempo: uno espera al otro
  let mensajes;
  try {
    // Meta y Telegram pueden entregar el mismo mensaje más de una vez.
    if (idMensaje && leer('Mensajes').some(m => m.resultado === idMensaje)) return [];
    const resultado = procesar({ zonas: leer('Zonas'), negocios: leer('Negocios'), repartidores: leer('Repartidores'),
      pedidos: leer('Pedidos'), contacto: propiedad('CONTACTO') }, evento, new Date());
    resultado.cambios.forEach(c => escribir(c.hoja, c.fila));
    anotar(`entra ${evento.canal}`, evento.de, evento.texto, idMensaje);
    SpreadsheetApp.flush();
    mensajes = resultado.mensajes;
  } finally {
    candado.releaseLock();
  }
  const enviados = mensajes.map(m => [m, enviar(m, simular)]);
  const fallas = enviados.filter(([m, resultado]) => m.siFalla && resultado.startsWith('ERROR'));
  enviados.push(...fallas.map(([m]) => [m.siFalla, enviar(m.siFalla, simular)]));
  candado.waitLock(20000);
  try {
    enviados.forEach(([m, resultado]) => anotar(`sale ${m.canal}`, m.para, m.texto, resultado));
    SpreadsheetApp.flush();
  } finally {
    candado.releaseLock();
  }
  return mensajes;
}

// ---------- WhatsApp y Telegram ----------

const propiedad = nombre => PropertiesService.getScriptProperties().getProperty(nombre);

function llamar(url, datos, headers = {}) {
  try {
    const r = UrlFetchApp.fetch(url, { method: 'post', contentType: 'application/json', headers,
      muteHttpExceptions: true, payload: JSON.stringify(datos) });
    return r.getResponseCode() === 200 ? 'aceptado' : `ERROR ${r.getResponseCode()}: ${r.getContentText()}`;
  } catch (error) {
    // La dirección de Telegram lleva el token y Google la repite en el error.
    return `ERROR: ${error.message.replaceAll(propiedad('TOKEN_TELEGRAM'), '***')}`;
  }
}

const llamarTelegram = (metodo, datos) =>
  llamar(`https://api.telegram.org/bot${propiedad('TOKEN_TELEGRAM')}/${metodo}`, datos);

function enviar(m, simular) {
  if (simular || propiedad('ENVIO_REAL') !== 'si') return 'SIMULADO, no se envió';
  if (m.canal === 'telegram') return llamarTelegram(m.metodo, m.datos);
  return llamar(`https://graph.facebook.com/v24.0/${propiedad('ID_NUMERO')}/messages`,
    { messaging_product: 'whatsapp', to: '52' + m.para, type: 'text', text: { body: m.texto } },
    { Authorization: `Bearer ${propiedad('TOKEN_WHATSAPP')}` });
}

// Solo la llama intermediario.mjs, que ya validó que el mensaje viene de Meta o de Telegram.
function doPost(e) {
  const clave = propiedad('CLAVE_WEBHOOK');
  if (!clave || e.parameter.clave !== clave) return ContentService.createTextOutput('no');
  const aviso = JSON.parse(e.postData.contents);
  const { message, callback_query: toque } = aviso;
  if (toque) {
    recibir({ canal: 'telegram', de: toque.from.id, chat: toque.message?.chat.id ?? toque.from.id,
      texto: toque.data || '', boton: { id: toque.id, mensaje: toque.message?.message_id } }, `telegram ${aviso.update_id}`);
  } else if (message?.from) {
    recibir({ canal: 'telegram', de: message.from.id, chat: message.chat.id, texto: message.text || '' },
      `telegram ${aviso.update_id}`);
  }
  for (const entrada of aviso.entry || []) {
    for (const { value } of entrada.changes || []) {
      for (const m of value.messages || []) {
        recibir({ canal: 'whatsapp', de: m.from, texto: m.text?.body || '' }, m.id);
      }
      for (const s of value.statuses || []) {
        if (s.status === 'failed') anotar('falló whatsapp', s.recipient_id, '', JSON.stringify(s.errors));
      }
    }
  }
  return ContentService.createTextOutput('ok');
}

// ---------- Menú para la computadora ----------

function onOpen() {
  SpreadsheetApp.getUi().createMenu('Reparto')
    .addItem('Nuevo pedido', 'menuNuevoPedido')
    .addItem('Cancelar pedido', 'menuCancelar')
    .addSeparator()
    .addItem('Simular mensaje', 'menuSimular')
    .addItem('Preparar hojas', 'prepararHojas')
    .addItem('Conectar Telegram', 'menuConectarTelegram')
    .addToUi();
}

function prepararHojas() {
  const libro = SpreadsheetApp.getActive();
  libro.setSpreadsheetTimeZone('America/Mexico_City');
  for (const [nombre, columnas] of Object.entries(HOJAS)) {
    if (libro.getSheetByName(nombre)) continue; // nunca pisa datos existentes
    const h = libro.insertSheet(nombre);
    h.getRange(1, 1, 1, columnas.length).setValues([columnas]).setFontWeight('bold');
    h.setFrozenRows(1);
    const casilla = columnas.findIndex(c => c === 'activo' || c === 'autorizado');
    if (casilla >= 0) h.getRange(2, casilla + 1, 200, 1).insertCheckboxes();
  }
}

function preguntar(titulo, ayuda) {
  const ui = SpreadsheetApp.getUi();
  const r = ui.prompt(titulo, ayuda, ui.ButtonSet.OK_CANCEL);
  return r.getSelectedButton() === ui.Button.OK ? r.getResponseText().trim() : '';
}

function mostrar(mensajes) {
  SpreadsheetApp.getUi().alert(mensajes.map(m => `${m.canal}, para ${m.para}:\n${m.texto}`).join('\n\n') ||
    'Sin respuesta: ese teléfono no está registrado.');
}

function menuNuevoPedido() {
  const nombre = preguntar('Nuevo pedido', 'Nombre del negocio, como está en la hoja Negocios');
  if (!nombre) return;
  const negocio = leer('Negocios').find(n => zona(n.nombre) === zona(nombre));
  if (!negocio) return SpreadsheetApp.getUi().alert(`No existe el negocio "${nombre}".`);
  const datos = preguntar('Nuevo pedido', 'COLONIA: nombre, dirección, teléfono, cuánto cobrar');
  if (datos) mostrar(recibir({ canal: 'whatsapp', de: negocio.telefono, texto: `pedido ${datos}` }));
}

function menuCancelar() {
  const numero = preguntar('Cancelar pedido', 'Número de pedido');
  if (!numero) return;
  const pedido = leer('Pedidos').find(p => p.id === Number(numero));
  if (!pedido) return SpreadsheetApp.getUi().alert(`No existe el pedido "${numero}".`);
  mostrar(recibir({ canal: 'whatsapp', de: pedido.telefono_negocio, texto: `cancelar ${pedido.id}` }));
}

function menuSimular() {
  const de = preguntar('Simular mensaje', 'Teléfono de la tienda, o número de Telegram del repartidor');
  if (!de) return;
  const texto = preguntar('Simular mensaje', 'Mensaje');
  const esRepartidor = leer('Repartidores').some(r => String(r.telegram) === de);
  mostrar(recibir(esRepartidor ? { canal: 'telegram', de, chat: de, texto } : { canal: 'whatsapp', de, texto }, '', true));
}

function menuConectarTelegram() {
  if (!['TOKEN_TELEGRAM', 'URL_INTERMEDIARIO', 'CLAVE_TELEGRAM'].every(propiedad)) {
    return SpreadsheetApp.getUi().alert('Faltan propiedades del script. Sigue el README.');
  }
  SpreadsheetApp.getUi().alert(llamarTelegram('setWebhook', { url: `${propiedad('URL_INTERMEDIARIO')}/telegram`,
    secret_token: propiedad('CLAVE_TELEGRAM'), allowed_updates: ['message', 'callback_query'] }));
}
