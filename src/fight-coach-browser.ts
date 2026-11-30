import {COACH_KEYS,fightTip} from './fight-coach'
import {quickGuide} from './first-run'
import type {ThroneDuel} from './throne-duel'
/** Native and browser use identical decisions from fixed-tick public state. */
export class FightCoachBrowser {
 readonly root=document.createElement('div')
 private last='';private help=false
 constructor(host:HTMLElement,private pause:()=>void){
  this.root.id='fight-coach';this.root.hidden=true
  this.root.innerHTML='<img class="coach-count" hidden alt=""><section class="coach-card"><strong class="coach-call"></strong><div class="coach-keys"></div><h3></h3><p></p></section><div class="coach-buttons"><button class="coach-pause">PAUSE</button><button class="coach-help">KEYS</button></div><section class="coach-guide" hidden></section>'
  host.append(this.root)
  this.root.querySelector<HTMLButtonElement>('.coach-pause')!.onclick=()=>{this.help=false;this.pause()}
  this.root.querySelector<HTMLButtonElement>('.coach-help')!.onclick=()=>{this.help=!this.help;if(this.help&&this.root.dataset.paused!=='true')this.pause()}
 }
 update(d:ThroneDuel|null){
  this.root.hidden=!d;if(!d){this.help=false;return}
  this.root.dataset.paused=String(d.paused);this.root.querySelector('.coach-pause')!.textContent=d.paused?'RESUME':'PAUSE'
  const guide=this.root.querySelector<HTMLElement>('.coach-guide')!;guide.hidden=!this.help
  if(this.help&&guide.dataset.fighter!==d.fighter){guide.dataset.fighter=d.fighter;guide.replaceChildren(...quickGuide(false,d.fighter).map(line=>{const p=document.createElement('p');p.textContent=line;return p}))}
  const tip=fightTip(d),card=this.root.querySelector<HTMLElement>('.coach-card')!;card.hidden=!tip;const count=this.root.querySelector<HTMLImageElement>('.coach-count')!;count.hidden=!tip?.count;if(tip?.count){count.src='/art/chain-counter/'+Math.min(12,tip.count)+'.png';count.alt=tip.count+' hits'};if(!tip)return
  this.root.style.setProperty('--coach-pulse',String((1-Math.cos(d.ticks*Math.PI/30))/2))
  const next=JSON.stringify(tip);if(next===this.last)return;this.last=next
  this.root.querySelector('.coach-call')!.textContent=tip.urgent?'YOUR MOMENT!':'TRY THIS!'
  this.root.querySelector('h3')!.textContent=tip.title;this.root.querySelector('.coach-card p')!.textContent=tip.why
  this.root.querySelector('.coach-keys')!.replaceChildren(...tip.keys.map(key=>{const icon=document.createElement('span'),i=COACH_KEYS.indexOf(key);icon.className='coach-key';icon.setAttribute('role','img');icon.setAttribute('aria-label',key);icon.style.backgroundPosition=`${i%8/7*100}% ${Math.floor(i/8)*100}%`;return icon}))
 }
}
