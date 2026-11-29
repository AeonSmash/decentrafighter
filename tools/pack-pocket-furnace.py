"""Pack original ten-pose animation; preserve all eight prior atlases byte-for-byte."""
from pathlib import Path
import json, hashlib, shutil
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage
R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/ember-dwarf-pocket-furnace-v1'
O=R/'public/art/ember-dwarf-v1'
D=R/'review/pocket-furnace-v1';D.mkdir(parents=True,exist_ok=True)
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
save=lambda p,v:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
old={p.name:sha(p) for p in O.glob('*.png') if p.name!='ember-dwarf-8.png'}
im=Image.open(A/'source/initial.png').convert('RGBA')
fix=Image.open(A/'source/side-tuck-correction.png').convert('RGBA')
assert im.size==fix.size
cw,ch=im.width//5,im.height//2
# Only the marked eighth cell is replaced. Nine original drawings remain exact.
im.paste(fix.crop((2*cw,ch,3*cw,2*ch)),(2*cw,ch))
im.save(A/'source/approved-composite.png')
scale=96/356
atlas=Image.new('RGBA',(1024,1024));strip=Image.new('RGB',(1920,216),'#272132');draw=ImageDraw.Draw(strip)
# Root is support midpoint on ground; in flight it is a stable pelvis offset,
# so the simulation arc supplies elevation instead of bottom-aligning tucked feet.
roots=[(190,380),(590,380),(990,380),(1390,380),(1770,365),(170,720),(580,720),(990,690),(1380,755),(1780,775)]
frames=[];audit=[]
for i,(rx,ry) in enumerate(roots):
 x,y=i%5*cw,i//5*ch
 crop=im.crop((x,y,x+cw,y+ch));arr=np.array(crop);alpha=arr[:,:,3]
 labels,n=ndimage.label(alpha>=32);sizes=np.bincount(labels.ravel());sizes[0]=0
 keep=ndimage.binary_dilation(labels==sizes.argmax(),iterations=3)
 arr[:,:,3]=np.where(keep,arr[:,:,3],0);crop=Image.fromarray(arr);yy,xx=np.where(arr[:,:,3]>=32)
 box=(max(0,int(xx.min())-2),max(0,int(yy.min())-2),min(cw,int(xx.max())+3),min(ch,int(yy.max())+3))
 crop=crop.crop(box);small=crop.resize((round(crop.width*scale),round(crop.height*scale)),Image.Resampling.LANCZOS)
 dx=round(96-(rx-x-box[0])*scale);dy=round(168-(ry-y-box[1])*scale)
 assert dx>=0 and dy>=0 and dx+small.width<=192 and dy+small.height<=192,(i,dx,dy,small.size)
 tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));atlas.paste(tile,(i%5*192,i//5*192))
 frames.append({'sheet':'ember-dwarf-8.png','x':i%5*192,'y':i//5*192,'w':192,'h':192,'pose':i})
 audit.append({'frame':i,'sourceCell':[x,y,cw,ch],'sourceRoot':[rx,ry],'scale':scale,'translation':[dx,dy],'bounds':tile.getbbox(),'sha256':hashlib.sha256(tile.tobytes()).hexdigest()})
 strip.paste(tile,(i*192,0),tile);draw.line((i*192,168,(i+1)*192,168),fill='#ac8650');draw.text((i*192+4,196),str(i+1),fill='white')
atlas.save(O/'ember-dwarf-8.png',optimize=True);strip.save(D/'ten-poses.png')
m=json.loads((R/'src/art/ember-dwarf.json').read_text())
m['animations']['pocket-furnace']={'frames':frames,'loop':False,'contactFrame':5}
m['pocketFurnaceRevision']='v1-side-tuck';m['counts']['characterFrames']=200;m['counts']['clips']=20
m['counts']['atlases']=9;m['counts']['rgbaBytesNoMips']=36*1024*1024
m['counts']['runtimeBytes']=sum(p.stat().st_size for p in O.glob('*.png'))
save(R/'src/art/ember-dwarf.json',m);save(O/'manifest.json',m)
assert all(sha(O/n)==h for n,h in old.items())
save(A/'packing.json',audit)
save(D/'assets.json',{'preserved':old,'newAtlas':sha(O/'ember-dwarf-8.png'),'newDecodedBytes':4194304,'cellSize':192,'generatedWith':'built-in image_gen','correction':'Only source cell 8 replaced; side-view tuck per owner.'})
# VFX use the existing 4x4 tile addressing; a new versioned atlas avoids
# overwriting the archived procedural fire-smoke texture.
fx=Image.open(R/'assets/effects/fire-v3/source/fire.png').convert('RGBA')
out=Image.new('RGBA',(1024,1024))
for j in range(16):
 x,y=j%4*fx.width//4,j//4*fx.height//4
 tile=fx.crop((x,y,(j%4+1)*fx.width//4,(j//4+1)*fx.height//4))
 tile.thumbnail((240,240),Image.Resampling.LANCZOS)
 out.paste(tile,(j%4*256+(256-tile.width)//2,j//4*256+(256-tile.height)//2))
for base in ['public','scene/assets']:
 p=R/base/'art/effects/fire-v3.png';p.parent.mkdir(parents=True,exist_ok=True);out.save(p,optimize=True)
for p in O.glob('*.png'):shutil.copy2(p,R/'scene/assets/art/ember-dwarf-v1'/p.name)
print('Packed ten poses, corrected frame 8, one additional character atlas; prior sheets preserved.')
