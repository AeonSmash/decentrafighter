"""Pack authored recoil recovery into spare existing cells; preserve original pixels."""
from pathlib import Path
import copy,hashlib,json,shutil
from PIL import Image,ImageDraw
import numpy as np
from scipy import ndimage
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/cast-reactions-v1';D=R/'review/cast-reactions-v1'
def read(p):return json.loads(p.read_text(encoding='utf-8'))
def save(p,j):p.write_text(json.dumps(j,indent=2)+'\n',encoding='utf-8')
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def box(im):return im.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
def sole(im):
 b=box(im);xs=np.where((np.asarray(im)[:,:,3]>=128)[b[3]-3:b[3]].any(axis=0))[0]
 groups=np.split(xs,np.where(np.diff(xs)>3)[0]+1)
 return float(groups[0].mean()),b[3]
def tile(f):
 im=Image.open(R/'public/art/marionette-sprites'/f['sheet']).convert('RGBA')
 return im.crop((f['x'],f['y'],f['x']+192,f['y']+192))
def clip(frames,ticks):return dict(loop=False,duration=sum(ticks),frames=[dict(f,ticks=t) for f,t in zip(frames,ticks)])
(A/'packed').mkdir(exist_ok=True);(A/'baseline-atlases').mkdir(exist_ok=True);D.mkdir(exist_ok=True)
occupied={tuple(f) for f in read(A/'baseline-occupied.json')};report={}
rows=[('curtain-rigger','marionette-sprites','curtain-impacts-v1.png'),('counterweight-rigger','counterweight-fight','counterweight-support-v1.png'),('midnight-marionette','marionette-fight','midnight-marionette-grapple-v1.png')]
for char,manifest,sheet in rows:
 data=read(A/f'baseline-{manifest}.json');cs=data['characters'][char]['animations'] if manifest=='marionette-sprites' else data['animations'];old=copy.deepcopy(cs)
 path=A/'baseline-atlases'/sheet
 if not path.exists():shutil.copyfile(R/'public/art/marionette-sprites'/sheet,path)
 original=Image.open(path).convert('RGBA');atlas=original.copy();sourcePath=A/'source'/f'{char}.png';source=Image.open(sourcePath).convert('RGBA')
 labels,n=ndimage.label(np.asarray(source)[:,:,3]>=128);sizes=np.bincount(labels.ravel());sizes[0]=0;boxes=[]
 for label in np.argsort(sizes)[-4:]:
  yy,xx=np.where(labels==label);boxes.append((int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1)))
 boxes.sort(key=lambda b:b[1]);boxes=[b for i in [0,2] for b in sorted(boxes[i:i+2],key=lambda b:b[0])]
 ready=old['Jab']['frames'][-1] if char=='curtain-rigger' else old['Idle']['frames'][0]
 ref=tile(ready);rb=box(ref);scale=(rb[3]-rb[1])/(boxes[3][3]-boxes[3][1])
 slots=[(x,y) for y in range(0,atlas.height-191,192) for x in range(0,atlas.width-191,192) if (sheet,x,y) not in occupied];assert len(slots)>=4
 new=[];audit=[]
 for i,b in enumerate(boxes):
  im=source.crop(b);im=im.resize((round(im.width*scale),round(im.height*scale)),Image.Resampling.NEAREST)
  # Whole-pose translation only; one scale per sheet, soles/hover tip on common base.
  ax,ay=sole(im);tx,ty=sole(ref);ox,oy=round(tx-ax),round(ty-ay)
  bounds=box(im);assert 0<=bounds[0]+ox<bounds[2]+ox<=192 and 0<=bounds[1]+oy<bounds[3]+oy<=192
  cell=Image.new('RGBA',(192,192));cell.paste(im,(ox,oy));x,y=slots[i];atlas.paste(cell,(x,y))
  f=dict(sheet=sheet,x=x,y=y,w=192,h=192,pose=400+i,ticks=1);new.append(f)
  audit.append(dict(sourceCrop=b,uniformScale=scale,translation=[ox,oy],bounds=box(cell),supportAnchor=sole(cell),targetAnchor=[tx,ty],frame=f))
 if char=='curtain-rigger':
  b=old['Hit_Body']['frames'];h=old['Hit_Head']['frames']
  cs['Hit_Body']=clip([b[0],b[1],new[0],b[3],new[2],ready],[4,3,4,3,3,3])
  cs['Hit_Head']=clip([h[0],h[1],new[1],h[2],h[3],new[3],ready],[4,3,3,3,2,3,2])
  cs['Block_Low']=clip([old['Guard_Low']['frames'][0]], [18])
 else:
  b=old['Hit_Body']['frames'];h=old['Hit_Head']['frames']
  cs['Hit_Body']=clip([b[0],new[0],new[2],new[3],ready],[4,5,5,3,3])
  cs['Hit_Head']=clip([h[0],h[1],h[0],new[1],new[3],ready],[4,3,3,5,3,2])
 cs['Block_Release']=clip([old['Block']['frames'][0],new[3],ready],[4,10,4])
 cs['Block_Low_Release']=clip([cs['Block_Low']['frames'][0],new[2],new[3],ready],[4,6,4,4])
 # Add the rising knee/hip extension before the exact original ready endpoint.
 g=copy.deepcopy(old['Get_Up']);tail=g['frames'][-1];ticks=tail['ticks'];tail['ticks']=max(2,ticks//2)
 g['frames'].insert(len(g['frames'])-1,dict(new[2],ticks=ticks-tail['ticks']));cs['Get_Up']=g
 if char=='curtain-rigger':
  # The old sequence returned to floor pose 51 after already reaching a squat.
  f=old['Get_Up']['frames'];cs['Get_Up']=clip([f[0],f[1],f[2],f[4],f[5],new[2],f[6],f[7]],[8,7,8,7,8,7,7,8])
 for n,x,y in occupied:
  if n==sheet:assert atlas.crop((x,y,x+192,y+192)).tobytes()==original.crop((x,y,x+192,y+192)).tobytes()
 atlas.save(A/'packed'/sheet,optimize=True)
 for folder in ['public/art/marionette-sprites','scene/assets/art/marionette-sprites']:shutil.copyfile(A/'packed'/sheet,R/folder/sheet)
 save(R/f'src/art/{manifest}.json',data);save(A/f'installed-{manifest}.json',data)
 report[char]=dict(atlas=sheet,dimensions=atlas.size,beforeBytes=path.stat().st_size,afterBytes=(A/'packed'/sheet).stat().st_size,sha256=sha(A/'packed'/sheet),sourceSha256=sha(sourcePath),audit=audit,originalPixelsUnchanged=True)
 # Diagnostic composition, no authoring changes to source pixels.
 view=Image.new('RGB',(1728,4*216),'#262130');draw=ImageDraw.Draw(view)
 for row,name in enumerate(['Hit_Body','Hit_Head','Get_Up','Block_Release']):
  for col,f in enumerate(cs[name]['frames']):
   im=tile(f);view.paste(im,(col*192,row*216),im);draw.line((col*192,row*216+168,(col+1)*192,row*216+168),fill='#705d66');draw.text((col*192+4,row*216+192),f"{name} {f['pose']} / {f['ticks']}t",fill='white')
 view.save(D/f'{char}-sequences.png')
save(A/'packing.json',report)
# This atlas also contains preserved grapple cells; keep its consumer hash current.
grapple=read(R/'src/art/grapple-strikes.json')
grapple['characters']['midnight-marionette']['sha256']=report['midnight-marionette']['sha256']
save(R/'src/art/grapple-strikes.json',grapple)
print('Installed 12 recovery poses using spare cells in three loaded atlases. Original impact/attack pixels preserved.')
