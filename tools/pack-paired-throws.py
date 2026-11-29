"""Pack original alpha poses with one uniform scale per character; no limb warping."""
from pathlib import Path
import json,hashlib,shutil
from PIL import Image,ImageDraw,ImageOps,ImageFilter
from collections import deque
import numpy as np
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'assets/animations/paired-throws-v1'
OUT=BASE/'packed';OUT.mkdir(exist_ok=True)
REVIEW=ROOT/'review/paired-throws-v1';REVIEW.mkdir(parents=True,exist_ok=True)
manifest={'origin':{'x':96,'y':168},'characters':{}}
# Anatomical contact points measured against the source pose bounds: hands for
# throwers, wrists for capture and waist for hip-loaded receiver poses.
points=[(.91,.25),(.86,.34),(.82,.45),(.82,.48),(.23,.29),(.18,.52),(.30,.43),(.75,.28),
        (.18,.36),(.12,.39),(.64,.43),(.60,.32),(.50,.50),(.50,.50),(.50,.50),(.50,.50)]
def isolate_pose(tile):
    # Generated grid gutters can contain a small fragment of the neighboring
    # pose. Keep the principal silhouette and substantial detached components.
    a=np.array(tile);mask=a[:,:,3]>=64;seen=np.zeros(mask.shape,bool);parts=[]
    for y,x in zip(*np.where(mask)):
        if seen[y,x]:continue
        q=deque([(y,x)]);seen[y,x]=True;part=[]
        while q:
            yy,xx=q.popleft();part.append((yy,xx))
            for dy,dx in [(0,1),(0,-1),(1,0),(-1,0)]:
                ny,nx=yy+dy,xx+dx
                if 0<=ny<mask.shape[0] and 0<=nx<mask.shape[1] and mask[ny,nx] and not seen[ny,nx]:seen[ny,nx]=True;q.append((ny,nx))
        parts.append(part)
    largest=max(map(len,parts));keep=np.zeros(mask.shape,np.uint8)
    for part in parts:
        if len(part)>=largest*.04:
            for y,x in part:keep[y,x]=255
    support=np.array(Image.fromarray(keep).filter(ImageFilter.MaxFilter(5)))>0
    a[~support,3]=0
    return Image.fromarray(a)
for name in ['tendai','curtain-rigger','counterweight-rigger','midnight-marionette']:
    path=BASE/'source'/f'{name}.png';im=Image.open(path).convert('RGBA');tiles=[];bounds=[]
    for i in range(16):
        x0=i%4*im.width//4;y0=i//4*im.height//4
        tile=isolate_pose(im.crop((x0,y0,(i%4+1)*im.width//4,(i//4+1)*im.height//4)))
        mask=np.asarray(tile)[:,:,3]>=128;yy,xx=np.where(mask)
        b=(max(0,int(xx.min())-1),max(0,int(yy.min())-1),min(tile.width,int(xx.max())+2),min(tile.height,int(yy.max())+2))
        tiles.append(tile.crop(b));bounds.append([x0+b[0],y0+b[1],x0+b[2],y0+b[3]])
    scale=(128 if name=='midnight-marionette' else 112)/tiles[0].height
    atlas=Image.new('RGBA',(1024,1024));frames=[];records=[]
    contact=Image.new('RGB',(768,848),(24,22,33));draw=ImageDraw.Draw(contact)
    for i,tile in enumerate(tiles):
        tile=tile.resize((round(tile.width*scale),round(tile.height*scale)),Image.Resampling.NEAREST)
        # Receiver source faces left; normalize to right like all game sprites.
        if i>=8:tile=ImageOps.mirror(tile)
        x=96-tile.width//2
        y=112-tile.height//2 if i in [10,11,12] else 168-tile.height
        assert x>=0 and y>=0 and x+tile.width<=192 and y+tile.height<=192,(name,i)
        cell=Image.new('RGBA',(192,192));cell.paste(tile,(x,y))
        fx,fy=i%5*192,i//5*192;atlas.paste(cell,(fx,fy))
        px,py=points[i];px=1-px if i>=8 else px
        grip={'x':round(x+px*tile.width-96,2),'y':round(168-(y+py*tile.height),2)}
        frames.append({'sheet':f'{name}-throws-v1.png','x':fx,'y':fy,'w':192,'h':192,'pose':200+i,'ticks':1,'durationMs':100,'grip':grip})
        records.append({'sourceCell':i,'crop':bounds[i],'uniformScale':scale,'mirrorForGameFacing':i>=8,'translation':[x,y],'grip':grip})
        cx,cy=i%4*192,i//4*212;contact.paste(cell,(cx,cy),cell);draw.text((cx+5,cy+192),str(i),fill='white');draw.line((cx,cy+168,cx+192,cy+168),fill='#605668')
        gx,gy=cx+96+grip['x'],cy+168-grip['y'];draw.ellipse((gx-2,gy-2,gx+2,gy+2),fill='#56f9c5')
    atlas.save(OUT/f'{name}-throws-v1.png');contact.save(REVIEW/f'{name}-poses.png')
    dests=['public/art/scene','scene/assets/art'] if name=='tendai' else ['public/art/marionette-sprites','scene/assets/art/marionette-sprites']
    for dest in dests:shutil.copy2(OUT/f'{name}-throws-v1.png',ROOT/dest)
    manifest['characters'][name]={'frames':frames,'sourceSha256':hashlib.sha256(path.read_bytes()).hexdigest(),'atlasSha256':hashlib.sha256((OUT/f'{name}-throws-v1.png').read_bytes()).hexdigest(),'packing':records}
(BASE/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
(ROOT/'src/art/paired-throws.json').write_text(json.dumps(manifest,separators=(',',':'))+'\n')
print('Packed 64 original poses across four 1024px atlases.')
