from pathlib import Path
from PIL import Image,ImageDraw,ImageFont
import shutil
R=Path(__file__).resolve().parents[1];O=R/'public/art/fight-coach-v1';O.mkdir(parents=True,exist_ok=True)
keys=['1','2','E','F','SPACE','A','D','W','S','3','4','SHIFT','PAUSE','A / D','T','+']
im=Image.new('RGBA',(1024,256));d=ImageDraw.Draw(im)
for i,key in enumerate(keys):
 x=i%8*128;y=i//8*128
 d.polygon([(x+12,y+8),(x+116,y+8),(x+124,y+20),(x+116,y+112),(x+104,y+122),(x+8,y+116),(x+4,y+28)],fill='#120e26',outline='#fbcc58',width=4)
 d.polygon([(x+15,y+15),(x+110,y+15),(x+116,y+24),(x+109,y+101),(x+18,y+101)],fill='#5d286e',outline='#ec81ca',width=2)
 d.line([(x+18,y+106),(x+105,y+106)],fill='#fbcc58',width=4)
 font=ImageFont.truetype('C:/Windows/Fonts/arialbd.ttf',59 if len(key)==1 else 26)
 d.text((x+64,y+57),key,font=font,anchor='mm',fill='#fff4c6',stroke_width=2,stroke_fill='#10091c')
im.save(O/'keys.png',optimize=True)
im=Image.new('RGBA',(512,256));d=ImageDraw.Draw(im)
d.polygon([(0,22),(58,22),(72,0),(106,15),(470,8),(506,38),(486,58),(511,218),(462,246),(56,239),(20,256),(27,224),(0,214)],fill='#120e26ed',outline='#f9c956',width=5)
for y in range(40,225,12):d.line([(16,y),(490,y-18)],fill='#49244d55',width=2)
d.line([(35,28),(465,22)],fill='#f278bf',width=5)
im.save(O/'burst.png',optimize=True)
D=R/'scene/assets/art/fight-coach-v1';D.mkdir(parents=True,exist_ok=True)
for p in O.glob('*.png'):shutil.copy2(p,D/p.name)
print('Packed two original arcade coach UI textures')
