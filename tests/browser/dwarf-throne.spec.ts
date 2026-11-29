import {test,expect} from '@playwright/test'
import {writeFileSync} from 'node:fs'
test('select dwarf, play smoke and Molotov, grapple and toss, retry and return to Tendai',async({page})=>{
 test.setTimeout(120000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html?fighter=ember-dwarf')
 await expect(page.locator('#start-throne-fight')).toBeEnabled()
 await expect(page.locator('#welcome-guide')).toContainText('Molotov')
 await expect(page.locator('#fighter-select')).toHaveValue('ember-dwarf')
 await page.locator('#start-throne-fight').click()
 const snap=()=>page.evaluate(()=>(window as any).blockoutSnapshot())
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 expect((await snap()).duel.fighter).toBe('ember-dwarf')
 await expect(page.locator('#duel-hype')).toBeHidden()
 await expect(page.locator('#duel-health')).toContainText('EMBER DWARF')
 await page.keyboard.press('l');await page.waitForTimeout(1350)
 expect((await snap()).duel.events.some((e:any)=>e.move==='dwarf-molotov'&&e.kind==='projectile')).toBe(true)
 await page.screenshot({path:'review/dwarf-throne-v1/browser-dwarf-fight.png'})
 // Ordinary movement, grabs and toss commands against the unmodified live AI.
 let captured=false,thrown=false,smoked=false
 for(let i=0;i<100;i++){
  const d=(await snap()).duel,h=d.actors[0],e=d.actors[1]
  if(d.phase!=='fighting')break
  const gap=Math.abs(h.x-e.x),key=e.x>h.x?'d':'a'
  if(d.grab?.attacker===0&&d.grab.clinch){
   captured=true
   if(d.grab.interactive.idle>=25){await page.screenshot({path:'review/dwarf-throne-v1/browser-collar.png'});await page.keyboard.press('q')}
  }else if(d.grab?.attacker===0&&!d.grab.clinch){thrown=true;await page.screenshot({path:'review/dwarf-throne-v1/browser-toss.png'})}
  else if(!h.attack&&!h.stun&&!h.knockdown&&!h.blockStun&&!h.landing){
   if(!smoked&&gap<80){await page.keyboard.press('e');smoked=true}
   else if(gap>45){await page.keyboard.down(key);await page.waitForTimeout(100);await page.keyboard.up(key)}
   else await page.keyboard.press('Shift')
  }
  if(thrown&&!d.grab&&d.events.some((e:any)=>e.actor===0&&e.kind==='slam'))break
  await page.waitForTimeout(80)
 }
 const result=await snap();writeFileSync('review/dwarf-throne-v1/browser-grab-result.json',JSON.stringify({captured,thrown,smoked,result,errors},null,2))
 expect(captured).toBe(true);expect(thrown).toBe(true)
 expect(result.duel.events.some((e:any)=>e.actor===0&&e.kind==='slam')).toBe(true)
 expect(result.duel.heroSprite.clip).not.toMatch(/tendai|sacrifice/)
 expect(result.duel.audio.error).toBe('');expect(result.duel.audio.played).toBeGreaterThan(4)
 await page.locator('#start-throne-fight').click()
 expect((await snap()).duel.fighter).toBe('ember-dwarf');expect((await snap()).duel.actors[0].hp).toBe(140)
 await page.locator('#leave-throne-fight').click();await page.locator('[data-fighter="tendai"]').click()
 await expect(page.locator('#start-throne-fight')).toBeEnabled();await page.locator('#start-throne-fight').click()
 expect((await snap()).duel.actors[0].character).toBe('tendai');await expect(page.locator('#duel-hype')).toBeVisible()
 expect(errors).toEqual([])
})

test('dwarf full run reaches both underlings, hidden reveal and victory with ordinary keyboard events',async({page})=>{
 test.setTimeout(240000)
 const errors:string[]=[];page.on('pageerror',e=>errors.push(e.message))
 await page.goto('/blockout.html?fighter=ember-dwarf');await expect(page.locator('#start-throne-fight')).toBeEnabled()
 await page.waitForTimeout(12000);await page.locator('#start-throne-fight').click()
 await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
 await page.evaluate(()=>{
  const held=new Set<string>(),trace:any[]=[];let last='',released=false
  ;(window as any).dwarfRunTrace=trace
  const loop=()=>{
   const s=(window as any).blockoutSnapshot(),d=s.duel,keys=new Set<string>()
   if(!d)return
   const [h,e]=d.actors,gap=Math.abs(e.x-h.x),toward=e.x>=h.x?'KeyD':'KeyA',away=e.x>=h.x?'KeyA':'KeyD',ai=d.director
   const state=`${d.encounter}:${d.phase}`
   if(state!==last){trace.push({state,time:d.elapsedSeconds,hp:h.hp,reveal:s.reveal,enemyVisible:s.enemyVisible});last=state}
   if(d.phase==='finisher'){if(released)keys.add('KeyQ');released=true}
   if(d.phase==='fighting'){
    const g=d.grab
    if(g?.attacker===0&&g.clinch){if(g.interactive?.idle>=26)keys.add('KeyQ')}
    else if(g?.target===0){if(d.ticks%2===0)keys.add('ShiftLeft')}
    else if(!h.attack&&!h.stun&&!h.knockdown&&!h.blockStun&&!h.landing){
     const incoming=ai.stage==='tell'||e.attack&&!e.recovering||d.projectiles.some((p:any)=>p.owner===2)
     if(d.encounter===3&&d.slamTarget!==null&&incoming){if(Math.abs(h.x-d.slamTarget)<55)keys.add(h.x<180?'KeyD':'KeyA')}
     else if(incoming){keys.add(away);if(['sweep','floorbreaker','curtain-scythe'].includes(ai.move)||d.projectiles.some((p:any)=>p.move.startsWith('fault')))keys.add('KeyS')}
     else if(!h.molotovCooldown&&gap>=105&&gap<=210)keys.add('KeyL')
     else if(gap<55&&!e.stun&&!e.knockdown&&!e.grappleImmunity)keys.add('ShiftLeft')
     else if(gap<60&&e.guarding&&!e.crouching)keys.add('KeyU')
     else if(gap<=100&&(!e.guarding||e.stun||e.knockdown))keys.add('KeyI')
     else keys.add(toward)
    }
   }
   for(const key of held)if(!keys.has(key)){window.dispatchEvent(new KeyboardEvent('keyup',{code:key,bubbles:true}));held.delete(key)}
   for(const key of keys)if(!held.has(key)){window.dispatchEvent(new KeyboardEvent('keydown',{code:key,bubbles:true}));held.add(key)}
   if(!['victory','defeat'].includes(d.phase))requestAnimationFrame(loop)
  }
  requestAnimationFrame(loop)
 })
 for(const encounter of [2,3]){
  await page.waitForFunction(n=>{const d=(window as any).blockoutSnapshot().duel;return d.encounter===n||d.phase==='defeat'},encounter,{timeout:200000})
  const state=await page.evaluate(()=>(window as any).blockoutSnapshot());expect(state.duel.phase).not.toBe('defeat')
  expect(state.duel.fighter).toBe('ember-dwarf')
  if(encounter===3)await page.waitForFunction(()=>(window as any).blockoutSnapshot().duel.phase==='fighting')
  await page.screenshot({path:`review/dwarf-throne-v1/browser-encounter-${encounter}.png`})
 }
 await page.waitForFunction(()=>['victory','defeat'].includes((window as any).blockoutSnapshot().duel.phase),undefined,{timeout:200000})
 const result=await page.evaluate(()=>({result:(window as any).blockoutSnapshot(),trace:(window as any).dwarfRunTrace}))
 writeFileSync('review/dwarf-throne-v1/browser-full-run.json',JSON.stringify({note:'Normal-speed browser, state-reading keyboard policy, 12s reading time; no health/clock/phase edits. Not a human or crowd playtest.',...result,errors},null,2))
 await page.screenshot({path:'review/dwarf-throne-v1/browser-victory.png'})
 expect(result.result.duel.phase).toBe('victory');expect(result.result.duel.elapsedSeconds).toBeLessThan(300)
 expect(result.result.duel.completedRiggers).toBe(2);expect(result.result.duel.finale.cast).toBe(true)
 expect(result.trace.find((t:any)=>t.state==='3:reveal').enemyVisible).toBe(false)
 expect(errors).toEqual([])
})
