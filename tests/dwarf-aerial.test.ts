import test from 'node:test'
import assert from 'node:assert/strict'
import {createCombat,stepCombat,NO_INPUT,moveFor,clearPilotInputs,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {configurePlayable} from '../src/playable-fighter'
import {createThroneDuel,advanceThroneDeadline} from '../src/throne-duel'
import {dwarfChainCue} from '../src/dwarf-chain-presentation'
import {dwarfPose,dwarfArt} from '../src/dwarf-fighter-art'
import {descentFrame} from '../src/descent-art'
import {SLAM_GRIPS,SLAM_CONTACT} from '../vendor/ruwa/src/combat/dwarf-aerial'
import {DESCENT_CHESTS} from '../vendor/ruwa/src/combat/descent'
const styles=['curtain-rigger','counterweight-rigger','midnight-marionette'] as const
function fixture(dir:1|-1=1,style:typeof styles[number]='curtain-rigger',x=200){
 const s=createCombat([{id:0,character:'ember-dwarf',team:0,x,hp:140},{id:2,character:'tendai',presentation:'training',team:1,x:x+dir*40,hp:300}],{width:600,comboSlowdown:0,inputBufferTicks:6})
 const [h,e]=s.fighters;configurePlayable(h,'ember-dwarf');e.grappleStyle=style;h.facing=dir;e.facing=-dir as 1|-1
 const tick=(i:Partial<PilotInput>={})=>stepCombat(s,{0:{...NO_INPUT,...i},2:{...NO_INPUT}})
 let next=0;const route:Partial<PilotInput>[]=[{hp:true},{lp:true},{lk:true},{lp:true},{x:dir,uppercut:true}]
 const ground=()=>{const a=h.attack;if(a?.confirmed&&a.frame>=moveFor(h,a.move).startup+moveFor(h,a.move).active&&next<5&&!s.hitStop)return route[next++];return {}}
 tick({uppercut:true});for(let i=0;i<260&&!s.dwarfAerial;i++)tick(ground())
 assert.ok(s.dwarfAerial,'sixth contact opens launch');assert.equal(s.dwarfAerial.hits,6)
 return {s,h,e,tick}
}
test('twelve contacts: two descending punches, grip/front-flip slam, ground punches and facing-safe backflip',()=>{
 for(const style of styles)for(const dir of [1,-1] as const){
  const {s,h,e,tick}=fixture(dir,style);let jumped=false,backflip=false,held=0,flipFrames=0
  const heights:number[]=[]
  const seen=new Set<string>();const d=createThroneDuel(true,'run',0,'ember-dwarf');d.phase='fighting';d.combat=s
  for(let i=0;i<600&&s.dwarfAerial;i++){
   const p=s.dwarfAerial
   if(s.hitStop){const t=p.t,x=h.x,y=e.y;tick();assert.equal(p.t,t);assert.equal(h.x,x);assert.equal(e.y,y);held++;continue}
   if(p.stage==='launch'&&p.t>8)tick({uppercut:!h.previous.uppercut})
   else if(p.stage==='wait')tick({lp:!h.previous.lp});else tick()
   jumped ||= h.y>100;backflip ||= p.stage==='flip'&&h.y>20
   const pose=dwarfPose(h);seen.add(pose.clip);if(e.dwarfAerialMotion)assert.ok(descentFrame(e))
   if(p.stage==='strike'&&(p.beat===7||p.beat===8)&&p.t===12)heights.push(h.y)
   if(p.stage==='strike'&&p.beat===9&&p.t>=4&&p.t<SLAM_CONTACT){
    flipFrames++;assert.equal(p.hits,8,'grabbing/rotating never emits phantom hit9')
    const motion=e.dwarfAerialMotion!,grip=SLAM_GRIPS[motion.pose],c=DESCENT_CHESTS[style][motion.receiver],angle=motion.angle??0
    const x=-dir*c.x,y=c.y-72
    assert.ok(Math.abs(e.x+x*Math.cos(angle)-y*Math.sin(angle)-(h.x+dir*grip.x))<.001,'horizontal grip remains registered')
    assert.ok(Math.abs(e.y+72+x*Math.sin(angle)+y*Math.cos(angle)-(h.y+grip.y))<.001,'vertical grip remains registered')
   }
   const cue=dwarfChainCue(d);if(cue)assert.ok(cue.count<=12)
  }
  const hits=s.events.filter(e=>e.kind==='hit'&&e.actor===0)
  assert.deepEqual(hits.map(e=>e.combo),Array.from({length:12},(_,i)=>i+1))
  assert.ok(hits.every(e=>e.chain));assert.equal(hits[5].move,'dwarf-launch');assert.equal(hits[11].move,'dwarf-aerial')
  assert.ok(jumped&&backflip&&held>=74,JSON.stringify({jumped,backflip,held}));assert.ok(seen.has('air-punch')&&seen.has('front-slam')&&seen.has('ground-finish'))
  assert.equal(heights.length,2);assert.ok(heights[1]<heights[0]-25,'second punch connects visibly lower')
  assert.ok(flipFrames>=24);const slam=s.events.find(e=>e.kind==='ground-impact'&&e.move==='dwarf-aerial')!;assert.equal(slam.frame,hits[8].frame,'hit9 is the floor slam')
  assert.equal(s.dwarfAerial,undefined);assert.equal(h.y,0);assert.equal(e.y,0);assert.equal(e.grabbedBy,null)
  assert.equal(h.facing,Math.sign(e.x-h.x));assert.ok(e.hp>=200,'extended damage remains bounded')
 }
 for(const clip of ['skybreaker','air-punch','front-slam','ground-finish'] as const)assert.equal(dwarfArt.animations[clip].frames.length,10)
})
test('missed or held chase and held punches do not supply automatic hits; victims recover',()=>{
 for(const mode of ['none','held-space','held-punch'] as const){
  const {s,h,e,tick}=fixture()
  for(let i=0;i<700;i++){
   const p=s.dwarfAerial
   const input=mode==='held-space'?{uppercut:true}:mode==='held-punch'?(p?.stage==='launch'&&p.t>8&&!h.previous.uppercut?{uppercut:true}:{lp:true}):{}
   tick(input)
  }
  assert.equal(s.events.filter(e=>e.kind==='hit'&&e.chain).length,6,mode);assert.equal(s.dwarfAerial,undefined);assert.equal(e.grabbedBy,null);assert.equal(e.y,0)
 }
})
test('interruption, plane change and timeout release paired motion; death never counts phantom hits',()=>{
 for(const mode of ['interrupt','plane','timeout','death'] as const){
  const {s,h,e,tick}=fixture();tick();tick({uppercut:true})
  if(mode==='interrupt')h.stun=12
  if(mode==='plane')e.plane='elsewhere'
  if(mode==='timeout'){const d=createThroneDuel(true,'run',0,'ember-dwarf');d.combat=s;d.phase='fighting';advanceThroneDeadline(d,301)}
  if(mode==='death')e.hp=1
  for(let i=0;i<500&&s.dwarfAerial;i++){const p=s.dwarfAerial;tick(p.stage==='wait'?{hp:!h.previous.hp}:{})}
  assert.equal(s.dwarfAerial,undefined,mode);assert.equal(e.grabbedBy,null);assert.equal(h.dwarfAerialMotion,undefined)
  if(mode==='death'){assert.equal(e.hp,0);assert.equal(s.events.filter(e=>e.kind==='hit'&&e.chain).length,7)}
 }
})
test('edges and pause input clearing cannot teleport, reverse, or queue hits',()=>{
 for(const dir of [1,-1] as const){const {s,h,e,tick}=fixture(dir,'curtain-rigger',dir===1?520:80);tick();clearPilotInputs(s);tick({uppercut:true})
  for(let i=0;i<500&&s.dwarfAerial;i++){const p=s.dwarfAerial;tick(p.stage==='wait'?{lp:!h.previous.lp}:{});assert.ok(h.x>=14&&h.x<=586);assert.ok(e.x>=14&&e.x<=586);assert.equal(h.facing,dir)}
  assert.equal(s.dwarfAerial,undefined)
 }
})

test('interrupting the rotated grapple or expiring the run clears sprite rotation and control ownership',()=>{
 for(const mode of ['interrupt','deadline','death'] as const){
  const {s,h,e,tick}=fixture()
  for(let i=0;i<600;i++){
   const p=s.dwarfAerial!;if(p.stage==='strike'&&p.beat===9&&p.t>=20)break
   tick(p.stage==='launch'&&p.t>8?{uppercut:!h.previous.uppercut}:p.stage==='wait'?{lp:!h.previous.lp}:{})
  }
  assert.ok(e.dwarfAerialMotion?.angle)
  if(mode==='interrupt')h.stun=12
  if(mode==='death')e.hp=0
  if(mode==='deadline'){const d=createThroneDuel(true,'run',0,'ember-dwarf');d.phase='fighting';d.combat=s;advanceThroneDeadline(d,301)}
  for(let i=0;i<200&&s.dwarfAerial;i++)tick()
  assert.equal(s.dwarfAerial,undefined);assert.equal(e.dwarfAerialMotion,undefined);assert.equal(e.grabbedBy,null)
  assert.equal(s.events.filter(e=>e.kind==='hit'&&e.chain).length,8)
  for(let i=0;i<120;i++)tick()
  assert.equal(e.y,0);assert.equal(h.y,0)
 }
})
