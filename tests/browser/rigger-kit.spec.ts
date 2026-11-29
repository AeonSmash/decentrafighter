import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'

test('real throne inputs reward all four kit choices and clear both underlings and the hidden master',async({page})=>{
 test.setTimeout(290000)
 const dir=process.env.ENEMY_REVIEW_DIR??'review/marionette-fight-v1/kit';mkdirSync(dir,{recursive:true})
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html')
 await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.model.ready)
 const snapshot=()=>page.evaluate(()=>(window as any).blockoutSnapshot().duel)
 const held=new Set<string>(),captured=new Set<string>(),receipts:any[]=[]
 for(let i=0;i<6000;i++){
  const s=await snapshot();if(s.phase==='victory'||s.phase==='defeat')break
  const world=await page.evaluate(()=>(window as any).blockoutSnapshot())
  if(s.encounter<3){expect(world.reveal).toBe(0)}
  if(s.phase==='reveal'&&!captured.has('reveal')){captured.add('reveal');receipts.push({answer:'reveal',world});await page.screenshot({path:`${dir}/reveal.png`})}
  const h=s.actors[0],e=s.actors[1],gap=Math.abs(e.x-h.x),toward=e.x>h.x?'d':'a',away=toward==='d'?'a':'d',keys=new Set<string>()
  let attack=''
  if(s.phase==='fighting'&&!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing){
   if(s.encounter===3&&s.slamTarget!==null&&(s.director.stage==='tell'||e.attack?.move==='stage-slam-hp'&&e.attack.frame<18)){if(Math.abs(h.x-s.slamTarget)<55)keys.add(h.x<180?'d':'a')}
   else if(s.projectiles.some((p:any)=>p.owner===2)){keys.add(away);if(s.projectiles.some((p:any)=>p.owner===2&&p.move.startsWith('fault')))keys.add('s')}
   else if(s.encounter===1&&s.director.stage==='approach'&&gap>=135&&!s.answers.space)attack='e'
   else if(s.director.stage==='approach'&&gap>90)keys.add(toward)
   else if(s.director.stage==='guard'&&!e.crouching&&!s.answers.low){if(gap>62)keys.add(toward);else{keys.add('s');attack='u'}}
   else if(s.director.stage==='tell'&&s.director.move==='jab'&&s.director.ticks>=12&&gap<=100)attack='q'
   else if(s.director.stage==='recover'||e.attack&&e.attack.frame>=19&&s.director.move==='lunge'){if(gap>(s.encounter===3?90:125))keys.add(toward);else attack='l'}
   else{if(!(s.encounter===3&&gap>125&&s.director.move!=='curtain-scythe'))keys.add(away);if(s.encounter===3?s.director.move==='curtain-scythe':s.encounter===2?s.director.move==='floorbreaker':s.director.move==='sweep'||e.crouching)keys.add('s')}
  }
  for(const key of held)if(!keys.has(key)){await page.keyboard.up(key);held.delete(key)}
  for(const key of keys)if(!held.has(key)){await page.keyboard.down(key);held.add(key)}
  if(attack)await page.keyboard.press(attack)
  for(const key of ['low','intercept','palm','space'])if(s.answers[key]&&!captured.has(key)){if(key==='intercept')expect(s.cue).toMatch(/^INTERCEPT/);captured.add(key);receipts.push({answer:key,snapshot:s});await page.screenshot({path:`${dir}/${key}.png`})}
  if(s.encounter>=2&&s.director.stage==='tell'&&s.director.ticks<30&&!captured.has(s.director.move)){captured.add(s.director.move);receipts.push({answer:s.director.move,snapshot:s});await page.screenshot({path:`${dir}/${s.director.move}.png`})}
  await page.waitForTimeout(40)
 }
 for(const key of held)await page.keyboard.up(key)
 const end=await snapshot();expect(end.encounter).toBe(3);expect(end.completedRiggers).toBe(2);writeFileSync(`${dir}/browser-receipts.json`,JSON.stringify({receipts,end,errors},null,2))
 expect(end.phase).toBe('victory');expect(end.elapsedSeconds).toBeLessThan(300)
 for(const move of ['conductor-cut','curtain-scythe','stage-slam'])expect(captured.has(move),move).toBe(true)
 for(const key of ['low','intercept','palm','space'])expect(end.answers[key],key).toBeGreaterThan(0)
 expect(end.audio.error).toBe('');expect(end.audio.played).toBeGreaterThan(5);expect(errors).toEqual([])
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.finishTicks>=150)
 await page.screenshot({path:`${dir}/victory.png`})
})
