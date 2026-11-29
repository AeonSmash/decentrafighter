"""Read-only audit of every frame in the current eight character manifests.

Includes retained/rehearsal cells; manifest presence is not runtime reachability.
Writes only review/cast-frame-audit-v1. Never installs or modifies artwork.
"""
from pathlib import Path
import hashlib, json, math
from collections import defaultdict
from PIL import Image, ImageDraw, ImageFont

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'review/cast-frame-audit-v1'
OUT.mkdir(parents=True, exist_ok=True)
sha = lambda b: hashlib.sha256(b).hexdigest()
frames, sheets, tiles, issues = [], {}, {}, []

def walk(value, path, manifest):
    if isinstance(value, dict):
        if all(k in value for k in ('sheet','x','y','w','h')):
            name = value['sheet']
            candidates = list((ROOT/'public/art').glob('**/'+name))
            candidates = [p for p in candidates if 'portable' not in p.parts]
            assert len(candidates)==1, (name,candidates)
            p = candidates[0]; rel = p.relative_to(ROOT/'public/art')
            if name not in sheets:
                im = Image.open(p).convert('RGBA')
                native = ROOT/'scene/assets/art'/rel
                # Tendai's scene/ prefix is absent in SDK assets.
                if not native.exists(): native = ROOT/'scene/assets/art'/name
                sheets[name] = dict(path=str(p.relative_to(ROOT)).replace('\\','/'),width=im.width,height=im.height,
                    bytes=p.stat().st_size,rgbaBytes=im.width*im.height*4,sha256=sha(p.read_bytes()),
                    nativeIdentical=native.exists() and native.read_bytes()==p.read_bytes())
                tiles[name]=im
            im=tiles[name]; x,y,w,h=[value[k] for k in ('x','y','w','h')]
            assert 0<=x<x+w<=im.width and 0<=y<y+h<=im.height,(manifest,path)
            tile=im.crop((x,y,x+w,y+h)); bounds=tile.getchannel('A').point(lambda a:255 if a>=128 else 0).getbbox()
            assert bounds,(manifest,path)
            character = path[1] if path[0]=='characters' else ('counterweight-rigger' if manifest=='counterweight-fight' else 'midnight-marionette' if manifest=='marionette-fight' else 'tendai')
            digest=sha(tile.tobytes()); key=character+':'+digest
            tiles[key]=tile
            record=dict(character=character,manifest=manifest,path='/'.join(map(str,path)),sheet=name,rect=[x,y,w,h],
                alphaBounds=list(bounds),pixelsSha256=digest,ticks=value.get('ticks'),durationMs=value.get('durationMs'),key=key)
            record['touchesCellEdge']=bounds[0]==0 or bounds[1]==0 or bounds[2]==w or bounds[3]==h
            if record['touchesCellEdge']: issues.append(dict(kind='edge-review',key=key,path=record['path'],manifest=manifest))
            frames.append(record)
        else:
            for k,v in value.items():
                if k not in ('review','packing','sources'): walk(v,path+[k],manifest)
    elif isinstance(value,list):
        for i,v in enumerate(value): walk(v,path+[i],manifest)

for p in sorted((ROOT/'src/art').glob('*.json')):
    walk(json.loads(p.read_text(encoding='utf-8')),[],p.stem)

unique={}
for f in frames: unique.setdefault(f['key'],f)
font=ImageFont.truetype('C:/Windows/Fonts/consola.ttf',13)
pages=[]
for character in sorted({f['character'] for f in frames}):
    group=[f for f in unique.values() if f['character']==character]
    for page in range(math.ceil(len(group)/32)):
        filename=f'{character}-{page+1:02}.png'; selected=group[page*32:(page+1)*32]
        canvas=Image.new('RGB',(1024,1840),'#262130'); draw=ImageDraw.Draw(canvas)
        draw.text((8,8),f'{character} | unique cells {page*32+1}-{page*32+len(selected)} / {len(group)}',font=font,fill='white')
        for j,f in enumerate(selected):
            tile=tiles[f['key']].copy(); tile.thumbnail((224,192),Image.Resampling.NEAREST)
            x=(j%4)*256; y=32+(j//4)*226
            canvas.paste(tile,(x+(256-tile.width)//2,y),tile)
            label=f['manifest'].replace('marionette-sprites','cast-v2').replace('tendai-sacrifice-throw','sacrifice')
            path=f['path'].replace('characters/'+character+'/','').replace('animations/','').replace('/frames/',' : ')
            draw.text((x+3,y+192),label,font=font,fill='#f7d968')
            draw.text((x+3,y+208),path,font=font,fill='white')
            f['contactPage']=filename; f['pageCell']=j
        canvas.save(OUT/filename); pages.append(filename)

report=dict(version=json.loads((ROOT/'package.json').read_text())['version'],scope='All current character manifests, including retained fallback and rehearsal cells; excludes VFX and uninstalled roster sources.',
    frameReferences=len(frames),uniqueCharacterCells=len(unique),sheetCount=len(sheets),
    fileBytes=sum(s['bytes'] for s in sheets.values()),baseRgbaBytes=sum(s['rgbaBytes'] for s in sheets.values()),
    sheets=sheets,frames=frames,uniqueCells=list(unique.values()),issues=issues,pages=pages)
(OUT/'inventory.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')
print(json.dumps({k:v for k,v in report.items() if k not in ('sheets','frames','uniqueCells','issues','pages')},indent=2))
print('Pages:',len(pages),'Edge flags:',len(issues),'Native identical:',all(s['nativeIdentical'] for s in sheets.values()))
assert all(s['nativeIdentical'] for s in sheets.values()), 'Browser/native atlas mismatch'
assert all((f['durationMs'] is None or f['durationMs']>0) and (f['ticks'] is None or f['ticks']>0) for f in frames), 'Nonpositive exposure'

groups=defaultdict(list)
for f in frames:
    clip=f['path'].rsplit('/frames/',1)[0] if '/frames/' in f['path'] else 'frames'
    groups[(f['character'],f['manifest'],clip)].append(f)
clip_report=[dict(character=c,manifest=m,clip=k,references=len(fs),uniqueCells=len({f['pixelsSha256'] for f in fs}),
    durationMs=sum(f['durationMs'] if f['durationMs'] is not None else (f['ticks'] or 1)*1000/60 for f in fs)) for (c,m,k),fs in groups.items()]
(OUT/'clips.json').write_text(json.dumps(clip_report,indent=2)+'\n',encoding='utf-8')

# Identical whole-cell scale. These are unchanged pixel comparisons, not edits.
selections=[
 ('tendai','tendai','animations/idle/frames/0'),('tendai','tendai','animations/walk-back/frames/3'),('tendai','tendai','animations/uppercut-lp/frames/8'),('tendai','grapple-strikes','characters/tendai/frames/0'),
 ('curtain-rigger','marionette-sprites','characters/curtain-rigger/animations/Idle/frames/0'),('curtain-rigger','marionette-sprites','characters/curtain-rigger/animations/Jab/frames/3'),('curtain-rigger','cast-throws','characters/curtain-rigger/frames/0'),('curtain-rigger','grapple-strikes','characters/curtain-rigger/frames/0'),
 ('counterweight-rigger','counterweight-fight','animations/Idle/frames/0'),('counterweight-rigger','counterweight-fight','animations/Drop/frames/2'),('counterweight-rigger','cast-throws','characters/counterweight-rigger/frames/0'),('counterweight-rigger','grapple-strikes','characters/counterweight-rigger/frames/0'),
 ('midnight-marionette','marionette-fight','animations/Idle/frames/0'),('midnight-marionette','marionette-fight','animations/Cut/frames/2'),('midnight-marionette','cast-throws','characters/midnight-marionette/frames/0'),('midnight-marionette','grapple-strikes','characters/midnight-marionette/frames/0')]
comparison=Image.new('RGB',(1536,1720),'#262130'); draw=ImageDraw.Draw(comparison)
for j,(character,manifest,path) in enumerate(selections):
    f=next(f for f in frames if (f['character'],f['manifest'],f['path'])==(character,manifest,path))
    tile=tiles[f['key']].resize((384,384),Image.Resampling.NEAREST); x=j%4*384;y=j//4*430
    comparison.paste(tile,(x,y),tile)
    draw.text((x+4,y+386),character,font=font,fill='#f7d968')
    draw.text((x+4,y+404),manifest+' '+path.replace('characters/'+character+'/','').replace('animations/',''),font=font,fill='white')
comparison.save(OUT/'identity-comparison.png')

# Embed data so the review also opens directly from disk, without fetch/CORS.
template=(ROOT/'tools/cast-frame-audit.html').read_text(encoding='utf-8')
findings=json.loads((OUT/'findings.json').read_text(encoding='utf-8'))
payload='const data='+json.dumps(report,separators=(',',':'))+'; const report='+json.dumps(findings,separators=(',',':'))+';'
(OUT/'index.html').write_text(template.replace('/* AUDIT_DATA */',payload),encoding='utf-8')
