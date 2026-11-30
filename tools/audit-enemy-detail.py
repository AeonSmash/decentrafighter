"""Read-only audit and contact sheets of the live upgraded enemy frames.

Run export-enemy-review.ts first. No sprite or source artwork is modified.
Whole-pose coordinates use the renderer's root and half-pixel scale.
"""
from pathlib import Path
from collections import defaultdict
import hashlib, json, math
import numpy as np
from PIL import Image, ImageDraw, ImageFont

R = Path(__file__).resolve().parents[1]
O = R / 'review/enemy-polish-v1'
rows = json.loads((O/'live-frames.json').read_text())
cache, unique, errors, warnings = {}, {}, [], []
font = ImageFont.truetype('C:/Windows/Fonts/consola.ttf', 13)

def image(path):
    if path not in cache:
        a, b = R/'public/art'/path, R/'scene/assets/art'/path
        if a.read_bytes() != b.read_bytes(): errors.append({'kind':'native-parity','path':path})
        cache[path] = Image.open(a).convert('RGBA')
    return cache[path]

for row in rows:
    p = row['sprite']; c = p['cell']; key = (p['path'], c['x'], c['y'], c['w'], c['h'])
    if key in unique:
        unique[key]['uses'].append(f"{row['clip']}:{row['index']}")
        continue
    im = image(p['path'])
    x,y,w,h = [c[k] for k in ('x','y','w','h')]
    if not (0<=x<x+w<=im.width and 0<=y<y+h<=im.height): errors.append({'kind':'bounds','frame':row})
    tile = im.crop((x,y,x+w,y+h)); alpha = np.asarray(tile)[:,:,3]
    bounds = tile.getchannel('A').point(lambda a:255 if a>=64 else 0).getbbox()
    if not bounds or np.mean(alpha>=128)>.95: errors.append({'kind':'empty-or-opaque','frame':row})
    # Rendering uses alphaTest=.25. Sub-threshold Lanczos fringe is invisible.
    if bounds and min(bounds[0],bounds[1],w-bounds[2],h-bounds[3])<4:
        warnings.append({'kind':'padding','id':row['id'],'clip':row['clip'],'index':row['index'],'bounds':bounds,'size':[w,h]})
    if not all(math.isfinite(p[k]) for k in ('rootX','rootY','pixelScale')): errors.append({'kind':'pivot','frame':row})
    row = {**row,'uses':[f"{row['clip']}:{row['index']}"],'bounds':bounds,'sha256':hashlib.sha256(tile.tobytes()).hexdigest()}
    unique[key] = row

pages = []
for actor in sorted({r['id'] for r in rows}):
    frames = [r for r in unique.values() if r['id']==actor]
    for start in range(0,len(frames),30):
        board = Image.new('RGB',(1440,1440),'#211c29'); d=ImageDraw.Draw(board)
        for n,row in enumerate(frames[start:start+30]):
            p=row['sprite'];c=p['cell'];x=n%6*240;y=n//6*288
            tile=image(p['path']).crop((c['x'],c['y'],c['x']+c['w'],c['y']+c['h']))
            # Consistent 1.2 screen pixels per logical unit, not per-pose fitting.
            scale=.6; tile=tile.resize((round(tile.width*scale),round(tile.height*scale)),Image.Resampling.LANCZOS)
            board.paste(tile,(round(x+120-p['rootX']*scale),round(y+242-p['rootY']*scale)),tile)
            d.line((x,y+242,x+239,y+242),fill='#78657c'); d.line((x+120,y+20,x+120,y+242),fill='#42394c')
            d.text((x+3,y+248),row['clip']+' / '+str(row['index']),font=font,fill='#f5cc80')
            d.text((x+3,y+265),f"{start+n+1}/{len(frames)} · {len(row['uses'])} uses",font=font,fill='white')
        name=f'{actor}-{start//30+1}.png';board.save(O/name);pages.append(name)

report={'references':len(rows),'uniqueCells':len(unique),'atlases':len(cache),'perCharacter':{id:sum(r['id']==id for r in unique.values()) for id in sorted({r['id'] for r in rows})},'errors':errors,'warnings':warnings,'pages':pages,'cells':list(unique.values())}
(O/'frame-audit.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({k:v for k,v in report.items() if k not in ('cells','pages')},indent=2))
if errors: raise SystemExit(1)
