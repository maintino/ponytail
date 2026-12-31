# Reparto local por WhatsApp

Una hoja de Google que recibe pedidos y los reparte. El plan está en [PLAN.md](PLAN.md).
**De fábrica no envía nada:** todo lo que "saldría" se anota en la hoja `Mensajes`.

## Probarlo sin WhatsApp (unos minutos, gratis)

1. Crea una hoja en [sheets.new](https://sheets.new). No la compartas por enlace: tendrá datos de clientes.
2. Menú **Extensiones > Apps Script**. Borra lo que haya, pega [`Codigo.gs`](Codigo.gs) y guarda.
3. Recarga la hoja. En el menú nuevo **Reparto** elige **Preparar hojas** y acepta los permisos.
4. Llena, con datos inventados:
   - `Negocios`: `3300000001`, Tacos, Centro, 45, 500, activo ✓
   - `Repartidores`: `3300000011`, Luis, Centro, autorizado ✓ (deja `disponible_desde` vacío)
5. Con **Reparto > Simular mensaje de WhatsApp**, en orden:

| Teléfono | Mensaje |
|---|---|
| 3300000011 | `activo` |
| 3300000001 | `pedido Las Flores: Ana, Hidalgo 5, 3300000099, cobrar 230` |
| 3300000011 | `acepto 1` |
| 3300000011 | `entregado 1` |

Cada paso muestra lo que habría recibido cada persona, y `Pedidos` se va llenando.

## Uso diario

- **Negocio:** `pedido COLONIA: datos` y `cancelar 12`. Antes de aceptar, los repartidores solo ven la colonia.
- **Repartidor:** `activo` al empezar (dura 23 horas), `descanso` al terminar, y los botones Acepto y Entregado.
- **Desde la compu:** menú **Reparto** para crear o cancelar pedidos. También puedes corregir las hojas a mano,
  pero eso no avisa a nadie. No cambies los títulos de las columnas; las tuyas agrégalas al final.
- **Pausar un negocio o repartidor:** quita la palomita `activo` o `autorizado`.
- Un repartidor atiende la zona escrita en su fila, igual a la del negocio.

## Conectar WhatsApp

**No hacerlo sin autorización del dueño** (pasos 3 y 4 del plan). Requiere una cuenta de Meta para desarrolladores.

1. En Apps Script, **Configuración del proyecto > Propiedades del script**, agrega `CLAVE_WEBHOOK` (inventa una
   larga, solo letras y números), `TOKEN_WHATSAPP` e `ID_NUMERO`. Nunca las pongas en el código: este repositorio es público.
2. **Implementar > Nueva implementación > Aplicación web**. Ejecutar como: yo. Acceso: cualquier usuario.
3. En Meta, webhook: la URL terminada en `/exec` más `?clave=` y tu clave. Token de verificación: la misma clave.
   Suscribe el campo `messages`.
4. Escribe desde un teléfono de prueba y confirma que aparece en `Mensajes`. Si Meta rechaza la URL, ver el paso 3 del plan.
5. Solo entonces agrega la propiedad `ENVIO_REAL` con valor `si`. Para apagar los envíos, bórrala.

Si después cambias el código, publica una versión nueva en **Implementar > Gestionar implementaciones**.

## Pruebas

`node --test tests/reparto.test.js`
