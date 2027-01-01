"""python3 hacer.py VIDEO VOZ.onnx SALIDA [COMISIONES-EJEMPLO.xlsx]  (requiere piper-tts, openpyxl, FFmpeg y Playwright)"""
import json, subprocess, sys, wave
from pathlib import Path
from openpyxl import load_workbook
from piper_tts import PiperVoice

video, voz, sal = Path(sys.argv[1]).resolve(), sys.argv[2], Path(sys.argv[3])
aqui = Path(__file__).parent
sal.mkdir(parents=True, exist_ok=True)
datos = None
if len(sys.argv) > 4:
    wb = load_workbook(sys.argv[4], data_only=True)
    r, v, b = wb['Resumen'], wb['Ventas'], wb['Recibo']
    claves = 'nombre ventas pct comision meta avance bono total'.split()
    vend = [dict(zip(claves, (c.value for c in f))) for f in r['A12:H41'] if f[0].value]
    ventas = [dict(fecha=f[0].value.strftime('%d/%m/%Y'), vendedor=f[1].value, importe=f[3].value,
                   cobro=f[4].value.strftime('%d/%m/%Y') if f[4].value else '', aviso=f[5].value) for f in v['A5:F3004'] if f[0].value]
    i = next(i for i, x in enumerate(ventas) if x['aviso'] == 'Por cobrar')
    datos = dict(vendedores=vend, total=r['A7'].value, venta=ventas[0], pendiente=ventas[max(0, i - 2):i + 2], periodo=b['B5'].value)
    assert vend[0]['bono'], 'La escena 3 dice que el primer vendedor llegó a su meta'

PAUSA, t, bloques, audio = .35, 0, json.loads((video / 'guion.json').read_text()), b''
modelo = PiperVoice.load(voz)
for n, q in enumerate(bloques):
    with wave.open(str(sal / f'{n}.wav'), 'wb') as w:
        modelo.synthesize_wav(q['voz'], w)
    with wave.open(str(sal / f'{n}.wav')) as w:
        hz, crudo = w.getframerate(), w.readframes(w.getnframes())
    pausa = PAUSA if n < len(bloques) - 1 else 1.2
    q.update(ini=t, habla=len(crudo) / 2 / hz)
    t += q['habla'] + pausa
    q['fin'] = t
    audio += crudo + b'\0\0' * int(hz * pausa)
with wave.open(str(sal / 'voz.wav'), 'wb') as w:
    w.setnchannels(1); w.setsampwidth(2); w.setframerate(hz); w.writeframes(audio)
(sal / 'datos.json').write_text(json.dumps(dict(datos=datos, bloques=bloques)))
subprocess.run(['node', aqui / 'render.cjs', sal, video], check=True)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', sal / 'f%05d.jpg', '-i', sal / 'voz.wav', '-af', 'loudnorm=I=-14:TP=-1.5,aresample=44100',
                '-c:v', 'libx264', '-crf', '18', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', sal / 'video.mp4'], check=True)
print(round(t, 1), 'segundos')
