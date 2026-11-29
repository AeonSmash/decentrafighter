"""Export actual GLB UV outlines and rasterized union coverage (overlap intentional)."""
from pathlib import Path
import runpy,json
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1];helpers=runpy.run_path(str(ROOT/'tools/verify-cast.py'));OUT=ROOT/'assets/models/marionette-cast-v1';receipt=[]
for kind in ['curtain-rigger','counterweight-rigger','midnight-marionette']:
 j,blob=helpers['read_glb'](OUT/kind/(kind+'.glb'))
 for material in range(2):
  triangles=[]
  for mesh in j['meshes']:
   for primitive in mesh['primitives']:
    if primitive['material']!=material:continue
    uv=helpers['array'](j,blob,primitive['attributes']['TEXCOORD_0']);idx=helpers['array'](j,blob,primitive['indices']).reshape(-1,3)
    triangles.extend([[(round(float(uv[v,0])*1024,2),round((1-float(uv[v,1]))*1024,2)) for v in face] for face in idx])
  mask=Image.new('1',(1024,1024));draw=ImageDraw.Draw(mask);paths=[]
  for triangle in triangles:
   draw.polygon(triangle,fill=1);paths.append('M'+'L'.join(f'{x},{y}' for x,y in triangle)+'Z')
  coverage=sum(mask.getdata())/(1024*1024);name='body' if material==0 else 'costume'
  (OUT/kind/(name+'-uv.svg')).write_text('<svg xmlns="http://www.w3.org/2000/svg" width="1024" height="1024" viewBox="0 0 1024 1024"><rect width="1024" height="1024" fill="#211d27"/><path d="'+' '.join(dict.fromkeys(paths))+'" fill="none" stroke="#d5b875" stroke-width="0.5"/></svg>')
  receipt.append({'id':kind,'material':name,'unionCoverage':round(coverage,5),'interpretation':'Union of sampled UV triangles, not unique detail coverage. Projected wood, porcelain, velvet and metal regions intentionally overlap across components. Eight-pixel outer inset, not a unique-island unwrap.'})
(OUT/'uv-review.json').write_text(json.dumps(receipt,indent=2)+'\n')
