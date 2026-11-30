"""Package original kick drawings with fixed source scale and explicit pelvis anchors.
Alpha <16 is discarded by the same technical atlas gutter policy as existing sprites.
No pose synthesis, limb warping, or per-frame scale changes.
"""
from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json,hashlib,shutil
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/shared-kicks-v1';D=R/'review/arcade-coach-v1';O=R/'public/art/shared-kicks-v1';N=R/'scene/assets/art/shared-kicks-v1'
for p in [D,O,N]:p.mkdir(parents=True,exist_ok=True)
# Coordinates relative to the source's 5x2 equal cells; world y is measured above feet.
config={
 'ontherise-air':{'scale':.40,'hipY':70,'hips':[(222,212),(220,215),(225,216),(224,214),(210,216),(218,217),(224,217),(225,215),(225,214),(225,214)],'contact':[359,156]},
 'empress-air':{'scale':.36,'hipY':62,'hips':[(231,222),(226,223),(228,223),(222,228),(216,231),(221,227),(224,225),(226,224),(229,222),(230,222)],'contact':[364,221]},
 'dwarf-air':{'scale':.31,'hipY':44,'hips':[(215,218),(218,219),(216,218),(215,218),(210,219),(211,219),(215,219),(216,219),(215,219),(215,219)],'contact':[362,196]},
 'dwarf-roundhouse':{'scale':.31,'hipY':44,'hips':[(216,211),(214,211),(213,211),(211,211),(208,211),(212,211),(213,211),(214,211),(215,211),(216,211)],'contact':[355,158]},
}
m={'clips':{},'details':{},'completePaths':[],'sheets':[],'contacts':{}};records={}
for name,c in config.items():
 src=A/(name+'-clean.png');im=Image.open(src).convert('RGBA');a=np.array(im);a[a[:,:,3]<16]=0;im=Image.fromarray(a)
 assert np.mean(a[:,:,3]==0)>.45,(name,'background is not transparent')
 low=Image.new('RGBA',(1024,384));high=Image.new('RGBA',(1024,1024));x=y=rowh=0;frames=[];records[name]=[]
 review=Image.new('RGB',(1920,216),'#292235');draw=ImageDraw.Draw(review)
 for i in range(10):
  gx=round(i%5*im.width/5);gy=round(i//5*im.height/2);box=(gx,gy,round((i%5+1)*im.width/5),round((i//5+1)*im.height/2))
  cell=im.crop(box);b=cell.getbbox();assert b,(name,i)
  cut=cell.crop(b);scale=c['scale'];hip=c['hips'][i];ax,ay=hip[0],hip[1]+c['hipY']/scale
  if name=='dwarf-roundhouse':
   mask=np.array(cell)[:,:,3]>=128;bottom=np.where(mask)[0].max()+1;cols=np.where(mask[max(0,bottom-8):bottom].any(axis=0))[0]
   # Planted boot, not the extended foot. Neutral stance root remains under torso.
   ax=float((cols.min()+cols.max())/2) if i in [0,1,8,9] else float(cols.min()+min(32,cols.max()-cols.min())/2)+22
   ay=bottom
  dx=round(96+(b[0]-ax)*scale);dy=round(168+(b[1]-ay)*scale)
  sw=round(cut.width*scale);sh=round(cut.height*scale)
  assert dx>=0 and dy>=0 and dx+sw<192 and dy+sh<192,(name,i,dx,dy,sw,sh)
  tile=Image.new('RGBA',(192,192));tile.paste(cut.resize((sw,sh),Image.Resampling.LANCZOS),(dx,dy));lx=i%5*192;ly=i//5*192;low.paste(tile,(lx,ly))
  hw,hh=sw*2,sh*2
  if x+hw+8>1024:x=0;y+=rowh;rowh=0
  assert y+hh+8<=1024,(name,'atlas overflow')
  high.paste(cut.resize((hw,hh),Image.Resampling.LANCZOS),(x+4,y+4))
  path='shared-kicks-v1/'+name+'.png';hp='shared-kicks-v1/'+name+'-detail.png'
  f={'sheet':name+'.png','x':lx,'y':ly,'w':192,'h':192,'pose':i,'back':[-16,104],'rotation':0,'backToAudience':False}
  frames.append(f);m['details'][f'{path}|{lx}|{ly}|192|192']={'path':hp,'x':x,'y':y,'w':hw+8,'h':hh+8,'ox':dx-2,'oy':dy-2}
  records[name].append({'pose':i,'source':src.name,'crop':list(box),'bounds':list(b),'anchor':[ax,ay],'scale':scale,'destination':[dx,dy,sw,sh]})
  if i==4:m['contacts'][name]={'x':round((c['contact'][0]-ax)*scale,2),'y':float(round((ay-c['contact'][1])*scale,2)),'r':9}
  review.paste(tile,(i*192,0),tile);draw.line((i*192,168,(i+1)*192,168),fill='#7c7088');draw.text((i*192+5,196),name+' '+str(i+1),fill='white')
  x+=hw+8;rowh=max(rowh,hh+8)
 m['clips'][name]=frames;m['completePaths'].append(path);m['sheets'].append(hp)
 low.save(O/(name+'.png'),optimize=True);high.save(O/(name+'-detail.png'),optimize=True)
 for file in [name+'.png',name+'-detail.png']:shutil.copy2(O/file,N/file)
 review.save(D/(name+'-aligned.png'))
for p,v in [(R/'src/art/shared-kicks.json',m),(A/'packing.json',records),(R/'vendor/ruwa/data/shared-kick-contacts.json',m['contacts'])]:p.write_text(json.dumps(v,indent=2,default=lambda x:x.item())+'\n')
print(json.dumps({'clips':len(config),'poses':40,'contacts':m['contacts'],'bytes':sum(p.stat().st_size for p in O.glob('*.png'))}))
