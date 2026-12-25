"""Voz clonada y tiempos. Uso: python voz.py VIDEO MODELO REF.wav SALIDA

Cada bloque del guion se genera de corrido y se transcribe para comprobarlo y sincronizar los subtítulos.
"""
import difflib, json, os, re, sys, unicodedata
import numpy as np, soundfile as sf
from scipy.signal import resample_poly

SR = 44100
REF = ("¿Sabías que debajo de tus pies hay un mundo entero que nadie ha visto? Hoy vamos a cavar más profundo que nunca. "
       "Primero encontraremos tierra, después piedra, y luego algo increíble.")  # lo que dice REF.wav
NUM = {"66": "sesenta y seis", "12": "doce", "20": "veinte", "1": "uno", "2900": "dos mil novecientos", "38": "treinta y ocho",
       "4": "cuatro", "3": "tres"}

def normal(p):
    p = unicodedata.normalize("NFD", p.lower())
    return re.sub(r"[^a-zñ0-9]", "", "".join(c for c in p if not unicodedata.combining(c))).replace("v", "b")

def alinear(guion, oido, dur):
    """Tiempo de inicio de cada palabra del guion según lo transcrito, y parecido entre ambos (0 a 1)."""
    o = []
    for w, t0, t1 in oido:
        n = re.sub(r"\D", "", w)
        ps = NUM.get(n, w).split() if n else [w]
        if "%" in w: ps += ["por", "ciento"]
        if "km" in w.lower(): ps = [p for p in ps if p != w] + ["kilómetros"]
        o += [(normal(p), t0 + (t1 - t0) * i / len(ps)) for i, p in enumerate(ps) if normal(p)]
    g = [normal(w) for w in guion]
    m = difflib.SequenceMatcher(None, g, [x[0] for x in o], autojunk=False)
    x, y = [], []
    for b in m.get_matching_blocks():
        for k in range(b.size):
            x.append(b.a + k); y.append(o[b.b + k][1])
    if not x:
        return [dur * i / len(g) for i in range(len(g))], 0.0
    return list(np.maximum.accumulate(np.interp(range(len(g)), [-1e-3 if x[0] else -1] + x + [len(g)], [0] + y + [dur]))), m.ratio()

def main(video, modelo, ref, out):
    import torch
    from faster_whisper import WhisperModel
    from qwen_tts import Qwen3TTSModel
    guion = json.load(open(f"{video}/guion.json"))
    tts, stt = Qwen3TTSModel.from_pretrained(modelo, device_map="cpu", dtype=torch.bfloat16), WhisperModel("small", compute_type="int8")
    voz = tts.create_voice_clone_prompt(ref_audio=ref, ref_text=REF)
    os.makedirs(f"{out}/voz", exist_ok=True)
    pistas, bloques, palabras, t = [], [], [], 0.1
    for b in guion:
        texto, f = " ".join(b["di"]), f"{out}/voz/{b['id']}"
        if not (os.path.exists(f + ".json") and json.load(open(f + ".json"))["texto"] == texto):
            mejor = None
            for semilla in (2, 1, 3, 4):
                torch.manual_seed(semilla)
                a, sr = tts.generate_voice_clone(text=texto, language="Spanish", voice_clone_prompt=voz)
                a = a[0]
                on = np.flatnonzero(np.abs(a) > 0.012)
                a = a[max(0, on[0] - 480):on[-1] + 1200]
                s, _ = stt.transcribe(resample_poly(a, 2, 3).astype("float32"), language="es", word_timestamps=True)
                ws, r = alinear(texto.split(), [(w.word, w.start, w.end) for x in s for w in x.words], len(a) / sr)
                print(b["id"], "toma", semilla, f"parecido {r:.2f}, {len(a) / sr:.1f} s", flush=True)
                if mejor is None or r > mejor[0]: mejor = (r, a, ws)
                if r > 0.93: break
            sf.write(f + ".wav", mejor[1], sr)
            json.dump({"texto": texto, "t": [float(x) for x in mejor[2]], "parecido": mejor[0]}, open(f + ".json", "w"))
        a, sr = sf.read(f + ".wav"); ws = json.load(open(f + ".json"))["t"]
        a = resample_poly(a, SR, sr)
        n0, cortes = len(palabras), []
        for i, d in enumerate(b["di"]):
            cortes.append(round(t + ws[len(palabras) - n0], 3))
            for w in d.split():
                palabras.append({"w": w, "t": round(t + ws[len(palabras) - n0], 3), "b": b["id"], "f": i})
        bloques.append({"id": b["id"], "t": round(t, 3), "frases": cortes})
        pistas.append((t, a)); t += len(a) / SR + 0.28
    total = t + 0.25
    bloques[0]["t"] = 0.0
    for a, b in zip(bloques, bloques[1:] + [{"t": total}]): a["fin"] = b["t"]
    mix = np.zeros(int(total * SR) + SR)
    def poner(t, a):
        i = int(t * SR); mix[i:i + len(a)] += a[:len(mix) - i]
    rms = np.median([a[np.abs(a) > .02].std() for _, a in pistas])
    for t0, a in pistas: poner(t0, a * rms / a[np.abs(a) > .02].std())
    mix *= 0.8 / np.abs(mix).max()
    json.dump({"total": total, "bloques": bloques, "palabras": palabras}, open(f"{out}/tiempos.json", "w"), ensure_ascii=False)
    sf.write(f"{out}/voz.wav", mix[:int(total * SR)], SR)
    print("total", round(total, 2), [(b["id"], b["t"]) for b in bloques])

if __name__ == "__main__":
    if sys.argv[1:] == ["--prueba"]:
        t, r = alinear("a cavar doce kilómetros ya".split(), [("a", 0, .1), ("cabar", .1, .5), ("12", .5, .8), ("kilómetros", .8, 1.4)], 2)
        assert r > .85 and np.allclose(t[:4], [0, .1, .5, .8]) and t[3] < t[4] < 2
        t, r = alinear("más de sesenta y seis".split(), [("de", .3, .4), ("66", .4, 1)], 1)
        assert len(t) == 5 and t == sorted(t) and abs(t[2] - .4) < 1e-6
        t, r = alinear("el uno por ciento del".split(), [("el", 0, .1), ("1%", .1, .7), ("del", .7, 1)], 1)
        assert r == 1 and t[4] == .7
        print("bien")
    else: main(*sys.argv[1:])
