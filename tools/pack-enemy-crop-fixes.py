"""Compile three corrected source rectangles without repainting or rescaling bodies.

The Counterweight receiver hands cross the nominal source-sheet column boundaries.
Keep the existing source-to-game scale/translation; extend the extraction rectangle
to the actual pose and omit its neighbour. Original sheets/atlases stay untouched.
Run after pack-roster-detail.py; safe to run repeatedly.
"""
from pathlib import Path
import json, hashlib
from PIL import Image, ImageOps

R=Path(__file__).resolve().parents[1]
source=R/'assets/animations/paired-throws-v1/source/counterweight-rigger.png'
im=Image.open(source).convert('RGBA')
old=json.loads((R/'assets/animations/paired-throws-v1/manifest.json').read_text())['characters']['counterweight-rigger']
rects={9:(283,701,535,956),10:(551,724,892,923),11:(897,676,1191,938)}
atlas=Image.new('RGBA',(1024,1024));records=[]
manifest_path=R/'src/art/roster-detail.json';m=json.loads(manifest_path.read_text())
path='roster-detail-v1/counterweight-crops.png'
for n,(index,rect) in enumerate(rects.items()):
    rec=old['packing'][index];l,t,r,b=rec['crop'];scale=rec['uniformScale'];tx,ty=rec['translation']
    # Same rounded resize dimensions as the established compiler, at 2x density.
    sx=2*round((r-l)*scale)/(r-l);sy=2*round((b-t)*scale)/(b-t)
    tile=im.crop(rect).resize((round((rect[2]-rect[0])*sx),round((rect[3]-rect[1])*sy)),Image.Resampling.LANCZOS)
    tile=ImageOps.mirror(tile)
    dx=round(2*tx+2*round((r-l)*scale)-(rect[2]-l)*sx)
    dy=round(2*ty+(rect[1]-t)*sy)
    assert 4<=dx and 4<=dy and dx+tile.width<=380 and dy+tile.height<=380
    cell=Image.new('RGBA',(384,384));cell.paste(tile,(dx,dy))
    bounds=cell.getbbox();bounds=(bounds[0]-4,bounds[1]-4,bounds[2]+4,bounds[3]+4)
    trimmed=cell.crop(bounds);x=n*330;y=0;assert trimmed.width<=330
    atlas.paste(trimmed,(x,y))
    f=old['frames'][index];key='marionette-sprites/'+f['sheet']+'|'+'|'.join(str(f[k]) for k in ('x','y','w','h'))
    previous=m['frames'][key]
    m['frames'][key]={'path':path,'x':x,'y':y,'w':trimmed.width,'h':trimmed.height,'ox':bounds[0]/2,'oy':bounds[1]/2}
    records.append({'key':key,'sourceCell':index,'sourceRect':rect,'sourceScale':[sx,sy],'translation':[dx,dy],'reason':'Receiver hand crosses nominal source column; neighbouring hand fragment excluded.'})
m['sheets'][path]={'width':1024,'height':1024}
for dest in (R/'public/art'/path,R/'scene/assets/art'/path):
    dest.parent.mkdir(parents=True,exist_ok=True);atlas.save(dest,optimize=True)
for dest in (manifest_path,R/'public/art/roster-detail-v1/manifest.json'):
    dest.write_text(json.dumps(m,separators=(',',':'))+'\n')
out=R/'review/enemy-polish-v1';out.mkdir(parents=True,exist_ok=True)
(out/'crop-corrections.json').write_text(json.dumps({'source':source.relative_to(R).as_posix(),'sourceSha256':hashlib.sha256(source.read_bytes()).hexdigest(),'records':records},indent=2)+'\n')
print('Compiled 3 corrected receiver crops; original source/atlases unchanged.')
