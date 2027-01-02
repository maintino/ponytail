"""python3 hacer.py VIDEO MODELO SALIDA [COMISIONES-EJEMPLO.xlsx]  (requiere qwen-tts, faster-whisper, openpyxl, FFmpeg y Playwright)
Si SALIDA ya tiene las voces (0.wav, 1.wav...), las reutiliza: bórralas al cambiar el guion."""
import difflib, json, re, subprocess, sys, unicodedata
from pathlib import Path
import numpy as np
import soundfile as sf
from faster_whisper import WhisperModel
from openpyxl import load_workbook

video, modelo, sal = Path(sys.argv[1]).resolve(), sys.argv[2], Path(sys.argv[3])
aqui = Path(__file__).resolve().parent
sal.mkdir(parents=True, exist_ok=True)
bloques, HZ, VELOCIDAD = json.loads((video / 'guion.json').read_text()), 24000, 1.1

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
    assert vend[0]['bono'], 'El guion dice que el primer vendedor llegó a su meta'

if not all((sal / f'{n}.wav').exists() for n in range(len(bloques))):
    import torch
    from qwen_tts import Qwen3TTSModel
    torch.manual_seed(7)
    tts = Qwen3TTSModel.from_pretrained(modelo, device_map='cpu', dtype=torch.bfloat16)
    # voz.wav es la voz del canal (sintética): clonarla mantiene el mismo timbre en todas las escenas
    REF = '¿Cuánto le toca a cada vendedor este mes? Este Excel ya lo calculó. Solo anotas la venta, quién la hizo y cuándo te la pagaron.'
    voces, hz = tts.generate_voice_clone(text=[q['voz'] for q in bloques], language=['Spanish'] * len(bloques), ref_audio=str(aqui / 'voz.wav'), ref_text=REF)
    for n, onda in enumerate(voces):
        sf.write(sal / f'{n}.wav', onda, hz, subtype='PCM_16')

limpia = lambda s: re.sub(r'[^a-z0-9]', '', unicodedata.normalize('NFD', s).lower())
oido, t, pista = WhisperModel('small', compute_type='int8'), 0, []
for n, q in enumerate(bloques):
    # más ágil y sin silencios en las orillas
    subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-i', sal / f'{n}.wav', '-af', f'atempo={VELOCIDAD}', '-ar', str(HZ), sal / 'x.wav'], check=True)
    onda = sf.read(sal / 'x.wav')[0]
    suena = np.flatnonzero(abs(onda) > .015)
    onda = onda[max(0, suena[0] - HZ // 50):suena[-1] + HZ // 12]
    # segundo en que empieza cada palabra: las reconocidas dan el tiempo, las demás se reparten entre ellas
    oir = np.interp(np.arange(0, len(onda), HZ / 16000), range(len(onda)), onda).astype('float32')
    dichas = [w for s in oido.transcribe(oir, language='es', word_timestamps=True)[0] for w in s.words]
    palabras = q['voz'].split()
    ancla = {0: 0.0, len(palabras): len(onda) / HZ}
    for m in difflib.SequenceMatcher(None, [limpia(p) for p in palabras], [limpia(w.word) for w in dichas], False).get_matching_blocks():
        ancla.update({m.a + k: dichas[m.b + k].start for k in range(m.size)})
    print(f'escena {n + 1}: {len(ancla) - 1} de {len(palabras)} palabras ubicadas')
    q['palabras'] = list(zip(palabras, np.interp(range(len(palabras)), sorted(ancla), [ancla[k] for k in sorted(ancla)]).tolist()))
    onda = np.append(onda, np.zeros(int(HZ * (.12 if n < len(bloques) - 1 else 1))))
    q['ini'], q['fin'] = t, t + len(onda) / HZ
    t = q['fin']
    pista.append(onda)
(sal / 'datos.json').write_text(json.dumps(dict(datos=datos, bloques=bloques)))
subprocess.run(['node', aqui / 'render.cjs', sal, video], check=True)

# efectos: un barrido en cada cambio de escena, un toque en cada golpe y una campana en el precio
pista = np.concatenate(pista)
pista *= .7 / abs(pista).max()
def pon(onda, s):
    i = max(0, int(s * HZ)); onda = onda[:len(pista) - i]; pista[i:i + len(onda)] += onda
x = np.arange(int(HZ * .35)) / HZ
ruido = np.convolve(np.random.default_rng(1).normal(size=len(x)), np.ones(12) / 12, 'same')
barrido = .16 * ruido * np.sin(np.pi * x / .35) ** 2
toque = .13 * np.sin(2 * np.pi * (420 * x + 60 * (1 - np.exp(-x * 40)))) * np.exp(-x * 38)
y = np.arange(int(HZ * .9)) / HZ
campana = .1 * (np.sin(2 * np.pi * 1318 * y) + .6 * np.sin(2 * np.pi * 1976 * y)) * np.exp(-y * 6)
golpes = json.loads((sal / 'golpes.json').read_text())
for n, g in enumerate(golpes):
    if n: pon(barrido, bloques[n]['ini'] - .12)
    for k, s in enumerate(g): pon(campana if n == len(golpes) - 1 and k == 1 else toque, s)
sf.write(sal / 'audio.wav', pista, HZ)
subprocess.run(['ffmpeg', '-y', '-loglevel', 'error', '-framerate', '30', '-i', sal / 'f%05d.jpg', '-i', sal / 'audio.wav', '-af', 'loudnorm=I=-14:TP=-1.5,aresample=44100',
                '-c:v', 'libx264', '-crf', '19', '-pix_fmt', 'yuv420p', '-c:a', 'aac', '-b:a', '160k', '-shortest', '-movflags', '+faststart', sal / 'video.mp4'], check=True)
print(round(t, 1), 'segundos')
