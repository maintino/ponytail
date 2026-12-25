"""Uso: python limpia.py GRABACION REF.wav  - deja solo el micrófono que captó la voz más fuerte"""
import sys
import numpy as np, soundfile as sf
from scipy.signal import butter, resample_poly, sosfiltfilt
a, sr = sf.read(sys.argv[1], always_2d=True)
y = resample_poly(a[:int(11.2 * sr), np.argmax(a.std(0))], 24000, sr)
y = sosfiltfilt(butter(2, 70, "high", fs=24000, output="sos"), y)
sf.write(sys.argv[2], y / np.abs(y).max() * 0.9, 24000)
