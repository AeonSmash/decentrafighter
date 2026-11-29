import {detailSprite,detailEffect} from './roster-detail'
import {fightTexturePaths} from './fight-textures'
import {FIGHTER_KEYS} from './fighter-controls'
import {EmpressLive,empressSheets,empressGuide,empressChainCue} from './empress-live'
import {captureShowSprites} from './show-sprites-browser'
import {textureReady} from './texture-ready'
import {fightAnnouncement} from './arcade-hud'
import {createArcadeBadge,setArcadeBadge} from './arcade-hud-browser'
import {ARRIVAL_STEPS,ARRIVAL_BUDGET} from './player-onboarding'
import {spritePlane} from './sprite-plane'
import {ChronoLive,chronoSheets,chronoGuide,chronoChainCue} from './chrono-live'
import {RiseLive,riseSheets,riseGuide,riseChainCue,type RiseSprite} from './ontherise-live'
import {createDwarfChainHud} from './dwarf-chain-browser'
import {dwarfArt} from './dwarf-fighter-art'
import {FighterSelectMenu} from './fighter-select-browser'
import {BrowserFightMusic} from './fight-music-browser'
import {NeutralMotion} from './neutral-motion'
import {RenderCache} from './render-cache'
import {ArrivalClock,quickGuide} from './first-run'
import {grappleLayers} from './grapple-layers'
import {openingCoach} from './opening-coach'
import {descentPrompt} from './descent-art'
import {grappleEscapePrompt} from './grapple-presentation'
import {createGrappleCue} from './grapple-cue-browser'
import {hypeLabel} from './hype'
import {throwTransform} from './paired-throw-art'
import * as THREE from 'three'
import {moveFor} from '../vendor/ruwa/src/combat/runtime'
import {PilotControls,type PilotAction} from '../vendor/ruwa/src/pilot/input'
import {FightClock} from './encounter'
import {PlayableArt,playerCell,playerSheet,fighterName,dwarfGuide,type PlayableFighter} from './playable-fighter'
import {createThroneDuel,advanceThroneRunClock,countdownCue,duelTimeLabel,stepThroneDuel,pauseThroneDuel,duelHero,duelRigger,duelEnemyName,duelCue,type ThroneDuel} from './throne-duel'
import {duelPosition,duelScale,riggerPose} from './duel-presentation'
import {DuelFeedback,OpeningFeedback,duelEffects,type SoundCue} from './duel-feedback'
import {BrowserDuelAudio} from './duel-audio-browser'
import {CurtainSprite} from './cast-sprite-browser'
import type {BlockoutSettings} from './blockout'

export class BrowserThroneFight {
 private fireTexture=new THREE.TextureLoader().load('/art/effects/fire-v3.png')
 private uploads=new RenderCache<number>()
 onShowSound:(cues:SoundCue[])=>void=()=>{}
 canStart:()=>boolean=()=>true
 onStop:()=>void=()=>{}
 captureShow(){return captureShowSprites(this.group)}
 beginTurn(){if(!this.duel)this.arrival.reset()}
 closeMenu(){this.menu.hide();this.music.stop()}
 openMenu(){this.menu.show(document.querySelector<HTMLButtonElement>("#start-throne-fight")!);void this.music.play()}
 duel:ThroneDuel|null=null
 fighter:PlayableFighter=(()=>{const f=new URLSearchParams(location.search).get('fighter');return f==='empress-trash'||f==='chrono-t'||f==='ontherise'||f==='ember-dwarf'?f:'tendai'})()
 readonly music=new BrowserFightMusic()
 private menu:FighterSelectMenu
 private loadRevision=0
 private dwarfLoading:Promise<void>|null=null
 private empressLoading:Promise<void>|null=null;private chronoLoading:Promise<void>|null=null;private empress=new EmpressLive();private chrono=new ChronoLive();private riseLoading:Promise<void>|null=null;private rise=new RiseLive();private companion:THREE.Mesh
 private readyToStart=false
 private runStartedAt=0
 private arrival=new ArrivalClock();private attempted=false
 private openingFeedback=new OpeningFeedback();private feedback=new DuelFeedback();private audio=new BrowserDuelAudio()
 private model:CurtainSprite
 private motion=new NeutralMotion()
 private clock=new FightClock();private selector=new PlayableArt();private key=''
 private group=new THREE.Group();private hero:THREE.Mesh;private parts:THREE.Mesh[];private fx:THREE.Mesh[]
 private controls:PilotControls;private panel:HTMLDivElement
 private heroParts:THREE.Mesh[]=[]
 private opening:HTMLDivElement
 private chainHud:ReturnType<typeof createDwarfChainHud>
 private ending:HTMLDivElement
 private escapeCue:ReturnType<typeof createGrappleCue>
 constructor(scene:THREE.Scene,private viewport:HTMLElement,private textures:Map<string,THREE.Texture>,private config:()=>BlockoutSettings,private enter:()=>void){
  this.audio.onPlay=cues=>this.onShowSound(cues)
  void this.audio.preload()
  this.fireTexture.colorSpace=THREE.SRGBColorSpace;this.fireTexture.generateMipmaps=false;this.fireTexture.minFilter=THREE.LinearFilter;this.fireTexture.magFilter=THREE.LinearFilter
  const unit=new THREE.BoxGeometry(1,1,1),mat=new THREE.MeshBasicMaterial({transparent:true,alphaTest:.25,side:THREE.DoubleSide,toneMapped:false})
  this.companion=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat.clone());this.companion.visible=false;this.group.add(this.companion)
  this.hero=new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat);this.heroParts=[this.hero,...Array.from({length:5},()=>new THREE.Mesh(new THREE.PlaneGeometry(1,1),mat.clone()))];this.group.add(...this.heroParts)
  this.parts=riggerPose(createThroneDuel()).map(p=>{const mesh=new THREE.Mesh(unit,new THREE.MeshStandardMaterial({color:p.color,roughness:.8,emissive:p.color,emissiveIntensity:.25}));this.group.add(mesh);return mesh})
  this.model=new CurtainSprite(this.group)
  this.fx=Array.from({length:32},()=>{const mesh=new THREE.Mesh(new THREE.PlaneGeometry(1,1),new THREE.MeshBasicMaterial({color:'#ffd480',transparent:true,depthWrite:false,side:THREE.DoubleSide}));this.group.add(mesh);return mesh})
  scene.add(this.group);this.group.visible=false;viewport.tabIndex=0;viewport.setAttribute('aria-label','Throne fight controls')
  this.opening=document.createElement('div');this.opening.id='fight-opening';this.opening.setAttribute('role','status');this.opening.hidden=true
  for(const cue of ['3','2','1','fight']){const img=document.createElement('img');img.src=`/art/countdown/${cue}.png`;img.alt=cue==='fight'?'FIGHT!':cue;img.dataset.cue=cue;img.hidden=true;this.opening.append(img)}
  viewport.append(this.opening)
  this.ending=document.createElement('div');this.ending.id='fight-ending';this.ending.setAttribute('role','status');this.ending.hidden=true;viewport.append(this.ending)
  this.ending.append(createArcadeBadge('victory'));const endingDetail=document.createElement('span');endingDetail.className='announcement-detail';this.ending.append(endingDetail)
  this.escapeCue=createGrappleCue(viewport)
  this.chainHud=createDwarfChainHud(viewport)
  this.panel=document.createElement('div');this.panel.id='throne-fight-panel'
  this.panel.innerHTML=`<label>Fighter <select id="fighter-select"><option value="tendai">Tendai</option><option value="ember-dwarf">Ember Dwarf</option><option value="ontherise">OnTheRise</option><option value="chrono-t">Chrono T</option><option value="empress-trash">Empress Trash</option></select></label><section id="welcome-guide"><h2>Free the theatre</h2><p>${ARRIVAL_STEPS}</p><p>${ARRIVAL_BUDGET}</p>${quickGuide(false).map(line=>`<p>${line}</p>`).join('')}</section><button id="start-throne-fight" disabled>Loading fight…</button><div id="throne-duel-hud" hidden><strong id="duel-health"></strong><p id="duel-countdown" aria-label="Run time remaining" style="font: bold 32px monospace;color:#f6d35c;margin:10px 0"></p><p id="duel-cue" role="status"></p><div id="duel-hype" style="border:1px solid #d9a24c;padding:8px;background:#261c2c"><strong id="duel-hype-label"></strong><div style="height:9px;background:#514052;margin:8px 0"><div id="duel-hype-fill" style="height:100%;background:#ffb84f"></div></div><span id="duel-hype-pips"></span></div><p class="fight-basics">A/D or arrows: move · W/Up: jump · S/Down: crouch<br>1/2: punches · E/F: kicks<br>Hold away to guard · Shift: grab / escape</p><details id="full-move-guide"><summary>Full move guide · specials &amp; combos</summary><div id="fighter-move-guide"><p>Move A/D · crouch S · jump W<br>1/2 punch · E/F kick<br>Hold away to guard; down + away guards low.</p><p><strong>One press:</strong> S + Space Uppercut · Release S + Space, then tap Space at the gold airborne cue · Forward + Space / 4 Palm · 3 Fireball<br>Walk close: grab. Release direction; A/D throws.<br>S + punch: body · W + punch: head · Shift: direct throw<br>Tap Shift during BREAK FREE to escape.<br>Close in, guard, then punish an opening.<br>Confirm 1 → 1 → 2 on hits.</p></div></details><div>${(['lp','hp','lk','hk','uppercut','fireball','palm','grab'] as PilotAction[]).map((a,i)=>`<button data-duel-action="${a}">${['Jab','Cross','Kick','Heavy','Uppercut · S+Space','Fireball · 3','Palm · 4','Throw · Shift'][i]}</button>`).join('')}</div><button id="pause-throne-fight">Pause</button><button id="leave-throne-fight">Leave fight</button><button id="sound-throne-fight">Sound: on</button><p id="duel-audio-status"></p><p id="duel-finisher" role="status" style="font-size:24px;color:#f6d35c"></p><p id="duel-result"></p></div>`
  document.querySelector('aside')!.prepend(this.panel)
  this.panel.querySelector('#duel-hype')!.prepend(createArcadeBadge('hype'))
  this.controls=new PilotControls(viewport,()=>this.pause(),()=>this.start(),undefined,FIGHTER_KEYS)
  const moveGuide=this.panel.querySelector<HTMLDetailsElement>('#full-move-guide')!
  moveGuide.addEventListener('toggle',()=>{if(!moveGuide.open&&this.duel){this.controls.clear();this.viewport.focus({preventScroll:true})}})
  document.querySelector<HTMLButtonElement>('#start-throne-fight')!.onclick=()=>this.start()
  this.panel.querySelector<HTMLButtonElement>('#pause-throne-fight')!.onclick=()=>this.pause()
  this.panel.querySelector<HTMLButtonElement>('#leave-throne-fight')!.onclick=()=>this.stop()
  this.panel.querySelector<HTMLButtonElement>('#sound-throne-fight')!.onclick=()=>{this.audio.toggle();this.viewport.focus()}
  this.panel.querySelectorAll<HTMLButtonElement>('[data-duel-action]').forEach(b=>{
   b.onpointerdown=e=>{e.preventDefault();viewport.focus();b.setPointerCapture(e.pointerId);this.controls.setAction(b.dataset.duelAction as PilotAction,true)}
   b.onpointerup=b.onpointercancel=b.onlostpointercapture=()=>this.controls.setAction(b.dataset.duelAction as PilotAction,false)
  })
  const select=this.panel.querySelector<HTMLSelectElement>('#fighter-select')!;select.value=this.fighter
  select.onchange=()=>{if(this.duel)return;this.fighter=select.value as PlayableFighter;void this.loadFighter()}
  select.parentElement!.hidden=true
  const open=document.createElement('button');open.id='open-fighter-select';open.textContent='Choose fighter / music';this.panel.prepend(open)
  this.menu=new FighterSelectMenu({muted:()=>this.audio.muted,fighter:f=>{if(this.duel)return;this.fighter=f;select.value=f;void this.loadFighter()},music:m=>{void this.music.play(m)},preview:()=>{if(this.music.playing)this.music.stop();else {if(this.audio.muted)this.audio.toggle();void this.music.play()}},volume:v=>{this.music.volume=v},leave:()=>{this.menu.hide();this.music.stop();this.onStop()}},document.querySelector<HTMLButtonElement>('#start-throne-fight')!)
  open.onclick=()=>{this.menu.show(document.querySelector<HTMLButtonElement>('#start-throne-fight')!);void this.music.play()}
  this.panel.querySelector<HTMLElement>('#welcome-guide')!.hidden=true
  window.addEventListener('blur',()=>{this.music.stop();if(this.duel&&!this.duel.paused)this.pause()})
  document.addEventListener('visibilitychange',()=>{if(document.hidden){this.music.stop();if(this.duel&&!this.duel.paused)this.pause()}})
 }
 get muted(){return this.audio.muted}
 get selecting(){return !this.menu.root.hidden}
 toggleSound(){this.audio.toggle()}
 async ready(){await this.audio.preload();await this.loadFighter();this.arrival.begin()}
 private async loadFighter(){
  const revision=++this.loadRevision;const b=document.querySelector<HTMLButtonElement>('#start-throne-fight')!;this.readyToStart=false;b.disabled=true;b.textContent='Loading fighter…'
  try{
   await Promise.all(fightTexturePaths(this.fighter).filter(p=>p.includes('/roster-detail-v1/')).map(async src=>{const path=src.replace('assets/art/','');if(this.textures.has(path))return;const t=await new THREE.TextureLoader().loadAsync('/art/'+path);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;this.textures.set(path,t)}))
   if(this.fighter==='ember-dwarf'){
    this.dwarfLoading??=Promise.all(Array.from({length:dwarfArt.counts.atlases},async(_,i)=>{const name=`ember-dwarf-${i}.png`,t=await new THREE.TextureLoader().loadAsync(`/art/ember-dwarf-v1/${name}`);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;this.textures.set(`ember-dwarf-v1/${name}`,t)})).then(()=>{})
    await this.dwarfLoading
   }
   if(this.fighter==='empress-trash'){this.empressLoading??=Promise.all(Object.keys(empressSheets).map(async path=>{const t=await new THREE.TextureLoader().loadAsync('/art/'+path);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;this.textures.set(path,t)})).then(()=>{});await this.empressLoading}
   if(this.fighter==='chrono-t'){
    this.chronoLoading??=Promise.all(Object.keys(chronoSheets).map(async path=>{const t=await new THREE.TextureLoader().loadAsync('/art/'+path);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.LinearFilter;t.minFilter=THREE.LinearFilter;t.generateMipmaps=false;this.textures.set(path,t)})).then(()=>{});await this.chronoLoading
   }
   if(this.fighter==='ontherise'){
    this.riseLoading??=Promise.all(Object.keys(riseSheets).map(async path=>{const t=await new THREE.TextureLoader().loadAsync('/art/'+path);t.colorSpace=THREE.SRGBColorSpace;t.magFilter=THREE.NearestFilter;t.minFilter=THREE.NearestFilter;t.generateMipmaps=false;this.textures.set(path,t)})).then(()=>{})
    await this.riseLoading
   }
   if(revision!==this.loadRevision)return
   this.panel.querySelector<HTMLElement>('#welcome-guide')!.innerHTML=`<h2>${fighterName(this.fighter)} · Free the theatre</h2><p>${ARRIVAL_STEPS}</p><p>${ARRIVAL_BUDGET}</p>${quickGuide(false,this.fighter).map(line=>`<p>${line}</p>`).join('')}`
   this.readyToStart=true;b.disabled=false;b.textContent='Start first fight'
  }catch(error){if(revision!==this.loadRevision)return;this.empressLoading=null;this.chronoLoading=null;this.riseLoading=null;this.dwarfLoading=null;b.textContent='Fighter load failed — reselect to retry';console.error(error)}
 }

 private lockControls(lock:boolean){document.querySelectorAll<HTMLInputElement|HTMLButtonElement|HTMLSelectElement>('aside input,aside select,aside button,[data-view]').forEach(el=>{if(!this.panel.contains(el))el.disabled=lock||el.dataset.fixedTheater==='true'})}
 start(){if(!this.readyToStart||!this.canStart())return;document.body.classList.add('throne-combat');document.querySelector('aside')!.scrollTop=0;this.menu.hide();this.panel.prepend(document.querySelector<HTMLButtonElement>('#start-throne-fight')!);document.querySelector('#open-fighter-select')!.setAttribute('hidden','');void this.music.play();this.panel.querySelector<HTMLSelectElement>('#fighter-select')!.disabled=true;const retry=this.attempted||this.arrival.seconds()>=292;if(retry)this.arrival.reset();this.arrival.begin();const onboarding=this.arrival.seconds();this.attempted=true;this.audio.stop();this.feedback=new DuelFeedback();this.openingFeedback=new OpeningFeedback();this.duel=createThroneDuel(retry,'run',onboarding,this.fighter);this.runStartedAt=Date.now();void this.audio.unlock();this.selector=new PlayableArt();this.rise=new RiseLive();this.chrono=new ChronoLive();this.empress=new EmpressLive();this.clock.reset();this.controls.clear();this.key='';this.group.visible=true;this.updateMoveGuide();this.panel.querySelector<HTMLElement>('#welcome-guide')!.hidden=true;this.enter();this.viewport.focus();this.lockControls(true);this.panel.querySelector<HTMLElement>('#throne-duel-hud')!.hidden=false;document.querySelector<HTMLButtonElement>('#start-throne-fight')!.textContent='Retry fight · R'}
 stop(){this.onStop();document.body.classList.remove('throne-combat');this.chainHud(null);this.panel.querySelector<HTMLSelectElement>('#fighter-select')!.disabled=false;this.ending.hidden=true;this.escapeCue(null);this.opening.hidden=true;this.audio.stop();this.duel=null;this.group.visible=false;this.panel.querySelector<HTMLElement>('#welcome-guide')!.hidden=true;this.menu.show(document.querySelector<HTMLButtonElement>('#start-throne-fight')!);document.querySelector('#open-fighter-select')!.removeAttribute('hidden');this.music.stop();this.clock.reset();this.controls.clear();this.lockControls(false);this.panel.querySelector<HTMLElement>('#throne-duel-hud')!.hidden=true;document.querySelector<HTMLButtonElement>('#start-throne-fight')!.textContent='Start first fight'}
 private effectTextures=new Map<string,THREE.Texture>()
 private effectTexture(sheet:string,path=`ember-dwarf-v1/${sheet}`){
  let t=this.effectTextures.get(path)
  if(!t){t=this.textures.get(path)!.clone();t.repeat.set(1,1);t.offset.set(0,0);t.needsUpdate=true;this.effectTextures.set(path,t)}
  return t
 }
 private riseTextures=new Map<string,THREE.Texture>()
 private renderRise(mesh:THREE.Mesh,p:RiseSprite,c:BlockoutSettings){
  p=detailSprite(p)
  // Independent sampler per plane: Ganana can share an atlas with OTR safely.
  const key=mesh.id+':'+p.path;let t=this.riseTextures.get(key)
  if(!t){t=this.textures.get(p.path)!.clone();t.needsUpdate=true;this.riseTextures.set(key,t)}
  const f=p.cell;t.repeat.set(p.facing*f.w/p.width,f.h/p.height);t.offset.set((f.x+(p.facing<0?f.w:0))/p.width,1-(f.y+f.h)/p.height)
  const mat=mesh.material as THREE.MeshBasicMaterial;mat.color.set('#ffffff');mat.opacity=p.opacity??1;if(mat.map!==t){mat.map=t;mat.needsUpdate=true}
  const uv=mesh.geometry.getAttribute('uv');uv.setXY(0,0,1);uv.setXY(1,1,1);uv.setXY(2,0,0);uv.setXY(3,1,0);uv.needsUpdate=true
  const plane=spritePlane(p);mesh.position.set(...duelPosition(c,plane.x,plane.y));mesh.position.z+=p.depth;mesh.scale.set(plane.w*duelScale(c),plane.h*duelScale(c),1);mesh.rotation.z=p.angle
 }
 private tendaiGuide=''
 private updateMoveGuide(){
  const el=this.panel.querySelector<HTMLElement>('#fighter-move-guide')!;this.tendaiGuide ||= el.innerHTML
  el.innerHTML=this.fighter==='empress-trash'?empressGuide(false).map(line=>`<p>${line}</p>`).join(''):this.fighter==='chrono-t'?chronoGuide(false).map(line=>`<p>${line}</p>`).join(''):this.fighter==='ontherise'?riseGuide(false).map(line=>`<p>${line}</p>`).join(''):this.fighter==='ember-dwarf'?dwarfGuide(false).map(line=>`<p>${line}</p>`).join(''):this.tendaiGuide
  this.panel.querySelector<HTMLElement>('#duel-hype')!.hidden=this.fighter!=='tendai'
  const labels=this.fighter==='empress-trash'?['Jab · 1','Cross · 2','Front kick · E','High kick · F','Chain · Space','','','Royal Disposal · Shift']:this.fighter==='chrono-t'?['Jab · 1','Cross · 2','Front kick · E','Turning kick · F','Special · direction + Space','Wonder Wall · 3','Meteor · 4','Shoulder grab · Shift']:this.fighter==='ontherise'?['Jab · 1','Cross · 2','Low kick · E','Roundhouse · F','Special · direction + Space','Double Trouble · 3','','Prism Clinch · Shift']:this.fighter==='ember-dwarf'?['Jab · 1','Body hook · 2','Low kick · E','Heavy kick · F','Special · S+Space / Q','Smoke · 3','Molotov · 4','Caskbreaker grab · Shift']:['Jab','Cross','Kick','Heavy','Uppercut · S+Space','Fireball · 3','Palm · 4','Throw · Shift']
  this.panel.querySelectorAll<HTMLButtonElement>('[data-duel-action]').forEach((b,i)=>{b.textContent=labels[i];b.hidden=!labels[i]})
 }
 pause(){if(!this.duel)return;this.audio.stop();this.music.stop();pauseThroneDuel(this.duel,!this.duel.paused);this.controls.clear();this.clock.reset();if(!this.duel.paused){this.viewport.focus();void this.music.play()}}
 update(dt:number){
  this.menu.update(this.fighter,this.music.selected,this.music.playing,this.music.error,this.arrival.seconds(),this.music.volume)
  this.music.update(dt,this.duel?(this.duel.paused?'paused':this.duel.phase):this.menu.root.hidden?'away':'menu',this.audio.muted||document.hidden)
  const d=this.duel;if(!d)return
  const released=advanceThroneRunClock(d,(Date.now()-this.runStartedAt)/1000)
  if(released||d.phase==='countdown'){this.controls.clear();this.clock.reset()}
  if(this.audio.active||this.audio.muted||d.paused)this.audio.play(this.openingFeedback.update(d,!this.audio.muted))
  const cue=countdownCue(d);this.opening.hidden=!cue
  this.opening.querySelectorAll('img').forEach(img=>{img.hidden=img.dataset.cue!==cue})
  this.clock.advance(released?0:dt,()=>{stepThroneDuel(d,this.controls.read());for(const actor of d.combat.fighters)this.motion.capture(actor,d.combat.frame,d.combat.hitStop>0||d.paused||d.phase!=='fighting');if(d.fighter!=='empress-trash'&&d.fighter!=='ontherise'&&d.fighter!=='chrono-t')this.selector.sample(duelHero(d),d.combat.frame,d.combat.hitStop>0);this.rise.sample(d);this.chrono.sample(d);this.empress.sample(d);this.model.tick(d);this.audio.play(this.feedback.update(d).filter(c=>c.name!=='ready'))})
  const announcement=fightAnnouncement(d);this.ending.hidden=!announcement
  if(announcement){setArcadeBadge(this.ending.querySelector<HTMLElement>('.arcade-badge')!,announcement.badge);this.ending.querySelector('.announcement-detail')!.textContent=announcement.detail}
  this.panel.querySelector<HTMLElement>('#duel-hype .arcade-badge')!.hidden=!d.hype.pips
  this.escapeCue(descentPrompt(d)??grappleEscapePrompt(d))
  const c=this.config(),scale=duelScale(c),f=duelHero(d),enemy=duelRigger(d),rv=this.rise.sample(d),cv=this.chrono.sample(d),ev=this.empress.sample(d),sel=rv||cv||ev?undefined:this.selector.sample(f,d.combat.frame,d.combat.hitStop>0)
  this.companion.visible=!!rv
  if(ev){this.heroParts.forEach((mesh,i)=>mesh.visible=i===0);this.renderRise(this.hero,ev.hero,c)}
  if(cv){this.heroParts.forEach((mesh,i)=>mesh.visible=i===0);this.renderRise(this.hero,cv.hero,c)}
  if(rv){this.heroParts.forEach((mesh,i)=>mesh.visible=i===0);this.renderRise(this.hero,rv.hero,c);this.renderRise(this.companion,rv.partner,c)}
  if(sel){const frame=playerCell(f,sel.clip,sel.frame),placement=throwTransform(d.combat,f),offset=this.motion.offset(f,d.combat.frame,this.clock.accumulator*60,d.paused||d.combat.hitStop>0||d.phase!=='fighting'),facing=placement.facing,key=sel.clip+sel.frame+':'+facing

   const parts=grappleLayers(f)
   this.heroParts.forEach((mesh,i)=>{
    const part=parts[i];mesh.visible=!!part;if(!part)return
    this.renderRise(mesh,{path:playerSheet(f,frame.sheet),cell:{...frame,x:frame.x+part.x,y:frame.y+part.y,w:part.w,h:part.h},x:placement.x+offset.x+sel.offsetX*facing,y:placement.y+offset.y-sel.offsetY,facing,rootX:96-part.x,rootY:168-part.y,depth:placement.depth+part.depth,angle:0,width:1024,height:1024},c)
   })
  }
  const p=duelPosition(c,enemy.x,enemy.y)
  if(!this.model.ready)riggerPose(d).forEach((part,i)=>{const m=this.parts[i];m.position.set(p[0]+part.p[0]*scale,p[1]+part.p[1]*scale,p[2]+part.p[2]*scale);m.scale.set(part.s[0]*scale,part.s[1]*scale,part.s[2]*scale);m.rotation.set(...(part.rotation??[0,0,0]))})
  this.parts.forEach(m=>m.visible=!this.model.ready);this.model.update(d,c,this.motion.offset(enemy,d.combat.frame,this.clock.accumulator*60,d.paused||d.combat.hitStop>0||d.phase!=='fighting'),ev?.enemy??cv?.enemy??rv?.enemy,ev?.enemyDepth??cv?.enemyDepth??rv?.enemyDepth)
  this.chainHud(d)
  const effects=duelEffects(d).map(detailEffect)
  this.fx.forEach((m,i)=>{const extra=ev?.extras[i];if(extra){m.visible=true;this.renderRise(m,extra,c);this.uploads.changed(i+6,'uv','sprite');return}const e=effects[i-(ev?.extras.length??0)];m.visible=!!e;if(!e)return;const p=duelPosition(c,e.x,e.y);m.position.set(p[0],p[1],p[2]-4-i*.001);m.scale.set(e.w*scale,e.h*scale,1);m.rotation.z=e.angle
   const mat=m.material as THREE.MeshBasicMaterial,map=e.cell?this.effectTexture(e.cell.sheet,e.path):e.tile===undefined?null:this.fireTexture
   if(mat.map!==map){mat.map=map;mat.needsUpdate=true}mat.color.set(e.color);mat.opacity=e.opacity??1
   m.visible=map?textureReady(map):!e.cell&&e.tile===undefined
   let l=e.cell?e.cell.x/1024:e.tile===undefined?0:e.tile%4/4,r=l+(e.cell?e.cell.w/1024:e.tile===undefined?1:.25)
   if(e.flip)[l,r]=[r,l]
   const top=e.cell?1-e.cell.y/1024:e.tile===undefined?1:1-Math.floor(e.tile/4)/4,bottom=top-(e.cell?e.cell.h/1024:e.tile===undefined?1:.25)
   if(this.uploads.changed(i+6,'uv',`${l}:${r}:${top}:${bottom}`)){const uv=m.geometry.getAttribute('uv');uv.setXY(0,l,top);uv.setXY(1,r,top);uv.setXY(2,l,bottom);uv.setXY(3,r,bottom);uv.needsUpdate=true}
  })
  this.panel.querySelector('#sound-throne-fight')!.textContent=this.audio.muted?'Sound: off':'Sound: on'
  this.panel.querySelector('#duel-audio-status')!.textContent=this.audio.error?'Sound unavailable; combat still works.':this.audio.ready?'':'Loading sounds...'
  this.panel.querySelector('#duel-health')!.textContent=`${fighterName(d.fighter)} ${Math.ceil(f.hp)}/${f.maxHp} · ${duelEnemyName(d)} ${Math.ceil(enemy.hp)}/${enemy.maxHp}`
  this.panel.querySelector('#duel-countdown')!.textContent=duelTimeLabel(d)
  this.panel.querySelector('#duel-cue')!.textContent=duelCue(d,'browser')
  ;(this.panel.querySelector('#duel-cue') as HTMLElement).style.cssText=duelCue(d,'browser').startsWith('BREAK FREE - TAP')?'background:#f6d35c;color:#171320;padding:12px;font-weight:bold;font-size:22px':''
  if(d.fighter==='ember-dwarf')this.panel.querySelector('#duel-audio-status')!.textContent=`Chain: ${Math.ceil((f.chainCooldown??0)/60)}s · Ram: ${Math.ceil((f.ramCooldown??0)/60)}s · Breath: ${Math.ceil((f.breathCooldown??0)/60)}s · Pocket Furnace: ${Math.ceil((f.furnaceCooldown??0)/60)}s`
  const focus=openingCoach(d,'browser')?.focus
  for(const button of this.panel.querySelectorAll<HTMLButtonElement>('[data-duel-action]')){
   const selected=button.dataset.duelAction===(focus==='low'?'lk':focus)
   button.style.outline=selected?'3px solid #f6d35c':''
   button.style.background=selected?'#624623':''
   button.setAttribute('data-suggested',String(selected))
   button.title=selected?'Suggested by the current opening cue':''
  }
  this.panel.querySelector('#duel-hype-label')!.textContent=hypeLabel(d.hype)
  this.panel.querySelector<HTMLElement>('#duel-hype-fill')!.style.width=`${d.hype.pips?100:d.hype.meter}%`
  this.panel.querySelector('#duel-hype-pips')!.textContent=d.hype.pips?`${'● '.repeat(d.hype.pips)}${'○ '.repeat(3-d.hype.pips)} Next Space / 3 / 4 is powered`:'Earn 100 → three powered specials'
  this.panel.querySelector('#duel-finisher')!.textContent=d.phase==='finisher'?(d.finale?.burstAt===null?`SPACE · BREAK THE STRINGS! Release, then tap once. Optional victory finisher.`:'THE THEATRE IS FREE!'):''
  this.panel.querySelector('#duel-result')!.textContent=`${(d.ticks/60).toFixed(1)}s · Best combo ${d.bestCombo} · Punishes ${d.punishes}`
  this.panel.querySelector('#pause-throne-fight')!.textContent=d.paused?'Resume':'Pause'
 }
 snapshot(){const d=this.duel;return d?{music:this.music.snapshot(),fighter:d.fighter,enemyThrow:d.enemyThrow,hitStop:d.combat.hitStop,grab:d.combat.grab?structuredClone(d.combat.grab):null,hype:{meter:d.hype.meter,pips:d.hype.pips,readySerial:d.hype.readySerial},model:{kind:this.model.kind,ready:this.model.ready,error:this.model.error},audio:{ready:this.audio.ready,muted:this.audio.muted,played:this.audio.played,openingPlayed:[...this.audio.openingPlayed],error:this.audio.error},onboardingSeconds:d.onboardingSeconds,finale:d.finale?{...d.finale}:null,intro:d.intro,burns:d.burns,heroSprite:this.empress.sample(d)?.hero??this.chrono.sample(d)?.hero??this.rise.sample(d)?.hero??this.selector.sample(duelHero(d),d.combat.frame,d.combat.hitStop>0),partnerSprite:this.rise.sample(d)?.partner,blackHeartPair:d.combat.blackHeartPair,blackHeartCue:empressChainCue(d),empressExtras:this.empress.sample(d)?.extras,twinPair:d.combat.twinPair,twinCue:chronoChainCue(d)??riseChainCue(d),phase:d.phase,openingSeconds:d.openingSeconds,openingCue:countdownCue(d),encounter:d.encounter,completedRiggers:d.completedRiggers,slamTarget:d.slamTarget,revealTicks:d.revealTicks,elapsedSeconds:d.elapsedSeconds,timeRemaining:duelTimeLabel(d),paused:d.paused,ticks:d.ticks,finishTicks:d.finishTicks,cue:duelCue(d,'browser'),coach:openingCoach(d,'browser'),director:{...d.director},pullBeat:d.pullBeat,projectiles:d.combat.projectiles.map(p=>({...p})),bestCombo:d.bestCombo,punishes:d.punishes,answers:{...d.answers},actors:d.combat.fighters.map(f=>({id:f.id,character:f.character,blackHeartCooldown:f.blackHeartCooldown,royaltyCooldown:f.royaltyCooldown,rainbowCooldown:f.rainbowCooldown,glitchCooldown:f.glitchCooldown,twinCooldown:f.twinCooldown,invulnerable:f.invulnerable,grappleImmunity:f.grappleImmunity,chronoCooldowns:f.chronoCooldowns,timeFrozen:f.timeFrozen,hypnosisTicks:f.hypnosisTicks,hypnosisCooldown:f.hypnosisCooldown,rushCooldown:f.rushCooldown,dazedTicks:f.dazedTicks,smokeCooldown:f.smokeCooldown,molotovCooldown:f.molotovCooldown,x:f.x,y:f.y,recovering:f.landing>0||!!f.attack&&f.attack.frame>=moveFor(f,f.attack.move).startup+moveFor(f,f.attack.move).active,hp:f.hp,grabbedBy:f.grabbedBy,throwMotion:f.throwMotion,caughtMotion:f.caughtMotion,combo:f.combo,attack:f.attack,stun:f.stun,blockStun:f.blockStun,knockdown:f.knockdown,landing:f.landing,crouching:f.crouching,guarding:f.guarding})),events:d.combat.events}:null}
}
