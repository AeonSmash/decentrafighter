"""Original kung-fu-film-inspired uppercut Foley, edited offline from owned sources.

No movie samples, network requests, generated voices or new provider charges.
"""
import hashlib, json, shutil, subprocess, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt, resample_poly

ROOT=Path(__file__).resolve().parents[1]
RAW=ROOT/'assets/audio/announcer-impact-v2/raw'
OUT=ROOT/'assets/audio/uppercut-kung-fu-v1'
REVIEW=ROOT/'review/uppercut-kung-fu-v1'
RATE=32000
FFMPEG=ROOT.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe'
# duration, peak, saturation drive; source, gain, playback rate, filter band.
# Motion uses cloth/air only. Contact starts at time zero, never delayed by a swoosh.
SPECS={
 'uppercut-load':(.18,.48,1.1,[('cloth',1,1.08,180,5800),('guard',.2,1.12,400,4800)]),
 'uppercut-rise':(.18,.62,1.2,[('kick-light',1,1.24,500,7200),('punch-heavy',.3,1.08,240,5000)]),
 'hit-uppercut-body':(.18,.83,1.45,[('hit-light',1,.88,180,6200),('hit-heavy',.58,.92,70,1100)]),
 'hit-uppercut-chin':(.16,.85,1.65,[('hit-light',1,1.20,450,7500),('block',.34,1.12,700,6500)]),
 'hit-uppercut-finish':(.25,.91,1.5,[('hit-heavy',1,.82,65,5600),('hit-light',.65,1.08,850,7200)]),
 'block-uppercut':(.14,.72,1.35,[('block',1,1.20,350,6200),('guard',.2,1.06,700,4000)]),
 'uppercut-land':(.19,.62,1.1,[('land',1,.94,85,3800),('cloth',.14,1.12,800,5000)]),
}

def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()

def save(p,a):
 if not np.isfinite(a).all() or np.max(np.abs(a))>=.98:raise RuntimeError('Invalid audio level: '+str(p))
 p.parent.mkdir(parents=True,exist_ok=True)
 with wave.open(str(p),'wb') as w:
  w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE)
  w.writeframes(np.round(a*32767).astype('<i2').tobytes())

def load(p):
 with wave.open(str(p),'rb') as w:
  assert w.getframerate()==RATE and w.getnchannels()==1
  return np.frombuffer(w.readframes(w.getnframes()),dtype='<i2').astype(float)/32767

def main():
 OUT.mkdir(parents=True,exist_ok=True);REVIEW.mkdir(parents=True,exist_ok=True)
 rows=[]
 for name,(duration,peak,drive,layers) in SPECS.items():
  mix=np.zeros(round(duration*RATE));edits=[]
  for source,gain,speed,high,low in layers:
   p=RAW/(source+'.mp3')
   raw=subprocess.run([str(FFMPEG),'-v','error','-i',str(p),'-f','f32le','-ar',str(RATE),'-ac','1','pipe:1'],capture_output=True,check=True)
   a=np.frombuffer(raw.stdout,dtype='<f4').astype(float);a-=a.mean()
   a=resample_poly(a,100,round(speed*100))
   a=sosfilt(butter(2,[high,low],btype='bandpass',fs=RATE,output='sos'),a)
   env=np.sqrt(np.convolve(a*a,np.ones(64)/64,mode='same'))
   active=np.flatnonzero(env>max(.00015,float(env.max())*.15))
   if not len(active):raise RuntimeError('Silent source '+source)
   start=max(0,int(active[0])-32)
   a=a[start:start+len(mix)].copy();a/=max(.00001,float(np.max(np.abs(a))))
   # Fast dry strike, short natural decay. No echo/repeated transient on a single hit.
   attack=24;a[:attack]*=np.linspace(0,1,attack)
   t=np.arange(len(a))/RATE
   decay=11 if name.startswith(('hit-','block-')) else 5
   a*=np.exp(-np.maximum(0,t-.015)*decay)
   tail=min(len(a),640);a[-tail:]*=np.linspace(1,0,tail)**2
   mix[:len(a)]+=a*gain
   edits.append({'source':p.relative_to(ROOT).as_posix(),'sourceSha256':digest(p),'gain':gain,'playbackRate':speed,'cropStartAfterResampleSeconds':round(start/RATE,6),'bandpassHz':[high,low],'decayPerSecond':decay})
  mix/=max(.00001,float(np.max(np.abs(mix))))
  mix=np.tanh(mix*drive)/np.tanh(drive)
  mix*=peak
  target=OUT/'masters'/(name+'.wav');save(target,mix)
  rows.append({'name':name,'kind':'original kung-fu-inspired offline Foley edit','layers':edits,'saturationDrive':drive,'duration':duration,'bytes':target.stat().st_size,'sampleRate':RATE,'peak':peak,'rms':round(float(np.sqrt(np.mean(mix*mix))),6),'sha256':digest(target)})
 receipt={'direction':'Dry exaggerated air whips, body smack, higher chin crack, lower final thwack. Original Foley design inspired by the owner\'s 1970s kung-fu-film reference; no sampled films or franchise audio.','method':'Pitch/time-linked resampling, transient crop, midrange-focused bandpass, aligned physical layers, short decay, mild soft saturation, matched peak targets. No new generation or credits.','sounds':rows}
 (OUT/'mastering-manifest.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8')
 provenance=ROOT/'assets/audio/duel-provenance.json';installed=json.loads(provenance.read_text(encoding='utf-8'))
 installed['sounds']=[r for r in installed['sounds'] if r['name'] not in SPECS]+rows
 installed['uppercutSource']='uppercut-kung-fu-v1'
 installed['totalBytesPerEdition']=sum(r['bytes'] for r in installed['sounds'])
 for row in rows:
  for folder in ['public/audio/duel','scene/assets/audio/duel']:
   shutil.copy2(OUT/'masters'/(row['name']+'.wav'),ROOT/folder/(row['name']+'.wav'))
 provenance.write_text(json.dumps(installed,indent=2)+'\n',encoding='utf-8')
 # Preserve the previous review; use its verified event timeline, not fabricated hits.
 cases=json.loads((ROOT/'review/uppercut-feedback-v1/current.json').read_text(encoding='utf-8'))['cases']
 paired=np.zeros(7*RATE);auditions=[]
 for edition in ['previous','kung-fu']:
  for case in [c for c in cases if c['facing']==1]:
   mix=np.zeros(3*RATE);timeline=[]
   for frame in case['frames']:
    for cue in frame['sounds']:
     name=cue['name']
     if name=='ready':continue
     p=(ROOT/'assets/audio/uppercut-feedback-v1/masters' if edition=='previous' and name in SPECS else ROOT/'public/audio/duel')/(name+'.wav')
     a=load(p)*cue['volume']*.7;start=round(frame['tick']/60*RATE)
     mix[start:start+len(a)]+=a;timeline.append({'atSeconds':round(frame['tick']/60,6),**cue})
   filename=edition+'-'+case['scenario']+'.wav';save(REVIEW/filename,mix)
   auditions.append({'file':filename,'peak':round(float(np.max(np.abs(mix))),6),'timeline':timeline})
   if case['scenario']=='hit':
    start=0 if edition=='previous' else 4*RATE;paired[start:start+len(mix)]=mix
 save(REVIEW/'uppercut-before-after.wav',paired)
 (REVIEW/'audition.json').write_text(json.dumps({'order':'previous at 0s, kung-fu at 4s; actual event times, runtime gains, mono fold-down; no normalization','takes':auditions},indent=2)+'\n',encoding='utf-8')
 print(json.dumps({'clips':len(rows),'totalBytesPerEdition':installed['totalBytesPerEdition'],'auditionPeaks':{r['file']:r['peak'] for r in auditions}}))

if __name__=='__main__':main()
