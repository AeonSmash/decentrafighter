import test from 'node:test'
import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {createHash} from 'node:crypto'
import {createThroneDuel,stepThroneDuel,duelHero,duelRigger,pauseThroneDuel} from '../src/throne-duel'
import {DuelFeedback,actionSound,duelEffects,duelAudioFile,SOUND_NAMES} from '../src/duel-feedback'
import {MOVES,NO_INPUT,attackBox} from '../vendor/ruwa/src/combat/runtime'
import {riggerPose,stationSetback} from '../src/duel-presentation'
import {blockoutGeometry,DEFAULT_BLOCKOUT,stagePosition} from '../src/blockout'
import {probeDuel} from '../tools/probe-duel'

test('repeated lows no longer lock the opponent; reading recovery wins with earned combos',()=>{
 const spam=probeDuel('low-spam'),counter=probeDuel('read-and-counter')
 assert.ok(spam.hp<40&&spam.blocks>0&&spam.enemyActions>10,'repetition cannot lock the enemy; it takes heavy punishment')
 assert.ok(spam.seconds>counter.seconds&&spam.hp<counter.hp)
 assert.equal(counter.phase,'victory');assert.equal(counter.bestCombo,3);assert.ok(counter.punishes>3)
 assert.ok(counter.hp>70);assert.ok(counter.seconds<90)
})
test('audio follows accepted actions once, stops on pause, and covers all current moves',()=>{
 for(const move of Object.keys(MOVES) as (keyof typeof MOVES)[])assert.ok(SOUND_NAMES.includes(actionSound(move)))
 const d=createThroneDuel(),feedback=new DuelFeedback();feedback.update(d)
 let swings=0
 for(let i=0;i<60;i++){
  stepThroneDuel(d,{...NO_INPUT,lp:true})
  swings+=feedback.update(d).filter(c=>c.name==='punch-light').length
  assert.deepEqual(feedback.update(d),[])
 }
 assert.equal(swings,1)
 pauseThroneDuel(d,true);assert.deepEqual(feedback.update(d),[])
})
test('retry skips the long entrance and clears feedback/combat state',()=>{
 const d=createThroneDuel(true);for(let i=0;i<30;i++)stepThroneDuel(d,{...NO_INPUT})
 assert.equal(d.phase,'fighting');assert.equal(d.combat.inputBufferTicks,6)
 assert.equal(duelHero(d).hp,140);assert.equal(d.bestCombo,0);assert.equal(d.punishes,0)
})
test('guard and windups have distinct poses; contacts stay aligned in both directions',()=>{
 const d=createThroneDuel(),f=duelRigger(d),rest=riggerPose(d)
 f.guarding=true;assert.notDeepEqual(riggerPose(d),rest);f.guarding=false
 const tells=[]
 for(const move of ['jab','sweep','lunge'] as const){d.director.stage='tell';d.director.move=move;tells.push(JSON.stringify(riggerPose(d)))}
 assert.equal(new Set(tells).size,3)
 d.director.stage='attack'
 for(const facing of [-1,1] as const)for(const move of ['lp','low-hk','palm-hp'] as const){
  f.facing=facing;f.attack={move,frame:MOVES[move].startup,connected:false,confirmed:false,facing,missed:false}
  const pose=riggerPose(d),box=attackBox(f)!,tip=pose.find(p=>p.name===(move==='low-hk'?'Leading leg tip':'Striking arm tip'))!
  assert.ok(Math.hypot(tip.p[0]-(facing>0?box.x+box.width-f.x:box.x-f.x),tip.p[1]-(box.y+box.height/2-f.y))<.05)
  for(const p of pose)assert.ok([...p.p,...p.s,...(p.rotation??[])].every(Number.isFinite))
 }
})
test('contact effects expire after the terminal freeze',()=>{
 const d=createThroneDuel();d.combat.events.push({id:1,frame:0,kind:'hit',actor:0,target:2,move:'hp',damage:14,x:100,y:60})
 assert.equal(duelEffects(d).length,4);d.finishTicks=12;assert.equal(duelEffects(d).length,0)
})
test('inactive station geometry sits behind the fighting plane during a duel',()=>{
 const z=stagePosition(DEFAULT_BLOCKOUT)[2]
 for(const b of blockoutGeometry(DEFAULT_BLOCKOUT))if(stationSetback(b.name,DEFAULT_BLOCKOUT)){
  assert.ok(b.p[2]+stationSetback(b.name,DEFAULT_BLOCKOUT)-b.s[2]/2>z)
 }
 assert.equal(stationSetback('Audience platform',DEFAULT_BLOCKOUT),0)
})
test('all sound assets are valid bounded mono audio and identical in both editions',()=>{
 const receipt=JSON.parse(readFileSync('assets/audio/duel-provenance.json','utf8'))
 assert.equal(receipt.sounds.length,SOUND_NAMES.length)
 for(const entry of receipt.sounds){
  const data=readFileSync(`public/audio/duel/${duelAudioFile(entry.name)}`)
  assert.deepEqual(data,readFileSync(`scene/assets/audio/duel/${duelAudioFile(entry.name)}`))
  assert.equal(createHash('sha256').update(data).digest('hex'),entry.sha256)
  if(entry.format==='ogg-vorbis'){assert.equal(data.toString('ascii',0,4),'OggS');continue}
  assert.equal(data.toString('ascii',0,4),'RIFF');assert.equal(data.readUInt16LE(22),1);assert.equal(data.readUInt32LE(24),32000)
  assert.equal(createHash('sha256').update(data).digest('hex'),entry.sha256)
  let peak=0;for(let i=44;i<data.length;i+=2)peak=Math.max(peak,Math.abs(data.readInt16LE(i)))
  assert.ok(peak>1000&&peak<32760)
 }
 const opening=receipt.sounds.filter((s:{name:string})=>s.name.startsWith('countdown-')||s.name==='fight-start')
 const openingBytes=opening.reduce((sum:number,s:{bytes:number})=>sum+s.bytes,0)
 assert.equal(opening.length,receipt.spokenCountdown?4:2);assert.ok(openingBytes<256000)
 const speechBytes=receipt.sounds.filter((s:{name:string})=>s.name.startsWith('taunt-')).reduce((sum:number,s:{bytes:number})=>sum+s.bytes,0)
 // Owner's eight selected Ogg contact variants add at most 256KB to the baseline.
 const selected=receipt.sounds.filter((s:{name:string})=>s.name.startsWith('tendai-hit-')).reduce((sum:number,s:{bytes:number})=>sum+s.bytes,0)
 assert.ok(selected<=256000)
 assert.ok(receipt.totalBytesPerEdition-openingBytes-speechBytes-selected<768000)
 assert.ok(receipt.totalBytesPerEdition-selected<1536000) // baseline World audio; wearable acceptance remains separate
})
