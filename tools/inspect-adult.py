from pathlib import Path
from PIL import Image,ImageDraw
import numpy as np,json
root=Path(__file__).resolve().parents[1];p=root/'assets/animations/tendai-adult-v1'
b=json.loads((p/'candidate.json').read_text());contact={};foot={}
for n in ['walk','walk-back','jab','cross','weak-kick','strong-kick']:
 a=np.asarray(Image.open(p/f'packed/{n}.png'))
 foot[n]=[]
 for i in range(a.shape[1]//192):
  xs=np.where((a[:,i*192:(i+1)*192,3]>=128)[164:169].any(axis=0))[0]
  groups=np.split(xs,np.where(np.diff(xs)>3)[0]+1)
  foot[n].append([(int(g[0])-96,int(g[-1])-96) for g in groups if len(g)])
print(json.dumps(foot))
names=[n for n,r in b['review']['clips'].items() if r.get('phaseFrames')]
qa=Image.new('RGB',(768,len(names)*192),'#211d29');d=ImageDraw.Draw(qa)
for row,n in enumerate(names):
 sheet=Image.open(p/f'packed/{n}.png'); indices=b['review']['clips'][n]['phaseFrames']['active']
 for col,i in enumerate(indices[:4]):
  im=sheet.crop((i*192,0,(i+1)*192,192));qa.paste(im,(col*192,row*192),im)
  d.text((col*192+3,row*192+3),f'{n} {i}',fill='white')
  for x in [96,128,160]:d.line((col*192+x,row*192,col*192+x,row*192+191),fill='#524453')
  for y in [64,96,128,168]:d.line((col*192,row*192+y,col*192+191,row*192+y),fill='#524453')
qa.save(root/'review/adult-active-contacts.png')
