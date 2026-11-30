"""Read-only alpha/pixel identity audit of the source-density compilation."""
from pathlib import Path
import json,hashlib
from PIL import Image
import numpy as np
from scipy.ndimage import binary_dilation
R=Path(__file__).resolve().parents[1]
m=json.loads((R/'src/art/roster-detail.json').read_text());lib=json.loads((R/'review/sprite-polish-v1/library.json').read_text());cache={};rows=[];errors=[]
def load(p):
 if p not in cache:cache[p]=Image.open(R/p).convert('RGBA')
 return cache[p]
for k,v in m['frames'].items():
 path,x,y,w,h=k.split('|');x,y,w,h=map(int,(x,y,w,h));old=load('scene/assets/art/'+path).crop((x,y,x+w,y+h));tile=load('scene/assets/art/'+v['path']).crop((v['x'],v['y'],v['x']+v['w'],v['y']+v['h']));hi=Image.new('RGBA',(w*2,h*2));hi.paste(tile,(round(v['ox']*2),round(v['oy']*2)));new=hi.resize((w,h),Image.Resampling.BOX)
 a=np.asarray(old)[:,:,3]>=128;b=np.asarray(new)[:,:,3]>=128
 missing=int((a&~binary_dilation(b,iterations=1)).sum());extra=int((b&~binary_dilation(a,iterations=1)).sum())
 # This exact detached neighbour is intentionally removed by the audited crop fix.
 # Keep checking every other source pixel; do not waive the whole corrected pose.
 expected=a.copy()
 if k=='marionette-sprites/counterweight-rigger-throws-v1.png|768|192|192|192':expected[104:124,36:58]=False
 unplanned=int((expected&~binary_dilation(b,iterations=1)).sum())
 row={'key':k,'oldPixels':int(a.sum()),'newPixels':int(b.sum()),'missingBeyond1px':missing,'intentionalNeighbourRemoval':missing-unplanned,'unplannedMissingBeyond1px':unplanned,'extraBeyond1px':extra};rows.append(row)
 if not b.any() or b.mean()>.95 or unplanned/max(1,a.sum())>.03:errors.append(row)
unchanged=[s['path'] for s in lib['sheets'] if hashlib.sha256((R/'scene/assets/art'/s['path']).read_bytes()).hexdigest()!=s['sha256']]
report={'cells':len(rows),'errors':errors,'changedOriginalAtlases':unchanged,'maxMissingPixels':max(a['missingBeyond1px'] for a in rows),'rows':rows}
(R/'review/roster-detail-v1/pixel-audit.json').write_text(json.dumps(report,indent=2));print({k:v for k,v in report.items() if k!='rows'})
if errors or unchanged:raise SystemExit(1)
