"""python3 hacer.py VIDEO MODELO SALIDA [COMISIONES-EJEMPLO.xlsx]  (requiere qwen-tts, openpyxl, FFmpeg y Playwright)"""
import json, subprocess, sys, wave
from pathlib import Path
from openpyxl import load_workbook
import soundfile as sf
import torch
from qwen_tts import Qwen3TTSModel

video, modelo, sal = Path(sys.argv[1]).resolve(), sys.argv[2], Path(sys.argv[3])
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
torch.manual_seed(7)
tts = Qwen3TTSModel.from_pretrained(modelo, device_map='cpu', dtype=torch.bfloat16)
# voz.wav es la voz del canal (sintética): clonarla mantiene el mismo timbre en todas las escenas
REF = '¿Cuánto le toca a cada vendedor este mes? Este Excel ya lo calculó. Solo anotas la venta, quién la hizo y cuándo te la pagaron.'
voces, hz = tts.generate_voice_clone(text=[q['voz'] for q in bloques], language=['Spanish'] * len(bloques), ref_audio=str(aqui / 'voz.wav'), ref_text=REF)
for n, (q, onda) in enumerate(zip(bloques, voces)):
    suena = abs(onda) > .015
    onda = onda[max(0, suena.argmax() - hz // 20):len(onda) - max(0, suena[::-1].argmax() - hz // 10)]   # sin silencios en las orillas
    sf.write(sal / f'{n}.wav', onda, hz, subtype='PCM_16')
    with wave.open(str(sal / f'{n}.wav')) as w:
        crudo = w.readframes(w.getnframes())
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
