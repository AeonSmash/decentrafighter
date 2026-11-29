"""Atlas assembly only: original generated alpha, one sheet scale, whole-pose origins."""
from pathlib import Path
import hashlib,json,statistics,shutil
from PIL import Image,ImageDraw
import numpy as np
from scipy import ndimage
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'assets/animations/marionette-fight-v1'
OUT=BASE/'packed';OUT.mkdir(exist_ok=True)
im=Image.open(BASE/'source/support.png').convert('RGBA')
tiles=[];boxes=[]
for i in range(20):
 x,y=i%4*im.width//4,i//4*im.height//5
 tile=im.crop((x,y,(i%4+1)*im.width//4,(i//4+1)*im.height//5))
 # Locate the main figure; retain all its source alpha inside the crop.
 labels,n=ndimage.label(np.asarray(tile)[:,:,3]>=128)
 sizes=np.bincount(labels.ravel());sizes[0]=0
 yy,xx=np.where(labels==sizes.argmax());b=(int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1))
 boxes.append((x+b[0],y+b[1],x+b[2],y+b[3]));tiles.append(tile.crop(b))
scale=128/statistics.median(t.height for t in tiles[:3])
atlas=Image.new('RGBA',(1024,1024));records=[];frames=[]
for i,tile in enumerate(tiles):
 tile=tile.resize((round(tile.width*scale),round(tile.height*scale)),Image.Resampling.NEAREST)
 # Centre whole figure at shared combat root, soles on y=168. No independent sizing.
 ox,oy=96-tile.width//2,168-tile.height
 assert ox>=0 and oy>=0 and ox+tile.width<=192
 cell=Image.new('RGBA',(192,192));cell.paste(tile,(ox,oy))
 x,y=i%5*192,i//5*192;atlas.paste(cell,(x,y))
 frames.append(dict(sheet='marionette-support-v1.png',x=x,y=y,w=192,h=192,pose=200+i,ticks=1))
 records.append(dict(sourceCell=i,crop=boxes[i],uniformScale=scale,translation=[ox,oy],bounds=cell.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()))
atlas.save(OUT/'marionette-support-v1.png')
def clip(ids,ticks,loop=False):
 ts=ticks if isinstance(ticks,list) else [ticks]*len(ids)
 return dict(loop=loop,duration=sum(ts),frames=[dict(frames[i],ticks=t) for i,t in zip(ids,ts)])
clips={
 'Idle':clip([0,1],[30,30],True),'Walk':clip([0,1],[24,24],True),'Walk_Back':clip([1,0],[24,24],True),
 'Guard':clip([2],60,True),'Guard_Low':clip([3],60,True),'Block':clip([2],18),'Block_Low':clip([3],18),
 'Hit_Body':clip([4,6,1],[6,8,6]),'Hit_Head':clip([5,6,1],[6,8,6]),'Hit_Launch':clip([6,7,8],[6,8,6]),
 'Defeat':clip([6,7,8,9],[7,9,10,46]),'Get_Up':clip([9,10,11,0],[8,12,12,10]),
 'Tell_Cut':clip([12,13],[18,24]),'Cut':clip([12,13,14,13,15],[7,7,5,12,20]),
 'Tell_Slam':clip([16,17],[30,42]),'Slam':clip([17,16,18,19,0],[10,8,6,20,22]),
 'Tell_Scythe':clip([12,13],[24,24]),'Scythe':clip([12,13,14,15,0],[6,6,1,10,12])}
manifest=dict(origin={'x':96,'y':168},animations=clips)
(BASE/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
(ROOT/'src/art/marionette-fight.json').write_text(json.dumps(manifest,separators=(',',':'))+'\n',encoding='utf-8')
for dst in ['public/art/marionette-sprites','scene/assets/art/marionette-sprites']:shutil.copy2(OUT/'marionette-support-v1.png',ROOT/dst)
(BASE/'packing.json').write_text(json.dumps(dict(sourceSha256=hashlib.sha256((BASE/'source/support.png').read_bytes()).hexdigest(),records=records,atlasBytes=(OUT/'marionette-support-v1.png').stat().st_size),indent=2)+'\n',encoding='utf-8')
review=ROOT/'review/marionette-fight-v1';review.mkdir(exist_ok=True)
sheet=Image.new('RGB',(960,864),(29,24,37));draw=ImageDraw.Draw(sheet)
for i in range(20):
 x,y=i%5*192,i//5*216;cell=atlas.crop((i%5*192,i//5*192,i%5*192+192,i//5*192+192));sheet.paste(cell,(x,y),cell);draw.line((x,y+168,x+192,y+168),fill='#705d66');draw.text((x+4,y+194),str(i),fill='white')
sheet.save(review/'support-poses.png')
print(json.dumps(dict(scale=scale,poses=20,clips=len(clips),atlasBytes=(OUT/'marionette-support-v1.png').stat().st_size)))
