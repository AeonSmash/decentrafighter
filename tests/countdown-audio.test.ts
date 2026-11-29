import test from 'node:test'
import assert from 'node:assert/strict'
import {OpeningFeedback,DuelFeedback} from '../src/duel-feedback'
import {createThroneDuel,advanceThroneRunClock,pauseThroneDuel,countdownCue} from '../src/throne-duel'

test('one beat per image, then exactly one FIGHT cue on the combat-unlock frame at any render rate',()=>{
 for(const hz of [30,60,144]){
  const d=createThroneDuel(false,'run'),audio=new OpeningFeedback(),events:{time:number;name:string}[]=[]
  for(let i=0;i<hz*5;i++){
   const released=advanceThroneRunClock(d,i/hz),sounds=audio.update(d)
   for(const s of sounds)events.push({time:i/hz,name:s.name})
   if(released){assert.equal(countdownCue(d),'fight');assert.equal(d.elapsedSeconds,3);assert.equal(sounds[0].name,'fight-start')}
   assert.deepEqual(audio.update(d),[]) // another render/sample cannot double-trigger
  }
  assert.deepEqual(events,[{time:0,name:'countdown-three'},{time:1,name:'countdown-two'},{time:2,name:'countdown-one'},{time:3,name:'fight-start'}])
 }
})

test('mute/pause consume cues silently and retry gets a fresh sequence; legacy ready never doubles FIGHT',()=>{
 const d=createThroneDuel(false,'run'),a=new OpeningFeedback(),feedback=new DuelFeedback()
 assert.deepEqual(a.update(d,false),[]);assert.deepEqual(a.update(d,true),[])
 assert.ok(!feedback.update(d).some(s=>s.name==='ready'))
 advanceThroneRunClock(d,1);pauseThroneDuel(d,true);assert.deepEqual(a.update(d),[])
 pauseThroneDuel(d,false);assert.deepEqual(a.update(d),[])
 advanceThroneRunClock(d,2);assert.equal(a.update(d)[0].name,'countdown-one')
 advanceThroneRunClock(d,3);assert.equal(a.update(d)[0].name,'fight-start')
 assert.ok(!feedback.update(d).some(s=>s.name==='ready'))
 assert.ok(!new DuelFeedback().update(d).some(s=>s.name==='ready')) // native first combat sample
 const retry=createThroneDuel(true,'run');assert.equal(new OpeningFeedback().update(retry)[0].name,'countdown-three')
})

test('stalls play only the currently visible cue; terminal states and later encounters cannot replay opening',()=>{
 const d=createThroneDuel(false,'run'),a=new OpeningFeedback();a.update(d)
 advanceThroneRunClock(d,2.1);assert.deepEqual(a.update(d).map(s=>s.name),['countdown-one'])
 advanceThroneRunClock(d,5);assert.deepEqual(a.update(d),[])
 d.encounter=2;assert.deepEqual(a.update(d),[])
 d.phase='defeat';assert.deepEqual(a.update(d),[])
})
