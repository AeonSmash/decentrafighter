import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT,attackBox,grounded,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {EMPRESS_AIR_NORMALS,empressAirNormal,type EmpressAirNormal} from '../vendor/ruwa/src/combat/empress-kit'
import {EmpressMovementPresentation,empressMovementArt} from '../src/empress-movement'
import {combatEventSounds} from '../src/duel-feedback'
function setup(dir:1|-1=1,enemy:1|2|3=1,gap=50){
 const d=createThroneDuel(true,'run'),s=d.combat,[h,e]=s.fighters;d.phase='fighting';d.encounter=enemy;s.comboSlowdown=0;s.width=400
 h.empressStyle=true;h.artProfile=undefined;h.artRevision=undefined;h.grappleStyle=undefined;h.contextualControls=false
 h.x=dir===1?140:260;h.facing=dir;e.x=h.x+dir*gap;e.facing=-dir as 1|-1;e.hp=e.maxHp=180
 e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[enemy-1]
 const art=new EmpressMovementPresentation();art.sample(s,h)
 const tick=(input:Partial<PilotInput>={},enemy:Partial<PilotInput>={})=>{const frozen=s.hitStop>0;stepCombat(s,{[h.id]:{...NO_INPUT,...input},[e.id]:{...NO_INPUT,...enemy}});return {pose:art.sample(s,h,frozen),frozen}}
 return {s,h,e,art,tick}
}
test('Walking responds immediately, stops on release and poses follow real travel in both facings',()=>{
 for(const dir of [1,-1] as const){const t=setup(dir,1,180),x=t.h.x,poses=new Set<number>()
  for(let i=0;i<15;i++){const r=t.tick({x:dir});assert.equal(r.pose?.clip,'walk');poses.add(r.pose!.pose)}
  assert.ok((t.h.x-x)*dir>40);assert.ok(poses.size>=7)
  const stop=t.h.x;t.tick();assert.equal(t.h.x,stop)
  t.tick({x:-dir});assert.ok((t.h.x-stop)*dir<0)
 }
})
test('Fresh jump follows a bounded arc, cannot bunny-hop on hold and lands through three recovery poses',()=>{
 const t=setup(),poses=new Set<number>();let max=0
 for(let i=0;i<100;i++){const r=t.tick({jump:true});if(r.pose?.clip==='jump')poses.add(r.pose.pose);max=Math.max(max,t.h.y)}
 assert.ok(max>75&&max<90);assert.ok(grounded(t.h));assert.equal(t.s.events.filter(e=>e.kind==='jump').length,1)
 assert.ok(poses.has(4)&&poses.has(7)&&poses.has(8)&&poses.has(9))
 assert.equal(combatEventSounds(t.s.events,400,1,false,false,false,true).filter(s=>s.name==='jump').length,1)
 assert.equal(combatEventSounds(t.s.events,400,1,false,false,false,true).filter(s=>s.name==='land').length,1)
})
test('All four aerial contacts use measured fifth poses, single receipts, real guard and hitstop across the cast',()=>{
 const delays:Record<EmpressAirNormal,number>={'air-lp':26,'air-hp':22,'air-lk':1,'air-hk':1}
 for(const dir of [1,-1] as const)for(const enemy of [1,2,3] as const)for(const move of Object.keys(EMPRESS_AIR_NORMALS) as EmpressAirNormal[])for(const mode of ['hit','block','crouch-block','miss'] as const){
  const t=setup(dir,enemy,mode==='miss'?160:50),n=empressAirNormal(move)!,button=move.replace('air-','') as 'lp';t.e.stationaryGuard=mode.includes('block')
  let checked=false,previous=t.art.sample(t.s,t.h)
  for(let i=0;i<120;i++){
   const r=t.tick({jump:i===0,[button]:i===(mode==='crouch-block'?({'air-lp':30,'air-hp':26,'air-lk':26,'air-hk':24} as const)[move]:delays[move])},mode.includes('block')?{x:dir,down:mode==='crouch-block'}:{})
   if(r.frozen)assert.deepEqual(r.pose,previous);previous=r.pose
   const event=t.s.events.find(e=>(e.kind==='hit'||e.kind==='block')&&e.actor===0)
   if(event&&!checked){checked=true;assert.equal(r.pose?.clip,n.clip);assert.equal(r.pose?.pose,4);assert.ok(t.s.hitStop>0)
    const b=attackBox(t.h)!;assert.ok(b);assert.ok(Math.abs((b.x+b.width/2)-(t.h.x+dir*n.x))<.01)
    assert.equal(event.kind,mode==='block'?'block':'hit')
   }
  }
  assert.equal(checked,mode!=='miss'&&!(mode==='crouch-block'&&move==='air-lp'),`${dir} ${enemy} ${move} ${mode}`)
  assert.equal(t.s.events.filter(e=>e.kind==='action'&&e.actor===0).length,1)
  assert.ok(grounded(t.h));assert.equal(t.h.attack,null)
 }
})
test('Only one aerial strike per jump; a fresh input cannot cancel into an unearned second air attack',()=>{
 const t=setup(1,1,160)
 for(let i=0;i<70;i++)t.tick({jump:i===0,lp:i===0,hk:i===25})
 assert.equal(t.s.events.filter(e=>e.kind==='action'&&e.move?.startsWith('air-')).length,1)
})
test('Real high/low defense, immediate recoil, falling and all ten getup drawings honor hitstop',()=>{
 for(const dir of [1,-1] as const)for(const drill of ['high','low','body','sweep','ko'] as const){
  const t=setup(dir);t.h.stationaryGuard=true;if(drill==='ko')t.h.hp=1
  const poses=new Set<number>();let checked=false,previous=t.art.sample(t.s,t.h)
  for(let i=0;i<180;i++){
   const block=drill==='high'||drill==='low'
   const r=t.tick(block?{x:-dir,down:drill==='low'}:{},i===0?drill==='high'?{hp:true}:drill==='low'?{lk:true,down:true}:drill==='body'?{lp:true}:{hk:true,down:true}:{})
   if(r.frozen)assert.deepEqual(r.pose,previous);previous=r.pose
   if(r.pose?.clip==='getup')poses.add(r.pose.pose)
   const ev=t.s.events.find(e=>e.kind===(block?'block':'hit')&&e.target===0)
   if(ev&&!checked){checked=true;assert.ok(t.s.hitStop);assert.equal(t.h.impact?.age,0);assert.ok(r.pose)
    assert.equal(r.pose.clip,block?drill==='low'?'crouch-guard':'guard':drill==='body'?'hurt-body':'knockdown')
   }
  }
  assert.ok(checked,`${dir} ${drill}`)
  if(drill==='sweep'){assert.equal(poses.size,10);assert.equal(t.h.reaction,undefined);assert.ok(t.h.hp>0)}
  if(drill==='ko'){assert.equal(poses.size,0);assert.equal(t.h.hp,0);assert.equal(previous?.clip,'knockdown');assert.equal(previous?.pose,9)}
 }
})
test('120 distinct original drawings retain uniform per-sheet anatomy scale and safe atlas bounds',()=>{
 const packed=JSON.parse(readFileSync('assets/animations/empress-movement-v1/packing.json','utf8'))
 assert.equal(Object.keys(packed).length,12)
 for(const frames of Object.values(packed) as any[][]){assert.equal(frames.length,10);assert.equal(new Set(frames.map(f=>f.sha256)).size,10);assert.equal(new Set(frames.map(f=>f.scale)).size,1)
  for(const f of frames)assert.ok(f.bounds[0]>0&&f.bounds[1]>0&&f.bounds[2]<192&&f.bounds[3]<192)
 }
 assert.equal(empressMovementArt.sheets.length,6)
})
