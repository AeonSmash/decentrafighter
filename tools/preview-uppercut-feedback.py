"""Mix A/B at actual 60Hz rehearsal receipt times and runtime gains; no normalization."""
import json, wave
from pathlib import Path
import numpy as np

ROOT=Path(__file__).resolve().parents[1]
DIR=ROOT/'review/uppercut-feedback-v1'
RATE=32000
if json.loads((ROOT/'assets/audio/duel-provenance.json').read_text(encoding='utf-8')).get('uppercutSource')!='uppercut-feedback-v1':
 raise RuntimeError('Preserve this historical audition. Rebuild the active kung-fu variation with tools/master-kung-fu-uppercut.py.')

def save(path,a):
 peak=float(np.max(np.abs(a)))
 if peak>=.98: raise RuntimeError(f'Preview clipping: {peak}')
 with wave.open(str(path),'wb') as w:
  w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE);w.writeframes(np.round(a*32767).astype('<i2').tobytes())
 return round(peak,6)

records=[];paired=np.zeros(RATE*7)
for edition in ['baseline','current']:
 data=json.loads((DIR/(edition+'.json')).read_text(encoding='utf-8'))
 for case in [c for c in data['cases'] if c['facing']==1]:
  out=np.zeros(RATE*3);timeline=[]
  for frame in case['frames']:
   for cue in frame['sounds']:
    if cue['name']=='ready':continue
    with wave.open(str(ROOT/'public/audio/duel'/(cue['name']+'.wav')),'rb') as w:
     a=np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(float)/32767
    a*=cue['volume']*.7
    start=round(frame['tick']/60*RATE);out[start:start+len(a)]+=a
    timeline.append({'atSeconds':round(frame['tick']/60,6),**cue})
  path=DIR/(edition+'-'+case['scenario']+'.wav')
  records.append({'file':path.name,'peak':save(path,out),'timeline':timeline})
  if case['scenario']=='hit':
   start=0 if edition=='baseline' else RATE*4
   paired[start:start+len(out)]=out
save(DIR/'uppercut-before-after.wav',paired)
(DIR/'audition.json').write_text(json.dumps({'order':'before at 0s, after at 4s; mono fold-down at unchanged .7 runtime gain; no voice added','takes':records},indent=2)+'\n',encoding='utf-8')
print(json.dumps([{'file':r['file'],'peak':r['peak']} for r in records]))
