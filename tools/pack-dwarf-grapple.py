"""Fill the twenty reserved tiles. Original art: imagegen; only crop/register/downsample here."""
from pathlib import Path
import json,hashlib
import numpy as np
from PIL import Image,ImageDraw
from scipy import ndimage
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/ember-dwarf-grapple-v1';D=R/'review/ember-dwarf-grapple-v1';O=R/'public/art/ember-dwarf-v1'
read=lambda p:json.loads(p.read_text(encoding='utf-8'))
save=lambda p,v:p.write_text(json.dumps(v,indent=2)+'\n',encoding='utf-8')
sha=lambda p:hashlib.sha256(p.read_bytes()).hexdigest()
m=read(A/'baseline/manifest.json');before=read(R/'review/ember-dwarf-defense-v1/build.json')['allAtlasHashes']
assert {n:sha(O/n) for n in before}==before,'Run after defense pack; review changed baseline first'
S=96/356
atlas=Image.open(A/'baseline/ember-dwarf-7.png').convert('RGBA');assert sha(A/'baseline/ember-dwarf-7.png')==before['ember-dwarf-7.png']
idle=m['animations']['idle']['frames'][0];master=Image.open(O/idle['sheet']).convert('RGBA').crop((idle['x'],idle['y'],idle['x']+192,idle['y']+192))
roots={'grab':[200,595,986,1382,1785,198,596,991,1383,1782],'throw':[198,591,977,1375,1786,205,608,1005,1404,1800]}
hands={'grab':[[312,153],[729,128],[1133,129],[1541,121],[1928,137],[322,553],[708,562],[1106,566],[1504,569],[1899,571]],
       'throw':[[310,155],[729,185],[1075,72],[1347,30],[1697,58],[40,599],[449,655],[861,575],[1262,560],[1665,559]]}
audit={};tiles=[]
for name in ['grab','throw']:
 p=A/'source'/f'{name}.png';im=Image.open(p).convert('RGBA');arr=np.array(im);lab,n=ndimage.label(arr[:,:,3]>=128);sizes=np.bincount(lab.ravel());sizes[0]=0
 boxes=[]
 for k in range(1,n+1):
  if sizes[k]<sizes.max()*.1:continue
  yy,xx=np.where(lab==k);boxes.append((int(xx.min()),int(yy.min()),int(xx.max()+1),int(yy.max()+1),k))
 boxes.sort(key=lambda b:((b[1]+b[3])//2//(im.height//2),b[0]));assert len(boxes)==10
 frames=[];records=[];row=[]
 for i,bb in enumerate(boxes):
  b=(max(0,bb[0]-4),max(0,bb[1]-4),min(im.width,bb[2]+4),min(im.height,bb[3]+4))
  # Connected-component crop excludes neighboring sprites whose bounding boxes overlap.
  cut=arr[b[1]:b[3],b[0]:b[2]].copy();mask=ndimage.binary_dilation(lab[b[1]:b[3],b[0]:b[2]]==bb[4],iterations=4);cut[:,:,3]=np.where(mask,cut[:,:,3],0)
  crop=Image.fromarray(cut);small=crop.resize((round(crop.width*S),round(crop.height*S)),Image.Resampling.LANCZOS)
  aa=np.asarray(small);ys,xs=np.where(aa[:,:,3]>=128);bottom=int(ys.max());dy=168-bottom;dx=round(96-(roots[name][i]-b[0])*S)
  assert dx>0 and dx+small.width<192 and dy>0 and dy+small.height<192,(name,i,'clipped')
  tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy));shared=None;mirror=1
  hand={'x':round(dx+(hands[name][i][0]-b[0])*S-96,3),'height':round(168-dy-(hands[name][i][1]-b[1])*S,3)}
  if name=='grab' and i==0:tile=master.copy();shared='idle:0'
  if name=='throw' and i==0:tile=tiles[9].copy();hand=m['animations']['grab']['grips'][9];shared='grab:9'
  if name=='throw' and i==9:tile=master.copy();mirror=-1;shared='idle:0 mirrored at render'
  slot=5+len(tiles);atlas.paste(tile,(slot%5*192,slot//5*192));tiles.append(tile);row.append(tile)
  frames.append({'sheet':'ember-dwarf-7.png','x':slot%5*192,'y':slot//5*192,'w':192,'h':192,'pose':i,'mirror':mirror})
  records.append({'sourceBounds':list(b),'sourceHand':hands[name][i],'sourceRootX':roots[name][i],'uniformScale':S,'translation':[dx,dy],'groundY':168,'alphaBounds':tile.getbbox(),'sharedEndpoint':shared,'pixelSha256':hashlib.sha256(tile.tobytes()).hexdigest(),'grip':hand})
 assert len({r['pixelSha256'] for r in records})==10
 m['animations'][name]={'frames':frames,'loop':False,'grips':[r['grip'] for r in records],'contactFrame':4 if name=='grab' else None}
 audit[name]={'source':str(p.relative_to(R)),'sha256':sha(p),'uniqueDrawings':10,'frames':records}
 strip=Image.new('RGB',(1920,216),'#272132');dr=ImageDraw.Draw(strip)
 for i,t in enumerate(row):
  if frames[i]['mirror']==-1:t=t.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
  strip.paste(t,(i*192,0),t);dr.line((i*192,168,(i+1)*192,168),fill='#ac8650');dr.text((i*192+5,194),f'{name} {i+1}/10',fill='#f3d7a1')
 strip.save(D/f'{name}.png')
baseline=Image.open(A/'baseline/ember-dwarf-7.png').convert('RGBA')
assert np.array_equal(np.asarray(atlas)[:192],np.asarray(baseline)[:192]),'Old five tiles must remain unchanged'
atlas.save(O/'ember-dwarf-7.png',optimize=True)
assert all(sha(O/n)==h for n,h in before.items() if n!='ember-dwarf-7.png')
m['counts'].update(characterFrames=190,clips=19,runtimeBytes=sum((O/f'ember-dwarf-{i}.png').stat().st_size for i in range(8)))
m['grappleRevision']='grapple-v1'
save(O/'manifest.json',m);save(R/'src/art/ember-dwarf.json',m);save(A/'packing.json',audit)
save(A/'source-hashes.json',{str(p.relative_to(A)):sha(p) for folder in ['source','prompts'] for p in sorted((A/folder).glob('*')) if p.is_file()})
save(D/'build.json',{'counts':m['counts'],'preservedAtlasHashes':{n:h for n,h in before.items() if n!='ember-dwarf-7.png'},'oldAtlas7FirstRowSha256':hashlib.sha256(np.asarray(atlas)[:192].tobytes()).hexdigest(),'allAtlasHashes':{f'ember-dwarf-{i}.png':sha(O/f'ember-dwarf-{i}.png') for i in range(8)},'nativeIntegration':False})
print(json.dumps(m['counts']))
