"""Add the texture-only rear in a spare cell, preserving all twenty action poses."""
from pathlib import Path
import hashlib,json
from PIL import Image,ImageDraw

R=Path(__file__).resolve().parents[1]
A=R/'assets/animations/ganana-back-to-back-v1'
O=R/'public/art/ontherise-v2'
D=R/'review/ganana-back-to-back-v1';D.mkdir(parents=True,exist_ok=True)
manifest=json.loads((R/'src/art/ontherise.json').read_text(encoding='utf-8'))
atlas=Image.open(O/manifest['sheet']).convert('RGBA')
def cell(f):return atlas.crop((f['x'],f['y'],f['x']+192,f['y']+192))
original=[hashlib.sha256(cell(f).tobytes()).hexdigest() for frames in manifest['clips'].values() for f in frames]
front=cell(manifest['clips']['ganana'][0]);b=front.getbbox()
source=Image.open(A/'source/rear.png').convert('RGBA')
assert source.getextrema()[3][0]==0,'Real transparency required'
crop=source.getbbox();cut=source.crop(crop)
scale=(b[3]-b[1])/cut.height
small=cut.resize((round(cut.width*scale),round(cut.height*scale)),Image.Resampling.LANCZOS)
dx=round((b[0]+b[2]-small.width)/2);dy=b[1]
tile=Image.new('RGBA',(192,192));tile.paste(small,(dx,dy))
rear={'x':0,'y':768,'w':192,'h':192}
atlas.paste(tile,(rear['x'],rear['y']))
assert original==[hashlib.sha256(cell(f).tobytes()).hexdigest() for frames in manifest['clips'].values() for f in frames]
manifest['mountedViews']={'front':manifest['clips']['ganana'][0],'rear':rear}
atlas.save(O/manifest['sheet'],optimize=True)
manifest['pngBytes']=(O/manifest['sheet']).stat().st_size
for p in (R/'src/art/ontherise.json',O/'manifest.json'):p.write_text(json.dumps(manifest,indent=2)+'\n',encoding='utf-8')
audit={'source':'source/rear.png','sourceSha256':hashlib.sha256((A/'source/rear.png').read_bytes()).hexdigest(),'sourceBounds':crop,'scale':scale,'translation':[dx,dy],'root':[96,96],'bounds':tile.getbbox(),'rearSha256':hashlib.sha256(tile.tobytes()).hexdigest(),'preservedActionCells':original,'decodedBytesBeforeMips':manifest['decodedBytesBeforeMips'],'pngBytes':manifest['pngBytes']}
(A/'packing.json').write_text(json.dumps(audit,indent=2)+'\n',encoding='utf-8')
review=Image.new('RGB',(768,440),'#292235')
for i,im in enumerate((front,tile)):
 review.paste(im.resize((384,384),Image.Resampling.NEAREST),(i*384,0),im.resize((384,384),Image.Resampling.NEAREST))
ImageDraw.Draw(review).text((50,400),'OUTWARD FACE                            TEXTURE-ONLY REAR',fill='white')
review.save(D/'mounted-views.png')
print(json.dumps({'preservedActionCells':len(original),'addedCells':1,'extraDecodedBytes':0,'pngBytes':manifest['pngBytes']}))
