"""Owner-requested local edits; preserve source cuts and annotate exact processing."""
import hashlib,json,wave
from pathlib import Path
import numpy as np
R=Path(__file__).resolve().parents[1];SOURCE=R/'.cache/fearless-hyena-hit-audition';OUT=SOURCE/'refined-v3';OUT.mkdir(exist_ok=True)
plan=json.loads((R/'assets/audio/arcade-personalities-v1/hit-trim-plan-v3.json').read_text())
manifest=json.loads((SOURCE/'manifest.json').read_text());rows=[];reel=[];comparisons=[];dry={}
def load(p):
 with wave.open(str(p),'rb') as w:
  rate=w.getframerate();ch=w.getnchannels();assert w.getsampwidth()==2
  return np.frombuffer(w.readframes(w.getnframes()),'<i2').reshape(-1,ch).astype(float)/32768,rate
def fades(a,rate,start=.003,end=.008):
 a=a.copy();ni=round(start*rate);no=round(end*rate)
 a[:ni]*=(.5-.5*np.cos(np.linspace(0,np.pi,ni)))[:,None]
 a[-no:]*=(.5+.5*np.cos(np.linspace(0,np.pi,no)))[:,None]
 return a
def write(name,a,rate):
 assert np.isfinite(a).all() and np.abs(a).max()<1
 with wave.open(str(OUT/name),'wb') as w:
  w.setnchannels(a.shape[1]);w.setsampwidth(2);w.setframerate(rate);w.writeframes(np.round(a*32767).astype('<i2').tobytes())
 return {'file':name,'durationSeconds':len(a)/rate,'peak':float(np.abs(a).max()),'firstSample':a[0].tolist(),'lastSample':a[-1].tolist(),'sha256':hashlib.sha256((OUT/name).read_bytes()).hexdigest()}
for row in manifest['candidates']:
 n=row['id'];raw,rate=load(SOURCE/row['rawCut']);cut=plan['cuts'][str(n)];end=cut['endSeconds']
 a=raw[:round(end*rate)]
 # Same gain for before/after comparisons, based on the complete original cut.
 gain=min(4,10**(-3/20)/np.abs(raw).max())
 a=fades(a,rate)*gain;dry[n]=a
 report=write(f'hit-{n:02d}-dry.wav',a,rate)
 report.update(id=n,source=row['rawCut'],sourceStartSeconds=row['startSeconds'],sourceEndSeconds=row['startSeconds']+end,fadeInMs=3,fadeOutMs=8,gain=gain,trimmed=end<len(raw)/rate-.001,reason=cut['reason'],ownerAccepted=cut.get('ownerAccepted',False),mixedSource=cut.get('mixedSource',False))
 rows.append(report);reel.extend([a,np.zeros((rate,2))])
 before=raw*gain
 write(f'hit-{n:02d}-before-after.wav',np.concatenate([before,np.zeros((rate//2,2)),a]),rate)
 comparisons.extend([before,np.zeros((rate//2,2)),a,np.zeros((rate,2))])
 if n==1:
  before=raw*gain
  write('hit-01-before-after.wav',np.concatenate([before,np.zeros((rate,2)),a]),rate)
# A modest dark slapback: dry attack stays intact; three progressively quieter taps.
a=dry[2];taps=[(.085,.18),(.160,.075),(.235,.03)]
wet=np.zeros((len(a)+round(.235*rate),2));wet[:len(a)]=a
alpha=1-np.exp(-2*np.pi*3200/rate);filtered=np.empty_like(a);filtered[0]=a[0]
for i in range(1,len(a)):filtered[i]=filtered[i-1]+alpha*(a[i]-filtered[i-1])
for delay,level in taps:
 offset=round(delay*rate);wet[offset:offset+len(a)]+=filtered*level
peak=float(np.abs(wet).max());gain=min(1,10**(-1/20)/max(peak,1e-9));wet*=gain
wet=fades(wet,rate,start=.0001,end=.012)
echo=write('hit-02-echo.wav',wet,rate);echo.update(taps=[{'delayMs':round(t*1000),'gain':v} for t,v in taps],echoLowpassHz=3200,outputGain=gain)
write('hit-02-dry-echo.wav',np.concatenate([a,np.zeros((rate,2)),wet]),rate)
write('12-refined-hits.wav',np.concatenate(reel),rate)
write('12-before-after-pairs.wav',np.concatenate(comparisons),rate)
report={'date':'2026-11-25','requested':plan['request'],'cutBasis':plan['basis'],'candidate1OwnerAccepted':True,'otherEditsListeningAcceptance':'pending','cuts':rows,'echoCandidate2':echo,'runtimeInstalled':False,'assignedToMoves':False,'originalsPreserved':True,'previousV2Preserved':True}
(OUT/'edits.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'cuts':len(rows),'candidate1Seconds':rows[0]['durationSeconds'],'echoSeconds':echo['durationSeconds'],'allEndsZero':all(all(v==0 for v in r['firstSample']+r['lastSample']) for r in rows)}))
