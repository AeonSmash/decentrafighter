"""Check packed alpha, independent contact pixels and identical runtime copies."""
from pathlib import Path
import json,hashlib
import numpy as np
from PIL import Image
ROOT=Path(__file__).resolve().parents[1];BASE=ROOT/'assets/animations/marionette-sprites-v1';m=json.loads((BASE/'manifest.json').read_text());cache={};reports=[]
for p in (BASE/'packed').glob('*.png'):
 im=Image.open(p);assert im.mode=='RGBA' and im.size==(1024,1024);cache[p.name]=im
 for target in ['public/art/marionette-sprites','scene/assets/art/marionette-sprites']:assert p.read_bytes()==(ROOT/target/p.name).read_bytes()
for name,data in m['characters'].items():
 for clip,c in data['animations'].items():
  assert sum(f['ticks'] for f in c['frames'])==c['duration']
  for f in c['frames']:
   assert f['ticks']>0 and f['w']==f['h']==192 and f['x']+192<=1024 and f['y']+192<=1024
   tile=cache[f['sheet']].crop((f['x'],f['y'],f['x']+192,f['y']+192));alpha=np.asarray(tile)[:,:,3];assert (alpha>=128).sum()>100 and (alpha==0).sum()>20000
contacts=[]
for name,start,active,reach,bottom,top in [('Jab',4,3,60,48,81),('Sweep',12,5,67,8,24),('Lunge',11,8,74,35,88)]:
 c=m['characters']['curtain-rigger']['animations'][name];f=c['frames'][1];assert c['frames'][0]['ticks']==start and f['ticks']==active
 a=np.asarray(cache[f['sheet']].crop((f['x'],f['y'],f['x']+192,f['y']+192)))[:,:,3]>=128;ys,xs=np.where(a);far=int(xs.max());tip=np.where(a[:,far-5:far+1].any(axis=1))[0];height=[168-int(tip.max()),168-int(tip.min())];measured=far-96
 assert abs(measured-reach)<=5 and height[0]<=top and height[1]>=bottom,(name,measured,height)
 contacts.append({'clip':name,'activeTicks':[start,start+active-1],'distalReach':measured,'coreReach':reach,'difference':measured-reach,'distalHeight':height,'coreHeight':[bottom,top],'method':'Farthest opaque x and its six-pixel distal band at initial active pose; alpha >=128. No hand-painted contact mask.'})
report={'contacts':contacts,'atlases':{p.name:{'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()} for p in (BASE/'packed').glob('*.png')},'runtimeCopiesIdentical':True,'allFramesInsideCells':True,'sourcePoses':68,'selectedPoses':sum(d['poses'] for d in m['characters'].values()),'clips':sum(len(d['animations']) for d in m['characters'].values()),'limitations':['Shared held/reversed poses are disclosed in manifest; not 24 unique long-form motion captures.','Initial active contact pixels are measured; exhaustive transition and locomotion artistic review remains pending.','Jab distal band extends above core top; contact bands overlap. Lunge extends five pixels beyond core reach.']}
(BASE/'validation.json').write_text(json.dumps(report,indent=2)+'\n');print(json.dumps(report,indent=2))
