# Prueba desechable de estilo

Muestra de unos 9 segundos en español. No es la base del proyecto final.

1. `npm install` y `pip install piper-tts soundfile`
2. Descargar en una carpeta `MODELOS`: `es_MX-claude-high.onnx` y su `.json` (rhasspy/piper-voices, Apache 2.0).
3. Extraer `assets/minecraft/textures` del `client.jar` oficial de Minecraft: esa es la carpeta `TEXTURAS`.
4. `python voz.py MODELOS SALIDA` y `node render.mjs TEXTURAS SALIDA`. Requiere FFmpeg y Playwright con Chromium.

No subir al repositorio los archivos de Minecraft ni grabaciones de voz.
