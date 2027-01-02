#!/usr/bin/env python3
# 写真のカードの形（22.5秒）の音を作る。録音した音は使わず、計算だけで作る（静かな和音と、場面の変わり目の鈴のような音）。
# 使い方（tools/reel で）： python3 audio/src/make_photo.py
# 必要なもの：python3（numpy）、ffmpeg。出来上がり：audio/photo.m4a（-14 LUFS にそろえる）
import os, subprocess, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); OUT = os.path.join(os.path.dirname(HERE), 'photo.m4a')
SR = 48000; DUR = 22.5; N = int(SR * DUR); t = np.arange(N) / SR
L = np.zeros(N); R = np.zeros(N)
def hz(m): return 440.0 * 2 ** ((m - 69) / 12)
def add(sig, start, pan=0.0):
    i = int(start * SR); n = min(len(sig), N - i)
    if n <= 0: return
    a = (pan + 1) * np.pi / 4
    L[i:i + n] += sig[:n] * np.cos(a); R[i:i + n] += sig[:n] * np.sin(a)
def bell(m, dur=4.0, amp=0.5):      # 鈴のような音：基音と、少し外れた倍音を重ねて、ゆっくり消す
    x = np.arange(int(dur * SR)) / SR; f = hz(m)
    y = sum(a * np.sin(2 * np.pi * f * r * x) * np.exp(-x * d) for r, a, d in [(1, 1, 1.1), (2.0, .35, 1.8), (3.01, .18, 2.6), (4.2, .08, 3.5)])
    return amp * y * np.minimum(1, x / .004)
def pad(notes, start, dur, amp=0.09):   # 静かな和音：ゆっくり立ち上がり、ゆっくり消える
    x = np.arange(int(dur * SR)) / SR; env = np.minimum(1, x / 1.6) * np.minimum(1, (dur - x) / 1.8)
    for k, m in enumerate(notes):
        f = hz(m); y = (np.sin(2 * np.pi * f * x) + .5 * np.sin(2 * np.pi * f * 1.003 * x + k) + .18 * np.sin(2 * np.pi * 2 * f * x)) * (1 + .12 * np.sin(2 * np.pi * .23 * x + k))
        add(amp * env * y, start, pan=(-.5 + k / max(1, len(notes) - 1)) * .7)
def whoosh(start, dur=.55, amp=.05):    # カードをめくる所のかすかな風の音
    n = int(dur * SR); rng = np.random.default_rng(int(start * 100)); w = rng.standard_normal(n)
    k = np.ones(40) / 40; w = np.convolve(w, k, 'same'); add(amp * 6 * w * np.sin(np.pi * np.arange(n) / n) ** 2, start)
# 時間割（page/photo.js と同じ）：写真 0 ／ 話 3.0 ／ 一言 8.2 ／ カード 12.6 ／ めくる 14.7・16.7 ／ 呼びかけ 17.9
pad([50, 57, 62, 66], 0.0, 8.6)          # D
pad([47, 54, 62, 66], 8.0, 5.0)          # Bm
pad([43, 55, 62, 66, 69], 12.4, 5.8)     # G
pad([50, 57, 64, 66, 69], 17.7, 4.8)     # D（add9）
add(bell(74, amp=.32), 0.05, -.2)
for k, m in enumerate([66, 69, 74]): add(bell(m, amp=.26), 3.0 + .22 * k, -.3 + .3 * k)
for k, m in enumerate([66, 71, 74, 78]): add(bell(m, amp=.26), 8.2 + .2 * k, -.3 + .2 * k)
for k, m in enumerate([67, 71, 74, 79, 83]): add(bell(m, amp=.3), 12.6 + .16 * k, -.4 + .2 * k)   # カードになる所
add(bell(86, amp=.2), 13.7, .3)
whoosh(14.7); add(bell(78, amp=.2), 15.0, .2); whoosh(16.7); add(bell(81, amp=.2), 17.0, -.2)
for k, m in enumerate([62, 69, 76, 81]): add(bell(m, dur=4.5, amp=.28), 17.9 + .18 * k, -.3 + .2 * k)
y = np.stack([L, R], 1); y /= max(1e-9, np.abs(y).max()) / .7
k = int(1.6 * SR); y[-k:] *= np.linspace(1, 0, k)[:, None] ** 1.5
subprocess.run(['ffmpeg', '-y', '-v', 'error', '-f', 'f32le', '-ac', '2', '-ar', str(SR), '-i', '-', '-af', 'loudnorm=I=-14:TP=-1.5:LRA=11', '-ar', str(SR), '-c:a', 'aac', '-b:a', '192k', '-t', str(DUR), OUT], input=y.astype(np.float32).tobytes(), check=True)
print(OUT)
