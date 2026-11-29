"""Local-only short transient candidates from the owner's supplied fight-scene WAV.
Detection nominates transients, not verified clean impacts. Preserve context for listening.
"""
import hashlib,json,wave
from pathlib import Path
import numpy as np
R=Path(__file__).resolve().parents[1]
SOURCE=Path('F:/Audio Production/S A M P L E S/Movies/Fearless Hyena/Great Fight scene and melody to make beat out of.wav')
OUT=R/'.cache/fearless-hyena-hit-audition'
OUT.mkdir(parents=True,exist_ok=True)
with wave.open(str(SOURCE),'rb') as w:
 rate=w.getframerate();channels=w.getnchannels();assert w.getsampwidth()==2
 original=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').reshape(-1,channels)
x=original.astype(np.float64)/32768;mono=x.mean(axis=1);hop=round(rate*.01)
# Short high-frequency energy jumps favor contact attacks over steady music.
high=np.diff(mono,prepend=mono[0]);n=len(mono)//hop
power=np.sqrt(np.mean(mono[:n*hop].reshape(n,hop)**2,axis=1))
bright=np.sqrt(np.mean(high[:n*hop].reshape(n,hop)**2,axis=1))
prior=np.array([np.mean(bright[max(0,i-8):i]) if i else 0 for i in range(n)])
score=np.maximum(0,bright-prior)*np.sqrt(power)
selected=[]
for i in np.argsort(score)[::-1]:
 t=float(i*hop/rate)
 if t<1 or t>len(x)/rate-1 or any(abs(t-a)<3 for a in selected):continue
 selected.append(t)
 if len(selected)==12:break
selected.sort();rows=[];reel=[]
def write(name,a):
 with wave.open(str(OUT/name),'wb') as w:
  w.setnchannels(channels);w.setsampwidth(2);w.setframerate(rate);w.writeframes(a.astype('<i2').tobytes())
for number,t in enumerate(selected,1):
 start=max(0,t-.025);end=min(len(x)/rate,t+.625)
 raw=original[round(start*rate):round(end*rate)].copy()
 file=f'candidate-{number:02d}-{t:06.2f}s.wav';write(file,raw)
 # Context remains source-level, with no pitch, tempo or spectral processing.
 context=original[max(0,round((t-.8)*rate)):min(len(x),round((t+1.5)*rate))]
 contextFile=f'context-{number:02d}.wav';write(contextFile,context)
 # Level-match reel copies only; exact source cuts stay untouched above.
 preview=raw.astype(float);preview*=min(4,.75*32767/max(1,np.abs(preview).max()))
 fade=min(round(rate*.004),len(preview)//2)
 preview[:fade]*=np.linspace(0,1,fade)[:,None];preview[-fade:]*=np.linspace(1,0,fade)[:,None]
 reel.extend([preview,np.zeros((rate,channels))])
 rows.append({'id':number,'transientSeconds':round(t,3),'startSeconds':round(start,3),'endSeconds':round(end,3),'rawCut':file,'context':contextFile,'classification':'automatic transient candidate; human listening pending','containsMusicOrDialogue':'not determined'})
write('12-candidates-in-order.wav',np.concatenate(reel))
manifest={'source':str(SOURCE),'sourceSha256':hashlib.sha256(SOURCE.read_bytes()).hexdigest(),'sourceSeconds':len(x)/rate,'sourceRate':rate,'sourceChannels':channels,'use':'Local owner audition only. User identified source as a film fight scene; release rights not established. No runtime installation, remote upload or repository source copy.','processing':'Exact source-level stereo cuts plus context; reel only uses gain and 4ms fades. No extraction of isolated stems.','candidates':rows}
(OUT/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
print(json.dumps({'seconds':len(x)/rate,'candidates':len(rows),'timestamps':[r['transientSeconds'] for r in rows],'folder':str(OUT)}))
