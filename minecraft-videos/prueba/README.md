# Prueba desechable de estilo

Muestra de unos 8 segundos en español e inglés. No es la base del proyecto final.

1. `npm install` y `pip install piper-tts kokoro-onnx soundfile`
2. Descargar en una carpeta `MODELOS`: `es_MX-claude-high.onnx` y su `.json` (rhasspy/piper-voices), `kokoro-v1.0.onnx` y `voices-v1.0.bin` (thewh1teagle/kokoro-onnx).
3. `python voz.py es MODELOS SALIDA` y `node render.mjs es SALIDA` (igual con `en`). Requiere FFmpeg y Playwright con Chromium.

Licencias declaradas: voz mexicana y Kokoro, Apache 2.0. No usar la voz `en_US-ryan` de Piper: sus datos prohíben el uso comercial.
