"""Замеры записей Web Audio. Оценка лада по распределению высот, темпа по атакам."""
from pathlib import Path
import re
import subprocess
import numpy as np

SR = 22050
ROOT = Path(__file__).resolve().parents[2]


def read(path):
    raw = subprocess.check_output(['ffmpeg', '-loglevel', 'error', '-i', str(path),
        '-ar', str(SR), '-ac', '1', '-f', 'f32le', '-'])
    return np.frombuffer(raw, '<f4')


def loudness(path):
    out = subprocess.run(['ffmpeg', '-nostats', '-i', str(path), '-af', 'ebur128=peak=true',
                          '-f', 'null', '-'], capture_output=True, text=True, check=True).stderr
    summary = out.split('Summary:')[-1]
    return re.search(r'I:\s+(-?[\d.]+)', summary)[1], re.search(r'Peak:\s+(-?[\d.]+)', summary)[1]


def pitch(x):
    frames = np.lib.stride_tricks.sliding_window_view(x, 8192)[::2048]
    mag = abs(np.fft.rfft(frames*np.hanning(8192), axis=-1))[:, :520]
    f = np.fft.rfftfreq(8192, 1/SR)[:520]
    keys = np.arange(48, 85)
    full = []
    for key in keys:
        freq = 440*2**((key-69)/12)
        full.append(mag[:, abs(f-freq) < freq*.025].max(axis=1))
    chroma = np.bincount(keys % 12, np.mean(full, axis=1))
    profiles = [[6.35,2.23,3.48,2.33,4.38,4.09,2.52,5.19,2.39,3.66,2.29,2.88],
                [6.33,2.68,3.52,5.38,2.60,3.53,2.54,4.75,3.98,2.69,3.34,3.17]]
    return max((np.corrcoef(chroma, np.roll(p, i))[0,1], k + mode)
               for i, k in enumerate('C C# D Eb E F F# G Ab A Bb B'.split())
               for p,mode in zip(profiles, ['','m']))[1]


def rhythm(x):
    frames = np.lib.stride_tricks.sliding_window_view(x, 512)[::100]
    mag = abs(np.fft.rfft(frames*np.hanning(512), axis=-1))**.65
    onset = np.maximum(0, np.diff(mag, axis=0)).sum(axis=1)
    onset -= onset.mean()
    # Спектр атак на доле и её подразделениях.
    spectrum = abs(np.fft.rfft(onset, 132300))
    grid = np.arange(1000, 1701)
    return grid[np.argmax(sum(spectrum[grid*i]/i**.5 for i in [1,2,4,8]))] / 10


def measure(path):
    x = read(path).astype('float64')
    f = np.fft.rfftfreq(len(x), 1 / SR)
    energy = abs(np.fft.rfft(x))**2
    low = energy[f < 300].sum()/energy.sum()
    phone = 10*np.log10(energy[f >= 150].sum()/energy.sum())
    lufs, peak = loudness(path)
    print(f'{path.stem:7} {len(x)/SR:.2f} с  {rhythm(x):5} BPM  {pitch(x):3}  '
          f'{lufs} LUFS  {peak} dBTP   <300 Гц {low:.1%}   срез 150 Гц {phone:.1f} дБ',flush=True)


if __name__ == '__main__':
    for file in sorted((ROOT / '.wow/music').glob('*.mp3')):
        measure(file)
