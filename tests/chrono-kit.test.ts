import test from 'node:test'
import assert from 'node:assert/strict'
import {createCombat,stepCombat,NO_INPUT,attackBox,type PilotInput} from '../vendor/ruwa/src/combat/runtime'
import {twinCue} from '../vendor/ruwa/src/combat/twin-tempest'
function setup(dir:1|-1=1,gap=56){
 const s=createCombat([{id:0,character:'tendai',x:250},{id:2,character:'tendai',presentation:'training',x:250+gap*dir}],{width:600,comboSlowdown:0})
 const [a,b]=s.fighters;a.chronoStyle=true;a.grappleStyle='chrono-t';a.contextualControls=true;a.facing=dir;b.facing=-dir as 1|-1;b.grappleStyle='curtain-rigger';b.hp=b.maxHp=250
 const tick=(i:Partial<PilotInput>={},j:Partial<PilotInput>={})=>stepCombat(s,{0:{...NO_INPUT,...i},2:{...NO_INPUT,...j}})
 return {s,a,b,tick}
}
test('Chrono direction priority and per-special cooldowns preserve fresh presses in both facings',()=>{
 for(const d of [1,-1] as const)for(const [input,move] of [
  [{uppercut:true,down:true,x:-d},'chrono-meteor'],[{uppercut:true,x:d},'chrono-warp'],[{uppercut:true,x:-d},'chrono-stop'],[{uppercut:true},'chrono-chain'],[{fireball:true},'chrono-swarm']
 ] as const){const t=setup(d);t.tick(input);assert.equal(t.a.attack?.move,move);assert.ok(t.a.chronoCooldowns?.[move]!>0)}
 const t=setup();for(let i=0;i<500;i++)t.tick({fireball:true});assert.equal(t.s.events.filter(e=>e.kind==='action'&&e.move==='chrono-swarm').length,1)
})
test('Warp crosses behind a snapshot, announces before contact and stays within walls',()=>{
 for(const d of [1,-1] as const){const t=setup(d,90);t.tick({uppercut:true,x:d});const old=t.a.x;for(let i=0;i<17;i++)t.tick();assert.equal(t.a.x,old);t.tick();assert.equal(t.a.facing,-d);assert.ok((t.a.x-t.b.x)*d>0);assert.equal(attackBox(t.a),null)
 for(let i=0;i<80;i++)t.tick();assert.equal(t.s.events.filter(e=>e.kind==='hit'&&e.move==='chrono-warp').length,1);assert.ok(t.a.x>=20&&t.a.x<=580)}
 const wall=setup();wall.b.x=578;wall.tick({uppercut:true,x:1});for(let i=0;i<90;i++)wall.tick();assert.ok(wall.a.x>=20&&wall.a.x<=580);assert.ok(Math.abs(wall.a.x-wall.b.x)>=40)
})
test('Time stop freezes pose and position, deals zero damage, releases on damage and expires',()=>{
 const t=setup(1,60);t.tick({uppercut:true,x:-1});for(let i=0;i<50&&!t.b.timeFrozen;i++)t.tick()
 assert.equal(t.b.timeFrozen,72);assert.equal(t.b.hp,250);const pos={x:t.b.x,y:t.b.y};for(let i=0;i<30;i++){t.tick({}, {x:-1,hp:true});assert.deepEqual({x:t.b.x,y:t.b.y},pos);assert.equal(attackBox(t.b),null)}
 while(t.a.attack)t.tick();t.tick({hp:true});for(let i=0;i<30&&t.b.hp===250;i++)t.tick();assert.ok(t.b.hp<250);assert.equal(t.b.timeFrozen,undefined)
 const expire=setup();expire.tick({uppercut:true,x:-1});for(let i=0;i<150;i++)expire.tick();assert.ok(!expire.b.timeFrozen);assert.ok(expire.b.timeImmunity!>0)
})
test('Guard, crouch, air and range counter time stop; interruption stops a cast',()=>{
 for(const mode of ['guard','crouch','air','range','interrupt'] as const){const t=setup(1,mode==='range'?180:56);if(mode==='air'){t.b.y=180;t.b.vy=500}
 for(let i=0;i<90;i++)t.tick(i===0?{uppercut:true,x:-1}:{},mode==='guard'?{x:1}:mode==='crouch'?{down:true}:mode==='interrupt'&&i===1?{lp:true}:{})
 assert.ok(!t.s.events.some(e=>e.kind==='hit'&&e.move==='chrono-stop'),mode)}
})
test('Meteor grows with finite lifetime; real impact launches and cannot hit twice',()=>{
 const t=setup(1,150);t.tick({uppercut:true,down:true});let small=Infinity,large=0;for(let i=0;i<200;i++){t.tick();for(const p of t.s.projectiles){small=Math.min(small,p.width);large=Math.max(large,p.width)}}
 assert.ok(large>small);assert.equal(t.s.events.filter(e=>e.kind==='hit'&&e.move==='chrono-meteor').length,1);assert.ok(t.s.events.some(e=>e.kind==='knockdown'));assert.equal(t.s.projectiles.length,0)
})
test('Mural swarm has three distinct receipts only after a clean opener',()=>{
 for(const mode of ['hit','block','miss'] as const){const t=setup(1,mode==='miss'?180:86);for(let i=0;i<140;i++)t.tick(i===0?{fireball:true}:{},mode==='block'?{x:1}:{})
 assert.equal(t.s.events.filter(e=>e.kind==='hit'&&e.move==='chrono-swarm').length,mode==='hit'?3:0,mode)}
})
test('Chrono twelve-hit Space chain, late cue taps, missed cue and escape all clean up',()=>{
 for(const d of [1,-1] as const)for(const mode of ['complete','miss','escape'] as const){const t=setup(d,56);let escaped=false
 for(let i=0;i<1300;i++){const p=t.s.twinPair,c=p?twinCue(p):null;const tap=i===0||mode==='complete'&&!!c?.open&&!t.s.hitStop&&!t.a.previous.uppercut&&!p?.pending;const escape=mode==='escape'&&p?.stage==='wait'&&p.t>=10&&!escaped;if(escape)escaped=true;t.tick({uppercut:tap},{grab:escape})}
 const hits=t.s.events.filter(e=>e.kind==='hit'&&e.move==='chrono-chain');assert.equal(hits.length,mode==='complete'?12:1);assert.equal(t.s.twinPair,undefined);assert.equal(t.b.grabbedBy,null);assert.equal(t.a.attack,null);assert.equal(t.a.facing,d)
 }
})
