"""Measure existing sprites for pose matching. Never edit or rescale runtime art."""
from pathlib import Path
import json
import numpy as np
from PIL import Image
R=Path(__file__).resolve().parents[1]
m=json.loads((R/'src/art/tendai-unified.json').read_text())
names=['idle','guard','walk','walk-back','jab','cross','weak-kick','strong-kick','palm-lp','palm-hp','fireball-lp','fireball-hp','crouch','low-guard','crouch-transition','low-lp','low-hp','low-lk','low-hk','block-low','landing','landing-committed','hurt','hurt-heavy','block-high','getup']
cache={};tiles={};feet={}
for name in names:
 feet[name]=[]
 for i,f in enumerate(m['animations'][name]['frames']):
  path=R/'public/art/tendai-unified-v1'/f['sheet']
  if f['sheet'] not in cache:cache[f['sheet']]=Image.open(path).convert('RGBA')
  im=cache[f['sheet']].crop((f['x'],f['y'],f['x']+192,f['y']+192))
  a=np.array(im);foot={}
  for leg,lo,hi in [('rear',0,96),('lead',96,192)]:
   ys,xs=np.where(a[160:169,lo:hi,3]>=128)
   if len(xs)<8:continue
   bottom=int(ys.max()+160);sole=a[max(160,bottom-2):bottom+1,lo:hi,3]>=128
   sy,sx=np.where(sole);foot[leg]={'x':round(float(sx.min()+sx.max())/2+lo-96,2),'y':168-bottom}
  feet[name].append(foot)
  # Analysis-only thumbnails: premultiplied color and silhouette, never runtime textures.
  p=np.asarray(im.resize((48,48),Image.Resampling.BOX),dtype=float)/255
  p[:,:,:3]*=p[:,:,3:];tiles[(name,i)]=p
matches={}
targets=['idle','guard','crouch','low-guard','jab','cross','weak-kick','strong-kick','palm-lp','palm-hp','fireball-lp','fireball-hp','low-lp','low-hp','low-lk','low-hk']
for (name,i),a in tiles.items():
 choices={}
 for target in targets:
  candidates=range(10) if target in ['idle','guard','crouch','low-guard'] else range(2)
  def score(j):
   b=tiles[(target,j)];color=np.abs(a[:,:,:3]-b[:,:,:3]).mean();shape=np.abs(a[:,:,3]-b[:,:,3]).mean()
   # Guarded body/head identity and silhouette; foot registration is applied separately.
   return float(color+shape*2)
  choices[target]=min(candidates,key=score)
 matches[f'{name}:{i}']=choices
result={'note':'Measured from unchanged 192px sprites. Sole anchors use bottom shoe pixels; matching compares premultiplied color/silhouette. No per-frame scaling, image morphing or contact-pose replacement.','hashes':{n:m['animations'][n]['contentHash'] for n in names},'feet':feet,'matches':matches}
p=R/'src/art/tendai-transition-anchors.json';p.write_text(json.dumps(result,separators=(',',':'))+'\n')
(R/'review/tendai-response-v1').mkdir(parents=True,exist_ok=True)
(R/'review/tendai-response-v1/anchors.json').write_text(json.dumps(result,indent=2)+'\n')
print('Measured',len(tiles),'existing poses; runtime pixels unchanged')
