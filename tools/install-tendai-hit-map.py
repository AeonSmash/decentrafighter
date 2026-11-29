"""Install the owner's numbered sample choices for local combat audition."""
import json,hashlib,subprocess
from pathlib import Path
import numpy as np
R=Path(__file__).resolve().parents[1];S=R/'.cache/fearless-hyena-hit-audition/refined-v3'
O=R/'assets/audio/tendai-hit-map-v1';O.mkdir(exist_ok=True)
F=R.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe';RATE=32000
rows=[];audio={}
for n in [4,5,6,7,8,9]:
 p=S/f'hit-{n:02d}-dry.wav'
 a=np.frombuffer(subprocess.run([str(F),'-v','error','-i',str(p),'-af','pan=mono|c0=0.5*c0+0.5*c1','-f','f32le','-ar',str(RATE),'-ac','1','pipe:1'],capture_output=True,check=True).stdout,dtype='<f4').copy()
 audio[f'tendai-hit-{n:02d}']=a
a=audio['tendai-hit-07'][:round(.245*RATE)].copy();a[-256:]*=(.5+.5*np.cos(np.linspace(0,np.pi,256)))
audio['tendai-hit-07-short']=a
a=audio['tendai-hit-08'];a[0]=a[-1]=0;audio['tendai-hit-08-double']=np.concatenate([a,a])
for name,a in audio.items():
 assert np.isfinite(a).all() and np.abs(a).max()<1
 # Source microfades survive resampling; ensure exact silent file endpoints.
 a[0]=a[-1]=0
 encoded=subprocess.run([str(F),'-v','error','-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','5','-f','ogg','pipe:1'],input=a.astype('<f4').tobytes(),capture_output=True,check=True).stdout
 decoded=np.frombuffer(subprocess.run([str(F),'-v','error','-i','pipe:0','-f','f32le','-ar',str(RATE),'-ac','1','pipe:1'],input=encoded,capture_output=True,check=True).stdout,dtype='<f4')
 # Vorbis decoders may expose up to one terminal block of silent padding.
 assert encoded[:4]==b'OggS' and abs(len(decoded)-len(a))<=1024
 assert np.isfinite(decoded).all() and np.max(np.abs(decoded))<1
 for folder in ['public/audio/duel','scene/assets/audio/duel']:
  p=R/folder/(name+'.ogg');p.write_bytes(encoded)
 rows.append({'name':name,'file':name+'.ogg','format':'ogg-vorbis','quality':5,'duration':len(a)/RATE,'decodedDuration':len(decoded)/RATE,'bytes':p.stat().st_size,'sha256':hashlib.sha256(encoded).hexdigest(),'source':'owner-supplied Fearless Hyena film WAV, refined-v3 local cuts','sampleRate':RATE,'peak':float(np.abs(decoded).max()),'releaseRights':'not established; local audition, no publication'})
mapping={'risingUppercut':[6,7,8],'descendingContacts':[7,6,'8 twice, finite pre-rendered repeat'],'groundPunch':'existing sound retained','lightPunch':4,'heavyPunch':9,'lightKick':'7 trimmed to 0.245 seconds','heavyKick':6,'TendaiBlocks':4,'throwImpact':5,'clinchStrikes':'unchanged','misses':'no contact sample','enemyContacts':'unchanged','runtimeLoop':False}
(O/'manifest.json').write_text(json.dumps({'date':'2026-11-25','mapping':mapping,'clips':rows,'totalAddedBytesPerEdition':sum(x['bytes'] for x in rows),'runtimeScope':'Local previews only; no World deployment','voices':'selected voices unchanged; no new paid generation'},indent=2)+'\n')
p=R/'assets/audio/duel-provenance.json';report=json.loads(p.read_text());names=set(audio);report['sounds']=[x for x in report['sounds'] if x['name'] not in names]+rows;report['totalBytesPerEdition']=sum(x['bytes'] for x in report['sounds']);report['tendaiHitMap']='assets/audio/tendai-hit-map-v1/manifest.json';p.write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'clips':len(rows),'addedBytesPerEdition':sum(x['bytes'] for x in rows),'mapping':mapping}))
