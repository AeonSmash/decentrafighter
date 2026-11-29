"""Bounded, explicitly authorized ElevenLabs calls. No paid retries; cache every source."""
import argparse, hashlib, json, os, urllib.request, urllib.error
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
OUT = ROOT / 'assets/audio/announcer-impact-v2'
PLAN = json.loads((OUT/'generation-plan.json').read_text(encoding='utf-8'))
VOICE = 'pqHfZKP75CvOlQylNhV4'  # ElevenLabs premade Bill, already used by workspace.

def credential(path):
    if os.environ.get('ELEVENLABS_API_KEY'): return os.environ['ELEVENLABS_API_KEY']
    for raw in path.read_text(encoding='utf-8-sig').splitlines():
        line = raw.strip().removeprefix('export ')
        if not line or line.startswith('#') or '=' not in line: continue
        name, value = line.split('=', 1)
        if 'ELEVEN' in name.upper() and ('KEY' in name.upper() or 'TOKEN' in name.upper()):
            value = value.strip().strip('"').strip("'")
            if value: return value
    raise RuntimeError('No configured ElevenLabs credential')

def main():
    parser=argparse.ArgumentParser()
    parser.add_argument('--generate', action='store_true')
    parser.add_argument('--only', nargs='*')
    parser.add_argument('--retry-rejected-permission', action='store_true', help='Only after owner confirms the rejected permission has been enabled; never retries successful or uncertain paid calls')
    parser.add_argument('--credential-file', type=Path, default=ROOT.parent/'grants/.env')
    args=parser.parse_args()
    jobs=[]
    for name,word in zip(PLAN['voiceClipIds'],PLAN['spokenText']):
        text=('[shouting] ' if name=='announcer-fight' else '[excited] ')+word.upper()
        jobs.append((name, f'/v1/text-to-speech/{VOICE}', {'text':text,'model_id':'eleven_v3','language_code':'en','voice_settings':{'stability':.5,'similarity_boost':.8},'seed':731126}))
    for name,prompt in PLAN['effects'].items():
        seconds=1.2 if name in ['victory','defeat'] else .8 if name in ['ready','special','fight-impact'] else .5
        jobs.append((name,'/v1/sound-generation',{'text':prompt+' '+PLAN['effectConstraint'],'duration_seconds':seconds,'loop':False,'prompt_influence':.55,'model_id':'eleven_text_to_sound_v2'}))
    if args.only: jobs=[j for j in jobs if j[0] in args.only]
    if not args.generate:
        print(json.dumps([{'id':n,'request':p} for n,_,p in jobs],indent=2));return
    key=credential(args.credential_file)
    rawdir=OUT/'raw';rawdir.mkdir(exist_ok=True)
    manifest=OUT/'generation-receipt.json'
    receipt=json.loads(manifest.read_text(encoding='utf-8')) if manifest.exists() else {'provider':'ElevenLabs','stockVoice':{'name':'Bill','id':VOICE},'authorization':'Owner approved 4 English speech clips and up to 22 effects in chat on 2026-11-23; no automatic paid retries.','requests':{}}
    def save(): manifest.write_text(json.dumps(receipt,indent=2)+'\n',encoding='utf-8')
    for name,endpoint,payload in jobs:
        target=rawdir/(name+'.mp3')
        attempts=[]
        if name in receipt['requests']:
            if receipt['requests'][name]['status']=='complete' and target.exists(): print('CACHED',name,flush=True);continue
            previous=receipt['requests'][name]
            if args.retry_rejected_permission and previous.get('httpStatus')==401 and previous.get('reason')=='missing_permissions':
                attempts=[previous]
            else: raise RuntimeError(f'{name}: previous request unresolved/failed; no automatic retry')
        row={'status':'pending','endpoint':endpoint,'payload':payload,'output_format':'mp3_44100_128'}
        if attempts:row['previousRejectedAttempts']=attempts;row['retryAuthorization']='Owner confirmed permission enabled and explicitly asked to try announcer again on 2026-11-23'
        receipt['requests'][name]=row;save()
        req=urllib.request.Request('https://api.elevenlabs.io'+endpoint+'?output_format=mp3_44100_128',data=json.dumps(payload).encode(),headers={'xi-api-key':key,'Content-Type':'application/json'})
        print('GENERATING',name,flush=True)
        try:
            with urllib.request.urlopen(req,timeout=90) as response:
                audio=response.read();cost=response.headers.get('character-cost')
            if len(audio)<500: raise RuntimeError('Empty/invalid audio response')
            target.write_bytes(audio)
            row.update(status='complete',bytes=len(audio),sha256=hashlib.sha256(audio).hexdigest(),reportedCharacterCost=cost)
        except urllib.error.HTTPError as error:
            try: detail=json.loads(error.read()).get('detail',{})
            except Exception: detail={}
            row.update(status='failed',httpStatus=error.code,reason=detail.get('status','provider_error') if isinstance(detail,dict) else 'provider_error');save()
            raise RuntimeError(f"{name}: HTTP {error.code}, {row['reason']}; no retry") from None
        except Exception:
            row['status']='uncertain';save();raise RuntimeError(f'{name}: uncertain request; inspect provider usage before any retry') from None
        save();print('SAVED',name,'reported credits:',cost,flush=True)

if __name__=='__main__':main()
