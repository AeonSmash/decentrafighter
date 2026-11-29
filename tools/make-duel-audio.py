"""Original deterministic arcade Foley. No sampled or third-party recordings.
Run from repository root; emits identical browser and SDK mono PCM WAV assets.
"""
import argparse, hashlib, json, math, random, struct, wave
from pathlib import Path

RATE = 22050
SPECS = {
    'punch-light': (.13, 410, .64, 'swing'), 'punch-heavy': (.22, 240, .8, 'swing'),
    'kick-light': (.19, 300, .72, 'swing'), 'kick-heavy': (.29, 155, .85, 'swing'),
    'special': (.32, 520, .72, 'charge'),
    'hit-light': (.16, 140, .85, 'impact'), 'hit-heavy': (.28, 78, .9, 'impact'),
    'block': (.19, 720, .67, 'metal'), 'step': (.085, 180, .28, 'impact'),
    'jump': (.18, 230, .5, 'charge'), 'land': (.18, 100, .57, 'impact'),
    'cloth': (.09, 700, .18, 'swing'), 'guard': (.11, 540, .32, 'metal'),
    'tell-jab': (.22, 700, .42, 'bell'), 'tell-sweep': (.36, 380, .48, 'bell'),
    'tell-lunge': (.48, 180, .52, 'charge'),
    'punish': (.24, 620, .42, 'rise'), 'ready': (.4, 330, .4, 'rise'),
    'victory': (.85, 440, .55, 'rise'), 'defeat': (.65, 180, .48, 'fall'),
    'countdown-beat': (.48, 80, .9, 'countdown'),
    'fight-start': (.8, 62, .94, 'fight'),
}
parser=argparse.ArgumentParser(description='Rebuild preserved procedural study; runtime now uses master-fighter-audio-v2.py')
parser.add_argument('--install-legacy',action='store_true');args=parser.parse_args()
out = Path('public/audio/duel') if args.install_legacy else Path('assets/audio/procedural-v1/runtime')
native = Path('scene/assets/audio/duel') if args.install_legacy else out
out.mkdir(parents=True, exist_ok=True); native.mkdir(parents=True, exist_ok=True)
receipt = []
for index, (name, (duration, pitch, level, kind)) in enumerate(SPECS.items()):
    rng = random.Random(82710 + index); samples = []; filtered = 0.; phase = 0.
    for i in range(int(RATE * duration)):
        t = i / RATE; u = t / duration; noise = rng.uniform(-1, 1)
        filtered += .22 * (noise - filtered)
        attack = min(1., t / .004); tail = min(1., (duration - t) / .012)
        phase += 2 * math.pi * pitch * (1 - .65*u if kind in ('impact','swing','fall') else 1 + .8*u) / RATE
        tone = math.sin(phase)
        if kind == 'swing': value = (.8 * filtered + .08*tone) * math.sin(math.pi*u)**1.5
        elif kind == 'impact': value = (.65*tone + .6*noise*math.exp(-t*80)) * math.exp(-u*6)
        elif kind == 'metal': value = (tone*.4 + math.sin(phase*2.71)*.25 + filtered*.3) * math.exp(-u*6)
        elif kind == 'charge': value = (.35*tone + filtered*.55) * math.sin(math.pi*u)
        elif kind == 'bell': value = (tone*.65 + math.sin(phase*1.5)*.2) * math.exp(-u*4) * (.65+.35*math.cos(u*math.pi*4))
        elif kind in ('countdown', 'fight'):
            # Tight pitched drum attack, low body and a short metallic theater ring.
            # FIGHT layers a wider brass-like chord / crash on the SAME onset.
            drum_phase = 2*math.pi*(pitch*t + 90*.024*(1-math.exp(-t/.024)))
            body = math.sin(drum_phase)*math.exp(-t*(10 if kind=='countdown' else 6))
            crack = (noise-filtered)*math.exp(-t*65)
            ring = sum(math.sin(2*math.pi*f*t) for f in [320,487,791])/3*math.exp(-t*12)
            value = .8*body + .24*crack + .17*ring
            if kind == 'fight':
                chord = sum(math.sin(2*math.pi*f*t)+.24*math.sin(2*math.pi*f*3*t) for f in [156,196,234])/3
                value += .42*chord*math.exp(-t*5) + .2*(noise-filtered)*math.exp(-t*8)
        else:
            note = [1, 1.25, 1.5, 2][min(3, int(u*4))] if kind == 'rise' else [1.5,1.25,1,.75][min(3,int(u*4))]
            value = (math.sin(2*math.pi*pitch*note*t)*.5 + filtered*.06) * math.sin(math.pi*(u*4%1)) * (1-u*.5)
        samples.append(value * attack * tail)
    peak = max(abs(s) for s in samples)
    pcm = b''.join(struct.pack('<h', round(s / peak * level * 32767)) for s in samples)
    path = out / (name + '.wav')
    with wave.open(str(path), 'wb') as wav:
        wav.setnchannels(1); wav.setsampwidth(2); wav.setframerate(RATE); wav.writeframes(pcm)
    data = path.read_bytes(); (native / path.name).write_bytes(data)
    receipt.append({'name':name,'bytes':len(data),'duration':duration,'peak':level,'sha256':hashlib.sha256(data).hexdigest()})
Path('assets/audio').mkdir(exist_ok=True)
(Path('assets/audio/duel-provenance.json') if args.install_legacy else Path('assets/audio/procedural-v1/duel-provenance.json')).write_text(json.dumps({'authoring':'Original mathematical synthesis; tools/make-duel-audio.py; seed 82710 + index. No external samples.', 'format':'mono PCM16 22050 Hz','totalBytesPerEdition':sum(x['bytes'] for x in receipt),'sounds':receipt},indent=2)+'\n')
print(f'{len(receipt)} sounds, {sum(x["bytes"] for x in receipt)} bytes per edition')
