"""Nine owner-authorized candidates, 2026-11-25. Cached; never paid retries."""
import json,hashlib,urllib.request,urllib.error,importlib.util
from pathlib import Path
R=Path(__file__).resolve().parents[1];O=R/'assets/audio/character-foley-v1';P=json.loads((O/'generation-plan.json').read_text(encoding='utf-8-sig'))
spec=importlib.util.spec_from_file_location('prior',R/'tools/generate-fighter-audio-v2.py');prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)
def main():
 key=prior.credential(R.parent/'grants/.env');voice=prior.VOICE
 path=O/'receipt.json';receipt=json.loads(path.read_text()) if path.exists() else {'authorization':'Owner authorized nine candidates on 2026-11-25; no automatic paid retries.','requests':{}}
 def save():path.write_text(json.dumps(receipt,indent=2)+'\n')
 jobs=[]
 tags=['[playful]','[sarcastic]','[ominous]']
 for (name,line),tag in zip(P['voices'].items(),tags):jobs.append((name,'/v1/text-to-speech/'+voice,{'text':tag+' '+line,'model_id':'eleven_v3','language_code':'en','voice_settings':{'stability':.5,'similarity_boost':.75},'seed':731125}))
 for name,prompt in P['effects'].items():jobs.append((name,'/v1/sound-generation',{'text':prompt,'duration_seconds':1.0,'loop':False,'prompt_influence':.65,'model_id':'eleven_text_to_sound_v2'}))
 assert len(jobs)==9
 (O/'raw').mkdir(exist_ok=True)
 for name,endpoint,payload in jobs:
  target=O/'raw'/(name+'.mp3');old=receipt['requests'].get(name)
  if old:
   if old['status']=='complete' and target.exists():print('CACHED',name,flush=True);continue
   raise RuntimeError(name+': prior attempt unresolved; no retry')
  row={'status':'pending','payload':payload,'endpoint':endpoint};receipt['requests'][name]=row;save()
  req=urllib.request.Request('https://api.elevenlabs.io'+endpoint+'?output_format=mp3_44100_128',data=json.dumps(payload).encode(),headers={'xi-api-key':key,'Content-Type':'application/json'})
  print('GENERATING',name,flush=True)
  try:
   with urllib.request.urlopen(req,timeout=90) as response:audio=response.read();cost=response.headers.get('character-cost')
   if len(audio)<500:raise RuntimeError('Empty response')
   target.write_bytes(audio);row.update(status='complete',bytes=len(audio),sha256=hashlib.sha256(audio).hexdigest(),reportedCharacterCost=cost);save();print('SAVED',name,'credits',cost,flush=True)
  except urllib.error.HTTPError as e:
   row.update(status='failed',httpStatus=e.code);save();raise RuntimeError(name+': HTTP '+str(e.code)+'; no retry') from None
  except Exception:
   row['status']='uncertain';save();raise RuntimeError(name+': uncertain request; no retry') from None
if __name__=='__main__':main()
