"""Read-only runtime-art inventory and full-frame identity review.

Run from any directory with Python + Pillow. Writes only review/tendai-identity-v1.
No generated artwork, pose substitutions, atlas installs or source modifications.
"""
from pathlib import Path
import hashlib
import json
from PIL import Image, ImageDraw

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'review/tendai-identity-v1'
OUT.mkdir(parents=True, exist_ok=True)


def read(path):
    return json.loads(path.read_text(encoding='utf-8'))


def sha(data):
    return hashlib.sha256(data).hexdigest()


manifest = read(ROOT / 'src/art/tendai.json')
assert manifest == read(ROOT / 'public/art/scene/tendai.json')
packing = {(f['clip'], f['frame']): f for f in
           read(ROOT / 'assets/animations/tendai-adult-v1/packing.json')['frames']}
clips = dict(manifest['animations'])
for name in ('paired-throws', 'tendai-sacrifice-throw', 'cast-throws'):
    data = read(ROOT / f'src/art/{name}.json')
    frames = data['frames'] if name == 'tendai-sacrifice-throw' else data['characters']['tendai']['frames']
    clips[name] = {'frames': frames, 'loop': False}

frames, sheets, tiles = [], {}, {}
for name, clip in clips.items():
    for i, f in enumerate(clip['frames']):
        path = ROOT / 'public/art/scene' / f['sheet']
        if f['sheet'] not in sheets:
            native = ROOT / 'scene/assets/art' / f['sheet']
            assert native.read_bytes() == path.read_bytes(), f'Native mismatch: {path}'
            sheets[f['sheet']] = {'sha256': sha(path.read_bytes()), 'nativeIdentical': True}
        im = Image.open(path).convert('RGBA')
        x, y, w, h = (f[k] for k in ('x', 'y', 'w', 'h'))
        assert 0 <= x < x+w <= im.width and 0 <= y < y+h <= im.height
        tile = im.crop((x, y, x+w, y+h))
        bounds = tile.getchannel('A').point(lambda a: 255 if a >= 128 else 0).getbbox()
        assert bounds, (name, i, 'empty sprite')
        tiles[name, i] = tile
        record = dict(clip=name, frame=i, sheet=f['sheet'], rect=[x,y,w,h],
                      durationMs=f['durationMs'], alphaBounds=bounds,
                      pixelsSha256=sha(tile.tobytes()), contactSheet=1+len(frames)//60)
        if name in manifest['animations']:
            record['activeSourceFolder'] = manifest['sources'][name]['folder']
            old = packing.get((name, i))
            if old and record['activeSourceFolder'] == 'tendai-adult-v1':
                record['source'] = old['source']
                record['sourcePose'] = old['pose']
                record['uniformSourceScale'] = old['uniformScale']
        frames.append(record)

for page in range((len(frames)+59)//60):
    im = Image.new('RGB', (960,1440), '#262130')
    draw = ImageDraw.Draw(im)
    for j, f in enumerate(frames[page*60:(page+1)*60]):
        tile = tiles[f['clip'], f['frame']].resize((144,144), Image.Resampling.NEAREST)
        x, y = j%6*160, j//6*144
        im.paste(tile, (x,y), tile)
        draw.text((x+2,y+130), f"{f['clip']}:{f['frame']}", fill='white')
    im.save(OUT / f'audit-{page+1}.png')

comparison = [('idle',0),('walk',2),('walk-back',0),('walk-back',5),('hurt',0),
              ('hurt',10),('hurt-heavy',0),('block-high',0),('getup',10),('turn',1)]
im = Image.new('RGB',(1920,808),'#262130')
draw = ImageDraw.Draw(im)
for j, key in enumerate(comparison):
    tile = tiles[key].resize((384,384),Image.Resampling.NEAREST)
    x,y = j%5*384,j//5*404
    im.paste(tile,(x,y),tile)
    draw.text((x+8,y+386),f'{key[0]}:{key[1]}',fill='white')
im.save(OUT/'identity-comparison.png')

report = dict(baselineVersion='0.26.1', character='tendai', clipGroups=len(clips),
              ordinaryClips=len(manifest['animations']), frameReferences=len(frames),
              uniquePixelTiles=len({f['pixelsSha256'] for f in frames}),
              scope='All ordinary manifest frames plus all three composed throw packs; includes fallback/legacy throw cells.',
              runtimeChanged=False, sheets=sheets, frames=frames)
(OUT/'inventory.json').write_text(json.dumps(report,indent=2)+'\n',encoding='utf-8')

template = '''<!doctype html><html lang="en"><meta charset="utf-8">
<title>Tendai identity audit</title><style>
body{background:#18151f;color:#f7f1e5;font:18px system-ui;max-width:1100px;margin:30px auto;padding:16px}
button,select,input{font:inherit;padding:8px;margin:6px}canvas{background:#262130;width:min(100%,960px);image-rendering:pixelated}
p{line-height:1.5}a{color:#f7d968}#info{font-family:monospace;font-size:15px}
</style><h1>Tendai — complete identity review</h1>
<p>Left: unchanged idle reference. Right: selected runtime frame. All 354 references, including preserved throw fallback cells. This is an art review, not a combat-timing or native-client acceptance test.</p>
<label>Animation <select id="clip"></select></label><button id="play">Play</button>
<label><input type="checkbox" id="flip">Face left</label><br>
<label>Frame <input id="frame" type="range" min="0" step="1" value="0"></label>
<canvas id="view" width="960" height="576"></canvas><p id="info"></p>
<p><a href="README.md">Findings</a> · <a href="inventory.json">Frame/source inventory</a></p>
<script>
const data=DATA,groups=Object.groupBy(data.frames,f=>f.clip),names=Object.keys(groups);
const list=document.querySelector('#clip'),range=document.querySelector('#frame'),canvas=document.querySelector('#view'),ctx=canvas.getContext('2d'),button=document.querySelector('#play');
ctx.imageSmoothingEnabled=false;let running=false,elapsed=0,previous=0;const images={};
for(const name of names){const option=document.createElement('option');option.value=name;option.textContent=name+' ('+groups[name].length+')';list.append(option)}
for(const sheet of Object.keys(data.sheets)){const image=new Image();image.src='../../public/art/scene/'+sheet;images[sheet]=image;image.onload=draw}
function sprite(f,x){const image=images[f.sheet];if(!image?.complete||!image.naturalWidth)return;ctx.save();ctx.translate(x,0);if(document.querySelector('#flip').checked){ctx.translate(480,0);ctx.scale(-1,1)}ctx.drawImage(image,...f.rect,0,0,576,576);ctx.restore()}
function draw(){const f=groups[list.value][Number(range.value)];ctx.clearRect(0,0,960,576);sprite(groups.idle[0],-48);sprite(f,432);ctx.strokeStyle='#887655';ctx.beginPath();ctx.moveTo(0,504);ctx.lineTo(960,504);ctx.stroke();document.querySelector('#info').textContent=`${f.clip}:${f.frame} | ${f.sheet} | source: ${f.source??f.activeSourceFolder??'dedicated throw pack'}`}
function select(){running=false;button.textContent='Play';range.max=groups[list.value].length-1;range.value=0;elapsed=0;draw()}
list.onchange=select;range.oninput=()=>{elapsed=0;draw()};document.querySelector('#flip').onchange=draw;
button.onclick=()=>{running=!running;button.textContent=running?'Pause':'Play';elapsed=0};
function tick(now){if(running){elapsed+=Math.min(100,now-previous);let fs=groups[list.value];while(elapsed>=fs[Number(range.value)].durationMs){elapsed-=fs[Number(range.value)].durationMs;range.value=(Number(range.value)+1)%fs.length}draw()}previous=now;requestAnimationFrame(tick)}
select();requestAnimationFrame(tick);
</script></html>'''
(OUT/'index.html').write_text(template.replace('DATA',json.dumps(report,separators=(',',':'))),encoding='utf-8')
print(json.dumps({k:report[k] for k in ('clipGroups','ordinaryClips','frameReferences','uniquePixelTiles','runtimeChanged')}))
print(f'Identical browser/native atlases: {len(sheets)}; all rectangles in bounds and nonempty.')
