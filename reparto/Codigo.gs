// Reparto local por WhatsApp sobre una hoja de Google. Instalación: README.md

const HOJAS = {
  Negocios: ['telefono', 'nombre', 'zona', 'tarifa', 'mensualidad', 'activo', 'permiso', 'paga_entrega'],
  Repartidores: ['telefono', 'nombre', 'zona', 'autorizado', 'disponible_desde', 'permiso'],
  Pedidos: ['id', 'creado', 'negocio', 'telefono_negocio', 'zona', 'tarifa', 'destino', 'detalles',
    'estado', 'repartidor', 'telefono_repartidor', 'aceptado', 'entregado', 'paga_entrega'],
  Mensajes: ['fecha', 'sentido', 'telefono', 'texto', 'resultado'],
};
// WhatsApp solo deja escribir libremente durante las 24 h siguientes al último mensaje de la persona.
const TURNO_MS = 23 * 3600 * 1000;
const FORMATO = 'Para pedir un repartidor escribe:\npedido COLONIA: nombre, dirección, teléfono, cuánto cobrar\n\n' +
  'Para cancelar: cancelar NÚMERO\nPara ya no usar el servicio: baja';
const AYUDA_REPARTIDOR = 'Escribe: activo, descanso, acepto NÚMERO, entregado NÚMERO o baja';

// ---------- Reglas (sin Google ni WhatsApp) ----------

// México llega como 521 + 10 dígitos y se escribe como 52 + 10 dígitos: se comparan los últimos 10.
const diez = tel => String(tel).replace(/\D/g, '').slice(-10);
const entrega = p => `Entrega: $${p.tarifa}, la paga: ${p.paga_entrega || 'por definir'}`;
const zona = z => String(z).trim().toLowerCase();

// Devuelve los mensajes por enviar y las filas que cambiaron.
function procesar({ negocios, repartidores, pedidos, contacto }, telefono, texto, ahora) {
  const mensajes = [];
  const cambios = [];
  const decir = (para, texto, boton) => mensajes.push({ para: diez(para), texto, boton });
  const guardar = (hoja, fila) => cambios.push({ hoja, fila });
  const ofrecer = (r, p) => decir(r.telefono, `Pedido #${p.id} de ${p.negocio} a ${p.destino}. ${entrega(p)}`,
    { id: `acepto ${p.id}`, title: 'Acepto' });

  // WhatsApp exige que un bot ofrezca siempre una salida clara a una persona.
  const ayuda = t => decir(telefono, contacto ? `${t}\n\nHablar con una persona: ${contacto}` : t);

  const deQuien = lista => lista.find(x => diez(x.telefono) === diez(telefono));
  const negocio = deQuien(negocios);
  const repartidor = repartidores.filter(r => r.autorizado === true).find(r => diez(r.telefono) === diez(telefono));
  const limpio = texto.trim();
  const orden = limpio.toLowerCase();
  const [, accion, numero] = orden.match(/^(acepto|entregado|cancelar)\s*#?(\d+)$/) || [];
  const pedido = pedidos.find(p => p.id === Number(numero));

  if (orden === 'baja' && (negocio || repartidor)) {
    if (negocio) guardar('Negocios', Object.assign(negocio, { activo: false }));
    if (repartidor) guardar('Repartidores', Object.assign(repartidor, { autorizado: false, disponible_desde: '' }));
    decir(telefono, 'Listo, quedaste dado de baja. Para volver, comunícate con el administrador.');
  } else if (repartidor && orden === 'activo') {
    repartidor.disponible_desde = ahora;
    guardar('Repartidores', repartidor);
    decir(telefono, 'Listo, te llegarán los pedidos de tu zona. Escribe descanso para parar.');
    pedidos.filter(p => p.estado === 'nuevo' && zona(p.zona) === zona(repartidor.zona))
      .forEach(p => ofrecer(repartidor, p));
  } else if (repartidor && orden === 'descanso') {
    repartidor.disponible_desde = '';
    guardar('Repartidores', repartidor);
    decir(telefono, 'Listo, ya no te llegarán pedidos. Escribe activo para volver.');
  } else if (repartidor && accion === 'acepto') {
    if (!pedido || pedido.estado !== 'nuevo' || zona(pedido.zona) !== zona(repartidor.zona)) {
      decir(telefono, `El pedido #${numero} ya no está disponible.`);
    } else {
      Object.assign(pedido, { estado: 'aceptado', repartidor: repartidor.nombre,
        telefono_repartidor: diez(telefono), aceptado: ahora });
      guardar('Pedidos', pedido);
      decir(telefono, `El pedido #${pedido.id} es tuyo.\nRecoger en: ${pedido.negocio}\nLlevar a: ${pedido.destino}\n` +
        `${pedido.detalles}\n${entrega(pedido)}`, { id: `entregado ${pedido.id}`, title: 'Entregado' });
      decir(pedido.telefono_negocio, `${repartidor.nombre} va por el pedido #${pedido.id}. Tel: ${diez(telefono)}`);
    }
  } else if (repartidor && accion === 'entregado') {
    if (!pedido || pedido.estado !== 'aceptado' || diez(pedido.telefono_repartidor) !== diez(telefono)) {
      decir(telefono, `El pedido #${numero} no está en camino a tu nombre.`);
    } else {
      Object.assign(pedido, { estado: 'entregado', entregado: ahora });
      guardar('Pedidos', pedido);
      decir(telefono, `Pedido #${pedido.id} entregado. Gracias.`);
      decir(pedido.telefono_negocio, `El pedido #${pedido.id} ya se entregó.`);
    }
  } else if (negocio && accion === 'cancelar') {
    const suyo = pedido && diez(pedido.telefono_negocio) === diez(telefono);
    if (!suyo || !['nuevo', 'aceptado'].includes(pedido.estado)) {
      decir(telefono, `No se puede cancelar el pedido #${numero}.`);
    } else {
      const avisar = pedido.estado === 'aceptado';
      pedido.estado = 'cancelado';
      guardar('Pedidos', pedido);
      decir(telefono, `Pedido #${pedido.id} cancelado.`);
      if (avisar) decir(pedido.telefono_repartidor, `El negocio canceló el pedido #${pedido.id}.`);
    }
  } else if (negocio) {
    const [, destino, detalles] = limpio.match(/^pedido\s+([^:]+):\s*([\s\S]+)$/i) || [];
    if (negocio.activo !== true) {
      ayuda('Tu servicio está en pausa. Comunícate con el administrador.');
    } else if (!destino) {
      ayuda(FORMATO);
    } else if (destino.length > 100 || detalles.length > 700) {
      // Un mensaje con botón admite 1024 caracteres.
      decir(telefono, 'El pedido es muy largo. Usa máximo 100 letras para la colonia y 700 para los detalles.');
    } else {
      const nuevo = { id: Math.max(0, ...pedidos.map(p => p.id)) + 1, creado: ahora, negocio: negocio.nombre,
        telefono_negocio: diez(telefono), zona: negocio.zona, tarifa: negocio.tarifa,
        paga_entrega: negocio.paga_entrega,
        destino: destino.trim(), detalles, estado: 'nuevo' };
      guardar('Pedidos', nuevo);
      const libres = repartidores.filter(r => r.autorizado === true && zona(r.zona) === zona(negocio.zona) &&
        r.disponible_desde && ahora - r.disponible_desde < TURNO_MS);
      libres.forEach(r => ofrecer(r, nuevo));
      decir(telefono, `Pedido #${nuevo.id} registrado${libres.length
        ? `. Avisamos a ${libres.length} repartidor(es).`
        : ', pero ahora no hay repartidores disponibles. Se ofrecerá al primero que entre.'}\nPon en tu ticket: ${entrega(nuevo)}`);
    }
  } else if (repartidor) {
    ayuda(AYUDA_REPARTIDOR);
  }
  return { mensajes, cambios };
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
  // El apóstrofo evita que un texto de WhatsApp como "=IMPORTXML(...)" se ejecute como fórmula.
  const valores = columnas.map(c => typeof fila[c] === 'string' && fila[c] ? "'" + fila[c] : fila[c] ?? '');
  const destino = fila._fila || h.getLastRow() + 1;
  if (destino > h.getMaxRows()) h.insertRowsAfter(h.getMaxRows(), 1000);
  h.getRange(destino, 1, 1, columnas.length).setValues([valores]);
}

const anotar = (sentido, telefono, texto, resultado) =>
  escribir('Mensajes', { fecha: new Date(), sentido, telefono: diez(telefono), texto, resultado });

function recibir(telefono, texto, idMensaje, simular) {
  const candado = LockService.getScriptLock();
  candado.waitLock(20000); // dos "acepto" al mismo tiempo: uno espera al otro
  let mensajes;
  try {
    // Meta puede entregar el mismo mensaje más de una vez.
    if (idMensaje && leer('Mensajes').some(m => m.resultado === idMensaje)) return [];
    const datos = { negocios: leer('Negocios'), repartidores: leer('Repartidores'), pedidos: leer('Pedidos'),
      contacto: propiedad('CONTACTO') };
    const resultado = procesar(datos, telefono, texto, new Date());
    resultado.cambios.forEach(c => escribir(c.hoja, c.fila));
    anotar('entra', telefono, texto, idMensaje);
    SpreadsheetApp.flush();
    mensajes = resultado.mensajes;
  } finally {
    candado.releaseLock();
  }
  const resultados = enviar(mensajes, simular);
  candado.waitLock(20000);
  try {
    mensajes.forEach((m, i) => anotar('sale', m.para, m.texto, resultados[i]));
    SpreadsheetApp.flush();
  } finally {
    candado.releaseLock();
  }
  return mensajes;
}

// ---------- WhatsApp ----------

const propiedad = nombre => PropertiesService.getScriptProperties().getProperty(nombre);

function enviar(mensajes, simular) {
  if (simular || propiedad('ENVIO_REAL') !== 'si') return mensajes.map(() => 'SIMULADO, no se envió');
  const peticiones = mensajes.map(m => ({
    url: `https://graph.facebook.com/v24.0/${propiedad('ID_NUMERO')}/messages`,
    method: 'post',
    contentType: 'application/json',
    headers: { Authorization: `Bearer ${propiedad('TOKEN_WHATSAPP')}` },
    muteHttpExceptions: true,
    payload: JSON.stringify({ messaging_product: 'whatsapp', to: '52' + m.para, ...(m.boton
      ? { type: 'interactive', interactive: { type: 'button', body: { text: m.texto },
        action: { buttons: [{ type: 'reply', reply: m.boton }] } } }
      : { type: 'text', text: { body: m.texto } }) }),
  }));
  try {
    return UrlFetchApp.fetchAll(peticiones).map(r =>
      r.getResponseCode() === 200 ? 'aceptado por WhatsApp' : `ERROR ${r.getResponseCode()}: ${r.getContentText()}`);
  } catch (error) {
    return mensajes.map(() => `ERROR: ${error.message}`);
  }
}

// Solo la llama intermediario.mjs, que ya validó la firma de Meta.
function doPost(e) {
  const clave = propiedad('CLAVE_WEBHOOK');
  if (!clave || e.parameter.clave !== clave) return ContentService.createTextOutput('no');
  for (const entrada of JSON.parse(e.postData.contents).entry || []) {
    for (const { value } of entrada.changes || []) {
      for (const m of value.messages || []) {
        recibir(m.from, m.text?.body || m.interactive?.button_reply?.id || '', m.id);
      }
      for (const s of value.statuses || []) {
        if (s.status === 'failed') anotar('falló', s.recipient_id, '', JSON.stringify(s.errors));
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
    .addItem('Simular mensaje de WhatsApp', 'menuSimular')
    .addItem('Preparar hojas', 'prepararHojas')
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
  SpreadsheetApp.getUi().alert(mensajes.map(m => `Para ${m.para}:\n${m.texto}`).join('\n\n') ||
    'Sin respuesta: ese teléfono no está registrado.');
}

function menuNuevoPedido() {
  const nombre = preguntar('Nuevo pedido', 'Nombre del negocio, como está en la hoja Negocios');
  if (!nombre) return;
  const negocio = leer('Negocios').find(n => zona(n.nombre) === zona(nombre));
  if (!negocio) return SpreadsheetApp.getUi().alert(`No existe el negocio "${nombre}".`);
  const datos = preguntar('Nuevo pedido', 'COLONIA: nombre, dirección, teléfono, cuánto cobrar');
  if (datos) mostrar(recibir(negocio.telefono, `pedido ${datos}`));
}

function menuCancelar() {
  const numero = preguntar('Cancelar pedido', 'Número de pedido');
  if (!numero) return;
  const pedido = leer('Pedidos').find(p => p.id === Number(numero));
  if (!pedido) return SpreadsheetApp.getUi().alert(`No existe el pedido "${numero}".`);
  mostrar(recibir(pedido.telefono_negocio, `cancelar ${pedido.id}`));
}

function menuSimular() {
  const telefono = preguntar('Simular mensaje', 'Teléfono de quien escribe (10 dígitos)');
  if (telefono) mostrar(recibir(telefono, preguntar('Simular mensaje', 'Mensaje'), '', true));
}
