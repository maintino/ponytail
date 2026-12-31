# Reparto local por WhatsApp

Una hoja de Google que recibe pedidos y los reparte. El plan está en [PLAN.md](PLAN.md).
**De fábrica no envía nada:** todo lo que "saldría" se anota en la hoja `Mensajes`.

## Probarlo sin WhatsApp (unos minutos, gratis)

1. Crea una hoja en [sheets.new](https://sheets.new). No la compartas por enlace: tendrá datos de clientes.
2. Menú **Extensiones > Apps Script**. Borra lo que haya, pega [`Codigo.gs`](Codigo.gs) y guarda.
3. Recarga la hoja. En el menú nuevo **Reparto** elige **Preparar hojas** y acepta los permisos.
4. Llena, con datos inventados:
   - `Negocios`: `3300000001`, Tacos, Santa Anita, 45, 500, activo ✓, `paga_entrega`: cliente
   - `Repartidores`: `3300000011`, Luis, Santa Anita, autorizado ✓ (deja `disponible_desde` vacío)
5. Con **Reparto > Simular mensaje de WhatsApp**, en orden:

| Teléfono | Mensaje |
|---|---|
| 3300000011 | `activo` |
| 3300000001 | `pedido Las Flores: Ana, Hidalgo 5, 3300000099, cobrar 230` |
| 3300000011 | `acepto 1` |
| 3300000011 | `entregado 1` |

Si ya habías preparado las hojas con una versión anterior, agrega el título `paga_entrega` en la primera
columna vacía de `Negocios` y de `Pedidos`.

Cada paso muestra lo que habría recibido cada persona, y `Pedidos` se va llenando.

## Uso diario

- **Negocio:** `pedido COLONIA: datos`, `cancelar 12` y `baja`. Antes de aceptar, los repartidores solo ven la colonia.
- **Repartidor:** `activo` al empezar (dura 23 horas), `descanso` al terminar, `baja` para salirse, y los botones Acepto y Entregado.
- **Desde la compu:** menú **Reparto** para crear o cancelar pedidos. También puedes corregir las hojas a mano,
  pero eso no avisa a nadie. No cambies los títulos de las columnas; las tuyas agrégalas al final.
- **Pausar un negocio o repartidor:** quita la palomita `activo` o `autorizado`.
- **Quién paga la entrega:** lo decide cada tienda; escribe `cliente` o `tienda` en `paga_entrega`. El bot se lo
  recuerda a la tienda para que lo ponga en su ticket, y se lo dice al repartidor. Si paga el cliente, el
  "cobrar" del pedido debe ser el total del ticket, con la entrega incluida.
- **Permiso:** anota en `permiso` la fecha en que cada persona aceptó recibir mensajes.
- Un repartidor atiende la zona escrita en su fila, igual a la del negocio.

## Conectar WhatsApp

**No hacerlo sin autorización del dueño** (pasos 3 y 4 del plan). Requiere cuentas gratuitas de Meta para
desarrolladores y de Cloudflare. Nunca pongas claves en el código: este repositorio es público.

1. En Apps Script, **Configuración del proyecto > Propiedades del script**, agrega `CLAVE_WEBHOOK` (inventa una
   larga, solo letras y números), `TOKEN_WHATSAPP`, `ID_NUMERO` y `CONTACTO` (teléfono de una persona que
   atienda dudas; WhatsApp lo exige).
2. **Implementar > Nueva implementación > Aplicación web**. Ejecutar como: yo. Acceso: cualquier usuario.
3. En Cloudflare, crea un Worker, pega [`intermediario.mjs`](intermediario.mjs) y agrega tres secretos:
   - `URL_HOJA`: la URL terminada en `/exec` más `?clave=` y tu `CLAVE_WEBHOOK`
   - `SECRETO_APP`: el "App Secret" de tu app en Meta
   - `CLAVE_VERIFICACION`: otra clave inventada
4. En Meta, webhook: la URL del Worker. Token de verificación: `CLAVE_VERIFICACION`. Suscribe el campo `messages`.
5. Escribe desde un teléfono de prueba y confirma que aparece en `Mensajes`.
6. Solo entonces agrega en Apps Script la propiedad `ENVIO_REAL` con valor `si`. Para apagar los envíos, bórrala.

Si después cambias el código, publica una versión nueva en **Implementar > Gestionar implementaciones**.

## Pruebas

`node --test tests/reparto.test.js`
