"""Ten original forward-grapple drawings; preserve all prior occupied cells."""
from pathlib import Path
import json, hashlib, shutil
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/ember-dwarf-front-slam-v1';O=R/'public/art/ember-dwarf-v1';D=R/'review/dwarf-front-slam-v1'
save=lambda p,v:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
sha=lambda b:hashlib.sha256(b).hexdigest()
m=json.loads((R/'src/art/ember-dwarf.json').read_text(encoding='utf-8'))
im=Image.open(A/'source/front-slam.png').convert('RGBA')
atlases={10:Image.open(O/'ember-dwarf-10.png').convert('RGBA'),11:Image.new('RGBA',(1024,1024))}
old=sha(atlases[10].crop((0,0,960,768)).tobytes());frames=[];records=[]
preview=Image.new('RGB',(1920,220),'#272132');draw=ImageDraw.Draw(preview)
# Same scale as aerial-v1. Whole-pose origins are fixed, never normalized per pose.
for i in range(10):
 box=(round(i%5*im.width/5),round(i//5*im.height/2),round((i%5+1)*im.width/5),round((i//5+1)*im.height/2));crop=im.crop(box);arr=np.array(crop)
 labels,n=ndimage.label(arr[:,:,3]>=40);sizes=np.bincount(labels.ravel());sizes[0]=0
 keep=ndimage.binary_dilation(labels==sizes.argmax(),iterations=3);arr[:,:,3]=np.where(keep,arr[:,:,3],0);crop=Image.fromarray(arr)
 bounds=crop.getbbox();cut=crop.crop(bounds);scale=96/350
 small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
 dx=round(96-(198-bounds[0])*scale);dy=round(168-(382-bounds[1])*scale)
 assert dx>=0 and dy>=0 and dx+small.width<=192 and dy+small.height<=192
 tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));slot=270+i;sheet=slot//25;cell=slot%25;x=cell%5*192;y=cell//5*192
 atlases[sheet].paste(tile,(x,y));frames.append({'sheet':f'ember-dwarf-{sheet}.png','x':x,'y':y,'w':192,'h':192,'pose':i})
 records.append({'pose':i,'sourceCell':box,'scale':scale,'sourceRoot':[198,382],'targetRoot':[96,168],'bounds':tile.getbbox(),'sha256':sha(tile.tobytes())})
 preview.paste(tile,(i*192,0),tile);draw.line((i*192,168,(i+1)*192,168),fill='#aa8855');draw.text((i*192+5,200),str(i),fill='white')
assert old==sha(atlases[10].crop((0,0,960,768)).tobytes())
for i,atlas in atlases.items():
 atlas.save(O/f'ember-dwarf-{i}.png',optimize=True);shutil.copy2(O/f'ember-dwarf-{i}.png',R/f'scene/assets/art/ember-dwarf-v1/ember-dwarf-{i}.png')
m['animations']['front-slam']={'frames':frames,'loop':False,'contactFrame':8}
m['frontSlamRevision']='v1';m['counts'].update(characterFrames=270,clips=27,atlases=12,rgbaBytesNoMips=48*1024*1024,runtimeBytes=sum(p.stat().st_size for p in O.glob('*.png')))
save(R/'src/art/ember-dwarf.json',m);save(O/'manifest.json',m);save(A/'packing.json',records)
save(D/'assets.json',{'version':'0.44.1','sourceSha256':sha((A/'source/front-slam.png').read_bytes()),'previousOccupiedCellsSha256':old,'addedDecodedBytes':4194304,'frames':records})
preview.save(D/'front-slam.png');print('Packed ten front-slam poses; prior cells preserved.')
