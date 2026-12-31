# Plan: reparto para negocios locales de Santa Anita, Jalisco

Cada negocio tiene su zona y sus repartidores conocidos. El negocio pide por
WhatsApp, el primer repartidor que acepta se queda el pedido y todo queda en una
hoja de Google que el dueño ve y maneja desde la computadora.

**Cobro:** costo fijo por entrega (40 a 50 pesos), sin comisión. Al negocio solo
se le cobra una mensualidad.

## Cómo funciona

```
Negocio                      Hoja en la nube              Repartidores de la zona
"pedido Centro: Ana, ..." -> guarda el pedido #12   ->    "#12 a Centro, $45" [Acepto]
"Luis va por el #12"      <- el primero se lo queda <-    toca [Acepto]
                             solo a Luis            ->    dirección y teléfono [Entregado]
"#12 entregado"           <- registra la hora       <-    toca [Entregado]
```

## Un cambio a la idea original: sin grupo de WhatsApp

El bot no escribe en el grupo; le escribe a cada repartidor por separado, con un botón.

- La función oficial de grupos admite máximo 8 personas, exige una cuenta
  "Official Business Account" y no permite botones ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/groups/)).
- Los bots no oficiales que sí entran a grupos arriesgan el bloqueo del número.
- De paso, la dirección del cliente solo la ve quien aceptó.

## Opciones consideradas

| Opción | A favor | En contra |
|---|---|---|
| **Hoja de Google + Apps Script (elegida)** | Gratis, sin servidor; la hoja es a la vez base de datos y pantalla | No puede comprobar la firma de Meta; se protege con una clave en la dirección |
| Servidor propio + base de datos | Más control y capacidad | Hosting, mantenimiento y otra pantalla que construir |
| Bot de Telegram | Mensajes gratis y grupos sin tope de 8 | Negocios y repartidores tendrían que cambiar de aplicación |

## Costos (investigado en diciembre de 2026, confirmar antes de conectar)

- Hoja y Apps Script: gratis.
- WhatsApp: desde el 1 de octubre de 2026 las respuestas del bot ya no son todas
  gratis. Varias fuentes, ninguna de Meta, coinciden en 1,000 mensajes gratis al mes
  por número y después unos US$0.0085 cada uno en México
  ([1](https://sendpulse.com/blog/whatsapp-service-message-pricing),
  [2](https://www.calypso.so/whatsapp-api-pricing/mexico)).
- Cada pedido usa unos 5 mensajes más uno por repartidor disponible. Con 5
  repartidores son 10: alcanza para unos 100 pedidos gratis al mes, y después
  cada pedido costaría cerca de US$0.09.

## Pasos

- [ ] **1. Construir y probar sin WhatsApp.** Hoja, reglas, menú para la compu,
      simulador de mensajes y pruebas automáticas. No envía nada.
- [ ] **2. Prueba del dueño en su hoja.** Seguir `README.md`, cargar un negocio y dos
      repartidores inventados y simular pedidos.
- [ ] **3. Número de prueba de Meta.** *Requiere autorización del dueño.* Confirmar
      primero que Meta acepta la dirección de Apps Script: responde con una
      redirección y no está comprobado que Meta la siga. Si no la acepta, poner un
      intermediario gratuito (por ejemplo, Cloudflare Workers).
- [ ] **4. Piloto.** *Requiere autorización.* Número real, un negocio, dos o tres
      repartidores, dos semanas. Pedir permiso a cada persona antes de registrarla.
- [ ] **5. Crecer.** Más negocios y zonas. Aquí se decide, con datos del piloto, si
      hacen falta avisos de "nadie aceptó", cobro automático o reportes.

## Decisiones del dueño

1. ¿Quién paga los 40 a 50 pesos? Se supuso: el cliente final, directo al
   repartidor. El sistema solo registra la tarifa, no mueve dinero.
2. ¿De cuánto es la mensualidad? Se anota en la hoja; si un negocio no paga, se
   desmarca `activo` y ya no puede pedir.
3. ¿Qué zonas hay? Si un negocio quiere repartidores exclusivos, se le crea su
   propia zona.
4. ¿Qué número se usará? Conviene uno nuevo, no el personal.
5. Aviso de privacidad: se guardan nombres, teléfonos y direcciones de clientes.
   Hace falta tenerlo antes del piloto.
