"""Prepare local listening reels and an audition page. Never installs runtime audio."""
import hashlib,html,json,subprocess,wave
from pathlib import Path
import numpy as np
R=Path(__file__).resolve().parents[1];O=R/'assets/audio/arcade-personalities-v1'
F=R.parent/'first-light-cartridge/node_modules/ffmpeg-static/ffmpeg.exe'
RATE=48000;review=R/'review/audio-direction-v1';review.mkdir(parents=True,exist_ok=True)
receipt=json.loads((O/'receipt.json').read_text());decoded={};metrics=[]
selectionPath=O/'selected-voices.json'
selections=json.loads(selectionPath.read_text())['voices'] if selectionPath.exists() else {}
def write(name,a):
 p=review/name
 with wave.open(str(p),'wb') as w:w.setnchannels(1);w.setsampwidth(2);w.setframerate(RATE);w.writeframes(np.round(np.clip(a,-1,1)*32767).astype('<i2').tobytes())
 return p
for name,row in receipt['requests'].items():
 if row['status']!='complete':continue
 for entry in row['files']:
  p=O/entry['path'];a=np.frombuffer(subprocess.run([str(F),'-v','error','-i',str(p),'-f','f32le','-ar',str(RATE),'-ac','1','pipe:1'],capture_output=True,check=True).stdout,dtype='<f4').astype(float)
  assert len(a)>0 and np.isfinite(a).all()
  peak=float(np.abs(a).max());rms=float(np.sqrt(np.mean(a*a)));assert peak>0
  # Audition copies only. Preserve dynamics; tame peaks, no compression or stretch.
  gain=min(2,10**(-3/20)/peak,10**(-20/20)/max(rms,1e-7))
  b=a*gain;decoded[p.stem]=b;write(p.stem+'.wav',b)
  metrics.append({'id':p.stem,'durationSeconds':len(a)/RATE,'sourcePeak':peak,'sourceDecodedFullScaleSamples':int(np.count_nonzero(np.abs(a)>=1)),'auditionPeak':float(np.abs(b).max()),'auditionGain':gain,'sourceSha256':hashlib.sha256(p.read_bytes()).hexdigest(),'perceptualAcceptance':'pending human listening; decoded MP3 overs do not establish whether source clipping is audible'})
def reel(name,ids,gap=.8):
 parts=[];index=[];time=0
 for id in ids:
  a=decoded[id];index.append({'id':id,'startSeconds':round(time,3),'endSeconds':round(time+len(a)/RATE,3)})
  parts.extend([a,np.zeros(round(RATE*gap))]);time+=len(a)/RATE+gap
 write(name,np.concatenate(parts));return index
voices=['tendai','first-rigger','counterweight','marionette']
order={}
for v in voices:order[v]=reel(v+'-three-voices.wav',[v+f'-{i:02d}' for i in range(1,4)],1.2)
order['overview']=reel('voice-overview.wav',[v+'-01' for v in voices],1.2)
if selections:order['selected']=reel('selected-voices.wav',[v+f'-{selections[v]["alternative"]:02d}' for v in voices],1.2)
effects=[name for name,row in receipt['requests'].items() if row['kind']=='sound-effect']
order['effects']=reel('original-effects.wav',effects,1)
film=R/'.cache/fearless-hyena-hit-audition';manifest=json.loads((film/'manifest.json').read_text())
cards=[]
revision='refined-v3' if (film/'refined-v3/edits.json').exists() else 'refined-v2'
refined=film/revision
if (refined/'edits.json').exists():
 note='Full-set cleanup: the accepted hit 1 and liked hit 2 are preserved; hits 3–12 have individually shortened endings. All cuts retain 3ms fade-in and 8ms fade-out. Nothing is assigned to a move yet. Cuts 10–12 have sustained source overlap and need a listening check.' if revision=='refined-v3' else 'Candidate 1: trimmed after the smack, before the next vocal burst. All 12 cuts: 3ms fade-in and 8ms fade-out.'
 cards.append('<section><h2>Updated hit edits</h2><p>'+note+' Candidate 2 retains its separate echo alternative. Originals and previous edits are preserved.</p><div class="grid">')
 for title,file in [('Hit 1 — revised','hit-01-dry.wav'),('Hit 1 — original, then revised','hit-01-before-after.wav'),('Hit 2 — dry, then echo','hit-02-dry-echo.wav'),('All 12 — revised dry cuts','12-refined-hits.wav')]:
  cards.append(f'<article><h3>{title}</h3><audio controls preload="none" src="../../.cache/fearless-hyena-hit-audition/{revision}/{file}"></audio></article>')
 cards.append('</div></section>')
names={'tendai':'Tendai — grounded, athletic confidence','first-rigger':'First Rigger — quick, cocky duelist','counterweight':'Counterweight — deliberate heavyweight','marionette':'Marionette — elegant, unsettling director'}
for v in voices:
 chosen=selections.get(v,{}).get('alternative')
 status=f'You selected voice {chosen}. Selection preserved; runtime voice integration pending.' if chosen else 'Three original alternatives. No voice has been selected or installed.'
 cards.append('<section><h2>'+names[v]+'</h2><p>'+status+'</p><div class="grid">')
 for i in range(1,4):cards.append(f'<article><h3>Voice {i}{" — SELECTED" if chosen==i else ""}</h3><audio controls preload="none" src="{v}-{i:02d}.wav"></audio></article>')
 cards.append('</div></section>')
cards.append('<section><h2>Original combat effects</h2><p>Isolated ElevenLabs candidates. Review transient, body, tail and repetition fatigue at moderate volume.</p><div class="grid">')
for e in effects:cards.append(f'<article><h3>{html.escape(e)}</h3><audio controls preload="none" src="{e}.wav"></audio></article>')
cards.append('</div></section><section><h2>Your film reference — numbered audition cuts</h2><p>Automatic transient candidates, not verified isolated hits. Source: 112.77-second fight-scene WAV. Context clips retain neighboring audio. Local review only; no runtime installation. Release rights are not established by this audition.</p><div class="grid">')
for r in manifest['candidates']:
 clip=f'{revision}/hit-{r["id"]:02d}-dry.wav' if (refined/'edits.json').exists() else r['rawCut']
 compare=f'<p>Before, then after</p><audio controls preload="none" src="../../.cache/fearless-hyena-hit-audition/{revision}/hit-{r["id"]:02d}-before-after.wav"></audio>' if revision=='refined-v3' else ''
 cards.append(f'<article><h3>Hit candidate {r["id"]:02d} · {r["transientSeconds"]:.2f}s</h3><audio controls preload="none" src="../../.cache/fearless-hyena-hit-audition/{clip}"></audio>{compare}<p>Original scene context</p><audio controls preload="none" src="../../.cache/fearless-hyena-hit-audition/{r["context"]}"></audio></article>')
cards.append('</div></section>')
page='''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>Decentra Fighter — Audio auditions</title><style>
body{margin:0;background:#15101e;color:#fff5e3;font:17px/1.5 system-ui}main{max-width:1200px;margin:auto;padding:32px}h1,h2{color:#f6d35c}h1{font-size:34px}p{max-width:900px;color:#d6c8de}.grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(270px,1fr));gap:16px}section{margin:40px 0}article{background:#2c2438;border:1px solid #685570;border-radius:10px;padding:16px}h3{font-size:18px;margin:0 0 14px}audio{width:100%}a{color:#f6d35c}</style><main><h1>Find the voices. Feel the hits.</h1><p>Choose one numbered voice per fighter and your favorite numbered film-hit candidates. Check speech, attack calls and reactions separately. These are auditions; the game's current audio is preserved.</p><p><a href="voice-overview.wav">First alternative for all four voices</a> · <a href="original-effects.wav">Eight original effects in order</a> · <a href="../../.cache/fearless-hyena-hit-audition/12-candidates-in-order.wav">Twelve film cuts in order</a></p>'''+''.join(cards)+'''<p>References: <a href="https://soundcloud.com/epic-sounds-and-fx/sets/fight-game-complete-combat">Epic Stock Media combat library</a> · <a href="https://www.101soundboards.com/boards/10441-street-fighter-ii-sounds">Street Fighter II soundboard</a>. Catalog pages inspected; playback not perceptually reviewed by the assistant. No reference recordings were sent to ElevenLabs.</p></main><script>document.addEventListener('play',e=>{if(e.target.tagName==='AUDIO')for(const a of document.querySelectorAll('audio'))if(a!==e.target)a.pause()},true)</script></html>'''
if selections:
 page=page.replace('Choose one numbered voice per fighter and your favorite numbered film-hit candidates.','Voice choices recorded: Tendai 3, First Rigger 1, Counterweight 1, Marionette 3. Continue refining the numbered hit samples.')
 page=page.replace('<a href="voice-overview.wav">First alternative for all four voices</a>','<a href="selected-voices.wav">Your four selected voices</a>')
if revision=='refined-v3':page=page.replace('fearless-hyena-hit-audition/12-candidates-in-order.wav','fearless-hyena-hit-audition/refined-v3/12-refined-hits.wav').replace('Twelve film cuts in order','Twelve cleaned cuts in order')
if (R/'assets/audio/tendai-hit-map-v1/manifest.json').exists():
 assignments='<section><h2>Tendai — assigned for local playtest</h2><p>Uppercut: 6 → 7 → 8. Descent: 7 → 6 → 8 twice. Light punch: 4. Heavy punch: 9. Light kick: shortened 7. Heavy kick: 6. Tendai blocks: 4. Throw impact: 5. Separate ground punch retains its existing sound.</p><p>Light kick — shortened 7</p><audio controls preload="none" src="../../public/audio/duel/tendai-hit-07-short.ogg"></audio><p>Descent third contact — 8 twice, then stops</p><audio controls preload="none" src="../../public/audio/duel/tendai-hit-08-double.ogg"></audio></section>'
 page=page.replace('<section><h2>Updated hit edits</h2>',assignments+'<section><h2>Updated hit edits</h2>')
 page=page.replace('Nothing is assigned to a move yet.','The selected cuts are now assigned to Tendai for local playtesting.').replace("These are auditions; the game's current audio is preserved.",'Selected impacts are installed for local playtesting; character voice integration is pending.').replace('Local review only; no runtime installation.','Local playtest only; no World publication.')
(review/'index.html').write_text(page,encoding='utf-8')
report={'generatedClips':len(metrics),'voiceAlternatives':12,'effects':8,'effectReportedCredits':sum(int(row['reportedCharacterCost'] or 0) for row in receipt['requests'].values() if row['kind']=='sound-effect'),'voiceCreditCost':'not returned by provider; total cost unknown','reels':order,'metrics':metrics,'runtimeModified':False,'referenceAudioUploaded':False,'referencesHeardByAssistant':False}
(review/'validation.json').write_text(json.dumps(report,indent=2)+'\n')
print(json.dumps({'clips':len(metrics),'auditionPeakMax':max(m['auditionPeak'] for m in metrics),'reportedEffectCredits':report['effectReportedCredits'],'voiceCost':'not reported','auditionPage':str(review/'index.html')}))
