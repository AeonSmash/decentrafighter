import {starterLesson} from './player-onboarding'
import {portraitFile,FIGHTER_CARDS,SELECT_FIGHTERS,MUSIC_CHOICES,MUSIC_TRACKS,selectTimeLabel,nextRosterItem,type SelectionDirection,type FightMusic} from './fighter-select'
import type {PlayableFighter} from './playable-fighter'
import {SelectionCheerQueue} from './selection-cheers'
import cheerRoster from './art/selection-cheers.json'
import './fighter-select.css'
export type SelectionActions={fighter:(f:PlayableFighter)=>void;music:(m:FightMusic)=>void;preview:()=>void;volume:(v:number)=>void;leave:()=>void;muted:()=>boolean}
export class FighterSelectMenu {
 readonly root=document.createElement('section')
 private last=''
 private ding=new Audio('/audio/ui/fighter-select.ogg')
 private dingError=''
 private cheer=new Audio()
 private cheers=new SelectionCheerQueue(cheerRoster)
 private cheerRequest=0
 private queueCheer(f:PlayableFighter){
  this.cheerRequest++;this.cheer.pause();this.cheers.cancel()
  if(!this.actions.muted())this.cheers.queue(f,performance.now())
 }
 private choose(f:PlayableFighter){
  this.queueCheer(f)
  if(this.root.dataset.selectedFighter===f)return
  this.root.dataset.selectedFighter=f;this.actions.fighter(f)
  if(this.actions.muted())return
  this.ding.currentTime=0;this.ding.volume=.55
  void this.ding.play().then(()=>{this.dingError=''}).catch(()=>{this.dingError='Selector sound unavailable; selection still works.'})
 }
 constructor(private actions:SelectionActions,start:HTMLButtonElement){
  this.root.id='fighter-select-menu';this.root.setAttribute('aria-label','Choose your fighter');this.root.setAttribute('role','dialog');this.root.setAttribute('aria-modal','true')
  this.root.innerHTML=`<div class="select-shell"><header class="select-header"><span>DECENTRA FIGHTER <b>THE LAST STAND</b></span><button class="menu-exit" aria-label="Leave character selection">LEAVE THRONE ×</button></header><img class="select-title" src="/art/fighter-select-v1/title.png" alt="Choose your fighter"><div class="select-status"><span>1P · THRONE CONTROL</span><span id="select-clock"></span></div><div class="selection-body"><div class="selected-hero"><div class="hero-portrait" role="img"></div><img class="hero-border" src="/art/fighter-select-v1/frame-active.png" alt=""><span class="selected-badge">PLAYER 1</span><div class="hero-caption"><small id="fighter-origin"></small><h2 id="selected-name"></h2><p id="fighter-tag"></p></div></div><div class="select-details"><div class="roster-label">01 / SELECT FIGHTER <small>WASD / arrows or click</small></div><div class="select-roster" role="group" aria-label="Playable fighters">${SELECT_FIGHTERS.map((f,i)=>`<button class="fighter-card" data-fighter="${f}" aria-label="Select ${FIGHTER_CARDS[f].name}" aria-pressed="false"><span class="card-portrait" style="background-image:url('/art/fighter-select-v1/${portraitFile(f)}.png');background-size:${(f==='empress-trash'||f==='ontherise'||f==='chrono-t')?'100%':'200%'} 100%;background-position:${f==='ember-dwarf'?100:0}% 0"></span><img class="card-frame" src="/art/fighter-select-v1/frame.png" alt=""><span class="card-name">${FIGHTER_CARDS[f].name}</span><span class="card-check">1P</span></button>`).join('')}</div><div class="fighter-summary"><strong id="fighter-style"></strong><p id="fighter-detail"></p><div id="fighter-signatures"></div></div><section id="starter-lesson" aria-label="First moves"></section><section class="music-picker"><div class="roster-label">02 / SELECT MUSIC <small>Local mix · SFX stay clear</small></div><div class="music-options" role="group" aria-label="Fight music">${MUSIC_CHOICES.map(m=>`<button data-music="${m}" aria-pressed="false">${m==='off'?'OFF':m==='neon-rush'?'ARCADE':'RIGGER'}</button>`).join('')}</div><div class="music-now"><img id="music-icon" src="/art/fighter-select-v1/sound.png" alt=""><div><strong id="music-name"></strong><small id="music-style"></small></div><button id="preview-fight-music">PREVIEW ▶</button></div><label class="music-level">MUSIC LEVEL <input id="fight-music-volume" type="range" min="0" max="70" value="35" aria-label="Music volume"><output id="music-level-value">35%</output></label><p id="music-status" role="status"></p></section></div></div><footer class="selection-footer"><div class="select-basics"><b>W A S D / ARROWS</b> Choose fighter<br><b>SPACE</b> Confirm &amp; fight · Click a music option to preview</div><div id="selection-start"></div><p class="select-budget">One run. Two riggers. One hidden master. <strong>5 minutes including arrival, selection and the ending.</strong></p></footer></div>`
  this.root.querySelector('#selection-start')!.append(start);start.className='select-start'
  document.body.append(this.root)
  this.root.querySelector<HTMLButtonElement>('.menu-exit')!.onclick=()=>this.actions.leave()
  this.root.querySelectorAll<HTMLButtonElement>('[data-fighter]').forEach(b=>b.onclick=()=>this.choose(b.dataset.fighter as PlayableFighter))
  this.root.querySelectorAll<HTMLButtonElement>('[data-music]').forEach(b=>b.onclick=()=>actions.music(b.dataset.music as FightMusic))
  this.root.querySelector<HTMLButtonElement>('#preview-fight-music')!.onclick=actions.preview
  this.root.querySelector<HTMLInputElement>('#fight-music-volume')!.oninput=e=>actions.volume(Number((e.target as HTMLInputElement).value)/100)
  this.root.tabIndex=-1;this.root.focus({preventScroll:true})
  window.addEventListener('keydown',e=>{
   if(this.root.hidden)return
   if((e.target as HTMLElement).tagName==='INPUT'&&e.key!=='Tab'&&e.key!=='Escape')return
   if(e.key==='Escape'){e.preventDefault();actions.leave()}
   if(e.key==='Tab'){
    const items=[...this.root.querySelectorAll<HTMLButtonElement|HTMLInputElement>('button:not(:disabled),input')],first=items[0],last=items[items.length-1]
    if(e.shiftKey&&document.activeElement===first){e.preventDefault();last?.focus()}
    else if(!e.shiftKey&&document.activeElement===last){e.preventDefault();first?.focus()}
   }
   const directions:Record<string,SelectionDirection>={KeyA:'left',ArrowLeft:'left',KeyD:'right',ArrowRight:'right',KeyW:'up',ArrowUp:'up',KeyS:'down',ArrowDown:'down'}
   if(directions[e.code]){
    e.preventDefault();e.stopImmediatePropagation();if(e.repeat)return
    const next=nextRosterItem((this.root.dataset.selectedFighter??SELECT_FIGHTERS[0]) as PlayableFighter,directions[e.code],SELECT_FIGHTERS)
    this.choose(next);this.root.querySelector<HTMLButtonElement>(`[data-fighter="${next}"]`)!.focus()
   }
   if(e.code==='Space'){
    e.preventDefault();e.stopImmediatePropagation()
    if(!e.repeat&&!start.disabled)start.click()
   }
  },true)
 }
 show(start:HTMLButtonElement){this.root.hidden=false;this.root.querySelector('#selection-start')!.append(start);start.className='select-start';this.root.focus({preventScroll:true});this.queueCheer((this.root.dataset.selectedFighter??SELECT_FIGHTERS[0]) as PlayableFighter)}
 hide(){this.root.hidden=true;this.ding.pause();this.ding.currentTime=0;this.cheerRequest++;this.cheer.pause();this.cheers.cancel()}
 update(fighter:PlayableFighter,music:FightMusic,playing:boolean,error:string,seconds:number,volume:number){
  if(this.root.hidden)return
  if(this.actions.muted()||document.hidden){this.cheerRequest++;this.cheer.pause();this.cheers.cancel()}
  else{
   const clip=this.cheers.take(performance.now())
   if(clip){
    const token=++this.cheerRequest;this.cheer.src='/audio/selection/'+clip.file;this.cheer.volume=.8
    void this.cheer.play().catch(e=>{if(token===this.cheerRequest&&e.name!=='AbortError')this.dingError='Character voice unavailable; selection still works.'})
   }
  }
  error ||= this.dingError
  this.root.querySelector('#select-clock')!.textContent=`RUN ${selectTimeLabel(seconds)} + 8s ENDING`
  const key=[fighter,music,playing,error,volume].join('|');if(key===this.last)return;this.last=key
  const card=FIGHTER_CARDS[fighter];this.root.dataset.selectedFighter=fighter
  const portrait=this.root.querySelector<HTMLElement>('.hero-portrait')!;portrait.style.backgroundImage=`url('/art/fighter-select-v1/${portraitFile(fighter)}.png')`;portrait.style.backgroundSize=(fighter==='empress-trash'||fighter==='ontherise'||fighter==='chrono-t')?'100% 100%':'200% 100%';portrait.style.backgroundPosition=fighter==='ember-dwarf'?'100% 0':'0 0';portrait.setAttribute('aria-label',card.name+' portrait')
  for(const [id,text] of Object.entries({'selected-name':card.name,'fighter-origin':card.origin,'fighter-tag':card.tag,'fighter-style':card.style,'fighter-detail':card.detail,'music-name':MUSIC_TRACKS[music].name,'music-style':MUSIC_TRACKS[music].style,'music-status':error||'Select a track to listen. Music ducks beneath the countdown and reveal.','music-level-value':`${Math.round(volume*100)}%`}))this.root.querySelector('#'+id)!.textContent=text
  this.root.querySelector('#starter-lesson')!.innerHTML='<strong>FIRST MOVES</strong>'+starterLesson(fighter,false).map(line=>`<p>${line}</p>`).join('')
  this.root.querySelector('#fighter-signatures')!.innerHTML=card.moves(false).map(m=>`<span>${m}</span>`).join('')
  this.root.querySelectorAll<HTMLButtonElement>('[data-fighter]').forEach(b=>{const active=b.dataset.fighter===fighter;b.setAttribute('aria-pressed',String(active));b.querySelector<HTMLImageElement>('.card-frame')!.src=`/art/fighter-select-v1/frame${active?'-active':''}.png`})
  this.root.querySelectorAll<HTMLButtonElement>('[data-music]').forEach(b=>b.setAttribute('aria-pressed',String(b.dataset.music===music)))
  const preview=this.root.querySelector<HTMLButtonElement>('#preview-fight-music')!;preview.textContent=playing?'STOP ■':'PREVIEW ▶';preview.disabled=music==='off'
  this.root.querySelector<HTMLImageElement>('#music-icon')!.src=`/art/fighter-select-v1/${music==='off'?'silent':'sound'}.png`
 }
}
