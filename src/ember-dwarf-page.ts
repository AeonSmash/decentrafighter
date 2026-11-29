import {drawDetail,preloadDetailImages} from './detail-canvas'
import art from './art/ember-dwarf.json'
import {DwarfRehearsal, MOLOTOV_RULES, isDwarfAttack, type DwarfAttack, type DwarfClip, type DwarfDefense} from './ember-dwarf-motion'
import {DWARF_BURN,dwarfTargetPose,type Point} from './dwarf-target-pose'
import {isDwarfDefensive,DWARF_DEFENSE_TIMING} from './dwarf-defense-motion'
import {isDwarfGrapple} from './dwarf-grapple-motion'

const canvas = document.querySelector<HTMLCanvasElement>('#stage')!, ctx = canvas.getContext('2d')!
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const state = new DwarfRehearsal(), images = new Map<string, HTMLImageElement>(), keys = new Set<string>()
let selected: DwarfClip = 'idle', playing = true, ready = false, error = '', muted = true, lastEvent = 0, accumulator = 0
let repeatDrill = true, repeatDelay = 0, mirrored = false
let lastMotionCue = 0
let lastImpact = 0
let lastLanding = 0
let lastBodyCue=0
let lastGrappleCue=0
const audio = new Map<string, HTMLAudioElement>(), playbackErrors: string[] = []
const Z = 3.5, FLOOR = 510, CENTRE = 440
const world = (x: number) => CENTRE + x * Z
function loadImage(name: string) { return new Promise<void>((resolve, reject) => {
  const im = new Image(); im.onload = () => { images.set(name, im); resolve() }; im.onerror = () => reject(Error(name)); im.src = '/art/ember-dwarf-v1/' + name
}) }
void Promise.all([...new Set([...Object.values(art.animations).flatMap(c => c.frames.map(f => f.sheet)), art.smokeParticle.sheet])].map(loadImage)).then(()=>preloadDetailImages([...images.keys()].map(p=>'ember-dwarf-v1/'+p))).then(() => { ready = true }).catch(e => { error = String(e) })
function cue(file: string, volume = .7) {
  if (muted) return
  let base = audio.get(file); if (!base) { base = new Audio('/audio/ember-dwarf-v1/' + file + '.ogg'); audio.set(file, base) }
  const a = base.cloneNode() as HTMLAudioElement; a.volume = volume; void a.play().catch(e => { playbackErrors.push(String(e)) })
}
function choose(clip: DwarfClip) {
  state.facing=mirrored?-1:1
  selected = clip; playing = true; repeatDrill = true; repeatDelay = 0; keys.clear(); accumulator = 0
  if (isDwarfAttack(clip)) state.drill(clip)
  else if(isDwarfGrapple(clip))state.previewGrapple(clip,$<HTMLInputElement>('escape-grip').checked)
  else if(isDwarfDefensive(clip))state.previewDefense(clip)
  else { state.cancelAction(); state.clearMolotov(); state.clip = clip; state.frame = 0; state.age = 0; state.x = 0; state.hitstop = 0; state.daze = 0; state.smokeAge = -1; state.lastEvent = undefined }
  $('play').textContent = 'Pause'
  document.querySelectorAll<HTMLButtonElement>('[data-clip]').forEach(b => b.classList.toggle('active', b.dataset.clip === clip))
}
document.querySelectorAll<HTMLButtonElement>('[data-clip]').forEach(b => b.onclick = () => choose(b.dataset.clip as DwarfClip))
$('play').onclick = () => { playing = !playing; $('play').textContent = playing ? 'Pause' : 'Play' }
$('mirror').onclick = () => { mirrored = !mirrored; state.facing = mirrored ? -1 : 1; $('mirror').textContent = mirrored ? 'Face right' : 'Face left'; choose(selected) }
$('sound').onclick = () => { muted = !muted; $('sound').textContent = muted ? 'Sound: off' : 'Sound: on'; if (!muted) cue('light', .35) }
$('release-grip').onclick=()=>state.breakGrip()
$('escape-grip').onchange=()=>choose(selected)
$<HTMLSelectElement>('defense').onchange = e => { state.defense = (e.target as HTMLSelectElement).value as DwarfDefense; choose(selected) }
$<HTMLInputElement>('scrub').oninput = e => {
  playing = false; $('play').textContent = 'Play'; state.clearMolotov();state.cancelAction()
  const frame=Number((e.target as HTMLInputElement).value)
  if(isDwarfDefensive(selected)){
    state.body.preview(selected);state.body.clip=selected;state.body.frame=frame;state.body.age=0
    state.body.clock=DWARF_DEFENSE_TIMING[selected].slice(0,frame).reduce((a,b)=>a+b,0)
  }
  if(isDwarfGrapple(selected)){
    // Scrub the real paired timeline; no separate posed receiver or synthetic hit.
    const savedHits=state.hits,savedDefense=state.defense
    state.facing=mirrored?-1:1;state.defense='hit';state.previewGrapple(selected)
    for(let i=0;i<300&&!(state.clip===selected&&state.frame===frame);i++)state.tick()
    state.hits=savedHits;state.defense=savedDefense
    lastGrappleCue=state.grapple.cue?.id??lastGrappleCue;lastEvent=state.lastEvent?.id??lastEvent
  }
  state.clip=selected;state.frame=frame;state.age=0;state.hitstop=0
}
const bindings: Record<string, DwarfAttack> = {Digit1: 'jab', Digit2: 'hook', KeyE: 'light-kick', KeyF: 'heavy-kick', Digit3: 'smoke', Digit4: 'molotov'}
window.addEventListener('keydown', e => {
  const target=e.target as HTMLElement
  // Preserve editing and keyboard button activation, but ordinary attack keys
  // must still work after a control (sound, pose, mirror, etc.) has focus.
  if (target.matches('input,select,textarea,[contenteditable="true"]') ||
      (target.closest('button') && ['Space','Enter'].includes(e.code))) return
  if (!['KeyA','KeyD','ArrowLeft','ArrowRight','KeyS','ArrowDown','KeyW','ArrowUp','ShiftLeft','ShiftRight','KeyB','KeyG','Space', ...Object.keys(bindings)].includes(e.code)) return
  e.preventDefault(); if (e.repeat || keys.has(e.code)) return; keys.add(e.code); repeatDrill = false; playing = true; $('play').textContent = 'Pause'
  state.body.demo=false
  if(e.code==='KeyW'||e.code==='ArrowUp'){selected='jump';state.jump()}
  if(e.code==='KeyB')state.blockImpact()
  if(['KeyG','ShiftLeft','ShiftRight'].includes(e.code)){selected='grab';state.grab(false,$<HTMLInputElement>('escape-grip').checked)}
  if(e.code==='Space'&&state.throwHeld())selected='throw'
  if (bindings[e.code]) { selected = bindings[e.code]; if(state.start(bindings[e.code])&&selected!=='molotov')cue('swing', .25) }
})
window.addEventListener('keyup', e => keys.delete(e.code))
window.addEventListener('blur', () => { keys.clear(); playing = false; $('play').textContent = 'Play' })
canvas.tabIndex = 0; canvas.addEventListener('pointerdown', () => canvas.focus())
document.addEventListener('click', e => {
  // Mouse-operated controls return play to the stage. Keyboard users retain
  // button focus for Tab / Enter / Space navigation until they press a play key.
  if(e.detail>0 && (e.target as HTMLElement).closest('button'))canvas.focus({preventScroll:true})
})
function tick() {
  if (repeatDrill && !isDwarfAttack(selected) && !isDwarfDefensive(selected) && !isDwarfGrapple(selected)) {
    // Camera follows one complete gait while floor markers show translation.
    const direction = selected === 'walk' ? state.facing : selected === 'walk-back' ? -state.facing : 0
    state.tick(direction as -1 | 0 | 1)
    if (Math.abs(state.x) >= 95) state.x = 0
  } else {
    const dir = (keys.has('KeyD') || keys.has('ArrowRight') ? 1 : 0) - (keys.has('KeyA') || keys.has('ArrowLeft') ? 1 : 0)
    if(!repeatDrill){
      const low=keys.has('KeyS')||keys.has('ArrowDown'),block=dir*state.facing<0
      state.setGuard(block?(low?'block-low':'block-high'):low?'crouch':undefined)
    }
    state.tick(dir as -1 | 0 | 1)
    if (repeatDrill && state.clip === 'idle' && !state.grapple.active && !state.projectile && !state.impact && !state.targetBurn) {
      if(++repeatDelay>55&&state.cooldown===0&&state.molotovCooldown===0){
        state.facing=mirrored?-1:1
        if(isDwarfGrapple(selected))state.previewGrapple(selected,$<HTMLInputElement>('escape-grip').checked)
        else if(isDwarfDefensive(selected))state.previewDefense(selected);else state.drill(selected as DwarfAttack)
        repeatDelay=0
      }
    } else repeatDelay=0
  }
  if(state.body.cue&&state.body.cue.id!==lastBodyCue){
    lastBodyCue=state.body.cue.id;const kind=state.body.cue.kind
    cue(kind==='block'?'block':kind==='body'?'light':'heavy',kind==='land'?.5:.7)
  }
  if(state.grapple.cue&&state.grapple.cue.id!==lastGrappleCue){
    lastGrappleCue=state.grapple.cue.id;const kind=state.grapple.cue.kind
    cue(kind==='land'?'heavy':kind==='grip'?'block':'swing',kind==='land'?.95:kind==='grip'?.45:.5)
  }
  if(state.motionCue&&state.motionCue.id!==lastMotionCue){lastMotionCue=state.motionCue.id;cue(state.motionCue.kind==='ignite'?'molotov-ignite':'molotov-release',.65)}
  if(state.impact&&state.impact.id!==lastImpact){lastImpact=state.impact.id;cue('molotov-impact',state.impact.result==='miss'?.55:.7)}
  if(state.targetLanding&&state.targetLanding.id!==lastLanding){lastLanding=state.targetLanding.id;cue('heavy',.55)}
  if (state.lastEvent && state.lastEvent.id !== lastEvent) {
    lastEvent = state.lastEvent.id
    const e = state.lastEvent
    if(e.clip!=='molotov'&&e.clip!=='throw')cue(e.result === 'miss' ? (e.clip === 'smoke' ? 'smoke' : 'swing') : e.result === 'block' ? 'block' : e.result === 'daze' ? 'smoke' : ['hook','heavy-kick'].includes(e.clip) ? 'heavy' : 'light')
  }
}
type Cell = {sheet:string;x:number;y:number;w:number;h:number}
function sprite(cell: Cell, x: number, y: number, scale: number, facing: number, ox = 96, oy = 168) {
  const im = images.get(cell.sheet); if (!im) return
  ctx.save(); ctx.translate(x,y); ctx.scale(scale*facing,scale); drawDetail(ctx,im,cell.x,cell.y,cell.w,cell.h,-ox,-oy,cell.w,cell.h); ctx.restore()
}
function dummy(cameraOffset: number) {
  const event=state.lastEvent,burn=state.targetBurn,g=state.grapple,pose=g.receiver??dwarfTargetPose(burn,state.defense==='duck',state.defense==='block')
  const facing=g.receiver?g.facing:burn?.facing??state.facing,origin=g.receiver?g.origin:burn?.originX??state.targetX
  const reaction=burn?0:state.reaction,dazed=state.daze>0
  const shift=reaction>0?Math.sin((1-reaction/24)*Math.PI)*8*state.facing:0
  const px=(p:Point)=>world(origin+p.x*facing)-cameraOffset+shift,py=(p:Point)=>FLOOR-p.y*Z
  const limb=(points:Point[],width:number,color:string)=>{ctx.strokeStyle=color;ctx.lineWidth=width;ctx.lineCap='round';ctx.lineJoin='round';ctx.beginPath();points.forEach((p,i)=>i?ctx.lineTo(px(p),py(p)):ctx.moveTo(px(p),py(p)));ctx.stroke()}
  ctx.save()
  // The same jointed target folds and rolls onto its back instead of pivoting as a rigid board.
  limb([pose.hip,pose.kneeR,pose.footR],17,'#594052');limb([pose.hip,pose.kneeL,pose.footL],20,'#78606c')
  limb([pose.shoulder,pose.elbowR,pose.handR],15,'#8e673e')
  limb([pose.hip,pose.shoulder],72,'#d6aa71');limb([pose.hip,pose.shoulder],64,pose.flame>0?'#b96a32':'#9a7049')
  limb([pose.shoulder,pose.head],15,'#b08d62')
  const hx=px(pose.head),hy=py(pose.head)
  ctx.translate(hx,hy);ctx.rotate(pose.angle*facing+(dazed?Math.sin(state.daze*.3)*.055:0))
  ctx.fillStyle=state.defense==='block'?'#a7a8b7':'#c2a57e';ctx.beginPath();ctx.arc(0,0,30,0,Math.PI*2);ctx.fill()
  ctx.fillStyle='#342334';ctx.fillRect(-17,-7,8,5);ctx.fillRect(8,-7,8,5)
  ctx.strokeStyle='#70553a';ctx.lineWidth=3;ctx.beginPath();ctx.arc(0,8,8,0,Math.PI);ctx.stroke();ctx.restore()
  ctx.save();limb([pose.shoulder,pose.elbowL,pose.handL],state.defense==='block'?17:15,state.defense==='block'?'#a7a8b7':'#a78153')
  if(dazed){ctx.fillStyle='#ffe39c';ctx.font='23px system-ui';for(let i=0;i<3;i++){const a=state.daze*.12+i*Math.PI*2/3;ctx.fillText('✦',hx+Math.cos(a)*45-8,hy-45+Math.sin(a)*9)}}
  ctx.restore()
  if(burn&&$<HTMLInputElement>('effects').checked){
    // World-up fire at body joints: follows the receiver through falling and lying down.
    const anchors=[pose.head,pose.shoulder,pose.hip,pose.kneeL,pose.kneeR,pose.elbowL]
    if(pose.flame>0)anchors.forEach((p,i)=>{
      const cell=art.bodyFlame[(Math.floor(burn.age/5)+i)%art.bodyFlame.length]
      ctx.save();ctx.globalAlpha=pose.flame*.82
      sprite(cell,px(p),py(p)+12,Z*(i===0?.34:.4),i%2?facing:-facing,cell.origin.x,cell.origin.y);ctx.restore()
    })
    if(pose.smoke>0)[pose.head,pose.hip,pose.kneeL].forEach((p,i)=>{
      const age=burn.age-60;ctx.save();ctx.globalAlpha=pose.smoke*.6
      sprite(art.smokeParticle,px(p)+Math.sin(age*.1+i)*12,py(p)-age*.7,Z*.65,1,96,96);ctx.restore()
    })
    if(burn.age>=DWARF_BURN.landing&&burn.age<DWARF_BURN.landing+12){
      const t=(burn.age-DWARF_BURN.landing)/12;ctx.save();ctx.globalAlpha=1-t;ctx.strokeStyle='#d7ab71';ctx.lineWidth=4
      ctx.beginPath();ctx.ellipse(px(pose.hip),FLOOR-3,35+70*t,5+8*t,0,0,Math.PI*2);ctx.stroke();ctx.restore()
    }
  }
  if(event && state.hitstop>0 && event.result!=='miss' && event.result!=='daze'){
    const px=world(event.x)-cameraOffset,py=FLOOR-event.height*Z
    ctx.strokeStyle=event.result==='block'?'#9dd8ef':'#ffe6a0';ctx.lineWidth=4;ctx.beginPath()
    for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.moveTo(px+Math.cos(a)*8,py+Math.sin(a)*8);ctx.lineTo(px+Math.cos(a)*25,py+Math.sin(a)*25)}ctx.stroke()
  }
  if(g.phase==='down'&&$<HTMLInputElement>('effects').checked){
    ctx.save();ctx.globalAlpha=state.hitstop?.9:.4;ctx.strokeStyle='#e5bb7d';ctx.lineWidth=5
    ctx.beginPath();ctx.ellipse(world(g.targetEnd)-cameraOffset,FLOOR-2,75,12,0,0,Math.PI*2);ctx.stroke();ctx.restore()
  }
}
function smoke(cameraOffset: number) {
  if(!$<HTMLInputElement>('effects').checked)return
  if(state.smokeAge<0)return
  const origin=art.animations.smoke.contact
  for(let i=0;i<5;i++){
    const age=state.smokeAge-i,t=age/42;if(t<0||t>1)continue
    const travel=Math.min(1,age/6)
    ctx.save();ctx.globalAlpha=Math.min(1,age/3)*(1-t)*.7
    sprite(art.smokeParticle,world(state.smokeOrigin.x+(origin.x+travel*42)*state.smokeOrigin.facing)-cameraOffset,FLOOR-origin.height*Z-t*22, Z*(.25+travel*.35+t*.35),state.smokeOrigin.facing,96,96);ctx.restore()
  }
}
function molotov(cameraOffset:number){
  const p=state.projectile,impact=state.impact
  if(p){
    ctx.save();ctx.translate(world(p.x)-cameraOffset,FLOOR-p.height*Z);ctx.rotate(p.age*.14*p.facing)
    sprite(art.molotovBottle,0,0,Z,p.facing,art.molotovBottle.origin.x,art.molotovBottle.origin.y);ctx.restore()
    if($<HTMLInputElement>('guides').checked){ctx.strokeStyle='#eece8060';ctx.beginPath();ctx.ellipse(world(p.x)-cameraOffset,FLOOR,12,3,0,0,Math.PI*2);ctx.stroke()}
  }
  if(!impact||!$<HTMLInputElement>('effects').checked)return
  let frame=0,age=impact.age
  while(frame<5&&age>=MOLOTOV_RULES.burstTicks[frame]){age-=MOLOTOV_RULES.burstTicks[frame];frame++}
  const cell=art.molotovBurst[frame],x=world(impact.x)-cameraOffset,y=FLOOR-(impact.height+(impact.result==='miss'?Math.min(38,9+impact.age*3):0))*Z
  ctx.save();const glow=ctx.createRadialGradient(x,y,0,x,y,100);glow.addColorStop(0,`rgba(255,180,60,${.28*Math.max(0,1-impact.age/25)})`);glow.addColorStop(1,'rgba(255,100,0,0)');ctx.fillStyle=glow;ctx.fillRect(x-100,y-100,200,200)
  if(frame===5)ctx.globalAlpha=Math.max(0,1-age/MOLOTOV_RULES.burstTicks[5])
  sprite(cell,x,y,Z*.85,impact.facing,cell.origin.x,cell.origin.y);ctx.restore()
}
function draw(){
  const g=state.grapple
  const targetViewX=g.receiver?g.origin+g.receiver.hip.x*g.facing:state.targetBurn?state.targetBurn.originX+dwarfTargetPose(state.targetBurn).hip.x*state.targetBurn.facing:state.targetX
  // A stable wide shot keeps the throw arc readable instead of chasing each contact pose.
  const camera=isDwarfGrapple(selected)?world(state.x)-canvas.width/2:repeatDrill && (selected==='walk'||selected==='walk-back')?state.x*Z:isDwarfAttack(selected)||!repeatDrill?world((state.x+targetViewX)/2)-canvas.width/2:0
  ctx.fillStyle='#211a2a';ctx.fillRect(0,0,1200,600);ctx.imageSmoothingEnabled=false
  const glow=ctx.createRadialGradient(520,270,40,520,270,600);glow.addColorStop(0,'#3c2e40');glow.addColorStop(1,'#211a2a');ctx.fillStyle=glow;ctx.fillRect(0,0,1200,FLOOR)
  ctx.fillStyle='#302637';ctx.fillRect(0,FLOOR,1200,90);ctx.strokeStyle='#ad8755';ctx.lineWidth=2;ctx.beginPath();ctx.moveTo(0,FLOOR);ctx.lineTo(1200,FLOOR);ctx.stroke()
  ctx.strokeStyle='#594361';ctx.lineWidth=1;for(let x=-400;x<1800;x+=60){const sx=x-camera;ctx.beginPath();ctx.moveTo(sx,FLOOR);ctx.lineTo(sx-35,600);ctx.stroke()}
  const showTarget=isDwarfAttack(selected)||isDwarfGrapple(selected)||!repeatDrill
  if(showTarget&&!g.attached)dummy(camera)
  const cell=art.animations[state.clip].frames[state.frame]
  const spriteFacing=state.drawFacing*('mirror' in cell?Number(cell.mirror):1)
  sprite(cell,world(state.x)-camera,FLOOR-state.height*Z,Z,spriteFacing)
  if(g.attached){
    // Receiver occludes the far arm; only the authored near gripping hand crosses the collar.
    dummy(camera)
    const grip=g.grip!
    ctx.save();ctx.beginPath();ctx.rect(world(state.x+grip.x*g.facing)-camera-8*Z,FLOOR-grip.height*Z-9*Z,16*Z,18*Z);ctx.clip()
    sprite(cell,world(state.x)-camera,FLOOR,Z,spriteFacing);ctx.restore()
  }
  if(state.body.clip&&state.hitstop&&state.body.cue&&$<HTMLInputElement>('effects').checked){
    const kind=state.body.cue.kind,px=world(state.x+18*state.facing)-camera
    const py=FLOOR-(kind==='land'?0:kind==='head'?79:state.clip==='block-low'?42:60)*Z
    ctx.save();ctx.strokeStyle=kind==='block'?'#a1d9e6':'#ffd88b';ctx.lineWidth=3
    if(kind==='land'){ctx.beginPath();ctx.ellipse(world(state.x)-camera,FLOOR-2,62,8,0,0,Math.PI*2);ctx.stroke()}
    else{ctx.beginPath();for(let i=0;i<8;i++){const a=i*Math.PI/4;ctx.moveTo(px+Math.cos(a)*9,py+Math.sin(a)*9);ctx.lineTo(px+Math.cos(a)*23,py+Math.sin(a)*23)}ctx.stroke()}
    ctx.restore()
  }
  smoke(camera)
  molotov(camera)
  if($<HTMLInputElement>('guides').checked){
    ctx.strokeStyle='#a3c0aa66';ctx.setLineDash([5,6]);ctx.beginPath();ctx.moveTo(world(state.x)-camera,70);ctx.lineTo(world(state.x)-camera,FLOOR+15);ctx.stroke();ctx.setLineDash([])
    if(isDwarfAttack(state.clip)&&state.frame===(state.clip==='molotov'?6:4)){const p=art.animations[state.clip].contact;ctx.strokeStyle='#94efc7';ctx.strokeRect(world(state.x+p.x*state.facing)-camera-6,FLOOR-p.height*Z-6,12,12)}
  }
  ctx.textAlign='center';ctx.font='bold 18px system-ui';ctx.fillStyle='#ebcb94'
  const burn=state.targetBurn
  const label=burn&&burn.age===DWARF_BURN.landing?'GROUND IMPACT':state.daze>0?'DAZED — FOLLOW UP!':state.hitstop>0?(state.lastEvent?.result==='block'?'BLOCK':state.lastEvent?.clip==='molotov'?'SHATTER!':'CONTACT'):burn?burn.age<DWARF_BURN.landing?'BURNING KNOCKDOWN':burn.age<DWARF_BURN.extinguish?'DOWN IN FLAMES':'SMOKE — GETTING UP':state.clip==='smoke'&&state.frame<4?'DRAWING ON THE CIGAR…':state.clip==='molotov'&&state.frame<=3?'LIGHT THE WICK':state.clip==='molotov'&&state.frame<6?'WIND UP':state.projectile?'BOTTLE AWAY!':state.impact?.result==='miss'?'GROUND BREAK':''
  const bodyLabel=state.body.clip?(state.hitstop&&state.body.cue?({body:'BODY HIT',head:'HEAD HIT',block:'BLOCK!',fall:'KNOCKDOWN',land:'GROUND CONTACT'}[state.body.cue.kind]):state.body.phase==='hold'?'GUARD HELD':state.body.phase==='exit'?'RETURNING TO GUARD':state.body.clip==='get-up'?'GETTING UP':state.body.clip==='jump'?'JUMP':''):''
  ctx.fillText(g.label||bodyLabel||label,isDwarfGrapple(selected)?260:760,56)
  if(state.cooldown>0){ctx.font='15px system-ui';ctx.fillStyle='#c2b0c8';ctx.fillText(`Smoke ready in ${(state.cooldown/60).toFixed(1)}s`,760,82)}
  if(state.molotovCooldown>0){ctx.font='15px system-ui';ctx.fillStyle='#c2b0c8';ctx.fillText(`Molotov ready in ${(state.molotovCooldown/60).toFixed(1)}s`,760,106)}
  ctx.textAlign='left';ctx.fillStyle='#b5a7be';ctx.font='15px system-ui';ctx.fillText('SOLE / STAGE LINE',25,FLOOR+35)
  $('status').textContent=error||`${state.clip.replaceAll('-',' ').toUpperCase()} · frame ${state.frame+1}/10${state.hitstop?' · contact hold':''} · ${state.hits} landed strikes${state.lastEvent?' · '+state.lastEvent.result.toUpperCase():''}`
  $<HTMLInputElement>('scrub').value=String(state.frame);$('pose').textContent=`${state.frame+1} / 10`
}
let last=performance.now()
function loop(now:number){const dt=Math.min(now-last,100);last=now;if(ready&&playing){accumulator+=dt*Number($<HTMLSelectElement>('speed').value);while(accumulator>=1000/60){tick();accumulator-=1000/60}}draw();requestAnimationFrame(loop)}
const params=new URLSearchParams(location.search)
choose(params.has('grapple')?'throw':params.has('defense')?'knockdown':params.has('molotov')?'molotov':'idle');requestAnimationFrame(loop)
Object.assign(window,{dwarfSnapshot:()=>({ready,error,selected,playing,muted,playbackErrors,clip:state.clip,frame:state.frame,x:state.x,height:state.height,bodyPhase:state.body.phase,bodyCue:state.body.cue,loadedAtlases:images.size,targetX:state.targetX,facing:state.facing,hitstop:state.hitstop,daze:state.daze,cooldown:state.cooldown,smokeAge:state.smokeAge,hits:state.hits,loops:state.loops,lastEvent:state.lastEvent,projectile:state.projectile,impact:state.impact,molotovCooldown:state.molotovCooldown,motionCue:state.motionCue,targetBurn:state.targetBurn,targetLanding:state.targetLanding,grapple:{phase:state.grapple.phase,attached:state.grapple.attached,released:state.grapple.released,cue:state.grapple.cue,receiver:state.grapple.receiver,origin:state.grapple.origin,facing:state.grapple.facing,grip:state.grapple.grip},targetPose:dwarfTargetPose(state.targetBurn,state.defense==='duck',state.defense==='block')})})
