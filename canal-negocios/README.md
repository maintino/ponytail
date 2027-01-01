# Canal de negocios

Un canal con dos ofertas: plantillas de Excel listas y Excel a la medida para empresas.
Cada video resuelve un problema de negocio y cierra con las dos. Nada de esto está publicado.

## Perfil
- **Nombre:** Negocio en Orden (elegido). Falta revisar que esté libre en TikTok, YouTube, Instagram y Facebook.
- **Bio:** Tu negocio en orden con Excel. Plantillas listas para usar y sistemas a la medida para empresas.
- **Precio:** $149 MXN cada plantilla. Excel a la medida: se cotiza.
- **Enlace:** la página de venta, con un botón para las plantillas y otro para pedir uno a la medida.
- **Canal aparte** del de Minecraft: son públicos distintos.

## Qué vende cada video
| Video | Plantilla | Servicio para empresas |
|---|---|---|
| ¿Cuánto le toca a cada vendedor? (hecho) | Comisiones de vendedores | Comisiones con tus propias reglas |
| Tu Excel te dice qué pedir (hecho) | Ventas e inventario | Inventario con tus productos ya cargados |
| ¿Cuánto te dejó lo que vendiste? (ganancia estimada, sin gastos ni impuestos) | Ventas e inventario | Tablero de ventas para el dueño |
| De la libreta al Excel | Las dos | Pasar tus datos y dejarlo funcionando |

Cada página de venta enlaza a la otra plantilla y al servicio a la medida.

## Texto para publicar el primer video
**Título:** ¿Cuánto le toca a cada vendedor? Comisiones en Excel

**Descripción:** Anotas la venta y cuándo te la pagaron; el Excel saca el porcentaje, el bono y el recibo de cada
vendedor. Plantilla lista en el enlace del perfil. ¿Tus reglas son diferentes? Escríbeme y te la armo a la medida.
#excel #negocios #ventas

## Texto para publicar el segundo video
**Título:** Tu Excel te dice qué pedir | Control de inventario

**Descripción:** Anotas cada venta, se descuenta de tu inventario y te avisa cuando un producto llega a su mínimo.
Plantilla de $149 en el enlace del perfil. ¿Tienes una empresa? Escríbeme y te la armo con tus productos ya cargados.
#excel #inventario #negocios

## Antes de publicar
- El enlace del perfil tiene que funcionar, porque el video lo menciona.
- La voz es generada por computadora: activa la etiqueta de contenido con IA si la plataforma la pide.
- Solo datos inventados, nunca archivos ni clientes de un empleo. Sin reseñas inventadas ni promesas de ganancias.

## Hacer otro video
Cada carpeta de `video/` trae lo que se dice (`guion.json`) y lo que se ve (`escenas.js`); `hacer.py` arma el MP4. La voz es sintética, hecha con
[Qwen3-TTS](https://huggingface.co/Qwen/Qwen3-TTS-12Hz-1.7B-Base) (Apache 2.0, permite uso comercial); `video/voz.wav` es la muestra que la mantiene igual.
Los Excel no se suben aquí: este repositorio es público.
