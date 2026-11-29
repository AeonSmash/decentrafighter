"""Eight bounded TTS calls using verified account voices; cache without retries.

Set voice IDs in the reviewed plan after account lookup, then use --generate.
Without that flag, only master existing raw sources. No runtime WAV copies.
"""
import argparse, hashlib, importlib.util, json, shutil, subprocess
import urllib.request, urllib.error
from pathlib import Path
import numpy as np

R=Path(__file__).resolve().parents[1]
O=R/'assets/audio/selection-cheers-v1'
F=R.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe'
RATE=44100

def save(path,data):path.write_text(json.dumps(data,indent=2)+'\n',encoding='utf-8')
def sha(path):return hashlib.sha256(path.read_bytes()).hexdigest()

def main():
 ap=argparse.ArgumentParser();ap.add_argument('--generate',action='store_true');ap.add_argument('--fighter',choices=['tendai','ember-dwarf']);args=ap.parse_args()
 plan=json.loads((O/'generation-plan.json').read_text(encoding='utf-8'))
 jobs=[(fighter,f'{fighter}-{i+1:02d}',line,profile) for fighter,profile in plan['fighters'].items() for i,line in enumerate(profile['lines'])]
 assert len(jobs)==8 and all(len(p['lines'])==4 for p in plan['fighters'].values())
 if args.fighter:jobs=[j for j in jobs if j[0]==args.fighter]
 receipt_path=O/'receipt.json'
 receipt=json.loads(receipt_path.read_text()) if receipt_path.exists() else {'authorization':plan['authorization'],'requests':{}}
 if args.generate:
  assert all(p.get('voiceId') and p.get('voiceName') for _,_,_,p in jobs),'Verify saved account voices first; do not substitute unapproved identities.'
  spec=importlib.util.spec_from_file_location('auth',R/'tools/generate-fighter-audio-v2.py');auth=importlib.util.module_from_spec(spec);spec.loader.exec_module(auth)
  key=auth.credential(R.parent/'grants/.env')
  (O/'raw').mkdir(exist_ok=True)
  for fighter,name,line,profile in jobs:
   target=O/'raw'/(name+'.mp3');old=receipt['requests'].get(name)
   if old:
    if old['status']=='complete' and target.exists() and sha(target)==old['sha256']:continue
    raise RuntimeError(name+': previous request unresolved; no automatic retry')
   tag='[excited] [shouting] ' if fighter=='tendai' else '[confident] [shouting] '
   payload={'text':tag+line,'model_id':plan['model'],'language_code':'en','voice_settings':{'stability':.5,'similarity_boost':.8},'seed':731127}
   endpoint='/v1/text-to-speech/'+profile['voiceId']
   row={'status':'pending','voiceName':profile['voiceName'],'endpoint':endpoint,'payload':payload}
   receipt['requests'][name]=row;save(receipt_path,receipt)
   req=urllib.request.Request('https://api.elevenlabs.io'+endpoint+'?output_format=mp3_44100_128',data=json.dumps(payload).encode(),headers={'xi-api-key':key,'Content-Type':'application/json'})
   try:
    with urllib.request.urlopen(req,timeout=90) as response:audio=response.read();cost=response.headers.get('character-cost')
    if len(audio)<500:raise RuntimeError('Empty provider audio')
    target.write_bytes(audio);row.update(status='complete',sha256=sha(target),bytes=len(audio),reportedCharacterCost=cost);save(receipt_path,receipt)
    print('Saved',name,'reported credits',cost,flush=True)
   except urllib.error.HTTPError as e:
    try:detail=json.loads(e.read()).get('detail',{})
    except Exception:detail={}
    row.update(status='failed',httpStatus=e.code,reason=detail.get('status','provider_error') if isinstance(detail,dict) else 'provider_error');save(receipt_path,receipt)
    raise RuntimeError(name+': '+str(row['reason'])+'; no automatic retry') from None
   except Exception:
    row['status']='uncertain';save(receipt_path,receipt);raise RuntimeError(name+': uncertain result; no retry') from None
 # Stage all four lines for each requested fighter before installing that bank.
 assert all((O/'raw'/(name+'.mp3')).exists() for _,name,_,_ in jobs),'Raw cheers not generated yet.'
 staged=O/'mastered';staged.mkdir(exist_ok=True)
 roster_path=R/'src/art/selection-cheers.json'
 roster=json.loads(roster_path.read_text()) if roster_path.exists() else {f:[] for f in plan['fighters']}
 requested={f for f,_,_,_ in jobs}
 for f in requested:roster[f]=[]
 review=[]
 for fighter,name,line,profile in jobs:
  raw=O/'raw'/(name+'.mp3')
  source=receipt['requests'][name]
  assert source['status']=='complete' and source['sha256']==sha(raw),'Raw source differs from generation receipt.'
  assert source['endpoint'].endswith('/'+profile['voiceId']) and source['payload']['text'].endswith(line),'Voice or line differs from generated source.'
  pcm=subprocess.check_output([str(F),'-v','error','-i',str(raw),'-f','f32le','-ar',str(RATE),'-ac','1','pipe:1'])
  x=np.frombuffer(pcm,dtype='<f4').copy();assert np.isfinite(x).all() and len(x)>RATE*.15
  # Conservative threshold keeps consonants and breath, trimming only outer silence.
  active=np.flatnonzero(np.abs(x)>max(.0015,float(np.max(np.abs(x)))*.008));assert len(active)
  start=max(0,int(active[0])-int(.025*RATE));end=min(len(x),int(active[-1])+int(.10*RATE))
  x=x[start:end];duration=len(x)/RATE
  assert .2<duration<4.0,(name,'Review unexpected spoken length',duration)
  rms=float(np.sqrt(np.mean(x*x)));peak=float(np.max(np.abs(x)))
  x*=min(10**(-18/20)/max(rms,1e-6),.85/max(peak,1e-6))
  n=int(.004*RATE);x[:n]*=np.linspace(0,1,n);n=int(.012*RATE);x[-n:]*=np.linspace(1,0,n)
  out=staged/(name+'.ogg')
  subprocess.run([str(F),'-v','error','-y','-f','f32le','-ar',str(RATE),'-ac','1','-i','pipe:0','-c:a','libvorbis','-q:a','5',str(out)],input=x.astype('<f4').tobytes(),check=True)
  decoded=np.frombuffer(subprocess.check_output([str(F),'-v','error','-i',str(out),'-f','f32le','pipe:1']),dtype='<f4')
  assert np.isfinite(decoded).all() and np.max(np.abs(decoded))<1
  roster[fighter].append({'file':out.name,'line':line})
  review.append({'file':out.name,'line':line,'voiceName':profile['voiceName'],'voiceId':profile['voiceId'],'durationSeconds':duration,'trimStartSeconds':start/RATE,'rawSha256':sha(raw),'sha256':sha(out),'bytes':out.stat().st_size,'decodedPeak':float(np.max(np.abs(decoded)))})
 for folder in ['public/audio/selection','scene/assets/audio/selection']:
  dest=R/folder;dest.mkdir(parents=True,exist_ok=True)
  for row in review:shutil.copy2(staged/row['file'],dest/row['file'])
 save(roster_path,roster)
 manifest_path=O/'mastering-manifest.json'
 previous=json.loads(manifest_path.read_text()).get('files',[]) if manifest_path.exists() else []
 names={r['file'] for r in review};all_files=[r for r in previous if r['file'] not in names]+review
 save(manifest_path,{'codec':'Ogg Vorbis q5','sampleRate':RATE,'channels':1,'fadeMs':[4,12],'files':all_files,'totalBytesPerEdition':sum(x['bytes'] for x in all_files),'validation':'All installed clips decode, finite and below full scale. Human character/performance listening remains separate.'})
 print('Installed',len(review),'cheers:',sum(x['bytes'] for x in review),'bytes per edition')

if __name__=='__main__':main()
