import {FIGHTER_KEYS} from './fighter-controls'
import './style.css'
import {createEncounter,stepEncounter,pauseEncounter,FightClock,actor,HERO,BOSS,PUPPET,type PracticeGuard} from './encounter'
import {PilotControls,type PilotAction} from '../vendor/ruwa/src/pilot/input'
import {NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {FighterArt,art} from './art'
import {BrowserDuelAudio} from './duel-audio-browser'
import {combatEventSounds} from './duel-feedback'
import {render,loadArt,drawFrame} from './render'
import adultContacts from '../vendor/ruwa/data/tendai-adult-contacts-v1.json'

const root=document.querySelector<HTMLDivElement>('#app')!
root.innerHTML=`<header><div><p>AEONSMASH · FIRST FIGHT PROTOTYPE</p><h1>Decentra Fighter II: The Last Stand</h1><small>Midnight Marionette · Act I</small></div><button id="pause">Pause / resume</button></header>
<nav class="tabs"><button id="fight-tab" aria-selected="true">The fight</button><button id="review-tab" aria-selected="false">Tendai animation review</button><a href="/blockout.html">Throne scale blockout ↗</a></nav>
<section id="fight-view"><div class="arena" id="arena" tabindex="0" aria-label="Fight controls"><canvas id="game" width="960" height="540" aria-label="Tendai versus Midnight Marionette and one puppet"></canvas><div id="overlay"><h2 id="overlay-title">Break his performance.</h2><p id="overlay-copy">Read the windup. Hit back. Heavy-kick the puppet into its master to break the strings.</p><div class="actions"><button id="start" class="primary" disabled>Loading Tendai…</button><button id="practice" disabled>Practice</button></div></div></div>
<div class="roster"><button class="selected">Tendai</button><button disabled>Blessing</button><button disabled>Rie</button><button disabled>Elias</button><span>Four fighters required for release · Tendai playable in this prototype</span></div>
<div class="under"><div class="controls" aria-label="Touch fight controls">${[['left','←'],['right','→'],['down','↓'],['jump','↑'],['lp','J · Jab'],['hp','K · Cross'],['lk','U · Light kick'],['hk','I · Heavy kick']].map(([a,l])=>`<button data-action="${a}">${l}</button>`).join('')}</div><button id="restart">Restart · R</button></div>
<p class="hint">Hold away to guard; down + away blocks low. Use light attacks to check space; commit to a heavy after a miss. Confirm a hit before continuing your combo. Arrow keys also move. Standard controller: Y/X punch, B/A kick, LB jump. Enter pauses.</p>
<label class="hint">Practice defense <select id="practice-guard"><option value="idle">Idle — learn hit confirms</option><option value="high">Stand guard — try a low attack</option><option value="low">Crouch guard — try a jump attack</option></select> <span>Applied when you start Practice.</span></label>
<details class="panel" open><summary>Moves and combinations</summary><div class="moves"><div><p><strong>Normals</strong><br>J jab · K cross · U checking kick · I power kick<br>Hold S for crouching versions. Jump + attack for aerial versions.</p></div><div><p><strong>One-press specials</strong><br>Q Rising Uppercut · E Fireball · L Burning Palm<br>Gamepad: RB Uppercut · RT Fireball · LT Palm<br>Optional classic motions: ↓ ↘ →, → ↓ ↘, ↓ ↙ ← + J/K</p><small>Directions are relative to your opponent.</small></div><div><p><strong>Combos</strong><br>J → J → K on confirmed hits<br>J → K for a shorter punish<br>J → Q/E/L on contact</p><small>Whiffs and blocks do not grant hit-confirm chains. Practice timing before adding more inputs.</small></div></div></details>
<label class="hint"><input type="checkbox" id="boxes"> Show contact boxes</label> <label class="hint"><input type="checkbox" id="sound" checked> Sound</label>
</section><section id="review-view" class="panel hidden"><h2>Shared scale. Shared ground. Both facings.</h2><div class="review-controls"><select id="clip" aria-label="Animation clip"></select><button id="review-play">Play</button><input id="frame" aria-label="Animation frame" type="range" min="0" value="0"><select id="speed" aria-label="Playback speed"><option value="1">Normal speed</option><option value="0.5">Half speed</option></select></div><div class="review-grid"><canvas id="review-right" width="384" height="240"></canvas><canvas id="review-left" width="384" height="240"></canvas></div><p class="status" id="review-status"></p><p class="status">Adult Tendai, uniform source-sheet scale and shared ground. Ground/support changes during stepping and jumping are intentional; this view does not re-center each pose. Contact overlays and transitions must also be checked in the fight.</p></section>
<footer>Local solo combat · 60 Hz fixed simulation · No combat server round trips.<br>Companion release: Decentra Fighter: The Stand — a lower-resolution smart wearable with the same four-character roster. Full wearable packaging and native-client acceptance remain later work.</footer>`
const $=<T extends HTMLElement>(id:string)=>document.getElementById(id) as T
const arena=$<HTMLDivElement>('arena'),canvas=$<HTMLCanvasElement>('game'),ctx=canvas.getContext('2d')!
let e=createEncounter(),selector=new FighterArt(),started=false,ready=false,reviewing=false,last=performance.now(),lastSound=0
const audio=new BrowserDuelAudio()
const clock=new FightClock()
function overlay(title:string,copy:string,button:string){$('overlay-title').textContent=title;$('overlay-copy').textContent=copy;$('start').textContent=button;$('overlay').hidden=false}
function reset(practice=false){e=createEncounter(practice);e.practiceGuard=$<HTMLSelectElement>('practice-guard').value as PracticeGuard;if(practice){actor(e,HERO).x=380;actor(e,BOSS).x=440;actor(e,PUPPET).x=750}selector=new FighterArt();clock.reset();controls.clear();started=true;lastSound=0;$('overlay').hidden=true;arena.focus();audio.stop();void audio.unlock()}
function pause(){if(!started||e.outcome!=='playing')return;pauseEncounter(e,!e.paused);audio.stop();clock.reset();controls.clear();if(e.paused)overlay('Intermission','Your fight is paused.','Resume');else{$('overlay').hidden=true;arena.focus()}}
const controls=new PilotControls(arena,pause,()=>ready&&reset(e.practice),undefined,FIGHTER_KEYS)
$('start').onclick=()=>{if(!ready)return;if(e.paused&&started){pause();return}reset()}
$('practice').onclick=()=>ready&&reset(true);$('restart').onclick=()=>ready&&reset(e.practice);$('pause').onclick=pause
for(const b of root.querySelectorAll<HTMLButtonElement>('[data-action]')){
 b.onpointerdown=ev=>{ev.preventDefault();arena.focus();b.setPointerCapture(ev.pointerId);controls.setAction(b.dataset.action as PilotAction,true)}
 const release=()=>controls.setAction(b.dataset.action as PilotAction,false);b.onpointerup=release;b.onpointercancel=release;b.onlostpointercapture=release
}
window.addEventListener('blur',()=>{if(started&&!e.paused&&e.outcome==='playing')pause()})
document.addEventListener('visibilitychange',()=>{if(document.hidden&&started&&!e.paused&&e.outcome==='playing')pause()})
function tab(review:boolean){reviewing=review;$('review-view').classList.toggle('hidden',!review);$('fight-view').classList.toggle('hidden',review);$('fight-tab').setAttribute('aria-selected',String(!review));$('review-tab').setAttribute('aria-selected',String(review));if(started&&!e.paused&&review)pause();clock.reset()}
$('fight-tab').onclick=()=>tab(false);$('review-tab').onclick=()=>tab(true)
const select=$<HTMLSelectElement>('clip'),slider=$<HTMLInputElement>('frame');for(const name of Object.keys(art.animations))select.add(new Option(name,name))
let reviewPlaying=false,reviewAge=0,reviewTour=false
const tour=document.createElement('button');tour.textContent='Play all moves';tour.id='review-tour';$('review-play').after(tour)
tour.onclick=()=>{reviewTour=!reviewTour;reviewPlaying=reviewTour;reviewAge=0;select.value='idle';tour.textContent=reviewTour?'Stop tour':'Play all moves';$('review-play').textContent=reviewPlaying?'Pause':'Play'}
select.onchange=()=>{slider.value='0';reviewAge=0;reviewPlaying=false;reviewTour=false;tour.textContent='Play all moves';$('review-play').textContent='Play'}
slider.oninput=()=>{reviewPlaying=false;reviewTour=false;tour.textContent='Play all moves';$('review-play').textContent='Play'}
$('review-play').onclick=()=>{reviewPlaying=!reviewPlaying;reviewAge=0;$('review-play').textContent=reviewPlaying?'Pause':'Play'}
function review(dt:number){const name=select.value as keyof typeof art.animations,c=art.animations[name];slider.max=String(c.frames.length-1)
 if(reviewTour&&reviewAge>=Math.max(1500,c.frames.reduce((s,f)=>s+f.durationMs,0)*3)){select.selectedIndex=(select.selectedIndex+1)%select.options.length;reviewAge=0;slider.value='0';return}
 if(reviewPlaying){reviewAge+=dt*1000*Number($<HTMLSelectElement>('speed').value);const total=c.frames.reduce((s,f)=>s+f.durationMs,0);let t=reviewAge%total,index=0;for(;index<c.frames.length-1&&t>=c.frames[index].durationMs;index++)t-=c.frames[index].durationMs;slider.value=String(index)}
 const i=Number(slider.value),checked=art.review.clips[name] as {frameOffsets?:{x:number;y:number}[],phaseFrames?:Record<string,number[]>},offset=checked.frameOffsets?.[i]??{x:0,y:0}
 for(const [id,facing]of [['review-right',1],['review-left',-1]] as const){const canvas=$<HTMLCanvasElement>(id);if(canvas.height!==384)canvas.height=384;const rc=canvas.getContext('2d')!;rc.fillStyle='#211d29';rc.fillRect(0,0,384,384);rc.strokeStyle='#8a7256';rc.beginPath();rc.moveTo(0,344.5);rc.lineTo(384,344.5);rc.moveTo(192.5,0);rc.lineTo(192.5,384);rc.stroke();drawFrame(rc,name,i,192+facing*offset.x*2,344+offset.y*2,facing,2);const contact=adultContacts[name as keyof typeof adultContacts]?.frames.find(c=>c.frame===i);if(contact){rc.strokeStyle='#64d8b4';rc.lineWidth=1;rc.strokeRect(192+2*(facing===1?contact.near:-contact.far),344-2*contact.top,2*(contact.far-contact.near),2*(contact.top-contact.bottom))}rc.fillStyle='#c9b8d2';rc.font='12px system-ui';rc.fillText(facing===1?'FACING RIGHT · 2×':'FACING LEFT · 2×',12,20)}
 const phase=Object.entries(checked.phaseFrames??{}).find(([,frames])=>frames.includes(i))?.[0]??'movement / reaction'
 $('review-status').textContent=`${name} · frame ${i+1}/${c.frames.length} · ${phase} · ${art.sources[name].folder} · origin 96,168 · offset ${offset.x},${offset.y}`
}
function sound(){audio.muted=!$<HTMLInputElement>('sound').checked;audio.play(combatEventSounds(e.combat.events.filter(ev=>ev.id>lastSound),e.combat.width));lastSound=e.combat.eventSerial}
$('sound').onchange=()=>{audio.muted=!$<HTMLInputElement>('sound').checked;if(audio.muted)audio.stop()}
function loop(now:number){const dt=Math.max(0,(now-last)/1000);last=now
 if(started&&!e.paused&&!reviewing&&e.outcome==='playing'){clock.advance(dt,()=>{stepEncounter(e,controls.read());selector.sample(actor(e,HERO),e.combat.frame,e.combat.hitStop>0);sound()});if(e.outcome!=='playing')overlay(e.outcome==='victory'?'Curtain call.':'One more stand.',e.outcome==='victory'?`Best combo: ${e.bestCombo}. String breaks: ${e.counterHits}. Time: ${(e.elapsed/60).toFixed(1)}s.`:'Watch the windup, guard away, and use the puppet to create your opening.','Fight again')}
 else {clock.reset();if(started&&e.paused)controls.read()}
 render(ctx,e,selector,$<HTMLInputElement>('boxes').checked);if(reviewing)review(Math.min(dt,.1));requestAnimationFrame(loop)
}
loadArt().then(()=>{ready=true;$<HTMLButtonElement>('start').disabled=false;$<HTMLButtonElement>('practice').disabled=false;$('start').textContent='Take the stage'}).catch(error=>{overlay('Artwork could not load.','Reload to try again. No placeholder fighter will start.','Reload');$('start').onclick=()=>location.reload();$<HTMLButtonElement>('start').disabled=false;console.error(error)})
requestAnimationFrame(loop)
// Read-only integration observation; input-driven browser tests use actual controls.
Object.assign(window,{fightSnapshot:()=>({audio:{ready:audio.ready,played:audio.played,error:audio.error},outcome:e.outcome,paused:e.paused,practice:e.practice,frame:e.combat.frame,elapsed:e.elapsed,bestCombo:e.bestCombo,counterHits:e.counterHits,actors:e.combat.fighters.map(f=>({id:f.id,x:f.x,y:f.y,hp:f.hp,attack:f.attack,combo:f.combo,stun:f.stun})),events:e.combat.events,ready,artClips:Object.keys(art.animations).length})})
