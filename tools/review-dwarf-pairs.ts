import {writeFileSync} from 'node:fs'
import {createThroneDuel} from '../src/throne-duel'
import {stepCombat,NO_INPUT} from '../vendor/ruwa/src/combat/runtime'
import {PlayableArt,playerCell} from '../src/playable-fighter'
import {CurtainSpriteSelector} from '../src/cast-sprites'
import {throwTransform} from '../src/paired-throw-art'
import {grappleLayers} from '../src/grapple-layers'
const frames:any[]=[]
for(const encounter of [1,2,3] as const){
 const d=createThroneDuel(false,'run',0,'ember-dwarf');d.encounter=encounter;d.phase='fighting'
 const [h,e]=d.combat.fighters;h.x=170;e.x=214;e.grappleStyle=encounter===1?'curtain-rigger':encounter===2?'counterweight-rigger':'midnight-marionette'
 const selector=new PlayableArt(),cast=new CurtainSpriteSelector();let threw=false
 for(let i=0;i<180;i++){
  const g=d.combat.grab,toss=!!g?.clinch&&g.interactive!.idle>=26&&!threw
  stepCombat(d.combat,{0:{...NO_INPUT,grab:i===0,uppercut:toss},2:{...NO_INPUT}});if(toss)threw=true
  const pose=selector.sample(h,d.combat.frame,!!d.combat.hitStop)!,enemy=cast.sample(d)
  const phase=d.combat.grab?.clinch?'clinch':d.combat.grab?'toss':h.attack?.confirmed?'landing':''
  const mark=phase==='clinch'&&h.clinchMotion!.frame===25?'hold':phase==='toss'&&[5,15,24,32,43].includes(h.throwMotion!.frame)?'toss '+h.throwMotion!.frame:phase==='landing'&&e.reaction?.age===0?'land':null
  if(mark&&!frames.some(f=>f.encounter===encounter&&f.mark===mark))frames.push({encounter,mark,hero:{frame:playerCell(h,pose.clip,pose.frame),pose,placement:throwTransform(d.combat,h),parts:grappleLayers(h)},enemy:{frame:enemy.frame,placement:throwTransform(d.combat,e)}})
 }
}
writeFileSync('review/dwarf-throne-v1/paired-frames.json',JSON.stringify(frames,null,2))
