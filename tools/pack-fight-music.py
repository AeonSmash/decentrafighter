"""Create bounded Ogg loops from existing AeonSmash Suno masters; never spend credits."""
from pathlib import Path
import subprocess,json,hashlib,shutil
import numpy as np
R=Path(__file__).resolve().parents[1];L=R.parent/'music-library';F=R.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe'
O=R/'public/audio/music';O.mkdir(parents=True,exist_ok=True)
D=R/'scene/assets/audio/music';D.mkdir(parents=True,exist_ok=True)
records=[]
sources=[('neon-rush','arcade-action-neon-A.wav','3b60e50225a3a5555f12e9579354fd111df334e4d1431ab223ecc9a872df34f8','https://suno.com/song/b81d7ef8-4557-4983-88ad-fb61868462d4'),('rigger-strings','decentra-fighter-rigger-duel-v1-A.wav','5521b4b9e4a5c14495f420c1873b1708995a84a25d2de10a766150d8ad224b73','https://suno.com/song/f8b1006d-9710-4f95-b346-9f9f856a4961')]
for name,src,expected,url in sources:
 p=L/'originals'/src;sha=hashlib.sha256(p.read_bytes()).hexdigest();assert sha==expected,src
 raw=subprocess.run([str(F),'-v','error','-i',str(p),'-ac','2','-ar','44100','-f','f32le','pipe:1'],capture_output=True,check=True).stdout
 a=np.frombuffer(raw,dtype='<f4').reshape(-1,2).copy();n=44100*2;t=np.linspace(0,1,n)[:,None]
 # Overlap tail and head; final sample flows into source sample at two seconds.
 loop=np.concatenate([a[n:-n],a[-n:]*(1-t)+a[:n]*t]);peak=float(np.max(np.abs(loop)))
 loop*=min(1,.89/max(.001,peak))
 out=O/(name+'.ogg')
 subprocess.run([str(F),'-v','error','-y','-f','f32le','-ar','44100','-ac','2','-i','pipe:0','-c:a','libvorbis','-q:a','3',str(out)],input=loop.astype('<f4').tobytes(),check=True)
 shutil.copy2(out,D/out.name)
 records.append({'id':name,'source':str(p),'sourceSHA256':sha,'sourceURL':url,'file':out.name,'bytes':out.stat().st_size,'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'duration':len(loop)/44100,'sampleRate':44100,'channels':2,'boundaryDelta':float(np.max(np.abs(loop[-1]-loop[0])))})
meta=R/'assets/audio/fight-music-v1';meta.mkdir(parents=True,exist_ok=True)
(meta/'provenance.json').write_text(json.dumps({'sourceLibrary':'AeonSmash music-library/catalog.json, verified-local Suno Pro downloads','newGeneration':False,'sourceAudition':'pending owner approval','edit':'2 second tail/head linear crossfade; stereo Vorbis q3, peak bounded, no new music generated. Musical seam needs owner listening.','tracks':records},indent=2)+'\n')
print(json.dumps(records))
