"""Offline mastering of approved generated sources. No network calls or credentials."""
import argparse, hashlib, json, shutil, subprocess, wave
from pathlib import Path
import numpy as np
from scipy.signal import butter, sosfilt

ROOT=Path(__file__).resolve().parents[1]
SOURCE=ROOT/'assets/audio/announcer-impact-v2'
REVIEW=ROOT/'review/announcer-impact-v2'
RATE=32000
SPECS={
 'punch-light':(.14,.64), 'punch-heavy':(.21,.74), 'kick-light':(.18,.68), 'kick-heavy':(.27,.78),
 'special':(.34,.72),'hit-light':(.18,.83),'hit-heavy':(.29,.91),'block':(.19,.72),
 'step':(.10,.30),'jump':(.18,.48),'land':(.23,.65),'cloth':(.10,.22),'guard':(.12,.34),
 'tell-jab':(.22,.48),'tell-sweep':(.35,.51),'tell-lunge':(.46,.55),
 'punish':(.24,.49),'ready':(.48,.55),'victory':(1.15,.68),'defeat':(1.15,.57),
 'countdown-beat':(.48,.86),'fight-start':(.80,.93)
}

def wav(path,a):
 path.parent.mkdir(parents=True,exist_ok=True)
 with wave.open(str(path),'wb') as w:
  w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE)
  w.writeframes(np.round(np.clip(a,-.98,.98)*32767).astype('<i2').tobytes())

def trim(a,threshold=.015):
 # Preserve quiet consonants / transient lead-in, remove only leading/trailing silence.
 env=np.convolve(a*a,np.ones(96)/96,mode='same')**.5
 active=np.where(env>max(.00015,float(env.max())*threshold))[0]
 if not len(active):raise RuntimeError('Silent source')
 lo=max(0,int(active[0]) - int(.002*RATE));hi=min(len(a),int(active[-1])+int(.025*RATE))
 return a[lo:hi],lo/RATE

def fade(a,tail=.025):
 a=a.copy();n=min(len(a)//4,int(tail*RATE));m=min(len(a)//4,int(.0015*RATE))
 a[:m]*=np.linspace(0,1,m);a[-n:]*=np.linspace(1,0,n)
 return a

def main():
 p=argparse.ArgumentParser();p.add_argument('--install',action='store_true');p.add_argument('--with-voice',action='store_true')
 p.add_argument('--ffmpeg',type=Path,default=ROOT.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe')
 args=p.parse_args();REVIEW.mkdir(parents=True,exist_ok=True)
 if args.install and json.loads((ROOT/'assets/audio/duel-provenance.json').read_text(encoding='utf-8')).get('uppercutSource'):
  raise RuntimeError('Uppercut feedback layer is installed. Use tools/master-uppercut-feedback.py to rebuild it; base mastering is available without --install and must not erase the active layer receipt.')
 if args.install and json.loads((ROOT/'assets/audio/duel-provenance.json').read_text()).get('openingSource')=='announcer-v3':
  raise RuntimeError('The replacement announcer is active. Rebuild it with tools/master-announcer-v3.py --install; v2 mastering remains available without --install.')
 def decode(path):
  result=subprocess.run([str(args.ffmpeg),'-v','error','-i',str(path),'-f','f32le','-ar',str(RATE),'-ac','1','pipe:1'],capture_output=True,check=True)
  return np.frombuffer(result.stdout,dtype='<f4').astype(float)
 def tempo(a,ratio):
  filters=[]
  while ratio>2:filters.append('atempo=2');ratio/=2
  filters.append(f'atempo={ratio:.6f}')
  result=subprocess.run([str(args.ffmpeg),'-v','error','-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:0','-af',','.join(filters),'-f','f32le','pipe:1'],input=a.astype('<f4').tobytes(),capture_output=True,check=True)
  return np.frombuffer(result.stdout,dtype='<f4').astype(float)
 rawdir=SOURCE/'raw';record=json.loads((SOURCE/'generation-receipt.json').read_text(encoding='utf-8'))
 args.with_voice=args.with_voice or all((rawdir/(name+'.mp3')).exists() for name in ['countdown-three','countdown-two','countdown-one','announcer-fight'])
 mastered={};rows=[]
 for name,(duration,peak) in SPECS.items():
  source='fight-impact' if name=='fight-start' else name
  a=decode(rawdir/(source+'.mp3'));a-=a.mean()
  a=sosfilt(butter(2,45 if name not in ['hit-heavy','fight-start','countdown-beat'] else 32,fs=RATE,btype='highpass',output='sos'),a)
  a=sosfilt(butter(2,11500,fs=RATE,btype='lowpass',output='sos'),a)
  a,cut=trim(a)
  # Whips, Foley and musical tells retain their complete gesture within the action budget.
  if name not in ['hit-light','hit-heavy','block','land','countdown-beat','fight-start'] and len(a)>duration*RATE:
   a=tempo(a,len(a)/(duration*RATE))
  a=a[:round(duration*RATE)]
  a=fade(a);a*=peak/max(.00001,float(np.max(np.abs(a))))
  mastered[name]=a
  rows.append({'name':name,'source':f'raw/{source}.mp3','sourceSha256':record['requests'][source]['sha256'],'leadingTrimSeconds':round(cut,5),'kind':'generated SFX'})
 if args.with_voice:
  for name in ['countdown-three','countdown-two','countdown-one','announcer-fight']:
   a=decode(rawdir/(name+'.mp3'));a-=a.mean()
   a=sosfilt(butter(2,85,fs=RATE,btype='highpass',output='sos'),a)
   a,cut=trim(a,.008)
   maximum=.86 if name!='announcer-fight' else .95
   if len(a)>maximum*RATE:a=tempo(a,len(a)/(maximum*RATE))
   # Mild compression brings consonants forward without obscuring the performance.
   a=np.tanh(a*1.8)/1.8;a=fade(a,.018);a*=.85/max(.00001,float(np.max(np.abs(a))))
   bed=mastered['fight-start' if name=='announcer-fight' else 'countdown-beat']
   mix=np.zeros(max(len(a),len(bed)));mix[:len(a)]+=a;mix[:len(bed)]+=bed*(.32 if name=='announcer-fight' else .24)
   mix*=.93/max(.93,float(np.max(np.abs(mix))))
   runtime='fight-start' if name=='announcer-fight' else name
   mastered[runtime]=mix
   rows=[r for r in rows if r['name']!=runtime]
   rows.append({'name':runtime,'source':f'raw/{name}.mp3','sourceSha256':record['requests'][name]['sha256'],'leadingTrimSeconds':round(cut,5),'kind':'English speech mixed with generated impact','spokenText':{'countdown-three':'Three!','countdown-two':'Two!','countdown-one':'One!','announcer-fight':'FIGHT!'}[name]})
  # The isolated drum remains a preserved source; runtime numbers now contain speech.
  mastered.pop('countdown-beat');rows=[r for r in rows if r['name']!='countdown-beat']
 for row in rows:
  name=row['name'];a=mastered[name];target=SOURCE/'masters'/(name+'.wav');wav(target,a)
  data=target.read_bytes();sample_peak=float(np.max(np.abs(a)))
  row.update(bytes=len(data),duration=round(len(a)/RATE,5),sampleRate=RATE,peak=round(sample_peak,5),rms=round(float(np.sqrt(np.mean(a*a))),5),sha256=hashlib.sha256(data).hexdigest())
 receipt={'authoring':'ElevenLabs generated sources, offline edit/master via tools/master-fighter-audio-v2.py; source prompts and request receipts retained.','format':'mono PCM16 32000 Hz','sampleRate':RATE,'spokenCountdown':args.with_voice,'totalBytesPerEdition':sum(r['bytes'] for r in rows),'sounds':rows}
 (SOURCE/'mastering-manifest.json').write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8')
 if args.install:
  old=ROOT/'assets/audio/procedural-v1'
  if not old.exists():
   shutil.copytree(ROOT/'public/audio/duel',old/'runtime');shutil.copy2(ROOT/'assets/audio/duel-provenance.json',old/'duel-provenance.json')
  for row in rows:
   for folder in ['public/audio/duel','scene/assets/audio/duel']:
    shutil.copy2(SOURCE/'masters'/(row['name']+'.wav'),ROOT/folder/(row['name']+'.wav'))
  shutil.copy2(SOURCE/'mastering-manifest.json',ROOT/'assets/audio/duel-provenance.json')
 # Review is mixed at the actual runtime cue gains, separate from the installed files.
 cues=['countdown-three','countdown-two','countdown-one'] if args.with_voice else ['countdown-beat']*3
 opening=np.zeros(round(4.2*RATE))
 for i,name in enumerate(cues+['fight-start']):
  a=mastered[name]*(.95 if i==3 else .8)*.7;opening[i*RATE:i*RATE+len(a)]+=a
 wav(REVIEW/'countdown-preview.wav',opening)
 audition=np.zeros(round(len(rows)*1.5*RATE));timeline=[]
 for i,row in enumerate(rows):
  a=mastered[row['name']]*.7;audition[round(i*1.5*RATE):round(i*1.5*RATE)+len(a)]+=a
  timeline.append({'atSeconds':i*1.5,'name':row['name']})
 wav(REVIEW/'effects-preview.wav',audition)
 (REVIEW/'audition-timeline.json').write_text(json.dumps(timeline,indent=2)+'\n',encoding='utf-8')
 print(json.dumps({'clips':len(rows),'bytesPerEdition':receipt['totalBytesPerEdition'],'spokenCountdown':args.with_voice}))

if __name__=='__main__':main()
