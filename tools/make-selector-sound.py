"""Original short arcade selector bell, synthesized directly to Ogg; no samples."""
from pathlib import Path
import numpy as np
import subprocess, shutil, json, hashlib
R=Path(__file__).resolve().parents[1]
F=R.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe'
sr=44100;t=np.arange(round(sr*.34))/sr
# Bright tuned bell with a very short upward attack, soft mallet transient,
# two quiet reflections and a clean fade. Kept shorter than one menu pulse.
phase=2*np.pi*(1174.66*t+24*.008*(1-np.exp(-t/.008)))
bell=np.sin(phase+1.7*np.sin(phase*2)*np.exp(-t/.025))*np.exp(-t/.061)
bell+=.19*np.sin(phase*3)*np.exp(-t/.027)
bell+=.08*np.sin(phase*.5)*np.exp(-t/.08)
bell*=np.minimum(t/.003,1)*np.minimum((.34-t)/.018,1)
def echo(delay):
 n=round(delay*sr);return np.concatenate([np.zeros(n),bell[:-n]])
audio=np.column_stack((bell+.14*echo(.047)+.05*echo(.093),bell+.14*echo(.053)+.05*echo(.107)))
audio*=.72/np.max(np.abs(audio))
out=R/'public/audio/ui/fighter-select.ogg';out.parent.mkdir(parents=True,exist_ok=True)
subprocess.run([str(F),'-v','error','-y','-f','f32le','-ar',str(sr),'-ac','2','-i','pipe:0','-c:a','libvorbis','-q:a','5',str(out)],input=audio.astype('<f4').tobytes(),check=True)
dest=R/'scene/assets/audio/ui';dest.mkdir(parents=True,exist_ok=True);shutil.copy2(out,dest/out.name)
meta=R/'assets/audio/selector-v1';meta.mkdir(parents=True,exist_ok=True)
(meta/'provenance.json').write_text(json.dumps({'author':'Original code synthesis, AeonSmash fighter UI','generator':'tools/make-selector-sound.py','sourceSamples':[],'paidGeneration':False,'durationSeconds':.34,'sampleRate':sr,'channels':2,'file':out.name,'bytes':out.stat().st_size,'sha256':hashlib.sha256(out.read_bytes()).hexdigest()},indent=2)+'\n')
print(f'{out.name}: {out.stat().st_size} bytes / 0.34 seconds')
