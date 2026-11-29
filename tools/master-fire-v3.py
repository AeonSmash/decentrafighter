"""Original cached Foley only. No provider calls, film samples, or added runtime WAVs."""
from pathlib import Path
import json,hashlib,subprocess,shutil
import numpy as np
R=Path(__file__).resolve().parents[1];F=R.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe';RATE=44100
A=R/'assets/audio/fire-v3';A.mkdir(parents=True,exist_ok=True)
sources={}
def read(name):
 p=R/'public/audio/duel'/name;sources[name]=hashlib.sha256(p.read_bytes()).hexdigest()
 raw=subprocess.run([str(F),'-v','error','-i',str(p),'-ar',str(RATE),'-ac','1','-f','f32le','pipe:1'],check=True,capture_output=True).stdout
 return np.frombuffer(raw,dtype='<f4').copy()
def rate(a,n):return np.interp(np.arange(0,len(a),n),np.arange(len(a)),a)
def trim(a,seconds):return a[:int(seconds*RATE)]
def mix(parts):
 out=np.zeros(max(int(t*RATE)+len(a) for a,t,g in parts))
 for a,t,g in parts:
  i=int(t*RATE);out[i:i+len(a)]+=a*g
 # Audible punch without hard cuts; no long reverberation masking the next attack.
 out[:132]*=np.linspace(0,1,132);n=min(2205,len(out));out[-n:]*=np.linspace(1,0,n)
 out*=.87/max(.87,np.max(np.abs(out)))
 return out.astype('<f4')
fire=read('fire-contact.wav');air=read('uppercut-rise.wav');glass=read('porcelain-body.wav');body=read('hit-heavy.wav');cloth=read('cloth.wav')
clips={
 'fire-flight':mix([(trim(rate(air,.82),.4),0,.6),(trim(rate(fire,1.2),.45),.025,.5)]),
 'fire-burst':mix([(trim(body,.16),0,.6),(trim(fire,.7),.01,.9)]),
 'fire-bottle-flight':mix([(trim(cloth,.22),0,.65),(trim(rate(fire,1.5),.5),.03,.32)]),
 'fire-bottle-burst':mix([(trim(glass,.45),0,.9),(trim(rate(body,.86),.2),0,.5),(trim(rate(fire,.9),.8),.015,.85)]),
 'fire-bottle-plant':mix([(trim(cloth,.22),0,.8),(trim(rate(glass,1.7),.08),.05,.22)]),
}
records={}
for name,a in clips.items():
 p=A/(name+'.ogg')
 subprocess.run([str(F),'-v','error','-y','-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','5',str(p)],input=a.tobytes(),check=True)
 for base in ['public','scene/assets']:shutil.copy2(p,R/base/'audio/duel'/p.name)
 records[name]={'bytes':p.stat().st_size,'seconds':len(a)/RATE,'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
(A/'provenance.json').write_text(json.dumps({'sourceHashes':sources,'method':'offline remaster of authorized original Foley; no paid generation','clips':records},indent=2)+'\n')
p=R/'assets/audio/duel-provenance.json';receipt=json.loads(p.read_text(encoding='utf-8'))
receipt['sounds']=[s for s in receipt['sounds'] if s['name'] not in records]+[{'name':n,'format':'ogg-vorbis','source':'assets/audio/fire-v3/'+n+'.ogg',**v} for n,v in records.items()]
receipt['totalBytesPerEdition']=sum(s['bytes'] for s in receipt['sounds']);p.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8')
print(json.dumps(records))
