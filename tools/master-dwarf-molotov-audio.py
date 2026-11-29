"""Offline Molotov cue mix from existing authorized ElevenLabs source masters.
No new generation, credentials, film samples, or runtime WAV duplicates.
"""
from pathlib import Path
import subprocess,json,hashlib
import numpy as np
R=Path(__file__).resolve().parents[1];F=R.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe'
A=R/'assets/animations/ember-dwarf-molotov-v1';O=R/'public/audio/ember-dwarf-v1';RATE=48000
def read(name):
 p=R/'public/audio/duel'/f'{name}.wav'
 b=subprocess.run([str(F),'-v','error','-i',str(p),'-ac','1','-ar',str(RATE),'-f','f32le','pipe:1'],capture_output=True,check=True).stdout
 return np.frombuffer(b,dtype='<f4').copy()
def sped(a,speed):return np.interp(np.arange(0,len(a),speed),np.arange(len(a)),a)
def mix(layers):
 n=max(int(t*RATE)+len(a) for a,t,gain in layers);out=np.zeros(n,dtype=np.float64)
 for a,t,gain in layers:
  start=int(t*RATE);out[start:start+len(a)]+=a*gain
 fade=min(int(.006*RATE),len(out)//2);out[:fade]*=np.linspace(0,1,fade);out[-int(.035*RATE):]*=np.linspace(1,0,min(int(.035*RATE),len(out)))
 peak=np.max(np.abs(out));return (out*(.88/max(peak,.88))).astype('<f4')
fire=read('fire-contact');shards=read('porcelain-body');thud=read('hit-heavy');cloth=read('cloth')
clips={
 'molotov-ignite':mix([(fire[:int(.18*RATE)],0,.68)]),
 'molotov-release':mix([(sped(cloth,.9),0,.8)]),
 'molotov-impact':mix([(sped(shards,1.16),0,.9),(sped(shards,1.4),.045,.24),(fire,.025,.75),(thud[:int(.18*RATE)],0,.24)])
}
records={}
for name,a in clips.items():
 p=O/f'{name}.ogg'
 subprocess.run([str(F),'-v','error','-y','-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','5',str(p)],input=a.tobytes(),check=True)
 records[name]={'bytes':p.stat().st_size,'duration':len(a)/RATE,'peak':float(np.max(np.abs(a))),'sha256':hashlib.sha256(p.read_bytes()).hexdigest()}
save={'generator':'offline mix, no provider calls','sources':{name:hashlib.sha256((R/'public/audio/duel'/f'{name}.wav').read_bytes()).hexdigest() for name in ['fire-contact','porcelain-body','hit-heavy','cloth']},'notes':['Brittle porcelain/glass-like transient pitched slightly upward, layered with existing fire contact and a low impact body.','6ms fade-in, 35ms tail fade; mono Ogg; exact source gains/delays in this script.','Perceived quality/character identity remains owner audition, not inferred from numeric levels.'],'clips':records}
(A/'audio.json').write_text(json.dumps(save,indent=2)+'\n');print(json.dumps(records))
