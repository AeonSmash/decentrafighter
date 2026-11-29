"""Atlas assembly only: original generated alpha, one sheet scale, whole-pose origins."""
from pathlib import Path
import hashlib,json,statistics,shutil
from PIL import Image,ImageDraw
import numpy as np
from scipy import ndimage
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'assets/animations/counterweight-fight-v1'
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
scale=112/statistics.median(t.height for t in tiles[:4])
atlas=Image.new('RGBA',(1024,1024));records=[];frames=[]
for i,tile in enumerate(tiles):
 tile=tile.resize((round(tile.width*scale),round(tile.height*scale)),Image.Resampling.NEAREST)
 # Centre whole figure at shared combat root, soles on y=168. No independent sizing.
 ox,oy=96-tile.width//2,168-tile.height
 assert ox>=0 and oy>=0 and ox+tile.width<=192
 cell=Image.new('RGBA',(192,192));cell.paste(tile,(ox,oy))
 x,y=i%5*192,i//5*192;atlas.paste(cell,(x,y))
 frames.append(dict(sheet='counterweight-support-v1.png',x=x,y=y,w=192,h=192,pose=100+i,ticks=1))
 records.append(dict(sourceCell=i,crop=boxes[i],uniformScale=scale,translation=[ox,oy],bounds=cell.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()))
atlas.save(OUT/'counterweight-support-v1.png')
def clip(ids,ticks,loop=False):
 ts=ticks if isinstance(ticks,list) else [ticks]*len(ids)
 return dict(loop=loop,duration=sum(ts),frames=[dict(frames[i],ticks=t) for i,t in zip(ids,ts)])
clips={
 'Idle':clip([14,15],[24,24],True),'Walk':clip([0,1,2,3],9,True),'Walk_Back':clip([3,2,1,0],9,True),
 'Guard':clip([4],60,True),'Guard_Low':clip([5],60,True),'Block':clip([4],18),'Block_Low':clip([5],18),
 'Hit_Body':clip([6,8,15],[6,8,6]),'Hit_Head':clip([7,8,15],[6,8,6]),'Hit_Launch':clip([8,9,10],[6,8,6]),
 'Defeat':clip([8,9,10,11],[7,9,10,46]),'Get_Up':clip([11,12,13,14],[8,12,12,10]),
 'Tell_Drop':clip([16,17],[24,42]),'Drop':clip([17,16,18,19,16,14],[10,8,5,14,14,15]),
 'Tell_Stomp':clip([14,15],[24,24])}
old=json.loads((ROOT/'src/art/marionette-sprites.json').read_text(encoding='utf-8'))['characters']['counterweight-rigger']['animations']['Stomp']
# Authored original lift is the warning, planted source pose begins at actual wave release.
clips['Tell_Stomp']=dict(loop=False,duration=48,frames=[dict(f,ticks=t) for f,t in zip(old['frames'][:4],[12,12,12,12])])
clips['Floorbreaker']=dict(loop=False,duration=53,frames=[dict(f,ticks=t) for f,t in zip([old['frames'][2],old['frames'][3],old['frames'][4],old['frames'][5],old['frames'][6]],[10,10,1,16,16])])
manifest=dict(origin={'x':96,'y':168},animations=clips)
(BASE/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
(ROOT/'src/art/counterweight-fight.json').write_text(json.dumps(manifest,separators=(',',':'))+'\n',encoding='utf-8')
for dst in ['public/art/marionette-sprites','scene/assets/art/marionette-sprites']:shutil.copy2(OUT/'counterweight-support-v1.png',ROOT/dst)
(BASE/'packing.json').write_text(json.dumps(dict(sourceSha256=hashlib.sha256((BASE/'source/support.png').read_bytes()).hexdigest(),records=records,atlasBytes=(OUT/'counterweight-support-v1.png').stat().st_size),indent=2)+'\n',encoding='utf-8')
review=ROOT/'review/counterweight-fight-v1';review.mkdir(exist_ok=True)
sheet=Image.new('RGB',(960,864),(29,24,37));draw=ImageDraw.Draw(sheet)
for i in range(20):
 x,y=i%5*192,i//5*216;cell=atlas.crop((i%5*192,i//5*192,i%5*192+192,i//5*192+192));sheet.paste(cell,(x,y),cell);draw.line((x,y+168,x+192,y+168),fill='#705d66');draw.text((x+4,y+194),str(i),fill='white')
sheet.save(review/'support-poses.png')
print(json.dumps(dict(scale=scale,poses=20,clips=len(clips),atlasBytes=(OUT/'counterweight-support-v1.png').stat().st_size)))
