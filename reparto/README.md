# Reparto local por WhatsApp y Telegram

La tienda pide por WhatsApp, los repartidores aceptan en un grupo de Telegram y todo queda en una hoja de Google. El plan está en [PLAN.md](PLAN.md).
**De fábrica no envía nada:** todo lo que "saldría" se anota en la hoja `Mensajes`.

## Probarlo sin conectar nada (unos minutos, gratis)

1. Crea una hoja en [sheets.new](https://sheets.new). No la compartas por enlace: tendrá datos de clientes.
2. Menú **Extensiones > Apps Script**. Borra lo que haya, pega [`Codigo.gs`](Codigo.gs) y guarda.
3. Recarga la hoja. En el menú nuevo **Reparto** elige **Preparar hojas** y acepta los permisos.
4. Llena, con datos inventados:
   - `Zonas`: Santa Anita, grupo `-1`
   - `Negocios`: `3300000001`, Tacos, Santa Anita, tarifa 45, paga cliente, mensualidad 500, activo ✓
   - `Repartidores`: `3300000011`, Luis, Santa Anita, Telegram `111`, autorizado ✓
5. Con **Reparto > Simular mensaje**, en orden:

| Quién escribe | Mensaje |
|---|---|
| 3300000001 | `pedido Las Flores: Ana, Hidalgo 5, 3300000099, cobrar 275` |
| 111 | `acepto 1` |
| 111 | `entregado 1` |

Si ya habías preparado las hojas con una versión anterior, empieza con una hoja de Google nueva: cambiaron las columnas.

Cada paso muestra lo que habría recibido cada persona, y `Pedidos` se va llenando.

## Uso diario

- **Negocio:** `pedido COLONIA: datos`, `cancelar 12` y `baja`. Antes de aceptar, los repartidores solo ven la colonia.
- **Repartidor:** en el grupo de Telegram toca **Acepto**; la dirección le llega por privado, con el botón **Entregado**.
  Si no trabaja, silencia el grupo.
- La tienda recibe dos avisos por pedido: registrado y quién va. La entrega queda en la hoja `Pedidos`.
- **Desde la compu:** menú **Reparto** para crear o cancelar pedidos. También puedes corregir las hojas a mano,
  pero eso no avisa a nadie. No cambies los títulos de las columnas; las tuyas agrégalas al final.
- **Pausar un negocio o repartidor:** quita la palomita `activo` o `autorizado`.
- **Quién paga la entrega:** lo decide cada tienda; escribe `cliente` o `tienda` en `paga_entrega`. El bot se lo
  recuerda a la tienda para que lo ponga en su ticket, y se lo dice al repartidor. Si paga el cliente, el
  "cobrar" del pedido debe ser el total del ticket, con la entrega incluida.
- **Permiso:** anota en `permiso` la fecha en que cada persona aceptó recibir mensajes.
- Un repartidor atiende la zona escrita en su fila, igual a la del negocio. Cada zona tiene su grupo en `Zonas`.

## Conectar WhatsApp

**No hacerlo sin autorización del dueño** (pasos 3 y 4 del plan). Requiere cuentas gratuitas de Meta para
desarrolladores y de Cloudflare. Nunca pongas claves en el código: este repositorio es público.

1. En Apps Script, **Configuración del proyecto > Propiedades del script**, agrega `CLAVE_WEBHOOK` (inventa una
   larga, solo letras y números), `TOKEN_WHATSAPP`, `ID_NUMERO` y `CONTACTO` (teléfono de una persona que
   atienda dudas; WhatsApp lo exige).
   El token que Meta muestra primero es temporal y deja de servir pronto. Para el piloto genera uno de
   **usuario del sistema** ([guía de Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/access-tokens)).
2. **Implementar > Nueva implementación > Aplicación web**. Ejecutar como: yo. Acceso: cualquier usuario.
3. En Cloudflare, crea un Worker, pega [`intermediario.mjs`](intermediario.mjs) y agrega cuatro secretos:
   - `URL_HOJA`: la URL terminada en `/exec` más `?clave=` y tu `CLAVE_WEBHOOK`
   - `SECRETO_APP`: el "App Secret" de tu app en Meta
   - `CLAVE_VERIFICACION` y `CLAVE_TELEGRAM`: otras dos claves inventadas, solo letras y números
4. En Meta, webhook: la URL del Worker. Token de verificación: `CLAVE_VERIFICACION`. Suscribe el campo `messages`.
5. Escribe desde un teléfono de prueba y confirma que aparece en `Mensajes`.
6. Conecta Telegram (abajo).
7. Solo entonces agrega en Apps Script la propiedad `ENVIO_REAL` con valor `si`. Para apagar los envíos, bórrala.

## Conectar Telegram

**También requiere autorización del dueño.** Es gratis. Haz antes los pasos 1 a 3 de WhatsApp.

1. En Telegram, háblale a **@BotFather**, escribe `/newbot` y copia el token. Es una contraseña: no lo compartas.
2. En las propiedades del script agrega `TOKEN_TELEGRAM`, `CLAVE_TELEGRAM` (la misma del Worker) y
   `URL_INTERMEDIARIO` (la dirección del Worker, sin diagonal al final).
3. **Reparto > Conectar Telegram**. Debe decir "aceptado".
4. Crea el grupo de la zona, agrega al bot y escribe `/id`. La respuesta sale cuando `ENVIO_REAL` es `si`; antes,
   el número aparece en `Mensajes`. Cópialo en `Zonas`, con el signo menos.
5. Cada repartidor abre un chat privado con el bot y escribe `/start`. Copia su número en `Repartidores`. Sin ese
   chat, el bot no puede mandarle la dirección.

Si el grupo deja de recibir pedidos, revisa `Mensajes`: Telegram a veces le cambia el número a un grupo. Pide `/id` otra vez.
Un grupo admite unos [20 mensajes del bot por minuto](https://core.telegram.org/bots/faq).

Si después cambias el código, publica una versión nueva en **Implementar > Gestionar implementaciones**.

## Pruebas

`node --test tests/reparto.test.js`
