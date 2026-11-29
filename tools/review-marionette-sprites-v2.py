"""Before/after GIFs from the actual installed pose/exposure manifests (20 fps).
These are assembled previews, not recordings of a fight. No synthesized art.
"""
from pathlib import Path
import json
from PIL import Image,ImageDraw
ROOT=Path(__file__).resolve().parents[1];OUT=ROOT/'review/marionette-sprites-v2'
packs=[ROOT/'assets/animations'/f'marionette-sprites-v{v}' for v in [1,2]]
manifests=[json.loads((p/'manifest.json').read_text()) for p in packs]
cache={}
def at(c,t):
    for f in c['frames']:
        if t<f['ticks']:return f
        t-=f['ticks']
    return c['frames'][-1]
for character,names in {'curtain-rigger':['Idle','Walk','Jab','Sweep','Lunge','Defeat','Get_Up'],'counterweight-rigger':['Idle','Hammerfist','Weight_Slam','Stomp'],'midnight-marionette':['Idle_Hover','Conduct_Sweep','String_Pull','Control_Break']}.items():
    frames=[]
    for name in names:
        duration=manifests[1]['characters'][character]['animations'][name]['duration']
        for tick in range(0,duration,3):
            canvas=Image.new('RGB',(768,422),'#211c29');draw=ImageDraw.Draw(canvas)
            draw.text((14,9),character.replace('-',' ')+' / '+name.replace('_',' '),fill='#eadcc6')
            for v in [0,1]:
                f=at(manifests[v]['characters'][character]['animations'][name],tick);key=(v,f['sheet'])
                if key not in cache:cache[key]=Image.open(packs[v]/'packed'/f['sheet']).convert('RGBA')
                tile=cache[key].crop((f['x'],f['y'],f['x']+192,f['y']+192)).resize((384,384),Image.Resampling.NEAREST)
                canvas.paste(tile,(v*384,24),tile);draw.line((v*384,360,(v+1)*384,360),fill='#705d66')
                draw.text((v*384+14,398),'Previous' if v==0 else 'With in-between poses',fill='#dfb76e')
            frames.append(canvas)
    frames[0].save(OUT/f'{character}-comparison.gif',save_all=True,append_images=frames[1:],duration=50,loop=0,optimize=True)
print('Wrote three manifest-timed comparison GIFs.')

# Compact simultaneous cast reel for inline review; each actor keeps its own clock.
timelines={}
for character,names in {'curtain-rigger':['Idle','Walk','Jab','Sweep','Lunge','Defeat','Get_Up'],'counterweight-rigger':['Idle','Hammerfist','Weight_Slam','Stomp'],'midnight-marionette':['Idle_Hover','Conduct_Sweep','String_Pull','Control_Break']}.items():
    timelines[character]=[(name,manifests[1]['characters'][character]['animations'][name]) for name in names]
frames=[]
for time in range(0,max(sum(c['duration'] for _,c in timeline) for timeline in timelines.values()),3):
    canvas=Image.new('RGB',(960,368),'#211c29');draw=ImageDraw.Draw(canvas)
    for col,(character,timeline) in enumerate(timelines.items()):
        tick=time%sum(c['duration'] for _,c in timeline)
        for name,c in timeline:
            if tick<c['duration']:break
            tick-=c['duration']
        f=at(c,tick);im=cache[1,f['sheet']].crop((f['x'],f['y'],f['x']+192,f['y']+192)).resize((320,320),Image.Resampling.NEAREST)
        canvas.paste(im,(col*320,12),im);draw.line((col*320+10,292,(col+1)*320-10,292),fill='#705d66')
        draw.text((col*320+18,323),character.replace('-',' ').title(),fill='#dfb76e');draw.text((col*320+18,344),name.replace('_',' '),fill='#eadcc6')
    frames.append(canvas)
frames[0].save(OUT/'cast-motion.gif',save_all=True,append_images=frames[1:],duration=50,loop=0,optimize=True)
print('Wrote inline cast reel.')
