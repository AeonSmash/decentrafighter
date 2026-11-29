"""Original class Foley auditions. No film samples, runtime edits or paid calls."""
import hashlib,html,json,subprocess
from pathlib import Path
import numpy as np
from scipy.signal import resample_poly
R=Path(__file__).resolve().parents[1];A=R/'assets/audio/class-personalities-v1';O=R/'review/class-audio-v1';O.mkdir(parents=True,exist_ok=True)
F=R.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe';RATE=32000
OLD=R/'assets/audio/arcade-personalities-v1/raw'
PROFILES={
 'blessing':('Blessing · wind / precision','wind-snap','body-thwack','head-crack',1.08,.30),
 'rie':('Rie · thunder / grounded power','thunder-clap','body-thwack','ground-slam',.94,.38),
 'elias':('Elias · tidal kicks / agility','tidal-heel','head-crack','body-thwack',1.04,.35),
 'first-rigger':('First Rigger · wood / quick strings','rigger-string','wood-hit','head-crack',1.12,.38),
 'counterweight':('Counterweight · brass / mass','counterweight-lock','brass-hit','ground-slam',.88,.43),
 'marionette':('Marionette · porcelain / silk','marionette-thread','mask-hit','wood-hit',1.0,.42)
}
sources={};rows=[]
def decode(p):
 b=subprocess.run([str(F),'-v','error','-i',str(p),'-f','f32le','-ar',str(RATE),'-ac','1','pipe:1'],capture_output=True,check=True).stdout
 a=np.frombuffer(b,dtype='<f4').copy();assert len(a)>0 and np.isfinite(a).all()
 sources[str(p.relative_to(R)).replace('\\','/')]=hashlib.sha256(p.read_bytes()).hexdigest()
 return a
def trim(a):
 # Trim outer silence only; preserve the complete physical event inside.
 energy=np.sqrt(np.convolve(a*a,np.ones(128)/128,mode='same'))
 ix=np.flatnonzero(energy>max(.003,float(energy.max())*.018))
 if len(ix):a=a[max(0,int(ix[0])-64):min(len(a),int(ix[-1])+192)]
 return a.copy()
def speed(a,factor):return resample_poly(a,1000,round(1000*factor)).astype(np.float32)
def mix(*parts):
 out=np.zeros(max(len(a)+round(delay*RATE) for a,gain,delay in parts),dtype=np.float32)
 for a,gain,delay in parts:
  start=round(delay*RATE);out[start:start+len(a)]+=a*gain
 return out
def write(name,a,meta):
 a=a.copy();a[:96]*=np.linspace(0,1,96);a[-256:]*=np.linspace(1,0,256)
 peak=float(np.abs(a).max());assert peak>0
 a*=min(2,10**(-3/20)/peak)
 p=O/(name+'.ogg')
 subprocess.run([str(F),'-v','error','-y','-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','5',str(p)],input=a.astype('<f4').tobytes(),capture_output=True,check=True)
 b=decode(p);assert np.isfinite(b).all() and np.abs(b).max()<1
 row={'id':name,'file':p.name,'seconds':round(len(a)/RATE,4),'bytes':p.stat().st_size,'sha256':hashlib.sha256(p.read_bytes()).hexdigest(),'decodedPeak':float(np.abs(b).max()),**meta};rows.append(row)
 return row
def asset(name,new=False):return trim(decode((A/'raw' if new else OLD)/(name+'.mp3')))
cards=[]
for key,(title,signature,light,heavy,rate,amount) in PROFILES.items():
 sig=asset(signature,True);l=speed(asset(light),rate);h=speed(asset(heavy),rate)
 whoosh=speed(asset('snap-whip'),rate);slam=asset('ground-slam')
 # Signature layers change texture and resonance, not simply output loudness.
 variants={
  'light-hit':mix((l,.85,0),(sig,amount*.5,0)),
  'heavy-hit':mix((h,.9,0),(l,.35,0),(sig,amount,0)),
  'kick-hit':mix((h,.72,0),(l,.5,0),(sig,amount*.7,.012)),
  'block':mix((l[:round(.14*RATE)],.72,0),(sig[:round(.17*RATE)],amount*.6,0)),
  'throw-slam':mix((slam,.9,0),(h,.35,0),(sig,amount,.015)),
  'movement':mix((whoosh,.75,0),(sig,amount*.45,0)),
  'special':mix((sig,.8,0),(whoosh,.35,0)),
  'hype-contact':mix((h,.8,0),(sig,.65,0),(speed(sig,.82),.22,.055))
 }
 tiles=[];reel=[]
 for kind,a in variants.items():
  row=write(key+'-'+kind,a,{'character':key,'kind':kind,'sourceSignature':signature,'runtimeInstalled':False,'listeningApproval':'pending'})
  tiles.append(f'<article><h3>{html.escape(kind)}</h3><audio controls preload="none" src="{row["file"]}"></audio></article>');reel.extend([a,np.zeros(round(.45*RATE))])
 write(key+'-reel',np.concatenate(reel),{'character':key,'kind':'comparison-reel','order':list(variants),'runtimeInstalled':False})
 cards.append(f'<section><h2>{html.escape(title)}</h2><p><audio controls preload="none" src="{key}-reel.ogg"></audio></p><div class="grid">'+''.join(tiles)+'</div></section>')
voices=[]
for name in ['rie','blessing','elias']:
 tiles=[]
 for n in [1,2,3]:
  row=write(f'{name}-voice-{n}',decode(A/'raw'/f'{name}-{n:02d}.mp3'),{'character':name,'kind':'voice-preview','alternative':n,'runtimeInstalled':False})
  tiles.append(f'<article><h3>Voice {n}</h3><audio controls preload="none" src="{row["file"]}"></audio></article>')
 voices.append(f'<section><h2>{name.title()} voice auditions</h2><div class="grid">'+''.join(tiles)+'</div></section>')
report={'date':'2026-11-25','scope':'48 original non-vocal class effects, six listening reels, nine new roster voice previews. Audition only. Existing selected voices and Tendai runtime retained.','references':'Owner-approved compact kung-fu hit timing. No film audio used in these effects or uploaded to provider.','sources':sources,'clips':rows,'totalBytes':sum(x['bytes'] for x in rows),'audioContract':{'effort':'attacker identity, separate from contact','movement':'accepted action, no hit implied','contact':'actual hit/block only, material of defender','pain':'defender identity, separate from attacker','hype':'different texture, bounded level; no extra damage','microfadesMs':[3,8],'sampleRate':RATE,'channels':1,'codec':'Ogg Vorbis quality 5'},'validation':'Every Ogg decoded; finite samples; peak below full scale. Perceptual listening pending.','savedVoiceLimitation':'Prior selected voice saving failed: voice_limit_reached. No slots deleted or save retries attempted. New voices are auditions, not persistent voice IDs for future TTS.'}
(A/'production.json').write_text(json.dumps(report,indent=2)+'\n')
page='''<!doctype html><meta charset="utf-8"><title>Character sound auditions</title><style>body{background:#161221;color:#f8ecd5;font:18px/1.5 system-ui;margin:0}main{max-width:1200px;margin:auto;padding:32px}h1,h2{color:#f5cd62}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:14px}article{background:#2c2438;padding:16px;border-radius:8px}audio{width:100%}section{margin:42px 0}a{color:#f5cd62}</style><main><h1>Every fighter has a sound</h1><p>48 class effects. Select a voice for Rie, Blessing and Elias. Tendai and your four previously selected voices remain unchanged.</p><p>These are auditions, not installed replacements. Impact clips contain no baked-in grunts: attacker effort and defender reaction will remain separate. Hype changes texture without overwhelming the hit.</p>'''+''.join(voices+cards)+'''</main><script>document.addEventListener('play',e=>{if(e.target.tagName==='AUDIO')for(const a of document.querySelectorAll('audio'))if(a!==e.target)a.pause()},true)</script>'''
(O/'index.html').write_text(page,encoding='utf-8')
print(json.dumps({'effects':48,'voicePreviews':9,'totalBytes':report['totalBytes'],'page':str(O/'index.html')}))
