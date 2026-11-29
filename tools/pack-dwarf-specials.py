"""Append 30 aligned drawings to free atlas cells; preserve installed frame pixels."""
from pathlib import Path
import json, hashlib, shutil
from PIL import Image, ImageDraw
import numpy as np
from scipy import ndimage
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/ember-dwarf-specials-v2';O=R/'public/art/ember-dwarf-v1';D=R/'review/dwarf-specials-v2';D.mkdir(parents=True,exist_ok=True)
save=lambda p,v:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m=json.loads((R/'src/art/ember-dwarf.json').read_text())
atlases={8:Image.open(O/'ember-dwarf-8.png').convert('RGBA'),9:Image.new('RGBA',(1024,1024))}
prior=hashlib.sha256(atlases[8].crop((0,0,960,384)).tobytes()).hexdigest()
scale=96/350;records=[]
for row,(source,clip) in enumerate([('starter','brawlers-call'),('ram','cinder-ram'),('breath','backdraft')]):
 im=Image.open(A/'source'/f'{source}.png').convert('RGBA');frames=[]
 preview=Image.new('RGB',(1920,216),'#272132');draw=ImageDraw.Draw(preview)
 for i in range(10):
  x0=round((i%5)*im.width/5);x1=round((i%5+1)*im.width/5);y0=round((i//5)*im.height/2);y1=round((i//5+1)*im.height/2)
  crop=im.crop((x0,y0,x1,y1));arr=np.array(crop)
  # Isolate the character within its cell; preserve generated alpha, including fine hair.
  labels,n=ndimage.label(arr[:,:,3]>=40);sizes=np.bincount(labels.ravel());sizes[0]=0
  keep=ndimage.binary_dilation(labels==sizes.argmax(),iterations=3);arr[:,:,3]=np.where(keep,arr[:,:,3],0);crop=Image.fromarray(arr)
  box=crop.getbbox();cut=crop.crop(box);small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
  root=(198,382);dx=round(96-(root[0]-box[0])*scale);dy=round(168-(root[1]-box[1])*scale)
  assert min(dx,dy)>=0 and dx+small.width<=192 and dy+small.height<=192,(clip,i,dx,dy,small.size)
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));slot=10+row*10+i;sheet=8+slot//25;cell=slot%25;px=cell%5*192;py=cell//5*192
  atlases[sheet].paste(tile,(px,py));frames.append({'sheet':f'ember-dwarf-{sheet}.png','x':px,'y':py,'w':192,'h':192,'pose':i})
  records.append({'clip':clip,'pose':i,'sourceCell':[x0,y0,x1,y1],'sourceRoot':root,'scale':scale,'translation':[dx,dy],'bounds':tile.getbbox(),'sha256':hashlib.sha256(tile.tobytes()).hexdigest()})
  preview.paste(tile,(i*192,0),tile);draw.line((i*192,168,(i+1)*192,168),fill='#ac8650');draw.text((i*192+4,196),str(i+1),fill='white')
 m['animations'][clip]={'frames':frames,'loop':False,'contactFrame':4};preview.save(D/f'{clip}.png')
assert prior==hashlib.sha256(atlases[8].crop((0,0,960,384)).tobytes()).hexdigest()
for i,im in atlases.items():
 im.save(O/f'ember-dwarf-{i}.png',optimize=True);shutil.copy2(O/f'ember-dwarf-{i}.png',R/f'scene/assets/art/ember-dwarf-v1/ember-dwarf-{i}.png')
m['specialChainRevision']='v2';m['counts'].update(characterFrames=230,clips=23,atlases=10,rgbaBytesNoMips=40*1024*1024,runtimeBytes=sum(p.stat().st_size for p in O.glob('*.png')))
save(R/'src/art/ember-dwarf.json',m);save(O/'manifest.json',m);save(A/'packing.json',records)
save(D/'assets.json',{'addedDecodedCharacterBytes':4194304,'preservedFurnaceCellsSha256':prior,'sources':{p.name:sha(p) for p in (A/'source').glob('*.png')},'packed':{p.name:sha(p) for p in O.glob('*.png')}})
# Counters are small UI textures, not character resolution upgrades.
im=Image.open(R/'assets/ui/chain-counter-v1/source/counter.png').convert('RGBA')
for i in range(6):
 cell=im.crop((i%3*512,i//3*512,(i%3+1)*512,(i//3+1)*512)).resize((256,256),Image.Resampling.LANCZOS)
 for base in ['public','scene/assets']:
  p=R/base/'art/chain-counter';p.mkdir(parents=True,exist_ok=True);cell.save(p/f'{i+1}.png',optimize=True)
print('30 poses, 10 frames each. One additional character atlas; existing frame pixels preserved. Six 256px counter badges.')
