"""Read-only pixel/cell/native-parity audit; review images are derived previews only."""
from pathlib import Path
from PIL import Image, ImageDraw
import json, hashlib, math

R=Path(__file__).resolve().parents[1]
O=R/'review/sprite-polish-v1'; O.mkdir(parents=True,exist_ok=True)
cache={}; frames=[]; issues=[]; pages=[]
ignored={'tendai','tendai-transition-anchors','ontherise-sheets','selection-cheers','show-assets','theater-finish'}
def sha(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def visit(v, trail, manifest, inherited=None):
    if isinstance(v,dict):
        inherited=v.get('sheet',inherited)
        if inherited and all(k in v for k in ('x','y','w','h')):
            name=inherited; candidates=list((R/'scene/assets/art').rglob(name))
            if len(candidates)>1:
                candidates=[p for p in candidates if (manifest+'-v1') in p.parts or (manifest.startswith('ontherise') and 'ontherise-v1' in p.parts)]
            if len(candidates)!=1:
                issues.append({'kind':'resolve','manifest':manifest,'frame':trail,'sheet':name});return
            path=candidates[0]; rel=path.relative_to(R/'scene/assets/art').as_posix()
            if rel not in cache:
                im=Image.open(path).convert('RGBA')
                browser=R/'public/art'/rel
                if not browser.exists():browser=R/'public/art/scene'/name
                cache[rel]=(im,{'path':rel,'size':list(im.size),'bytes':path.stat().st_size,'sha256':sha(path),'nativeParity':browser.exists() and sha(browser)==sha(path),'alphaExtrema':im.getchannel('A').getextrema()})
            im,info=cache[rel]; x,y,w,h=[v[k] for k in ('x','y','w','h')]
            f={'manifest':manifest,'frame':trail,'sheet':rel,'rect':[x,y,w,h],'root':[v.get('rootX',96),v.get('rootY',168)]}
            if not(0<=x<x+w<=im.width and 0<=y<y+h<=im.height):issues.append({'kind':'bounds',**f});return
            tile=im.crop((x,y,x+w,y+h)); a=tile.getchannel('A'); b=a.point(lambda n:255 if n>=64 else 0).getbbox()
            f.update(bounds=b,hash=hashlib.sha256(tile.tobytes()).hexdigest(),opaqueFraction=sum(a.histogram()[64:])/(w*h))
            if not b:issues.append({'kind':'empty',**f})
            elif b[0]==0 or b[1]==0 or b[2]==w or b[3]==h:issues.append({'kind':'edge',**f})
            if f['opaqueFraction']>.95:issues.append({'kind':'opaque-cell',**f})
            if not all(math.isfinite(n) for n in f['root']):issues.append({'kind':'anchor',**f})
            for k in ('ticks','durationMs'):
                if k in v and v[k]<=0:issues.append({'kind':'duration',**f})
            frames.append(f)
        else:
            for k,val in v.items():
                if k not in ('review','packing','sources'):visit(val,trail+'/'+str(k),manifest,inherited)
    elif isinstance(v,list):
        for i,val in enumerate(v):visit(val,trail+'/'+str(i),manifest,inherited)
for p in sorted((R/'src/art').glob('*.json')):
    if p.stem not in ignored:visit(json.loads(p.read_text(encoding='utf-8')),p.stem,p.stem)
for m in sorted({f['manifest'] for f in frames}):
    unique={f['hash']:f for f in frames if f['manifest']==m}; rows=list(unique.values())
    for start in range(0,len(rows),80):
        board=Image.new('RGB',(1280,10*160),'#292336'); d=ImageDraw.Draw(board)
        for j,f in enumerate(rows[start:start+80]):
            tile=cache[f['sheet']][0].crop((f['rect'][0],f['rect'][1],f['rect'][0]+f['rect'][2],f['rect'][1]+f['rect'][3]))
            tile.thumbnail((150,132),Image.Resampling.LANCZOS); x=j%8*160;y=j//8*160
            board.paste(tile,(x+(160-tile.width)//2,y+132-tile.height),tile)
            d.text((x+2,y+134),f['frame'].removeprefix(m+'/')[-26:],fill='white')
        name=f'{m}-{start//80+1}.jpg';board.save(O/name,quality=90);pages.append(name)
report={'frames':len(frames),'uniqueCells':len({f['hash'] for f in frames}),'atlases':len(cache),'pages':pages,'sheets':[v[1] for v in cache.values()],'cells':frames,'issues':issues}
(O/'library.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'frames':report['frames'],'uniqueCells':report['uniqueCells'],'atlases':report['atlases'],'pages':len(pages),'issues':len(issues),'issueKinds':{k:sum(i['kind']==k for i in issues) for k in {i['kind'] for i in issues}},'nativeMismatches':[v[1]['path'] for v in cache.values() if not v[1]['nativeParity']]}))
