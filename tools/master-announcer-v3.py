"""Offline edit of the continuous replacement performance. No paid calls."""
import argparse, hashlib, json, shutil, subprocess, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'assets/audio/announcer-v3'
PREVIOUS=ROOT/'assets/audio/announcer-impact-v2'
REVIEW=ROOT/'review/announcer-v3'
RATE=32000
# Cut in the measured silent gaps, not the provider's tag-bearing character alignment.
SEGMENTS=[('countdown-three','Three!',0,.88),('countdown-two','Two!',.88,1.82),
          ('countdown-one','One!',1.82,2.75),('fight-start','FIGHT!',2.75,3.55)]

def write_wav(path,a):
    path.parent.mkdir(parents=True,exist_ok=True)
    with wave.open(str(path),'wb') as w:
        w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE)
        w.writeframes(np.round(np.clip(a,-.98,.98)*32767).astype('<i2').tobytes())

def main():
    parser=argparse.ArgumentParser();parser.add_argument('--install',action='store_true')
    parser.add_argument('--ffmpeg',type=Path,default=ROOT.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe')
    args=parser.parse_args()
    def decode(path):
        r=subprocess.run([str(args.ffmpeg),'-v','error','-i',str(path),'-f','f32le','-ar',str(RATE),'-ac','1','pipe:1'],capture_output=True,check=True)
        return np.frombuffer(r.stdout,dtype='<f4').astype(float)
    source=decode(SOURCE/'performance.mp3')
    source_hash=hashlib.sha256((SOURCE/'performance.mp3').read_bytes()).hexdigest()
    preview=np.zeros(round(4.2*RATE));dry_preview=preview.copy();rows=[]
    for i,(name,word,start,end) in enumerate(SEGMENTS):
        a=source[round(start*RATE):round(end*RATE)].copy();a-=a.mean()
        a=sosfilt(butter(2,75,fs=RATE,btype='highpass',output='sos'),a)
        # Gentle presence lift and parallel saturation, with no pitch or tempo change.
        presence=sosfilt(butter(1,[1600,4200],fs=RATE,btype='bandpass',output='sos'),a)
        a=a+.16*presence
        envelope=np.sqrt(np.convolve(a*a,np.ones(160)/160,mode='same'))
        active=np.where(envelope>max(.00015,float(envelope.max())*.007))[0]
        if not len(active):raise RuntimeError(f'Silent {name}')
        lo=max(0,int(active[0]) - round(.009*RATE));hi=min(len(a),int(active[-1])+round(.035*RATE))
        a=a[lo:hi]
        if len(a)>round(.88*RATE):raise RuntimeError(f'{name} exceeds natural one-beat budget; review instead of speeding it up')
        a=a*.88+np.tanh(a*2.1)/2.1*.12
        a*=.85/max(.00001,float(np.max(np.abs(a))))
        a[:48]*=np.linspace(0,1,48);a[-640:]*=np.linspace(1,0,640)
        dry=a.copy()
        # Small room reflections sit behind the dry consonants. FIGHT has a broader tail.
        voice=np.pad(a,(0,round(.10*RATE)))
        for seconds,gain in [(.043,.055 if i<3 else .09),(.087,.025 if i<3 else .045)]:
            offset=round(seconds*RATE);voice[offset:offset+len(a)]+=a*gain
        bed_source='fight-impact' if i==3 else 'countdown-beat'
        bed=decode(PREVIOUS/'raw'/f'{bed_source}.mp3')
        # Existing processed drum; FIGHT uses the raw crash so no old speech leaks in.
        if i<3:bed=decode(PREVIOUS/'masters/countdown-beat.wav')
        else:
            env=np.sqrt(np.convolve(bed*bed,np.ones(96)/96,mode='same'))
            onset=np.where(env>env.max()*.015)[0][0]
            bed=bed[max(0,onset-64):][:round(.75*RATE)]
            bed[-800:]*=np.linspace(1,0,800)
        bed*= (.19 if i==3 else .12)/max(.00001,float(np.max(np.abs(bed))))
        mix=np.zeros(max(len(voice),len(bed)));mix[:len(voice)]+=voice;mix[:len(bed)]+=bed
        mix*=.93/max(.93,float(np.max(np.abs(mix))))
        path=SOURCE/'masters'/f'{name}.wav';write_wav(path,mix)
        data=path.read_bytes()
        rows.append({'name':name,'spokenText':word,'source':'assets/audio/announcer-v3/performance.mp3','sourceSha256':source_hash,
                     'sourceSegmentSeconds':[start,end],'leadingTrimSeconds':round(lo/RATE,5),'tempoRatio':1,'pitchShiftSemitones':0,
                     'kind':'continuous English announcer take, edited and mixed with retained impact',
                     'bytes':len(data),'duration':round(len(mix)/RATE,5),'sampleRate':RATE,'peak':round(float(np.max(np.abs(mix))),5),
                     'rms':round(float(np.sqrt(np.mean(mix*mix))),5),'sha256':hashlib.sha256(data).hexdigest()})
        gain=(.95 if i==3 else .8)*.7
        preview[i*RATE:i*RATE+len(mix)]+=mix*gain
        dry_preview[i*RATE:i*RATE+len(dry)]+=dry*gain
    (SOURCE/'mastering-manifest.json').write_text(json.dumps({'sounds':rows,'edit':'One continuous performance; silence-boundary edits; no time or pitch alteration.'},indent=2)+'\n')
    write_wav(REVIEW/'countdown-preview.wav',preview);write_wav(REVIEW/'voice-only.wav',dry_preview)
    if args.install:
        provenance=ROOT/'assets/audio/duel-provenance.json'
        receipt=json.loads(provenance.read_text())
        replacements={row['name']:row for row in rows}
        receipt['sounds']=[replacements.get(row['name'],row) for row in receipt['sounds']]
        receipt['openingSource']='announcer-v3'
        receipt['totalBytesPerEdition']=sum(row['bytes'] for row in receipt['sounds'])
        for row in rows:
            for dest in ['public/audio/duel','scene/assets/audio/duel']:
                shutil.copy2(SOURCE/'masters'/f"{row['name']}.wav",ROOT/dest/f"{row['name']}.wav")
        provenance.write_text(json.dumps(receipt,indent=2)+'\n')
    print(json.dumps({'clips':4,'durations':[r['duration'] for r in rows],'openingBytes':sum(r['bytes'] for r in rows)}))

if __name__=='__main__':main()
