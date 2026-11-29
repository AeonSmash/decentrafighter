"""Append original ten-frame launch/air/ground clips and counters7–12."""
from pathlib import Path
import json,hashlib,shutil
from PIL import Image,ImageDraw
import numpy as np
from scipy import ndimage
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/ember-dwarf-aerial-v1';O=R/'public/art/ember-dwarf-v1';D=R/'review/dwarf-aerial-v1';D.mkdir(parents=True,exist_ok=True)
save=lambda p,a:p.write_text(json.dumps(a,indent=2)+'\n',encoding='utf-8')
sha=lambda b:hashlib.sha256(b).hexdigest()
m=json.loads((R/'src/art/ember-dwarf.json').read_text(encoding='utf-8'))
atlases={9:Image.open(O/'ember-dwarf-9.png').convert('RGBA'),10:Image.new('RGBA',(1024,1024))};old=sha(atlases[9].crop((0,0,960,576)).tobytes());records=[]
for row,(source,clip) in enumerate([('launch','skybreaker'),('air','air-punch'),('finish','ground-finish')]):
 im=Image.open(A/'source'/f'{source}.png').convert('RGBA');frames=[];preview=Image.new('RGB',(1920,216),'#272132');draw=ImageDraw.Draw(preview)
 for i in range(10):
  box=(round(i%5*im.width/5),round(i//5*im.height/2),round((i%5+1)*im.width/5),round((i//5+1)*im.height/2));crop=im.crop(box);arr=np.array(crop)
  labels,n=ndimage.label(arr[:,:,3]>=40);sizes=np.bincount(labels.ravel());sizes[0]=0;keep=ndimage.binary_dilation(labels==sizes.argmax(),iterations=3);arr[:,:,3]=np.where(keep,arr[:,:,3],0);crop=Image.fromarray(arr)
  bounds=crop.getbbox();cut=crop.crop(bounds);scale=96/350;small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
  dx=round(96-(198-bounds[0])*scale);dy=round(168-(382-bounds[1])*scale);assert dx>=0 and dy>=0 and dx+small.width<=192 and dy+small.height<=192
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));slot=240+row*10+i;sheet=slot//25;cell=slot%25;x=cell%5*192;y=cell//5*192;atlases[sheet].paste(tile,(x,y))
  frames.append({'sheet':f'ember-dwarf-{sheet}.png','x':x,'y':y,'w':192,'h':192,'pose':i})
  records.append({'clip':clip,'pose':i,'sourceCell':box,'scale':scale,'sourceRoot':[198,382],'targetRoot':[96,168],'bounds':tile.getbbox(),'sha256':sha(tile.tobytes())});preview.paste(tile,(i*192,0),tile);draw.line((i*192,168,(i+1)*192,168),fill='#aa8855');draw.text((i*192+5,196),str(i+1),fill='white')
 m['animations'][clip]={'frames':frames,'loop':False,'contactFrame':4};preview.save(D/f'{clip}.png')
assert old==sha(atlases[9].crop((0,0,960,576)).tobytes())
for i,im in atlases.items():
 im.save(O/f'ember-dwarf-{i}.png',optimize=True);shutil.copy2(O/f'ember-dwarf-{i}.png',R/f'scene/assets/art/ember-dwarf-v1/ember-dwarf-{i}.png')
m['aerialRevision']='v1';m['counts'].update(characterFrames=260,clips=26,atlases=11,rgbaBytesNoMips=44*1024*1024,runtimeBytes=sum(p.stat().st_size for p in O.glob('*.png')))
save(R/'src/art/ember-dwarf.json',m);save(O/'manifest.json',m);save(A/'packing.json',records)
im=Image.open(R/'assets/ui/chain-counter-v2/source/counter.png').convert('RGBA')
for i in range(6):
 cell=im.crop((round(i%3*im.width/3),round(i//3*im.height/2),round((i%3+1)*im.width/3),round((i//3+1)*im.height/2))).resize((256,256),Image.Resampling.LANCZOS)
 for base in ['public','scene/assets']:
  p=R/base/'art/chain-counter';p.mkdir(parents=True,exist_ok=True);cell.save(p/f'{i+7}.png',optimize=True)
save(D/'assets.json',{'version':'0.44.0','addedCharacterDecodedBytes':4194304,'addedUIDecodedBytes':1572864,'preservedAtlas9CellsSha256':old,'sources':{p.name:sha(p.read_bytes()) for p in (A/'source').glob('*.png')},'frames':records})
print('Packed 30 unique aerial drawings and six counter extensions. One extra character atlas.')
