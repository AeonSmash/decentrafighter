"""Offline uppercut sound edit. Reuses preserved generated sources; no paid requests.

Run after the base pack. Natural transient crops, no time/pitch stretching.
"""
import hashlib, json, shutil, subprocess, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

ROOT = Path(__file__).resolve().parents[1]
RAW = ROOT / 'assets/audio/announcer-impact-v2/raw'
OUT = ROOT / 'assets/audio/uppercut-feedback-v1'
RATE = 32000
FFMPEG = ROOT.parent / 'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe'
# duration, peak, [(source, weight, highpass, lowpass)]
SPECS = {
 'uppercut-load': (.18, .48, [('cloth', 1, 110, 5000)]),
 'uppercut-rise': (.18, .62, [('punch-heavy', 1, 180, 8500)]),
 'hit-uppercut-body': (.18, .83, [('hit-heavy', 1, 48, 1600), ('hit-light', .30, 700, 6000)]),
 'hit-uppercut-chin': (.16, .85, [('hit-light', 1, 160, 9000), ('block', .20, 900, 6500)]),
 'hit-uppercut-finish': (.25, .91, [('hit-heavy', 1, 38, 9500), ('hit-light', .22, 1600, 8500)]),
 'block-uppercut': (.14, .72, [('block', 1, 220, 6500)]),
 'uppercut-land': (.19, .62, [('land', 1, 65, 4200)]),
}

def digest(p): return hashlib.sha256(p.read_bytes()).hexdigest()

def write_wav(p, a):
 p.parent.mkdir(parents=True, exist_ok=True)
 with wave.open(str(p), 'wb') as w:
  w.setnchannels(1); w.setsampwidth(2); w.setframerate(RATE)
  w.writeframes(np.round(a * 32767).astype('<i2').tobytes())

def main():
 installed_source=json.loads((ROOT/'assets/audio/duel-provenance.json').read_text(encoding='utf-8')).get('uppercutSource')
 if installed_source and installed_source!='uppercut-feedback-v1':
  raise RuntimeError('A newer uppercut layer is active. Rebuild with tools/master-kung-fu-uppercut.py; preserve the previous benchmark for comparison.')
 OUT.mkdir(parents=True, exist_ok=True)
 rows=[]
 for name, (duration, peak, layers) in SPECS.items():
  mix=np.zeros(round(duration*RATE)); edits=[]
  for source, weight, high, low in layers:
   p=RAW/(source+'.mp3')
   raw=subprocess.run([str(FFMPEG), '-v','error','-i',str(p),'-f','f32le','-ar',str(RATE),'-ac','1','pipe:1'],capture_output=True,check=True)
   a=np.frombuffer(raw.stdout,dtype='<f4').astype(float); a-=a.mean()
   a=sosfilt(butter(2,[high,low],fs=RATE,btype='bandpass',output='sos'),a)
   # Locate the first substantial onset, preserving 2ms before its rise.
   env=np.sqrt(np.convolve(a*a,np.ones(64)/64,mode='same'))
   active=np.flatnonzero(env>max(.00015,float(env.max())*.12))
   if not len(active): raise RuntimeError('Silent source: '+source)
   start=max(0,int(active[0])-64)
   a=a[start:start+len(mix)]; a=a/max(.00001,float(np.max(np.abs(a))))
   # Keep a short natural tail; no resynthesis, repeated impacts or fake vocal.
   a[:32]*=np.linspace(0,1,32)
   tail=min(len(a),round(.035*RATE)); a[-tail:]*=np.linspace(1,0,tail)**2
   mix[:len(a)]+=a*weight
   edits.append({'source':str(p.relative_to(ROOT)).replace('\\','/'),'sourceSha256':digest(p),'startSeconds':round(start/RATE,6),'weight':weight,'bandpassHz':[high,low]})
  mix*=peak/max(.00001,float(np.max(np.abs(mix))))
  target=OUT/'masters'/(name+'.wav'); write_wav(target,mix)
  rows.append({'name':name,'kind':'offline edit of existing generated SFX','layers':edits,'duration':duration,'bytes':target.stat().st_size,'sampleRate':RATE,'peak':peak,'rms':round(float(np.sqrt(np.mean(mix*mix))),6),'sha256':digest(target)})
 receipt={'method':'First substantial natural onset, minimum-phase bandpass, aligned layers, 1ms attack / 35ms tail fade, peak normalization. No time/pitch stretch. No new generation or credits.','sounds':rows}
 (OUT/'mastering-manifest.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8')
 provenance=ROOT/'assets/audio/duel-provenance.json'
 installed=json.loads(provenance.read_text(encoding='utf-8'))
 names=set(SPECS)
 installed['sounds']=[r for r in installed['sounds'] if r['name'] not in names]+rows
 installed['uppercutSource']='uppercut-feedback-v1'
 installed['totalBytesPerEdition']=sum(r['bytes'] for r in installed['sounds'])
 for row in rows:
  for folder in ['public/audio/duel','scene/assets/audio/duel']:
   shutil.copy2(OUT/'masters'/(row['name']+'.wav'),ROOT/folder/(row['name']+'.wav'))
 provenance.write_text(json.dumps(installed,indent=2)+'\n',encoding='utf-8')
 print(json.dumps({'newClips':len(rows),'totalBytesPerEdition':installed['totalBytesPerEdition']}))

if __name__=='__main__': main()
