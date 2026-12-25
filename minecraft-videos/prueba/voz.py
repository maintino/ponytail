"""PRUEBA desechable: genera voz, efectos y tiempos. Uso: python voz.py es|en CARPETA_MODELOS SALIDA"""
import json, sys
import numpy as np, soundfile as sf
lang, models, out = sys.argv[1:]
SR = 44100
GUION = {
    "es": ["¿Y si cavas hasta el centro de la Tierra?",
           "El hoyo más profundo del mundo llega a doce kilómetros.",
           "¡Y te faltarían más de seis mil!"],
    "en": ["What if you dug to the center of the Earth?",
           "The deepest hole ever made goes over seven miles down.",
           "You'd still have almost four thousand to go!"],
}[lang]

if lang == "es":
    from piper import PiperVoice
    v = PiperVoice.load(f"{models}/es_MX-claude-high.onnx")
    def decir(t):
        c = list(v.synthesize(t))
        return np.concatenate([x.audio_float_array for x in c]), c[0].sample_rate
else:
    from kokoro_onnx import Kokoro
    v = Kokoro(f"{models}/kokoro-v1.0.onnx", f"{models}/voices-v1.0.bin")
    def decir(t): return v.create(t, voice="am_puck", speed=1.0, lang="en-us")

t, beats, words, pistas = 0.12, [], [], []
for frase in GUION:
    a, sr = decir(frase)
    on = np.flatnonzero(np.abs(a) > 0.01)
    a = a[on[0]:on[-1] + 1]
    a = np.interp(np.arange(0, len(a), sr / SR), np.arange(len(a)), a)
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
