import test from 'node:test'
import assert from 'node:assert/strict'
import {createThroneDuel,stepThroneDuel,pauseThroneDuel,duelHero,duelRigger,victoryProgress} from '../src/throne-duel'
import {NO_INPUT,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {FightClock} from '../src/encounter'
import {riggerPose,duelPosition,duelScale,maskShift} from '../src/duel-presentation'
import {DEFAULT_BLOCKOUT} from '../src/blockout'
const step=(d:ReturnType<typeof createThroneDuel>,input:Partial<PilotInput>={})=>stepThroneDuel(d,{...NO_INPUT,...input})
function close(){const d=createThroneDuel();d.phase='fighting';duelHero(d).x=140;duelRigger(d).x=180;d.director={stage:'guard',ticks:100,turn:0,aim:-1,move:'jab'};return d}
test('only Tendai and one rigger fight; arrival remains responsive',()=>{
 const d=createThroneDuel();assert.equal(d.combat.fighters.length,2);assert.deepEqual(d.combat.fighters.map(f=>f.id),[0,2])
 const x=duelHero(d).x,ex=duelRigger(d).x
 for(let i=0;i<30;i++)step(d,{x:1})
 assert.ok(duelHero(d).x>x);assert.ok(duelRigger(d).x<ex)
 assert.ok(!d.combat.events.some(e=>e.actor===2&&e.kind==='action'))
})
test('rigger chooses normals and warned specials across close, middle and far ranges',()=>{
 const d=close();duelHero(d).hp=10000;const moves=new Set(),tells=new Set()
 for(const gap of [45,105,180])for(let choice=0;choice<12;choice++){
  duelHero(d).x=40;duelRigger(d).x=40+gap;d.specialCooldown=0
  d.director={stage:'guard',ticks:0,turn:choice,aim:-1,move:'jab'}
  for(let i=0;i<220;i++){if(d.director.stage==='tell')tells.add(d.director.move);step(d);for(const e of d.combat.events)if(e.kind==='action'&&e.actor===2)moves.add(e.move)}
 }
 assert.deepEqual([...tells].sort(),['double-pull','jab','lunge','sweep','thread-shot']);assert.deepEqual([...moves].sort(),['fireball-lp','low-hk','lp','palm-hp'])
})

test('close blocked heavy is punished; holding attack does not repeat',()=>{
 const d=close();step(d,{hp:true});for(let i=0;i<90;i++)step(d,{hp:true})
 assert.ok(d.combat.events.some(e=>e.kind==='block'&&e.actor===0))
 assert.ok(d.combat.events.some(e=>e.kind==='hit'&&e.actor===2&&e.move==='lp'))
 assert.equal(d.combat.events.filter(e=>e.kind==='action'&&e.actor===0).length,1)
})
test('a crouched low beats a committed high guard and a late hit rewards a punish',()=>{
 const d=close();step(d,{down:true,lk:true});for(let i=0;i<30;i++)step(d)
 assert.ok(duelRigger(d).hp<180)
 const p=close();duelRigger(p).attack={move:'hk',frame:19,connected:false,confirmed:false,facing:-1,missed:false}
 step(p,{lp:true});for(let i=0;i<25;i++)step(p);assert.ok(p.punishes>0)
})
test('crossing behind a committed tell avoids homing; lunge has finite travel',()=>{
 const d=close();d.director={stage:'tell',ticks:0,turn:2,aim:-1,move:'lunge'};duelHero(d).x=260;step(d)
 assert.equal(d.director.stage,'recover');assert.equal(duelRigger(d).attack,null)
})
test('pause clears held inputs; victory freezes combat and cracks only the mask',()=>{
 const d=close();step(d,{lp:true});pauseThroneDuel(d,true);const before=JSON.stringify(d.combat);for(let i=0;i<60;i++)step(d,{hk:true});assert.equal(JSON.stringify(d.combat),before)
 pauseThroneDuel(d,false);duelRigger(d).hp=0;step(d);assert.equal(d.phase,'victory');const frame=d.combat.frame
 for(let i=0;i<180;i++)step(d,{hk:true});assert.equal(d.combat.frame,frame);assert.equal(victoryProgress(d),1)
 assert.ok(maskShift('Closed mask half',230,DEFAULT_BLOCKOUT,d)<0);assert.equal(maskShift('Opaque rear curtain',256,DEFAULT_BLOCKOUT,d),0)
})
test('defeat stops damage and restart creates a clean encounter',()=>{
 const d=close();duelHero(d).hp=0;step(d);assert.equal(d.phase,'defeat');const hp=duelRigger(d).hp;for(let i=0;i<120;i++)step(d,{hk:true});assert.equal(duelRigger(d).hp,hp)
 const fresh=createThroneDuel();assert.equal(fresh.phase,'arrival');assert.equal(fresh.combat.events.length,0);assert.equal(duelHero(fresh).hp,140)
})
test('render cadence does not change duel outcome and poses stay finite',()=>{
 const outcomes=[]
 for(const hz of [30,60,144]){const d=createThroneDuel(),clock=new FightClock();for(let i=0;i<hz*8;i++)clock.advance(1/hz,()=>step(d));outcomes.push(JSON.stringify(d));for(const p of riggerPose(d))assert.ok([...p.p,...p.s,...(p.rotation??[])].every(Number.isFinite))}
 assert.equal(outcomes[0],outcomes[1]);assert.equal(outcomes[1],outcomes[2])
 const s=duelScale(DEFAULT_BLOCKOUT),left=duelPosition(DEFAULT_BLOCKOUT,20),right=duelPosition(DEFAULT_BLOCKOUT,340)
 assert.equal(s,60/112);assert.ok(left[0]>136&&right[0]<376)
})
