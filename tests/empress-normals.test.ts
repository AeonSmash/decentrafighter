import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT,attackBox,moveFor,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {EMPRESS_NORMALS,empressNormal,empressNormalFrame,type EmpressNormal} from '../vendor/ruwa/src/combat/empress-kit'
import {EmpressNormalPresentation,empressNormalArt} from '../src/empress-normal-art'
import {CurtainSpriteSelector} from '../src/cast-sprites'
import {combatEventSounds} from '../src/duel-feedback'
const moves=Object.keys(EMPRESS_NORMALS) as EmpressNormal[]
function setup(dir:1|-1=1,enemy:1|2|3=1,gap=52){
 const d=createThroneDuel(true,'run');d.phase='fighting';d.encounter=enemy
 const s=d.combat,[h,e]=s.fighters;s.width=400;s.comboSlowdown=0
 h.empressStyle=true;h.artProfile=undefined;h.artRevision=undefined;h.grappleStyle=undefined;h.contextualControls=false
 h.x=dir===1?120:280;h.facing=dir;e.x=h.x+dir*gap;e.facing=-dir as 1|-1
 e.hp=e.maxHp=180;e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[enemy-1]
 const art=new EmpressNormalPresentation(),selector=new CurtainSpriteSelector();art.sample(s,h)
 const tick=(input:Partial<PilotInput>={},other:Partial<PilotInput>={})=>{const frozen=s.hitStop>0;stepCombat(s,{[h.id]:{...NO_INPUT,...input},[e.id]:{...NO_INPUT,...other}});return {pose:art.sample(s,h,frozen),enemy:selector.sample(d),frozen}}
 return {s,h,e,tick,art}
}
function input(move:EmpressNormal):Partial<PilotInput>{return {[move.replace('low-','')]:true,down:move.startsWith('low-')}}
test('All eight Empress normals connect on the drawn fifth pose, once, with frozen recoil in both facings against every cast',()=>{
 for(const dir of [1,-1] as const)for(const enemy of [1,2,3] as const)for(const move of moves){
  const t=setup(dir,enemy),n=empressNormal(move)!,poses=new Set<number>();let previous=t.art.sample(t.s,t.h),checked=false
  for(let i=0;i<100;i++){
   const r=t.tick(i===0?input(move):{down:move.startsWith('low-')})
   if(r.pose?.active)poses.add(r.pose.pose)
   if(r.frozen)assert.deepEqual(r.pose,previous);previous=r.pose
   const ev=t.s.events.find(e=>e.kind==='hit'&&e.actor===0);if(!ev||checked)continue;checked=true
   assert.equal(ev.move,move);assert.equal(r.pose?.pose,4);assert.ok(r.enemy.clip.startsWith('Hit_'),`${move} ${r.enemy.clip}`)
   assert.equal(t.e.impact?.age,0);assert.ok(t.s.hitStop>0);assert.ok(t.e.stun)
   const b=attackBox(t.h)!;assert.ok(b);assert.ok(Math.abs(b.x+b.width/2-(t.h.x+dir*n.x))<.01)
   assert.ok(Math.abs(ev.x-(t.h.x+dir*n.x))<=n.r);assert.ok(Math.abs(ev.y-(t.h.y+n.y))<=n.r)
  }
  assert.ok(checked,`${dir} ${enemy} ${move}`);assert.equal(t.s.events.filter(e=>e.kind==='hit'&&e.actor===0).length,1)
  assert.equal(poses.size,10);assert.equal(t.h.attack,null);assert.equal(previous?.pose,9)
  const sounds=combatEventSounds(t.s.events,400,enemy,false,false,false,true)
  assert.equal(sounds.filter(s=>s.name==='hit-light'||s.name==='hit-heavy').length,1)
 }
})
test('Correct guard blocks every normal, out-of-range attacks miss and neither creates fake hit sounds',()=>{
 for(const move of moves)for(const dir of [1,-1] as const)for(const mode of ['block','miss'] as const){
  const t=setup(dir,1,mode==='miss'?160:52);t.e.stationaryGuard=mode==='block'
  for(let i=0;i<100;i++)t.tick(i===0?input(move):{},mode==='block'?{x:dir,down:empressNormal(move)!.height==='low'}:{})
  assert.equal(t.e.hp,180,move);assert.equal(t.s.events.filter(e=>e.kind==='hit').length,0)
  assert.equal(t.s.events.filter(e=>e.kind==='block').length,mode==='block'?1:0,move)
  assert.equal(combatEventSounds(t.s.events,400,1,false,false,false,true).filter(e=>e.name==='hit-heavy'||e.name==='hit-light').length,0)
 }
})
test('Fresh taps keep crouch intent through recovery, held buttons cannot repeat or cancel the return',()=>{
 const t=setup()
 for(let i=0;i<160;i++)t.tick({hp:true})
 assert.equal(t.s.events.filter(e=>e.kind==='action'&&e.actor===0).length,1)
 t.tick();t.tick({lp:true})
 const duration=empressNormal('lp')!.ticks.reduce<number>((a,b)=>a+b,0)
 for(let i=0;i<90;i++){
  if(t.h.attack?.move==='lp'&&t.h.attack.frame===duration-3)t.tick({hp:true,down:true})
  else t.tick()
 }
 const emitted=t.s.events.filter(e=>e.kind==='action'&&e.actor===0)
 assert.equal(emitted.length,3);assert.equal(emitted.at(-1)?.move,'low-hp')
})
test('Real startup interruption removes the pending ground attack',()=>{
 for(const move of moves){
  const t=setup(1,1,42)
  // Opponent has already committed; its jab arrives before Empress contact.
  t.tick({}, {lp:true});t.tick();t.tick(input(move))
  for(let i=0;i<90;i++)t.tick()
  assert.ok(t.h.hp<t.h.maxHp);assert.equal(t.e.hp,180,move)
 }
})
test('Eighty distinct poses keep one scale, planted support offsets, safe bounds and measured contacts',()=>{
 const packed=JSON.parse(readFileSync('assets/animations/empress-normals-v1/packing.json','utf8'))
 for(const move of moves){const n=empressNormal(move)!,clip=packed[n.clip]
  assert.equal(clip.length,10);assert.equal(new Set(clip.map((p:any)=>p.sha256)).size,10)
  assert.equal(new Set(clip.map((p:any)=>p.scale)).size,1)
  for(const p of clip){assert.ok(p.bounds[0]>0&&p.bounds[1]>0&&p.bounds[2]<192&&p.bounds[3]<=169);assert.ok(Math.abs((p.supportX-p.sourceAnchor[0])*p.scale-p.supportOffset)<.001)}
  const t=setup(),m=moveFor(t.h,move);assert.equal(empressNormalFrame(n.ticks,m.startup),4);assert.equal(empressNormalFrame(n.ticks,m.startup+m.active),5)
  assert.equal(empressNormalArt.clips[n.clip].length,10)
 }
 assert.equal(empressNormalArt.decodedBytesBeforeMips,12*1024*1024)
 const alpha=JSON.parse(readFileSync('review/empress-normals-v1/crown-alpha.json','utf8'))
 assert.equal(alpha.length,10);for(const frame of alpha){assert.ok(Math.max(...frame.sourceAlpha)<16);assert.ok(Math.max(...frame.packedAlphaSamples)<16)}
})
