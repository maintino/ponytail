"""PRUEBA desechable: genera voz, efectos y tiempos. Uso: python voz.py MODELO_QWEN GRABACION.wav SALIDA"""
import json, sys
import numpy as np, soundfile as sf
from scipy.signal import resample_poly
lang, (modelo, ref, out) = "es", sys.argv[1:]
SR, SEMILLA = 44100, 1
GUION = ["¿Y si cavas hasta el centro de la Tierra?",
         "El hoyo más profundo del mundo llega a doce kilómetros.",
         "¡Y te faltarían más de seis mil!"]

REF = ("¿Sabías que debajo de tus pies hay un mundo entero que nadie ha visto? Hoy vamos a cavar más profundo que nunca. "
       "Primero encontraremos tierra, después piedra, y luego algo increíble.")  # lo que dice GRABACION
import torch
from qwen_tts import Qwen3TTSModel
torch.manual_seed(SEMILLA)
m = Qwen3TTSModel.from_pretrained(modelo, device_map="cpu", dtype=torch.bfloat16)
frases, sr = m.generate_voice_clone(text=GUION, language=["Spanish"] * len(GUION), ref_audio=ref, ref_text=REF)

t, beats, words, pistas = 0.12, [], [], []
for frase, a in zip(GUION, frases):
    on = np.flatnonzero(np.abs(a) > 0.01)
    a = a[on[0]:on[-1] + 1]
    a = resample_poly(a, SR, sr)
    dur = len(a) / SR
    beats.append(t if beats else 0.0)
    # shortcut: tiempos por número de letras, pasar a faster-whisper en frases largas
    ws = frase.split(); n = sum(len(w) + 2 for w in ws); p = t
    for w in ws:
        d = dur * (len(w) + 2) / n
        words.append({"w": w, "t": round(p, 3), "beat": len(beats) - 1}); p += d
    pistas.append((t, a)); t += dur + 0.22
total = t + 0.7

# golpes de pico: lentos al inicio, cada vez más rápidos hasta la escena de la Tierra
digs, p, fin = [], 0.15, beats[2] - 0.1
while p < fin:
    digs.append(round(p, 3)); p += 0.42 if p < beats[1] else max(0.085, 0.36 - (p - beats[1]) * 0.16)

mix = np.zeros(int(total * SR) + SR)
rng = np.random.default_rng(1)
def poner(t, a): i = int(t * SR); mix[i:i + len(a)] += a[:len(mix) - i]
for a0, a in pistas: poner(a0, a / np.abs(a).max() * 0.85)
for i, d in enumerate(digs):
    x = np.arange(int(0.09 * SR)) / SR
    ruido = np.convolve(rng.normal(size=len(x)), np.ones(9) / 9, "same")
    poner(d, (ruido * 0.5 + np.sin(2 * np.pi * (150 - i * 1.2) * x) * 0.5) * np.exp(-x * 55) * 0.3)
x = np.arange(int(0.6 * SR)) / SR
poner(beats[2] - 0.35, np.convolve(rng.normal(size=len(x)), np.ones(25) / 25, "same") * np.sin(np.pi * x / 0.6) ** 2 * 0.5)
mix = mix[:int(total * SR)]
sf.write(f"{out}/{lang}.wav", mix / max(1, np.abs(mix).max() / 0.95), SR)
json.dump({"lang": lang, "total": total, "beats": beats, "words": words, "digs": digs}, open(f"{out}/{lang}.json", "w"), ensure_ascii=False)
print(lang, round(total, 2), [round(b, 2) for b in beats], len(digs))
