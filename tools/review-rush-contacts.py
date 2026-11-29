from pathlib import Path
import json
from PIL import Image,ImageDraw
R=Path(__file__).resolve().parents[1];out=R/'review/ontherise-rush-v1'
sets=[('rigger',json.loads((R/'src/art/marionette-sprites.json').read_text(encoding='utf-8'))['characters']['curtain-rigger']['animations']),('counterweight',json.loads((R/'src/art/counterweight-fight.json').read_text(encoding='utf-8'))['animations']),('marionette',json.loads((R/'src/art/marionette-fight.json').read_text(encoding='utf-8'))['animations'])]
for name,clips in sets:
 sheet=Image.new('RGB',(1920,448),'#292235');dr=ImageDraw.Draw(sheet)
 for row,clip in enumerate(['Hit_Body','Hit_Head']):
  tick=0
  for i,f in enumerate(clips[clip]['frames']):
   im=Image.open(R/'public/art/marionette-sprites'/f['sheet']).convert('RGBA');im=im.crop((f['x'],f['y'],f['x']+192,f['y']+192));sheet.paste(im,(i*192,row*224),im)
   dr.line((i*192,row*224+168,(i+1)*192,row*224+168),fill='#886f55');dr.line((i*192,row*224+74,(i+1)*192,row*224+74),fill='#666688');dr.text((i*192+4,row*224+195),f'{clip} tick {tick}',fill='white');tick+=f['ticks']
 sheet.save(out/f'{name}-reactions.png')
