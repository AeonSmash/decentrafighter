"""Short additive Hype accents from preserved generated masters. Offline only."""
from pathlib import Path
import hashlib,json,shutil,wave
import numpy as np
from scipy.signal import butter,sosfilt

ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'assets/audio/tendai-hype-v1';RATE=32000
SPECS={'hype-ready':(.32,.65,[('punish',1),('ready',.2)]),'hype-ignite':(.16,.55,[('special',1),('kick-light',.25)]),'hype-hit':(.10,.45,[('special',1),('hit-light',.15)])}

def main():
 rows=[]
 for name,(duration,peak,layers) in SPECS.items():
  mix=np.zeros(round(duration*RATE));sources=[]
  for source,gain in layers:
   path=ROOT/'assets/audio/announcer-impact-v2/masters'/(source+'.wav')
   with wave.open(str(path),'rb') as w:a=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(float)/32767
   a=sosfilt(butter(2,[350,6500],fs=RATE,btype='bandpass',output='sos'),a)[:len(mix)]
   mix[:len(a)]+=a*gain;sources.append({'path':path.relative_to(ROOT).as_posix(),'sha256':hashlib.sha256(path.read_bytes()).hexdigest(),'gain':gain})
  mix[:32]*=np.linspace(0,1,32);mix[-800:]*=np.linspace(1,0,800)**2
  mix*=peak/max(.00001,float(np.max(np.abs(mix))))
  p=OUT/'masters'/(name+'.wav');p.parent.mkdir(parents=True,exist_ok=True)
  with wave.open(str(p),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE);w.writeframes(np.round(mix*32767).astype('<i2').tobytes())
  rows.append({'name':name,'sources':sources,'kind':'offline additive power accent','duration':duration,'bytes':p.stat().st_size,'sampleRate':RATE,'peak':peak,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()})
  for folder in ['public/audio/duel','scene/assets/audio/duel']:shutil.copy2(p,ROOT/folder/p.name)
 (OUT/'mastering-manifest.json').write_text(json.dumps({'method':'350–6500Hz bandpass, aligned existing layers, 1ms attack/25ms tail fade, peak normalization; no new generation or credits.','sounds':rows},indent=2)+'\n',encoding='utf-8')
 p=ROOT/'assets/audio/duel-provenance.json';d=json.loads(p.read_text(encoding='utf-8'));d['sounds']=[r for r in d['sounds'] if r['name'] not in SPECS]+rows
 d['hypeSource']='tendai-hype-v1';d['totalBytesPerEdition']=sum(r['bytes'] for r in d['sounds']);p.write_text(json.dumps(d,indent=2)+'\n',encoding='utf-8');print(d['totalBytesPerEdition'])

if __name__=='__main__':main()
