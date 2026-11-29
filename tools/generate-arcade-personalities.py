"""Owner-requested original voice auditions and combat SFX; bounded, no paid retries."""
import argparse,base64,hashlib,importlib.util,json,urllib.request,urllib.error
from pathlib import Path
R=Path(__file__).resolve().parents[1]
O=R/'assets/audio/arcade-personalities-v1'
spec=importlib.util.spec_from_file_location('prior',R/'tools/generate-fighter-audio-v2.py')
prior=importlib.util.module_from_spec(spec);spec.loader.exec_module(prior)

VOICES={
 'tendai':{
  'description':'An original adult male martial artist in his late twenties. Warm resonant mid-low voice, athletic breath support, confident and grounded, a slight natural grain on forceful exhalations. Clear English. A lively 1990s arcade fighting-game performance with compact explosive attack calls, distinct consonants, restrained swagger and sudden effort. Natural human voice, dry close studio recording, no narrator cadence, no music or effects.',
  'text':"[confident] Your move. Let's do this. [shouting] HUT! HAH! UP! [determined] Back off! [shouting] BURN! [breathes out] Still standing. [confident] No more strings!"},
 'first-rigger':{
  'description':'An original male theatrical puppet duelist, a bright agile high-mid tenor. Quick precise consonants, elastic playful timing, sly smiling confidence, lightly nasal edge without becoming a cartoon squeak. Clear English. Short explosive martial-arts efforts and a mischievous taunting laugh. Energetic classic arcade performance, dry intimate studio recording, no artificial robotic filter, no music or effects.',
  'text':"[playful] Come on. Show me those hands! [chuckles] Too slow! [shouting] HUT! HAH! Pull! [playful] One... and TWO! Caught you! [surprised] Wait, that's not my cue!"},
 'counterweight':{
  'description':'An original adult male mechanical heavyweight fighter with a broad chesty bass-baritone. Dry gravel texture, unhurried blunt confidence, economical words, solid compressed effort grunts. Clear English. Abrupt authoritative explosive releases contrast with his slow taunts. Human performance that suggests great weight without a monster growl. Classic arcade fighting energy, dry close studio quality, no pitch effects or music.',
  'text':"[sarcastic] You hit like a feather. [confident] That all you've got? [shouting] HRUH! HAH! DOWN! BREAK! [stern] Nowhere to go. [shouting] HEAVE! [surprised] How?"},
 'marionette':{
  'description':'An original androgynous theatrical villain with a smooth low alto voice, elegant precise English articulation, intimate cool authority, restrained amused menace. A stage director who expects absolute obedience. Deliberate musical phrasing suddenly cuts into crisp forceful attack calls. Distinctive classic arcade boss performance, sophisticated rather than breathy or seductive. Natural dry studio voice, no echo, no music or robotic effects.',
  'text':"[calm] Take your bow. I pull the strings. [amused] Every step... mine. [stern] On my cue. Curtain. [shouting] HAH! DOWN! [cold] Hold that pose. [angry] My strings!"}
}
EFFECTS={
 'snap-whip':('One isolated martial arts snap-kick air whip. Tight cloth flick and a fast dry high-mid air snap, theatrical vintage kung-fu Foley energy with clean modern recording. Movement only, no contact.',.5),
 'heavy-swish':('One isolated forceful rising uppercut air swish, rapid low air displacement ending in a crisp sleeve whip. Dry close detailed martial arts Foley. Movement only, no contact.',.65),
 'body-thwack':('One isolated punchy martial arts body hit, immediate dry flat palm smack tightly layered with a dense padded low-mid thud. Exaggerated tactile vintage kung-fu Foley, clean modern recording. Compact attack and fast decay, no cinematic sub boom.',.5),
 'head-crack':('One isolated sharp martial arts head-hit effect: crisp dry handclap-like crack over a compact padded thock. Bright articulate transient, slightly higher than a body hit. Theatrical kung-fu Foley without gore or bone-breaking.',.5),
 'wood-hit':('One isolated hard punch into a substantial hollow wooden puppet torso: crisp woody crack followed by a short dense low knock and tiny dry joint rattle. Tactile theatrical fighting-game impact, close and dry.',.6),
 'brass-hit':('One isolated hard kick into a padded brass mechanical torso: immediate dry slap and dense body thump with a short muted brass rattle. Strong tactile fighting-game impact, minimal ring, no cinematic boom.',.6),
 'mask-hit':('One isolated sharp strike into a theatrical porcelain mask backed by wood: a crisp ceramic tick over a dry deep wooden thwack. Short intact-shell resonance, no glass breaking. Close tactile fighting-game Foley.',.6),
 'ground-slam':('One isolated martial arts fighter landing heavily on a wooden theatre stage: flat padded body slam, short solid wood resonance and a tiny cloth snap. Weighty punctuation after a combo, fast onset and short decay, no huge explosion.',.8)
}
def main():
 ap=argparse.ArgumentParser();ap.add_argument('--generate',action='store_true');args=ap.parse_args()
 O.mkdir(parents=True,exist_ok=True)
 jobs=[]
 for name,v in VOICES.items():
  jobs.append({'id':name,'kind':'voice-design','endpoint':'/v1/text-to-voice/design','payload':{'voice_description':v['description'],'text':v['text'],'model_id':'eleven_ttv_v3','seed':731125,'loudness':.3,'guidance_scale':5}})
 for name,(description,duration) in EFFECTS.items():
  jobs.append({'id':name,'kind':'sound-effect','endpoint':'/v1/sound-generation','payload':{'text':description+' One event only. No voice, music, background ambience, repeated hits, clipping, or long reverb. Original sound.','duration_seconds':duration,'loop':False,'prompt_influence':.65,'model_id':'eleven_text_to_sound_v2'}})
 plan={'authorization':'Owner requested original character-specific audio using the established ElevenLabs workflow, 2026-11-25.','scope':f'{len(VOICES)} voice-design calls (provider returns alternatives) and {len(EFFECTS)} isolated effect calls. No automatic paid retry, voice saving, cloning, sample upload or runtime replacement.','references':'Approved hit timing and arcade/kung-fu direction only; no source audio sent.','jobs':jobs}
 (O/'generation-plan.json').write_text(json.dumps(plan,indent=2)+'\n')
 if not args.generate: print('Prepared',len(jobs),'bounded requests');return
 key=prior.credential(R.parent/'grants/.env');path=O/'receipt.json'
 receipt=json.loads(path.read_text()) if path.exists() else {'authorization':plan['authorization'],'requests':{}}
 def save():path.write_text(json.dumps(receipt,indent=2)+'\n')
 (O/'raw').mkdir(exist_ok=True)
 for job in jobs:
  name=job['id'];old=receipt['requests'].get(name)
  if old:
   if old['status']=='complete' and all((O/f['path']).exists() for f in old['files']):print('CACHED',name,flush=True);continue
   raise RuntimeError(name+': prior attempt unresolved; no retry')
  row={**job,'status':'pending'};receipt['requests'][name]=row;save()
  req=urllib.request.Request('https://api.elevenlabs.io'+job['endpoint']+'?output_format=mp3_44100_128',data=json.dumps(job['payload']).encode(),headers={'xi-api-key':key,'Content-Type':'application/json'})
  print('GENERATING',name,flush=True)
  try:
   with urllib.request.urlopen(req,timeout=150) as res:data=res.read();cost=res.headers.get('character-cost')
   outputs=[]
   if job['kind']=='voice-design':
    result=json.loads(data)
    for i,p in enumerate(result['previews'],1):outputs.append((f'{name}-{i:02d}.mp3',base64.b64decode(p['audio_base_64']),{'generatedVoiceId':p['generated_voice_id'],'duration':p.get('duration_secs')}))
   else:outputs=[(name+'.mp3',data,{})]
   files=[]
   for file,blob,meta in outputs:
    if len(blob)<500:raise ValueError('Empty audio')
    target=O/'raw'/file;target.write_bytes(blob);files.append({'path':str(target.relative_to(O)).replace('\\','/'),'bytes':len(blob),'sha256':hashlib.sha256(blob).hexdigest(),**meta})
   row.update(status='complete',files=files,reportedCharacterCost=cost);save();print('SAVED',name,len(files),'clips; credits',cost,flush=True)
  except urllib.error.HTTPError as e:
   try:detail=json.loads(e.read()).get('detail',{})
   except Exception:detail={}
   row.update(status='failed',httpStatus=e.code,reason=detail.get('status','provider_error') if isinstance(detail,dict) else 'provider_error');save();raise RuntimeError(f"{name}: HTTP {e.code}, {row['reason']}; no retry") from None
  except Exception:
   row['status']='uncertain';save();raise RuntimeError(name+': uncertain outcome; no retry') from None
if __name__=='__main__':main()
