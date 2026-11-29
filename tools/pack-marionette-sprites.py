"""Pack authored RGBA poses without painting, warping, or per-frame resizing."""
from pathlib import Path
import hashlib,json,statistics,shutil
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'assets/animations/marionette-sprites-v1'
OUT=BASE/'packed';OUT.mkdir(exist_ok=True)
REVIEW=ROOT/'review/marionette-sprites-v1';REVIEW.mkdir(exist_ok=True)
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def bounds(im):return im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
def extract(key):
 p=BASE/'source'/f'{key}.png';im=Image.open(p).convert('RGBA');a=np.asarray(im);labels,n=ndimage.label(a[:,:,3]>=128);sizes=np.bincount(labels.ravel())
 boxes=[(s[1].start,s[0].start,s[1].stop,s[0].stop) for i,s in enumerate(ndimage.find_objects(labels),1) if sizes[i]>1500]
 cols=2 if key=='curtain-low-kick' else 4
 assert len(boxes)==cols*cols,(key,len(boxes))
 boxes.sort(key=lambda b:((b[1]+b[3])/2//(im.height/cols),b[0]))
 heights=[b[3]-b[1] for b in (boxes[3:4] if cols==2 else boxes[:4])]
 target=128 if key=='marionette-a' else 112
 scale=target/statistics.median(heights)
 frames=[];records=[]
 for i,b in enumerate(boxes):
  crop=(max(0,b[0]-2),max(0,b[1]-2),min(im.width,b[2]+2),min(im.height,b[3]+2));tile=im.crop(crop);tile=tile.resize((round(tile.width*scale),round(tile.height*scale)),Image.Resampling.NEAREST)
  bb=bounds(tile);alpha=np.asarray(tile)[:,:,3]>=128
  xs=np.where(alpha[max(bb[1],bb[3]-4):bb[3]].any(axis=0))[0];groups=np.split(xs,np.where(np.diff(xs)>3)[0]+1)
  # Supporting rear shoe pins attacks; whole-pose translations never stretch anatomy.
  anchor=float(np.mean(groups[0]));ox=round(76-anchor);oy=168-bb[3]
  if key=='marionette-a':
   ox=round(96-(bb[0]+bb[2])/2)
   oy=round(160+(crop[1]-(i//4)*im.height/4-303)*scale)
  if key=='curtain-b' and i>=8:ox=round(96-(bb[0]+bb[2])/2)
  if key=='counterweight-a':ox=round(96-(bb[0]+bb[2])/2)
  frame=Image.new('RGBA',(192,192));frame.paste(tile,(ox,oy));fb=bounds(frame)
  assert ox+bb[0]>=0 and ox+bb[2]<=192 and oy+bb[1]>=0 and oy+bb[3]<=192,(key,i,bb,ox,oy)
  frames.append(frame);records.append({'source':p.relative_to(ROOT).as_posix(),'sha256':sha(p),'pose':i,'crop':crop,'uniformSheetScale':scale,'translation':[ox,oy],'alphaBounds':fb})
 return frames,records
sources={k:extract(k) for k in ['curtain-a','curtain-b','curtain-low-kick','counterweight-a','marionette-a']}
def seq(key,indices,ticks):return [(key,i,t) for i,t in zip(indices,ticks if isinstance(ticks,list) else [ticks]*len(indices))]
a=lambda ids,t:seq('curtain-a',ids,t)
b=lambda ids,t:seq('curtain-b',ids,t)
plans={
 'curtain-rigger':{
 'Idle':a([0,1,2,3,2,1],12),'Guard':b([4],60),'Guard_Low':b([5],60),
 'Walk':a([4,5,6,7],9),'Walk_Back':a([7,6,5,4],9),
 'Tell_Jab':a([8,9],11),'Tell_Sweep':a([8],18)+seq('curtain-low-kick',[0],18),'Tell_Lunge':b([0,1],24),
 'Jab':a([9,10,11,8],[4,3,5,6]),'Sweep':seq('curtain-low-kick',[0,1,2],[12,5,14])+a([8],15),
 'Lunge':b([1,2,3],[11,8,15])+a([8],14),
 'Hit':b([6,7],[8,8])+a([8],8),'Block':b([4],18),'Defeat':b([8,9,10,11],[12,15,18,27]),
 'Get_Up':b([11,13,14],[15,15,15])+a([8],15),'Taunt':a([0,1,2,3,2,1],20)},
 'counterweight-rigger':{name:seq('counterweight-a',ids,t) for name,ids,t in [('Idle',[0,1,2,3,2,1],16),('Hammerfist',[4,5,6,3],[20,16,10,26]),('Weight_Slam',[8,9,10,11,0],[18,18,12,24,18]),('Stomp',[12,13,14,0],[18,22,10,22])]},
 'midnight-marionette':{name:seq('marionette-a',ids,t) for name,ids,t in [('Idle_Hover',[0,1,2,3,2,1],20),('Conduct_Sweep',[4,5,6,7],[24,18,18,30]),('String_Pull',[8,9,10,11],[24,18,18,30]),('Control_Break',[12,13,14,15],[12,12,24,24])]}}
manifest={'cell':192,'atlasSize':1024,'origin':[96,168],'fps':60,'characters':{}}
for character,clips in plans.items():
 keys=list(dict.fromkeys((key,i) for frames in clips.values() for key,i,t in frames));atlases=[Image.new('RGBA',(1024,1024)) for _ in range((len(keys)+24)//25)];lookup={};audit=[]
 for index,(key,i) in enumerate(keys):
  page=index//25;x=index%5*192;y=(index%25)//5*192;im,records=sources[key];atlases[page].paste(im[i],(x,y));lookup[(key,i)]={'sheet':f'{character}-{page}.png','x':x,'y':y,'w':192,'h':192,'pose':index};audit.append({**records[i],'atlas':lookup[(key,i)]})
 for i,atlas in enumerate(atlases):atlas.save(OUT/f'{character}-{i}.png')
 data={'poses':len(keys),'animations':{name:{'loop':name in ['Idle','Idle_Hover','Guard','Guard_Low','Walk','Walk_Back'],'duration':sum(t for _,_,t in frames),'frames':[{**lookup[(key,i)],'ticks':t} for key,i,t in frames]} for name,frames in clips.items()}}
 manifest['characters'][character]=data
 (BASE/f'{character}-packing.json').write_text(json.dumps(audit,indent=2)+'\n')
 # Deterministic GIF assembly from already authored poses, not synthesized motion.
 showcase=['Idle','Jab','Sweep','Lunge','Defeat','Get_Up'] if character=='curtain-rigger' else list(clips)
 rendered=[];times=[]
 for name in showcase:
  for key,i,t in clips[name]:
   canvas=Image.new('RGBA',(480,480),(29,24,37,255));sprite=sources[key][0][i].resize((480,480),Image.Resampling.NEAREST);canvas.alpha_composite(sprite);draw=ImageDraw.Draw(canvas);draw.text((14,16),character.replace('-',' ')+' / '+name,fill='#efd5a7');rendered.append(canvas.convert('RGB'));times.append(round(t/60*1000))
 rendered[0].save(REVIEW/f'{character}-sprites.gif',save_all=True,append_images=rendered[1:],duration=times,loop=0,optimize=True)
for target in [ROOT/'public/art/marionette-sprites',ROOT/'scene/assets/art/marionette-sprites']:
 target.mkdir(parents=True,exist_ok=True)
 for p in OUT.glob('*.png'):shutil.copy2(p,target/p.name)
(BASE/'manifest.json').write_text(json.dumps(manifest,indent=2)+'\n')
shutil.copy2(BASE/'manifest.json',ROOT/'src/art/marionette-sprites.json')
provenance={'generator':'built-in image_gen','pixelOperations':'RGBA whole-pose crop, uniform sheet scaling (nearest), translation, atlas packing; no image-painted anatomy or individual pose scaling','sources':{p.name:sha(p) for p in (BASE/'source').glob('*.png')},'prompts':{p.name:sha(p) for p in (BASE/'prompts').glob('*.txt')},'atlases':{p.name:{'sha256':sha(p),'bytes':p.stat().st_size} for p in OUT.glob('*.png')},'status':'sprite direction and animation pilot; owner acceptance pending'}
(BASE/'provenance.json').write_text(json.dumps(provenance,indent=2)+'\n')
print(json.dumps({k:{'poses':v['poses'],'clips':len(v['animations'])} for k,v in manifest['characters'].items()},indent=2))
