"""Append original descent poses to unused grapple cells, preserving original eight cells."""
from pathlib import Path
from PIL import Image
import json, hashlib
ROOT=Path(__file__).resolve().parents[1]
BASE=ROOT/'assets/animations/tendai-descent-v1'
ids=['tendai','curtain-rigger','counterweight-rigger','midnight-marionette']
sources=[Image.open(BASE/'source/tendai.png').convert('RGBA'),Image.open(BASE/'source/receivers.png').convert('RGBA')]
manifest={'characters':{},'origin':{'x':96,'y':168},'notes':'One uniform scale per source character. Whole-pose sole alignment, no limb deformation. Slots 0-7 preserved.'}
grapple=json.loads((ROOT/'src/art/grapple-strikes.json').read_text(encoding='utf-8'))
review=Image.new('RGBA',(4*192,7*192),(28,24,35,255))
for row,name in enumerate(ids):
    im=sources[0 if row==0 else 1]; rows=4 if row==0 else 3
    crops=[]
    for i in range(16 if row==0 else 4):
        r=i//4 if row==0 else row-1;c=i%4
        crops.append(im.crop((round(c*im.width/4),round(r*im.height/rows),round((c+1)*im.width/4),round((r+1)*im.height/rows))))
    bbox=crops[15 if row==0 else 3].getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
    scale=112/(bbox[3]-bbox[1]) if row==0 else .42
    atlas=Image.open(ROOT/'assets/animations/grapple-strikes-v1'/f'{name}-grapple-v1.png').convert('RGBA')
    frames=[];calibration=[]
    for i,cell in enumerate(crops):
        correction=row==0 and i==10
        if correction:cell=Image.open(BASE/'source/ground-contact.png').convert('RGBA')
        bounds=cell.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
        cell_scale=.11 if correction else scale
        resized=cell.resize((round(cell.width*cell_scale),round(cell.height*cell_scale)),Image.Resampling.NEAREST)
        slot=8+i;x=(slot%5)*192;y=(slot//5)*192
        dx=96-round((600 if correction else cell.width/2)*cell_scale);dy=168-round(bounds[3]*cell_scale)
        packed=Image.new('RGBA',(192,192));packed.alpha_composite(resized,(dx,dy))
        visible=packed.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
        assert visible and all(0<v<192 for v in visible),(name,i,'clipped')
        atlas.alpha_composite(packed,(x,y));review.alpha_composite(packed,((i%4)*192,(i//4 if row==0 else row+3)*192))
        frames.append({'sheet':f'{name}-grapple-v1.png','x':x,'y':y,'w':192,'h':192,'pose':i,'ticks':4,'durationMs':1000/15})
        calibration.append({'sourceCell':i,'alphaBounds':bounds,'translation':[dx,dy],'scale':cell_scale,'source':'source/ground-contact.png' if correction else 'source/tendai.png' if row==0 else 'source/receivers.png'})
    out=BASE/f'{name}-descent-packed.png';atlas.save(out,optimize=True)
    for folder in (['public/art/scene','scene/assets/art'] if row==0 else ['public/art/marionette-sprites','scene/assets/art/marionette-sprites']):
        (ROOT/folder/f'{name}-grapple-v1.png').write_bytes(out.read_bytes())
    digest=hashlib.sha256(out.read_bytes()).hexdigest();grapple['characters'][name]['sha256']=digest
    manifest['characters'][name]={'frames':frames,'scale':scale,'calibration':calibration,'sha256':digest}
(ROOT/'src/art/tendai-descent.json').write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
(ROOT/'src/art/grapple-strikes.json').write_text(json.dumps(grapple,indent=2)+'\n',encoding='utf-8')
review.save(BASE/'contact-sheet.png')
print('Appended 28 poses; preserved four 1024px atlases and original eight cells in each.')
