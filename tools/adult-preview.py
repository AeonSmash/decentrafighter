"""Render unmodified packed frames into a timed, both-facing QA animation."""
from pathlib import Path
import json
from PIL import Image,ImageDraw,ImageOps
R=Path(__file__).resolve().parents[1];A=R/'assets/animations/tendai-adult-v1'
manifest=json.loads((R/'src/art/tendai.json').read_text());frames=[];durations=[]
for name in ['idle','walk','jab','cross','weak-kick','strong-kick','landing']:
    clip=manifest['animations'][name];sheet=Image.open(A/f'packed/{name}.png')
    for repeat in range(3):
        for i,f in enumerate(clip['frames']):
            tile=sheet.crop((i*192,0,(i+1)*192,192)).resize((384,384),Image.Resampling.NEAREST)
            image=Image.new('RGB',(768,384),'#211d29');d=ImageDraw.Draw(image)
            image.paste(tile,(0,0),tile);flipped=ImageOps.mirror(tile);image.paste(flipped,(384,0),flipped)
            d.line((0,336,768,336),fill='#8a7256');d.text((16,16),f'ADULT TENDAI / {name} / original timing',fill='#f4dfb5')
            frames.append(image);durations.append(max(20,round(f['durationMs']/10)*10))
frames[0].save(R/'review/adult-motion-preview.gif',save_all=True,append_images=frames[1:],duration=durations,loop=0,optimize=True)
print('Saved review/adult-motion-preview.gif; GIF timing quantized to10ms, minimum20ms. Browser is authoritative.')
