# Estudio

Cada video es una carpeta en `videos/` con `guion.json` (lo que se dice y los títulos), `escenas.js` (lo que se ve) y `LEEME.md` (fuentes y texto para publicar).

## Preparar una vez
1. `npm install` y `pip install qwen-tts faster-whisper soundfile scipy`. Requiere FFmpeg y Playwright con Chromium.
2. Descargar `Qwen/Qwen3-TTS-12Hz-1.7B-Base` (Apache 2.0) en `MODELO`.
3. Extraer `assets/minecraft/textures` del `client.jar` oficial de Minecraft: esa es la carpeta `TEXTURAS`.
4. `python limpia.py GRABACION.wav REF.wav`: usa un solo micrófono. Mezclar los dos canales deja la voz hueca, y quitar el eco con filtros la vuelve robótica.

## Hacer un video
1. `python voz.py VIDEO MODELO REF.wav SALIDA`: solo regenera los bloques cuyo texto cambió.
2. `node render.mjs VIDEO TEXTURAS SKIN.png SALIDA 2,10,30`: capturas en esos segundos para revisar.
3. `node render.mjs VIDEO TEXTURAS SKIN.png SALIDA`: imagen completa.
4. `python mezcla.py SALIDA video.mp4`: voz, efectos y volumen final.

La skin es de 64x64 con brazos finos. No subir aquí los archivos de Minecraft, la skin ni la voz: este repositorio es público.
