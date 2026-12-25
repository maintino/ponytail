# Prueba desechable de estilo

Muestra de unos 8 segundos en español. No es la base del proyecto final.

1. `npm install` y `pip install qwen-tts soundfile`
2. Descargar `Qwen/Qwen3-TTS-12Hz-1.7B-Base` (Apache 2.0) en `MODELO`.
3. Extraer `assets/minecraft/textures` del `client.jar` oficial de Minecraft: esa es la carpeta `TEXTURAS`.
4. Poner la skin (64x64, brazos finos) en `SALIDA/personaje.png`.
5. `python limpia.py GRABACION.wav REF.wav`: usa un solo micrófono. Mezclar los dos canales deja la voz hueca, y quitar el eco con filtros la vuelve robótica.
6. `python voz.py MODELO REF.wav SALIDA` y `node render.mjs TEXTURAS SALIDA`. Requiere FFmpeg y Playwright con Chromium.

No subir aquí los archivos de Minecraft, la skin ni la grabación de voz: este repositorio es público.
