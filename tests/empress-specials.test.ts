import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT,type PilotInput,attackBox,MOVES} from '../vendor/ruwa/src/combat/runtime'
import {EmpressLive,empressChainCue} from '../src/empress-live'
import {empressSpecialPose} from '../vendor/ruwa/src/combat/empress-specials'
function setup(dir:1|-1=1,enemy:1|2|3=1,gap=52){
 const d=createThroneDuel(true,'run',0,'empress-trash'),s=d.combat,[h,e]=s.fighters;s.comboSlowdown=0;s.width=360;d.phase='fighting';d.encounter=enemy
 h.x=dir===1?110:250;h.facing=dir;e.x=h.x+dir*gap;e.facing=-dir as 1|-1;e.hp=e.maxHp=180;e.grappleStyle=(['curtain-rigger','counterweight-rigger','midnight-marionette'] as const)[enemy-1]
 const art=new EmpressLive();art.sample(d)
 const tick=(i:Partial<PilotInput>={},j:Partial<PilotInput>={})=>{stepCombat(s,{[h.id]:{...NO_INPUT,...i},[e.id]:{...NO_INPUT,...j}});return art.sample(d)!}
 return {d,s,h,e,art,tick}
}
test('Empress directionals: 10 poses, measured fist contact, one paused recoil, all cast/facings',()=>{
 for(const move of ['rainbow-riot','glitch-queen'] as const)for(const dir of [1,-1] as const)for(const enemy of [1,2,3] as const){
  const t=setup(dir,enemy),poses=new Set<number>();let previous:any,impact=false
  for(let i=0;i<150;i++){
   const frozen=t.s.hitStop>0,a=t.h.attack,v=t.tick({fireball:i===0||move==='glitch-queen'&&a?.frame===14,x:i===0?dir*(move==='rainbow-riot'?1:-1):0})
   if(frozen)assert.deepEqual(v,previous);previous=structuredClone(v)
   if(t.h.attack?.move===move)poses.add(empressSpecialPose(move,t.h.attack.frame))
   if(t.s.hitStop&&!frozen){assert.equal(t.s.hitStop,move==='rainbow-riot'?12:14);assert.equal(t.e.impact?.age,0);assert.equal(t.h.attack&&empressSpecialPose(move,t.h.attack.frame),4);const b=attackBox(t.h)!;assert.ok(Math.abs(b.x+b.width/2-(v.hero.x+dir*(move==='rainbow-riot'?27.02:30.47)))<.1);impact=true}
  }
  assert.equal(poses.size,10);assert.ok(impact);assert.equal(t.e.hp,move==='rainbow-riot'?164:160)
  assert.equal(t.s.events.filter(e=>e.kind==='hit').length,1);assert.equal(previous.extras.length,0);assert.equal(t.h.attack,null)
 }
})
test('Empress directionals respect block, miss, startup interruption and cooldown',()=>{
 for(const move of ['rainbow-riot','glitch-queen'] as const)for(const response of ['block','miss','interrupt'] as const){
  const t=setup(1,1,response==='miss'?170:response==='interrupt'?42:52)
  t.e.stationaryGuard=response==='block'
  if(response==='interrupt')t.e.attack={move:'lp',frame:MOVES.lp.startup-1,facing:-1,confirmed:false,connected:false,missed:false,hitTargets:[]}
  for(let i=0;i<130;i++){const a=t.h.attack;t.tick({fireball:i===0||move==='glitch-queen'&&a?.frame===14,x:i===0?(move==='rainbow-riot'?1:-1):0},response==='block'?{x:1}:response==='interrupt'&&i===0?{lp:true}:{})}
  const hits=t.s.events.filter(e=>e.kind==='hit'&&e.actor===0);assert.equal(hits.length,0,response)
  if(response==='block')assert.equal(t.s.events.filter(e=>e.kind==='block').length,1)
  if(response==='interrupt')assert.ok(t.h.hp<t.h.maxHp)
  t.tick({x:move==='rainbow-riot'?1:-1,fireball:true});assert.equal(t.h.attack,null)
 }
})
test('Glitch Queen requires a fresh counter tap during its window; late, early or held taps fail',()=>{
 for(const mode of ['held','early','late','none'] as const){const t=setup();let sawCue=false
  for(let i=0;i<120;i++){const a=t.h.attack;t.tick({x:i===0?-1:0,fireball:i===0||mode==='held'||mode==='early'&&a?.frame===7||mode==='late'&&a?.frame===25});sawCue||=!!empressChainCue(t.d)?.open}
  assert.ok(sawCue);assert.equal(t.e.hp,180);assert.equal(t.h.attack,null);assert.equal(t.h.invulnerable,0)
 }
})
test('Empress input priority retains crouch summon, neutral chain and stops at walls',()=>{
 const low=setup();low.tick({x:-1,down:true,uppercut:true});assert.equal(low.h.attack?.move,'raccoon-royalty')
 const neutral=setup();neutral.tick({uppercut:true});assert.equal(neutral.h.attack?.move,'black-heart')
 // A complete short direction/Space tap may release before the fixed tick.
 for(const [x,down,move] of [[1,false,'rainbow-riot'],[-1,false,'glitch-queen'],[1,true,'raccoon-royalty']] as const){const t=setup();t.tick(down?{uppercut:true,intents:{uppercut:{x,down}}}:{fireball:true,intents:{fireball:{x,down}}});assert.equal(t.h.attack?.move,move)}
 for(const dir of [1,-1] as const){const t=setup(dir);t.h.x=dir===1?18:342;t.e.x=t.h.x+dir*80
  for(let i=0;i<100;i++){t.tick({fireball:i===0,x:i===0?-dir:0});assert.ok(t.h.x>=18&&t.h.x<=342)}
 }
})

test('Glitch Queen dodge protects only seven action ticks; its counter stance is vulnerable',()=>{
 const t=setup(1,1,170),protectedFrames:number[]=[]
 for(let i=0;i<60;i++){t.tick({fireball:i===0,x:i===0?-1:0});if(t.h.invulnerable)protectedFrames.push(t.h.attack!.frame)}
 assert.deepEqual(protectedFrames,[3,4,5,6,7,8,9])
})
test('Empress special atlas has twenty unique source drawings, byte-identical native copy',()=>{
 const p=JSON.parse(readFileSync('assets/animations/empress-specials-v1/packing.json','utf8'))
 for(const records of Object.values(p) as any[]){assert.equal(records.length,10);assert.equal(new Set(records.map((v:any)=>v.sha256)).size,10);assert.equal(new Set(records.map((v:any)=>v.scale)).size,1)}
 assert.deepEqual(readFileSync('public/art/empress-specials-v1/specials.png'),readFileSync('scene/assets/art/empress-specials-v1/specials.png'))
})
