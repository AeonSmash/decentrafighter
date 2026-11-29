import {test,expect} from '@playwright/test'
import {mkdirSync,writeFileSync} from 'node:fs'
const dir=process.env.REVIEW_DIR??'review/first-run-v1'

test('welcome through two riggers, hidden-boss reveal, finisher and victory using live keyboard controls',async({browser})=>{
 test.setTimeout(330000);mkdirSync(dir,{recursive:true})
 const context=await browser.newContext({viewport:{width:1440,height:1000},recordVideo:{dir:`${dir}/video`,size:{width:1440,height:1000}}})
 const page=await context.newPage(),errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html');await page.waitForFunction(()=>(window as any).blockoutSnapshot?.().ready)
 await expect(page.locator('#welcome-guide')).toContainText('S + Space: uppercut')
 await expect(page.locator('#welcome-guide')).toContainText('Walk into close range to grab')
 await expect(page.locator('#welcome-guide')).toContainText('BREAK THE STRINGS')
 await page.screenshot({path:`${dir}/browser-welcome.png`})
 // Real reading time is part of this timed attempt, not inserted after the fact.
 await page.waitForTimeout(20000)
 await page.getByRole('button',{name:'Start first fight',exact:true}).click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 expect(await page.evaluate(()=>(window as any).blockoutSnapshot().duel.onboardingSeconds)).toBeGreaterThanOrEqual(20)
 await page.evaluate(()=>{
  const held=new Set<string>(),trace:any[]=[];let last='',finaleReleased=false
  ;(window as any).firstRunTrace=trace
  const loop=()=>{
   const s=(window as any).blockoutSnapshot(),d=s.duel
   const keys=new Set<string>()
   if(!d)return
   const state=`${d.encounter}:${d.phase}`
   if(last!==state){trace.push({state,seconds:d.elapsedSeconds,hp:d.actors[0].hp,reveal:s.reveal,visible:s.enemyVisible});last=state}
   const h=d.actors[0],e=d.actors[1],toward=e.x>=h.x?'KeyD':'KeyA',away=e.x>=h.x?'KeyA':'KeyD',gap=Math.abs(e.x-h.x)
   if(d.phase==='finisher'){
    if(finaleReleased&&d.finale?.burstAt===null)keys.add('KeyQ')
    finaleReleased=true
   }
   if(d.phase==='fighting'&&!h.attack&&!h.stun&&!h.blockStun&&!h.knockdown&&!h.landing){
    if(d.encounter===3&&d.slamTarget!==null&&(d.director.stage==='tell'||e.attack?.move==='stage-slam-hp'&&e.attack.frame<18)){if(Math.abs(h.x-d.slamTarget)<55)keys.add(h.x<180?'KeyD':'KeyA')}
    else if(d.projectiles.some((p:any)=>p.owner===2)){keys.add(away);if(d.projectiles.some((p:any)=>p.owner===2&&p.move.startsWith('fault')))keys.add('KeyS')}
    else if(d.encounter===1&&d.director.stage==='approach'&&gap>=135&&d.answers.space===0)keys.add('KeyE')
    else if(d.director.stage==='approach'&&gap>90)keys.add(toward)
    else if(d.encounter===1&&d.director.stage==='guard'&&!e.crouching&&d.answers.low===0){if(gap>62)keys.add(toward);else{keys.add('KeyS');keys.add('KeyU')}}
    else if(d.encounter===1&&d.director.stage==='tell'&&d.director.move==='jab'&&d.director.ticks>=12&&gap<=100){keys.add('KeyS');keys.add('KeyQ')}
    // The rebuilt palm hits at the visible hand; approach its actual close range.
    else if(d.director.stage==='recover'||e.attack&&e.attack.frame>=19&&d.director.move==='lunge'){keys.add(gap>56?toward:'KeyL')}
    else{if(!(d.encounter===3&&gap>125&&d.director.move!=='curtain-scythe'))keys.add(away);if(d.encounter===3?d.director.move==='curtain-scythe':d.encounter===2?d.director.move==='floorbreaker':d.director.move==='sweep'||e.crouching)keys.add('KeyS')}
   }
   for(const key of held)if(!keys.has(key)){window.dispatchEvent(new KeyboardEvent('keyup',{code:key,bubbles:true}));held.delete(key)}
   for(const key of keys)if(!held.has(key)){window.dispatchEvent(new KeyboardEvent('keydown',{code:key,bubbles:true}));held.add(key)}
   if(!['victory','defeat'].includes(d.phase))requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
 })
 const snapshot=()=>page.evaluate(()=>(window as any).blockoutSnapshot())
 for(const encounter of [1,2,3]){
  await page.waitForFunction(n=>{const d=(window as any).blockoutSnapshot().duel;return d.encounter===n||['defeat','victory'].includes(d.phase)},encounter,{timeout:220000})
  const s=await snapshot();expect(s.duel.encounter).toBe(encounter);expect(s.duel.phase).not.toBe('defeat')
  if(encounter<3)expect(s.reveal).toBe(0)
  await page.screenshot({path:`${dir}/browser-encounter-${encounter}.png`})
 }
 await page.waitForFunction(()=>['finisher','victory','defeat'].includes((window as any).blockoutSnapshot().duel.phase),undefined,{timeout:220000})
 await page.screenshot({path:`${dir}/browser-finisher.png`})
 await page.waitForFunction(()=>['victory','defeat'].includes((window as any).blockoutSnapshot().duel.phase),undefined,{timeout:12000})
 const result=await snapshot(),trace=await page.evaluate(()=>(window as any).firstRunTrace)
 writeFileSync(`${dir}/live-keyboard-run.json`,JSON.stringify({note:'Automated state-reading keyboard policy, normal-speed renderer. No HP edits, clock acceleration, or phase skips. Not a novice playtest.',result,trace,errors},null,2)+'\n')
 await expect(page.locator('#fight-ending')).toContainText('VICTORY!')
 await page.screenshot({path:`${dir}/browser-victory.png`})
 expect(result.duel.phase).toBe('victory');expect(result.duel.elapsedSeconds).toBeLessThan(300);expect(result.duel.finale.cast).toBe(true)
 expect(result.duel.completedRiggers).toBe(2);expect(result.duel.audio.error).toBe('');expect(errors).toEqual([])
 await context.close()
})
