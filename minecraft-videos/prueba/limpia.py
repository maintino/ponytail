"""Uso: python limpia.py GRABACION REF.wav  - un solo micrófono y menos eco de cuarto"""
import sys,numpy as np,soundfile as sf
from scipy.signal import resample_poly,butter,sosfiltfilt
from nara_wpe.wpe import wpe
from nara_wpe.utils import stft,istft
a,sr=sf.read(sys.argv[1]); assert sr==48000
a=resample_poly(a[:int(11.2*sr)],1,2,axis=0)
X=stft(a.T,512,128).transpose(2,0,1)
Z=wpe(X,taps=12,delay=3,iterations=4).transpose(1,2,0)
y=istft(Z,512,128)[int(np.argmax(a.std(0)))][:len(a)]
y=sosfiltfilt(butter(2,70,'high',fs=24000,output='sos'),y)
sf.write(sys.argv[2],y/np.abs(y).max()*.9,24000)
