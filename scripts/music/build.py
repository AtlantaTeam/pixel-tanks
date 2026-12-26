"""Синтезирует четыре замкнутые дорожки без входных записей. Python, numpy, ffmpeg."""

import json
from pathlib import Path
import subprocess
import sys
import numpy as np
from score import BASS, CHORDS, SONGS, notes

ROOT = Path(__file__).resolve().parents[2]
CATALOG = json.loads((ROOT / 'src/shared/lib/audio/catalog.json').read_text())
SR = 44100
TAU = np.pi * 2
PAD = round(.08 * SR)
sin, exp = np.sin, np.exp


def hz(note):
    return 440 * 2 ** ((note - 69) / 12)


def clock(seconds):
    return np.arange(round(seconds * SR)) / SR


def gate(t, attack=.002, release=.01):
    return np.minimum(1, t / attack) * np.minimum(1, (t[-1] - t) / release)


def band(x, lo, hi):
    f = np.fft.rfftfreq(len(x), 1 / SR)
    return np.fft.irfft(np.fft.rfft(x) * (1 - exp(-(f / lo)**2)) * exp(-(f / hi)**2), len(x))


def mix(bus, when, voice, level=1):
    start = round(when * SR) % len(bus)
    split = min(len(voice), len(bus) - start)
    bus[start:start + split] += voice[:split] * level
    if split < len(voice):
        bus[:len(voice) - split] += voice[split:] * level


def drum_kit(rng, name):
    steel = name == 'steel'
    t = clock(.46)
    base = dict(hope=54, acid=51, desert=49, night=47, steel=42, party=56)[name]
    ph = TAU * (t * base + 3.8 * (1 - exp(-43 * t)) + .45 * (1 - exp(-230 * t)))
    kick = np.tanh((2.9 if steel else 1.8) * (sin(ph) + .13 * sin(2 * ph)) * exp(-11 * t))
    kick += band(rng.normal(size=len(t)), 1500, 8000) * exp(-340 * t) * .5
    noise = rng.normal(size=len(t))
    hat = band(noise, 5500, 14000)
    clap = band(noise, 700, 5800) * (.35 * exp(-20*t) + .65 * exp(-110*(t % .011)) * (t < .033))
    clap += sin(TAU * (178*t + .63*(1-exp(-60*t)))) * exp(-32*t) * .42
    tom = sin(TAU * (112*t + 1.8*(1-exp(-48*t)))) * exp(-18*t) + .4*noise*exp(-190*t)
    metal = sum(sin(TAU*f*t) for f in [387, 799, 1198, 1771, 2875, 4146]) / 5
    env = gate(t, .0007, .05)
    return [v * env for v in (kick, hat*exp(-58*t), hat*exp(-16*t), clap, tom, metal*exp(-13*t))]


def percussion(rng, name, bus, step, swing):
    k, h, o, sn, tom, ring = drum_kit(rng, name)
    for bar in range(8):
        if name == 'night':
            kicks, snares = [0, 7, 10] if bar % 2 == 0 else [0, 5, 13], [8]
        elif name == 'desert':
            kicks, snares = [0, 6, 8, 13], [4, 12]
        elif name == 'steel':
            kicks, snares = [0, 3, 6, 10, 12], [8, 14] if bar % 2 else [8]
        else:
            kicks, snares = [0, 4, 8, 12], [4, 12]
        for s in range(16):
            at = (bar * 16 + s + swing * (s % 2)) * step
            if s in kicks or (bar in [3, 7] and s == 14):
                mix(bus, at, k, .58 if s % 4 == 0 else .44)
            if s in snares:
                mix(bus, at + .009, sn, .35 if name in ['party', 'steel'] else .26)
            if s % 2 == 0 or name in ['party', 'acid'] or bar % 2 == 1:
                mix(bus, at + rng.uniform(.002, .008), o if s % 4 == 2 else h,
                    rng.uniform(.09, .125) * (1 if s % 2 == 0 else .5))
            if name in ['steel', 'acid'] and s in [2, 7, 13]:
                mix(bus, at, ring, .21 if name == 'steel' else .08)
            if (name == 'desert' and s in [3, 7, 10, 15]) or (bar % 4 == 3 and s in [11, 13, 15]):
                mix(bus, at, tom[::2] if s in [3, 10, 11] else tom, .2)
            if bar == 7 and s >= 12:
                mix(bus, at, sn, (s-11)*.043)
        if bar in [0, 4]:
            t = clock(1.25)
            mix(bus, bar*16*step, band(rng.normal(size=len(t)), 3200, 12700)*exp(-4*t)*gate(t), .07)


def low(name, midi, previous, duration, glide, accent):
    t = clock(duration)
    f = hz(midi)
    ph = TAU * (t * f + (hz(previous)-f) * .026 * (1-exp(-t/.026)) * glide)
    sub = sin(ph) + .27*sin(2*ph) + .17*sin(3*ph) + .1*sin(4*ph)
    if name == 'acid':
        # Резонансный максимум бежит по гармоникам пилы. Яркость и ход
        # огибающей акцентированных нот связаны, нота скользит из предыдущей.
        cutoff = 230 + (2250 if accent else 870)*exp(-23*t)
        saw = np.zeros_like(t)
        for n in range(1, 37):
            r = n*f / cutoff
            saw += sin(n*ph) * (1 + 8*exp(-((r-1)/.13)**2)) / (n*(1+r**4))
        voice = np.tanh(.83*saw + .48*sub)
    elif name == 'steel':
        voice = np.tanh(2.1*(sub + .28*sin(3.008*ph) + .1*sin(7*ph))) * .8
    elif name == 'night':
        voice = sin(ph) + .18*sin(2*ph) + .14*sin(4*ph)*exp(-7*t)
    elif name == 'desert':
        voice = np.tanh(sub + .5*sin(5*ph)*exp(-21*t))
    else:
        voice = np.tanh(sub + .23*sin(4*ph)*exp(-15*t))
    return voice * gate(t, .004, .018) * exp(-t*(1 if name in ['night', 'steel'] else 2.8))


def keys(midi, duration, detune, pluck):
    t = clock(duration + .22)
    ph = TAU * t * hz(midi) * detune
    if pluck:
        voice = sin(ph + 1.23*sin(2.01*ph)*exp(-18*t)) + .26*sin(3*ph)
        return voice * exp(-7*t) * gate(t, .003, .13)
    voice = sin(ph) + .5*sin(1.003*ph) + .27*sin(2*ph+.2) + .11*sin(3*ph)
    return voice * exp(-t*.64) * gate(t, .09, .28)


def solo(name, midi, duration):
    t = clock(duration + .12)
    ph = TAU * hz(midi) * t + .12*sin(TAU*5.2*t)*np.minimum(1, 4*t)
    if name == 'hope':
        voice = sin(ph+.8*sin(2*ph)*exp(-9*t)) + .26*sin(2.002*ph) + .09*sin(4.01*ph)
    elif name == 'acid':
        voice = np.tanh(1.7*sin(ph + .6*sin(3*ph)*exp(-24*t)))
    elif name == 'desert':
        bend = 1.5*(1-exp(-65*t))
        voice = sin(ph+bend) + .48*sin(2*ph+2*bend)*exp(-12*t) + .21*sin(3.02*ph)
    elif name == 'night':
        voice = sin(ph + 1.45*sin(3.501*ph)*exp(-8*t)) + .27*sin(2.004*ph)
    elif name == 'steel':
        voice = np.tanh(1.5*sin(ph+.87*sin(2.02*ph)) + .7*sin(1.502*ph))
    else:
        voice = .71*sin(ph) + .32*sin(2*ph) + .18*sin(3*ph) + .16*sin(1.002*ph)
    return voice * gate(t, .006, .126) * exp(-t*(5 if name in ['acid', 'desert'] else 2.4))


def room(x, delay, amount):
    # Ранние отражения и затем три восьмых эха. Хвосты завернуты в начало петли.
    wet = sum(np.roll(x, round(d*SR))*a for d, a in
              [(.019, .13), (.043, .1), (.069, .07), (delay, .4), (delay*2, .21), (delay*3, .11)])
    return x + amount * band(wet, 225, 5000)


def mountain_air(bus, rng, step, right):
    # Бриз проявляется в провалах бита. Короткие группы трелей по разные
    # стороны сцены не конкурируют с основной мелодией.
    t = clock(7)
    noise = band(rng.normal(size=len(t)), 290, 970)
    gust = (.7 + .25*sin(TAU*.46*t) + .13*sin(TAU*1.72*t)) * gate(t, 2.5, 2)
    mix(bus, 77*step, noise*gust, .52)
    for position in ([100, 109, 113] if right else [97, 105, 121]):
        t = clock(.041)
        chirp = sin(TAU*(rng.uniform(3570, 4070)*t+6800*t**2))*gate(t,.01,.026)
        for rep in range(3):
            mix(bus, position*step+rep*.059, chirp, .057/(1+rep*.2))


def render(name):
    entry = CATALOG[name]
    step = 15 / entry['bpm']
    swing = dict(hope=.06, acid=.025, desert=.25, night=.14, steel=0, party=.035)[name]
    rng = np.random.default_rng(20261226)
    length = round(256 * step * SR)
    bass, left, right, lead = np.zeros((4, length))
    drums = np.zeros(round(128 * step * SR))
    percussion(rng, name, drums, step, swing)
    chords, melody = SONGS[name]
    last = 36
    for bar, chord in enumerate(chords.split()):
        root, *tones = CHORDS[chord]
        start = bar*16*step
        for pos, interval, size, glide in notes(BASS[name]):
            if bar % 4 == 3 and pos >= 13:
                interval = 0 if pos == 15 else 7
            accent = (pos + bar) % 3 == 0
            midi = root + interval
            v = low(name, midi, last, step*size, glide, accent)
            mix(bass, start+(pos+swing*(pos%2))*step, v, 1 if accent else .85)
            last = midi
        for i, midi in enumerate(tones):
            for side, tune, offset in [(left, .998, i*.013), (right, 1.002, (3-i)*.014)]:
                mix(side, start+offset, keys(midi, step*15, tune, False), .7 if i % 2 else .5)
        pattern = [2, 5, 9, 14] if name in ['hope', 'desert'] else [2, 6, 10, 13, 15]
        if name == 'night':
            pattern = [6, 10, 15]
        for i, pos in enumerate(pattern):
            midi = tones[(i+bar) % 4] + (12 if bar >= 8 or name == 'party' else 0)
            v = keys(midi, step*1.6, 1, True)
            at = start+(pos+swing*(pos%2))*step
            mix(left, at, v, .53 if i % 2 else 1)
            mix(right, at+.011, v, 1 if i % 2 else .53)
        for pos, midi, size, _ in notes(melody[bar % len(melody)]):
            if bar >= len(melody) and bar % 2 and pos >= 9:
                midi = tones[(bar+pos) % 4] + 12
            if bar >= len(melody) and bar % 2 == 0:
                midi += 12 if name == 'steel' else -12
            mix(lead, start+(pos+swing*(pos%2))*step, solo(name, midi, size*step), rng.uniform(.82, 1))
    # Короткий вдох под бочку в каждом такте.
    duck = 1 - .63*exp(-(np.arange(length)/SR % (4*step))/.072)
    lead = room(lead, 3*step, 1 if name != 'night' else 1.6)
    left = room(left, 3*step, .83)
    right = room(right, 5*step, .77)
    if name in ['hope', 'night', 'desert']:
        mountain_air(left, rng, step, False)
        mountain_air(right, rng, step, True)
    # Отдельный уровень каждой партии оставляет запас для сведения в игре.
    balance = {
        'hope': (.116, .144, .068, .073), 'acid': (.12, .142, .05, .047),
        'desert': (.12, .145, .062, .067), 'night': (.105, .159, .065, .064),
        'steel': (.138, .167, .05, .043), 'party': (.125, .134, .066, .068),
    }[name]
    harmony = np.column_stack((left*duck, right*duck))
    layers = dict(drums=(drums, 80), bass=(bass*duck, 56), harmony=(harmony, 80), lead=(lead*duck, 64))
    total = 0
    for (layer, (audio, bitrate)), rms in zip(layers.items(), balance):
        dest = ROOT / 'public' / entry['file'].lstrip('/').replace('{layer}', layer)
        dest.parent.mkdir(parents=True, exist_ok=True)
        audio -= audio.mean(axis=0)
        audio *= rms / np.sqrt(np.mean(audio**2))
        if abs(audio).max() > .9:
            audio = .9*np.tanh(audio/.9)
        # Защитные поля с соседним периодом. При декодировании убираем их
        # симметрично, стык в середине сигнала, без затухания кодека.
        pcm = np.concatenate((audio[-PAD:], audio, audio[:PAD])).astype('<f4')
        subprocess.run(['ffmpeg', '-loglevel', 'error', '-y', '-f', 'f32le', '-ar', str(SR),
                        '-ac', str(audio.ndim), '-i', '-', '-codec:a', 'libmp3lame',
                        '-b:a', f'{bitrate}k', '-ar', str(SR), str(dest)], input=pcm.tobytes(), check=True)
        total += dest.stat().st_size
    print(entry['title'], entry['bpm'], 'BPM, байт', total, flush=True)
    assert total < 1000000


if __name__ == '__main__':
    for song in sys.argv[1:] or SONGS:
        render(song)
