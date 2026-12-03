"""合成全部原创音效（正弦波 + 简单包络），输出到 assets/sfx/。无第三方素材。
用法：python3 tools/make_sfx.py
"""
import math, random, struct, wave, os

SR = 22050
OUT = os.path.join(os.path.dirname(__file__), '..', 'assets', 'sfx')


def tone(freq, dur, vol=0.6, decay=6.0, harmonics=((1, 1.0),), attack=0.004, glide=0.0):
    n = int(SR * dur)
    out = []
    phase = [0.0] * len(harmonics)
    for i in range(n):
        t = i / SR
        f = freq * (1 + glide * t / dur) if glide else freq
        env = min(1.0, t / attack) * math.exp(-decay * t)
        s = 0.0
        for k, (mult, amp) in enumerate(harmonics):
            phase[k] += 2 * math.pi * f * mult / SR
            s += amp * math.sin(phase[k])
        out.append(vol * env * s / sum(a for _, a in harmonics))
    return out


def silence(dur):
    return [0.0] * int(SR * dur)


def mix(*tracks):
    n = max(len(t) for t in tracks)
    return [sum(t[i] if i < len(t) else 0.0 for t in tracks) for i in range(n)]


def save(name, samples):
    peak = max(1e-9, max(abs(s) for s in samples))
    k = 0.9 / peak if peak > 0.9 else 1.0
    path = os.path.join(OUT, name)
    with wave.open(path, 'wb') as w:
        w.setnchannels(1); w.setsampwidth(2); w.setframerate(SR)
        w.writeframes(b''.join(struct.pack('<h', int(max(-1, min(1, s * k)) * 32767)) for s in samples))
    return path


BELL = ((1, 1.0), (2.0, 0.35), (3.01, 0.18), (4.2, 0.08))


def main():
    os.makedirs(OUT, exist_ok=True)
    random.seed(7)
    # 轻点：短促木质感
    save('tap.wav', tone(1400, 0.05, vol=0.35, decay=80, harmonics=((1, 1), (2.7, 0.3))))
    # 收藏：两个上行音
    save('fav.wav', tone(880, 0.09, 0.45, 25) + tone(1320, 0.16, 0.45, 18))
    # 盖章：低频“咚”+ 纸面摩擦噪声 + 轻微余韵
    thump = tone(190, 0.22, 0.9, 22, ((1, 1), (2, 0.25)), glide=-0.45)
    noise = [random.uniform(-1, 1) * 0.35 * math.exp(-60 * i / SR) for i in range(int(SR * 0.08))]
    ring = silence(0.03) + tone(1046, 0.25, 0.12, 14, BELL)
    save('stamp.wav', mix(thump, noise, ring))
    # 请注意：叮—咚（两音铃声），用来让对方抬头
    save('chime.wav', tone(659.3, 0.55, 0.7, 4.5, BELL) + tone(523.3, 0.9, 0.7, 3.5, BELL))
    # 紧急提示：两音交替，可循环
    seg = []
    for f in (988, 740, 988, 740):
        seg += tone(f, 0.24, 0.8, 1.5, ((1, 1), (3, 0.2)), attack=0.01) + silence(0.01)
    save('alert.wav', seg)
    # 完成：C-E-G-C 上行
    notes = [523.3, 659.3, 784.0, 1046.5]
    arp = []
    for j, f in enumerate(notes):
        arp += tone(f, 0.11 if j < 3 else 0.45, 0.5, 10 if j < 3 else 5, BELL)
    save('success.wav', arp)


if __name__ == '__main__':
    main()
    for f in sorted(os.listdir(OUT)):
        print(f, os.path.getsize(os.path.join(OUT, f)))
