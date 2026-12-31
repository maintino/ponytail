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
| **Hoja de Google + Apps Script (elegida)** | Gratis, sin servidor; la hoja es a la vez base de datos y pantalla | Necesita un intermediario gratuito para hablar con Meta |
| Servidor propio + base de datos | Más control y capacidad | Hosting, mantenimiento y otra pantalla que construir |
| Bot de Telegram | Mensajes gratis y grupos sin tope de 8 | Negocios y repartidores tendrían que cambiar de aplicación |

## Políticas de WhatsApp y Meta: qué cambia en el diseño

Consultado el 31 de diciembre de 2026 a través de un buscador; las páginas de Meta
no se pudieron abrir directamente.

| Regla | Qué hace el sistema |
|---|---|
| Hace falta permiso de cada persona ([política](https://business.whatsapp.com/policy), [resumen](https://ominiflow.com/blog/whatsapp-business-messaging-policy)) | Columna `permiso` para anotar la fecha; nadie recibe ofertas sin escribir `activo` |
| Hay que respetar a quien pida no recibir más | Palabra `baja`: detiene todo al momento |
| Un bot necesita una salida clara a una persona | Las respuestas de ayuda incluyen el teléfono de `CONTACTO` |
| Fuera de las 24 h desde el último mensaje de la persona solo se usan plantillas aprobadas | El turno del repartidor dura 23 h y se renueva con `activo` |
| Desde enero de 2026 se prohíben los asistentes de IA de uso general; los bots de pedidos siguen permitidos ([resumen](https://www.alibabacloud.com/help/en/chatapp/use-cases/whatsapp-ai-policy-2026-guide)) | Bot de reglas fijas, sin IA |
| No se puede vender alcohol, tabaco ni medicinas ([Meta](https://developers.facebook.com/documentation/business-messaging/whatsapp/policy-enforcement-violations)) | Regla para los negocios: no pedir esos productos por aquí. El sistema no lo detecta |
| Grupos: máximo 8 personas y sin botones | Mensajes individuales, como ya estaba |

## Costo mensual

Mensajes por pedido: uno por repartidor avisado más 5. Se suman 2 por repartidor al
día (`activo` y `descanso`). 26 días, 1,000 mensajes gratis, US$0.0085 por mensaje
y 20 pesos por dólar.

| Escenario | Pedidos al mes | Mensajes | WhatsApp | Por pedido |
|---|---|---|---|---|
| Piloto: 5 pedidos al día, 3 repartidores | 130 | 1,196 | $33 | $0.26 |
| Mediano: 20 al día, 5 repartidores | 520 | 5,460 | $758 | $1.46 |
| Grande: 50 al día, 15 repartidores, 5 por zona | 1,300 | 13,780 | $2,173 | $1.67 |

Pesos mexicanos, sin IVA. Hoja de Google, Apps Script e intermediario: $0 en los tres
([Cloudflare](https://developers.cloudflare.com/workers/platform/limits), 100,000 peticiones gratis al día).

Sin confirmar: la tarifa de México sale de terceros
([1](https://teramont.net/es/blog/whatsapp-business-api-cobro-mensajes-servicio-2026),
[2](https://blog.mercately.com/es/nuevos-precios-whatsapp-api-octubre-2026.md)); si Meta suma IVA;
si exige tarjeta desde el primer mensaje. No incluye el chip o línea del número.

## Pasos

- [x] **1. Construir y probar sin WhatsApp.** Hoja, reglas, menú para la compu,
      simulador de mensajes y pruebas automáticas. No envía nada.
- [ ] **2. Prueba del dueño en su hoja.** Seguir `README.md`, cargar un negocio y dos
      repartidores inventados y simular pedidos.
- [x] **2b. Ajustes por políticas e intermediario.** `baja`, contacto humano, `permiso` y
      `intermediario.mjs`, que valida la firma de Meta y pide reintento si la hoja falla.
- [ ] **3. Número de prueba de Meta.** *Requiere autorización del dueño.* Cuentas gratuitas
      de Meta y Cloudflare; admite hasta 5 teléfonos registrados.
- [ ] **4. Piloto.** *Requiere autorización.* Número real, un negocio, dos o tres
      repartidores, dos semanas. Pedir permiso a cada persona antes de registrarla.
- [ ] **5. Crecer.** Más negocios y zonas. Aquí se decide, con datos del piloto, si
      hacen falta avisos de "nadie aceptó", cobro automático o reportes.

## Decidido

- El sistema lo usa la tienda y paga una mensualidad por tenerlo. El cliente le pide
  a la tienda como siempre; no le escribe al bot.
- El dueño es solo intermediario: no vende ni maneja el dinero de los pedidos.
- Cada tienda decide si la entrega de 40 a 50 pesos la paga el cliente o la tienda
  (`paga_entrega`), y debe aparecer en el ticket de la tienda. El bot se lo recuerda
  en cada pedido. El sistema solo registra la tarifa, no mueve dinero.
- Zona inicial: Santa Anita. Si un negocio quiere repartidores exclusivos, se le crea
  su propia zona.
- Un solo sistema y un solo número para todas las tiendas; cada una es un renglón en
  `Negocios` (propuesta técnica, no confirmada por el dueño).

## Decisiones del dueño

1. ¿De cuánto es la mensualidad? Se anota en la hoja; si un negocio no paga, se
   desmarca `activo` y ya no puede pedir.
2. ¿Qué número se usará? Conviene uno nuevo, no el personal.
3. Aviso de privacidad: se guardan nombres, teléfonos y direcciones de clientes.
   Hace falta tenerlo antes del piloto.
4. Consulta laboral: la ley mexicana regula desde 2025 el trabajo de repartidores en
   plataformas digitales. Preguntar a un abogado o contador si aplica aquí, antes del piloto.
