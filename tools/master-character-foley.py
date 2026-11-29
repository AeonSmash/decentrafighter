"""Master new candidates without time/pitch changes; preserve the existing countdown."""
from pathlib import Path
import json,subprocess,wave,hashlib,shutil
import numpy as np
R=Path(__file__).resolve().parents[1];O=R/'assets/audio/character-foley-v1';F=R.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe';RATE=32000
rows=[];audition=[]
for p in (O/'raw').glob('*.mp3'):
 a=np.frombuffer(subprocess.run([str(F),'-v','error','-i',str(p),'-f','f32le','-ar',str(RATE),'-ac','1','pipe:1'],capture_output=True,check=True).stdout,dtype='<f4').astype(float)
 a-=a.mean();voice=p.stem.startswith('taunt-');env=np.convolve(a*a,np.ones(160)/160,mode='same')**.5
 active=np.flatnonzero(env>max(.0002,env.max()*(.008 if voice else .03)))
 assert len(active)
 lo=max(0,active[0]-int(RATE*.006));hi=min(len(a),active[-1]+int(RATE*.045));a=a[lo:hi]
 if not voice:a=a[:int(RATE*(.65 if p.stem.startswith('fire-') else .42))]
 n=min(640,len(a)//4);a[-n:]*=np.linspace(1,0,n);a[:32]*=np.linspace(0,1,32)
 a*= (.76 if voice else .84)/max(.0001,np.abs(a).max())
 out=O/'masters'/(p.stem+'.wav');out.parent.mkdir(exist_ok=True)
 with wave.open(str(out),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE);w.writeframes(np.round(a*32767).astype('<i2').tobytes())
 for folder in ['public/audio/duel','scene/assets/audio/duel']:shutil.copyfile(out,R/folder/out.name)
 rows.append({'name':p.stem,'duration':len(a)/RATE,'bytes':out.stat().st_size,'sha256':hashlib.sha256(out.read_bytes()).hexdigest(),'source':str(p.relative_to(R)),'leadingTrimSeconds':lo/RATE,'sampleRate':RATE,'peak':float(np.abs(a).max())})
 audition.extend([a,np.zeros(RATE//2)])
receiptpath=R/'assets/audio/duel-provenance.json';receipt=json.loads(receiptpath.read_text());names={r['name'] for r in rows};receipt['sounds']=[r for r in receipt['sounds'] if r['name'] not in names]+rows;receipt['totalBytesPerEdition']=sum(r['bytes'] for r in receipt['sounds']);receipt['characterFoleySource']='character-foley-v1';receiptpath.write_text(json.dumps(receipt,indent=2)+'\n')
(O/'mastering.json').write_text(json.dumps(rows,indent=2)+'\n')
with wave.open(str(O/'audition.wav'),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE);w.writeframes(np.round(np.concatenate(audition)*32767).astype('<i2').tobytes())
print(json.dumps({'clips':[(r['name'],round(r['duration'],2)) for r in rows],'totalRuntimeAudioBytes':receipt['totalBytesPerEdition']}))
