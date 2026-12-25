"""Une imagen, voz y efectos. Uso: python mezcla.py SALIDA VIDEO.mp4"""
import json, subprocess, sys
import numpy as np, soundfile as sf

out, video = sys.argv[1:]
mix, SR = sf.read(f"{out}/voz.wav")
rng = np.random.default_rng(1)
x = lambda d: np.arange(int(d * SR)) / SR
def ruido(n, k): return np.convolve(rng.normal(size=n), np.ones(k) / k, "same") * k ** .5
def tono(f0, f1, t): return np.sin(2 * np.pi * np.cumsum(np.linspace(f0, f1, len(t))) / SR)
def efecto(tipo, i):
    if tipo == "pico": t = x(.12); return (ruido(len(t), 9) * .17 + np.sin(2 * np.pi * (150 - i % 40) * t) * .5) * np.exp(-t * 55) * .3
    if tipo == "metal": t = x(.35); return sum(np.sin(2 * np.pi * f * t) for f in (1870, 2790, 4130)) * np.exp(-t * 22) * .035 + ruido(len(t), 5) * np.exp(-t * 70) * .06
    if tipo == "paso": t = x(.5); return ruido(len(t), 24) * np.sin(np.pi * t / .5) ** 2 * .07
    t = x(.45); return tono(120, 42, t) * np.exp(-t * 9) * (.32 if tipo == "golpe" else .22)   # golpe y caida
for i, s in enumerate(json.load(open(f"{out}/sonidos.json"))):
    a, k = efecto(s["tipo"], i), max(0, int(s["t"] * SR))
    a = a[:len(mix) - k]; mix[k:k + len(a)] += a
sf.write(f"{out}/mezcla.wav", mix * min(1, .97 / np.abs(mix).max()), SR)
subprocess.run(["ffmpeg", "-y", "-loglevel", "error", "-i", f"{out}/mudo.mp4", "-i", f"{out}/mezcla.wav", "-c:v", "copy", "-c:a", "aac", "-b:a", "192k",
                "-af", "loudnorm=I=-14:TP=-1.5", "-ar", "48000", "-movflags", "+faststart", video], check=True)
