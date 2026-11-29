"""Review rendering of the actual selector's poses, without editing source artwork."""
from pathlib import Path
import json
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parents[1];D=R/'review/tendai-head-kicks-v2'
m=json.loads((R/'src/art/tendai.json').read_text());flow=json.loads((D/'flow.json').read_text());cache={};frames=[]
length=max(len(x) for x in flow.values())
for tick in range(0,length,3):
 im=Image.new('RGB',(900,400),'#241e2c');d=ImageDraw.Draw(im);d.line((10,320,890,320),fill='#a28b6a')
 for index,(name,seq) in enumerate(flow.items()):
  state=seq[min(tick,len(seq)-1)];s=state['selection'];f=m['animations'][s['clip']]['frames'][s['frame']]
  key=f['sheet'];cache.setdefault(key,Image.open(R/'public/art/scene'/key).convert('RGBA'))
  tile=cache[key].crop((f['x'],f['y'],f['x']+192,f['y']+192))
  if index:tile=tile.transpose(Image.Transpose.FLIP_LEFT_RIGHT)
  tile=tile.resize((576,576),Image.Resampling.NEAREST)
  facing=1 if index==0 else -1;x=180+index*540+state['x']*3
  im.paste(tile,(round(x-288+facing*s['offsetX']*3),round(320-504-s['offsetY']*3)),tile)
  d.text((30+index*450,350),name.upper()+' HEAD KICK',fill='#f5cc80');d.text((30+index*450,373),state['phase'],fill='#d5c1df')
 frames.append(im)
frames[0].save(D/'kick-flow.gif',save_all=True,append_images=frames[1:],duration=50,loop=0,optimize=True)
