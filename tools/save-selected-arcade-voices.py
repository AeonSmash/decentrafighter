"""Save the four owner-selected previews in ElevenLabs; no new generation."""
import argparse,importlib.util,json,urllib.request,urllib.error
from pathlib import Path
R=Path(__file__).resolve().parents[1];O=R/'assets/audio/arcade-personalities-v1'
CHOICES={'tendai':3,'first-rigger':1,'counterweight':1,'marionette':3}
NAMES={'tendai':'Tendai','first-rigger':'First Rigger','counterweight':'Counterweight','marionette':'Midnight Marionette'}
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--save-to-account',action='store_true');args=ap.parse_args()
 receipt=json.loads((O/'receipt.json').read_text());path=O/'selected-voices.json'
 selected=json.loads(path.read_text()) if path.exists() else {'date':'2026-11-25','approval':'Owner chose Tendai 3, First Rigger 1, Counterweight 1, Marionette 3 in chat.','voices':{}}
 for name,n in CHOICES.items():
  entry=receipt['requests'][name]['files'][n-1]
  if name not in selected['voices']:selected['voices'][name]={'alternative':n,'generatedVoiceId':entry['generatedVoiceId'],'source':entry['path'],'sourceSha256':entry['sha256'],'status':'selected-locally'}
 def save():path.write_text(json.dumps(selected,indent=2)+'\n')
 save()
 if not args.save_to_account:print('Recorded four voice selections');return
 spec=importlib.util.spec_from_file_location('prior',R/'tools/generate-fighter-audio-v2.py');prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)
 key=prior.credential(R.parent/'grants/.env')
 for name,row in selected['voices'].items():
  if row['status']=='saved':print('CACHED',name);continue
  if row['status']!='selected-locally':raise RuntimeError(name+': previous save unresolved; no retry')
  payload={'voice_name':'Decentra Fighter - '+NAMES[name],'voice_description':receipt['requests'][name]['payload']['voice_description'],'generated_voice_id':row['generatedVoiceId']}
  row['status']='pending';save()
  req=urllib.request.Request('https://api.elevenlabs.io/v1/text-to-voice',data=json.dumps(payload).encode(),headers={'xi-api-key':key,'Content-Type':'application/json'})
  try:
   with urllib.request.urlopen(req,timeout=60) as response:result=json.load(response)
   row.update(status='saved',voiceId=result['voice_id'],voiceName=result.get('name',payload['voice_name']));save();print('SAVED',name,flush=True)
  except urllib.error.HTTPError as e:
   try:detail=json.loads(e.read()).get('detail',{})
   except Exception:detail={}
   row.update(status='failed',httpStatus=e.code,reason=detail.get('status','provider_error') if isinstance(detail,dict) else 'provider_error');save();raise RuntimeError(f"{name}: HTTP {e.code}, {row['reason']}; no retry") from None
  except Exception:
   row['status']='uncertain';save();raise RuntimeError(name+': uncertain result; no retry') from None
if __name__=='__main__':main()
