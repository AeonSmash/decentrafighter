"""Compose unchanged atlas cells into a before/after transition review GIF."""
import json
from pathlib import Path
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'review/cast-transitions-v1'
samples=json.loads((OUT/'samples.json').read_text())['samples'];cache={};frames=[]
for i,s in enumerate(samples):
 if i%3:continue
 canvas=Image.new('RGB',(768,422),'#211c29');draw=ImageDraw.Draw(canvas)
 draw.text((14,10),s['phase']+' (scripted, normal speed)',fill='#eadcc6')
 for col,key in enumerate(['raw','frame']):
  f=s[key]
  if f['sheet'] not in cache:cache[f['sheet']]=Image.open(ROOT/'public/art/marionette-sprites'/f['sheet']).convert('RGBA')
  im=cache[f['sheet']].crop((f['x'],f['y'],f['x']+192,f['y']+192)).resize((384,384),Image.Resampling.NEAREST)
  canvas.paste(im,(col*384,24),im);draw.line((col*384,360,(col+1)*384,360),fill='#705d66')
  draw.text((col*384+14,398),'Direct switches' if col==0 else 'Connected transitions',fill='#dfb76e')
 frames.append(canvas)
frames[0].save(OUT/'comparison.gif',save_all=True,append_images=frames[1:],duration=50,loop=0,optimize=True)
print('Rendered transition comparison at 20 fps; live rehearsal runs at 60 Hz.')
