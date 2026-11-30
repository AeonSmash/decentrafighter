import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createCombat,stepCombat,NO_INPUT,attackBox,moveFor,type PilotInput,type PilotFighter} from '../vendor/ruwa/src/combat/runtime'
import contacts from '../vendor/ruwa/data/shared-kick-contacts.json'
import {DWARF_NORMALS,DWARF_EXPOSURES} from '../vendor/ruwa/src/combat/dwarf-kit'
import {configurePlayable,PlayableArt,playerCell,playerSheet} from '../src/playable-fighter'
import {createThroneDuel,stepThroneDuel,advanceThroneRunClock,advanceThroneDeadline,duelHero,duelRigger,duelEnemyVisible} from '../src/throne-duel'
import {dwarfPose,dwarfArt} from '../src/dwarf-fighter-art'
import {throwTransform} from '../src/paired-throw-art'
import {grappleLayers} from '../src/grapple-layers'
import {DuelFeedback,duelEffects,combatEventSounds} from '../src/duel-feedback'
import {updateFireReactions} from '../src/fire-reaction'
import {directWithThrows} from '../src/enemy-throws'
type Style=NonNullable<PilotFighter['grappleStyle']>
const styles:Style[]=['curtain-rigger','counterweight-rigger','midnight-marionette']
function fixture(gap=44,dir:1|-1=1,style:Style='curtain-rigger'){
 const s=createCombat([{id:0,character:'ember-dwarf',team:0,x:dir===1?110:250,hp:140},{id:2,character:'tendai',presentation:'training',team:1,x:(dir===1?110:250)+dir*gap,hp:240}],{width:360,comboSlowdown:0,inputBufferTicks:6})
 const [h,e]=s.fighters;configurePlayable(h,'ember-dwarf');e.grappleStyle=style;h.facing=dir;e.facing=-dir as 1|-1
 const tick=(input:Partial<PilotInput>={},enemy:Partial<PilotInput>={})=>stepCombat(s,{0:{...NO_INPUT,...input},2:{...NO_INPUT,...enemy}})
 return {s,h,e,tick}
}
test('live dwarf normals use their four measured contacts and ten-frame exposure budgets, mirrored',()=>{
 for(const dir of [1,-1] as const)for(const [button,n] of Object.entries(DWARF_NORMALS)){
  const {s,h,e,tick}=fixture(button==='hk'?85:44,dir);h.contextualControls=false
  tick({[button]:true});const seen=new Set<number>();let paused=false
  for(let i=0;i<90;i++){
   if(h.attack){const pose=dwarfPose(h);seen.add(pose.frame);const box=attackBox(h)
    if(box){assert.equal(pose.frame,4);assert.ok(Math.abs(box.x+box.width/2-(h.x+dir*(button==='hk'?contacts['dwarf-roundhouse'].x:n.x)))<.001)}
   }
   if(s.hitStop)paused=true;tick()
  }
  const hits=s.events.filter(e=>e.actor===0&&e.kind==='hit')
  assert.equal(hits.length,1,button);assert.equal(hits[0].damage,n.damage);assert.ok(paused);assert.equal(e.hp,240-n.damage)
  assert.equal(seen.size,10,button);assert.ok(Math.sign(e.x-h.x)===h.facing)
  const m=moveFor(h,button as keyof typeof DWARF_NORMALS)
  assert.equal(m.startup+m.active+m.recovery,DWARF_EXPOSURES[n.clip].reduce<number>((a,b)=>a+b,0))
 }
})
test('smoke is zero-damage, bounded daze with block/duck/range counters and non-repeating cooldown',()=>{
 for(const counter of ['none','guard','duck','far'] as const){
  const {s,h,e,tick}=fixture(counter==='far'?130:60);const response=counter==='guard'?{x:1}:counter==='duck'?{down:true}:{}
  tick({fireball:true},response)
  for(let i=0;i<110;i++)tick({fireball:true},response)
  assert.equal(e.hp,240);assert.equal(s.events.filter(e=>e.kind==='action'&&e.actor===0).length,1)
  const hits=s.events.filter(e=>e.kind==='hit'&&e.move==='dwarf-smoke')
  assert.equal(hits.length,counter==='none'?1:0,counter)
  if(counter==='none'){assert.equal(hits[0].damage,0);assert.equal(e.dazedTicks,0);assert.ok(e.smokeImmunity!>0)}
  tick();tick({fireball:true},response);assert.equal(s.events.filter(e=>e.kind==='action'&&e.actor===0).length,1);assert.ok(h.smokeCooldown!>0)
 }
})
test('Molotov releases from the authored hand and independently hits, blocks or bursts on the floor',()=>{
 for(const mode of ['hit','block','floor'] as const){
  const {s,h,e,tick}=fixture(mode==='floor'?230:150);const response=mode==='block'?{x:1}:{}
  tick({palm:true},response);let released=false,knock=false
  for(let i=0;i<140;i++){
   if(h.attack?.frame===37){const p=s.projectiles[0];assert.ok(p);assert.equal(dwarfPose(h).frame,6);assert.ok(Math.abs(p.x-h.x-45.74)<.01);released=true}
   if(e.knockdown)knock=true
   tick({},response)
  }
  assert.ok(released);assert.equal(s.events.filter(e=>e.kind==='hit'&&e.move==='dwarf-molotov').length,mode==='hit'?1:0)
  assert.equal(e.hp,mode==='hit'?218:240);assert.equal(knock,mode==='hit');assert.equal(s.projectiles.length,0)
  if(mode==='floor')assert.ok(s.events.some(e=>e.kind==='miss'&&e.move==='dwarf-molotov'&&e.y<10))
 }
})
test('dwarf collar/toss pairs work on every live enemy in both directions and recover facing the landing',()=>{
 for(const style of styles)for(const dir of [1,-1] as const){
  const {s,h,e,tick}=fixture(44,dir,style);tick({grab:true})
  for(let i=0;i<55&&!s.grab;i++)tick()
  assert.ok(s.grab?.clinch,style)
  const seen=new Set<number>()
  for(let i=0;i<32;i++){const p=dwarfPose(h);seen.add(p.frame);tick()}
  assert.equal(dwarfPose(h).frame,9);assert.equal(grappleLayers(h).length,5)
  tick({x:-dir});assert.ok(s.grab&&!s.grab.clinch)
  const throwFrames=new Set<number>();let maxY=0
  for(let i=0;i<100;i++){
   const p=dwarfPose(h);if(p.clip==='throw')throwFrames.add(p.frame)
   for(const actor of [h,e]){const t=throwTransform(s,actor);assert.ok(Number.isFinite(t.x)&&Number.isFinite(t.y));assert.ok(t.y>=0);maxY=Math.max(maxY,t.y)}
   tick()
  }
  assert.equal(throwFrames.size,10,`${style} ${dir}`);assert.ok(maxY>10);assert.equal(s.grab,null);assert.equal(e.grabbedBy,null)
  assert.equal(e.hp,220);assert.equal(s.events.filter(e=>e.kind==='hit'&&e.move==='throw-hp').length,1)
  assert.equal(Math.sign(e.x-h.x),-dir);assert.equal(h.facing,-dir);assert.equal(e.facing,dir)
 }
})
test('collar misses, duck, fresh escape, timeout and enemy escape windows cannot leave orphaned motion',()=>{
 for(const mode of ['far','duck','escape','timeout'] as const){
  const {s,h,e,tick}=fixture(mode==='far'?100:44)
  tick({grab:true},mode==='duck'?{down:true}:{})
  for(let i=0;i<230;i++)tick({},mode==='duck'?{down:true}:mode==='escape'&&s.grab?.interactive&&s.grab.interactive.idle>=14?{grab:true}:{})
  assert.equal(s.grab,null);assert.equal(e.grabbedBy,null);assert.equal(e.hp,240);assert.ok(!h.clinchMotion&&!e.clinchMotion)
 }
 for(const encounter of [1,2,3] as const){
  const d=createThroneDuel(false,'run',0,'ember-dwarf');d.encounter=encounter;d.phase='fighting';const {s,h,e,tick}=fixture();d.combat=s;tick({grab:true})
  for(let i=0;i<100;i++){const ai=directWithThrows(d,()=>({...NO_INPUT}));tick({},ai);if(s.grab?.interactive?.idle===25)assert.equal(ai.grab,false)}
  assert.ok(s.events.some(e=>e.kind==='grapple-break'&&e.actor===2));assert.equal(e.hp,240)
 }
})
test('dwarf receives all enemy throws/clinch strikes using only dwarf art; no profile leaks',()=>{
 for(const style of styles){
  const {s,h,e,tick}=fixture(44,1,style);e.specialBuffer={move:'throw-hp',remaining:2,facing:-1};const selector=new PlayableArt();let captured=false,landed=false
  for(let i=0;i<150;i++){
   tick();captured ||= h.grabbedBy!==null;landed ||= !!h.knockdown
   const pose=selector.sample(h,s.frame,!!s.hitStop)!,frame=playerCell(h,pose.clip,pose.frame)
   assert.ok(frame.sheet.startsWith('ember-dwarf-'));assert.ok(playerSheet(h,frame.sheet).startsWith('ember-dwarf-v1/'))
   const t=throwTransform(s,h);assert.ok(Number.isFinite(t.x)&&Number.isFinite(t.y))
  }
  assert.ok(captured&&landed);assert.equal(h.grabbedBy,null);assert.ok(h.hp<140)
 }
})
test('selection, health and deadline survive both underlings; Marionette remains hidden until its reveal',()=>{
 const d=createThroneDuel(false,'run',7,'ember-dwarf');assert.equal(d.phase,'countdown');advanceThroneRunClock(d,3)
 duelHero(d).hp=101
 for(let encounter=1;encounter<=2;encounter++){
  assert.equal(d.encounter,encounter);assert.notEqual(duelRigger(d).grappleStyle,'midnight-marionette')
  duelRigger(d).hp=0;stepThroneDuel(d,{...NO_INPUT})
  for(let i=0;i<90;i++)stepThroneDuel(d,{...NO_INPUT})
  assert.equal(duelHero(d).character,'ember-dwarf');assert.equal(duelHero(d).hp,101);assert.equal(duelHero(d).artRevision,undefined);assert.equal(d.elapsedSeconds,10)
 }
 assert.equal(d.phase,'reveal');assert.equal(duelEnemyVisible(d),false)
 for(let i=0;i<120;i++)stepThroneDuel(d,{...NO_INPUT})
 assert.equal(d.phase,'fighting');assert.equal(duelEnemyVisible(d),true)
 duelRigger(d).hp=0;stepThroneDuel(d,{...NO_INPUT});assert.equal(d.phase,'finisher')
 stepThroneDuel(d,{...NO_INPUT});stepThroneDuel(d,{...NO_INPUT,uppercut:true})
 assert.equal(duelHero(d).attack?.move,'dwarf-molotov');assert.equal(d.finale?.cast,true)
 advanceThroneDeadline(d,14);assert.equal(d.phase,'victory');assert.equal(d.hype.pips,0)
 const timed=createThroneDuel(true,'run',0,'ember-dwarf');advanceThroneRunClock(timed,292);assert.equal(timed.phase,'defeat');assert.equal(duelHero(timed).hp,0)
})
test('real Molotov receipts drive round bursts, body fire and dwarf Ogg feedback with identical native sheets',()=>{
 const d=createThroneDuel(true,'run',0,'ember-dwarf');d.phase='fighting';const f=fixture(150);d.combat=f.s;f.tick({palm:true})
 const feedback=new DuelFeedback();let burned=false,burst=false,sound=false
 for(let i=0;i<110;i++){f.tick();updateFireReactions(d,!!f.s.hitStop);burned ||= !!d.burns?.length;burst ||= duelEffects(d).some(e=>e.tile!==undefined&&e.tile>=4&&e.tile<8);sound ||= feedback.update(d).some(e=>e.name==='fire-bottle-burst')}
 assert.ok(burned&&burst&&sound)
 for(let i=0;i<9;i++)assert.deepEqual(readFileSync(`public/art/ember-dwarf-v1/ember-dwarf-${i}.png`),readFileSync(`scene/assets/art/ember-dwarf-v1/ember-dwarf-${i}.png`))
 assert.equal(combatEventSounds([{id:1,frame:1,kind:'hit',actor:0,target:2,move:'hp',x:100,y:50}],360,1,true)[0].name,'dwarf-heavy')
})
